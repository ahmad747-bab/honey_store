import { randomBytes } from "node:crypto";
import { and, asc, desc, eq, gte, ilike, lte, or, sql } from "drizzle-orm";
import {
  db,
  orders,
  supportContactSettings,
  supportMessageReplies,
  supportMessages,
  users,
  type SupportContactSetting,
  type SupportMessage,
} from "@workspace/db";
import type {
  AdminSupportContactChannelsResponse,
  AdminSupportMessageDetailResponse,
  AdminSupportMessagesResponse,
  AdminSupportReplyRequest,
  ListAdminSupportMessagesParams,
  SubmitSupportMessageRequest,
  SupportContactChannelsResponse,
  SupportInquiryType,
  SupportMessageStatus,
  SupportMessageSubmissionResult,
  UpdateSupportContactChannelsRequest,
} from "@workspace/api-zod";
import { hashSecret } from "../lib/auth/crypto";
import { AuthError } from "../lib/auth/errors";
import { isValidContact, normalizeEmail } from "../lib/auth/identity";
import { enforceRateLimit } from "../lib/auth/rate-limit";
import { notifySupportInbox } from "./support-email-service";

const DEFAULT_SETTINGS_ID = "default";
const DUPLICATE_WINDOW_MS = 10 * 60 * 1000;
const ORDER_REFERENCE_PATTERN = /^HF-[A-Z0-9-]{4,28}$/;
const INTERNATIONAL_PHONE_PATTERN = /^\+[1-9]\d{7,14}$/;
const PAYMENT_CARD_PATTERN = /(?:\b\d{4}[\s-]?){3}\d{4}\b|\b\d{13,19}\b/;

function sanitizeSingleLine(value: string): string {
  return value.replace(/[\u0000-\u001F\u007F]/g, " ").replace(/\s+/g, " ").trim();
}

function sanitizeMultiline(value: string): string {
  return value
    .replace(/\r\n/g, "\n")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim();
}

function escapeIlike(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}

function normalizeInternationalPhone(raw: string): string {
  const compact = raw.trim().replace(/[\s()-]+/g, "");
  if (compact.startsWith("00")) {
    return `+${compact.slice(2)}`;
  }
  return compact;
}

function generateSupportReference(): string {
  const year = new Date().getUTCFullYear();
  const suffix = randomBytes(3).toString("hex").toUpperCase();
  return `SUP-${year}-${suffix}`;
}

function isUniqueViolation(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const candidate = error as { code?: string; cause?: { code?: string } };
  return candidate.code === "23505" || candidate.cause?.code === "23505";
}

async function requireActiveAdmin(adminUserId: string) {
  const [admin] = await db
    .select({
      id: users.id,
      fullName: users.fullName,
      accountType: users.accountType,
      status: users.status,
    })
    .from(users)
    .where(eq(users.id, adminUserId))
    .limit(1);

  if (!admin || admin.accountType !== "admin" || admin.status !== "active") {
    throw new AuthError(403, "ADMIN_ONLY", "Administrator access is required.");
  }

  return admin;
}

async function loadContactSettings(): Promise<SupportContactSetting | undefined> {
  const [settings] = await db
    .select()
    .from(supportContactSettings)
    .where(eq(supportContactSettings.id, DEFAULT_SETTINGS_ID))
    .limit(1);

  return settings;
}

function formatChannels(settings: SupportContactSetting | undefined) {
  const whatsappContact = settings?.whatsappNumber?.trim() || null;
  const emailContact = settings?.supportEmail?.trim() || null;
  const phoneContact = settings?.customerServicePhone?.trim() || null;

  return {
    whatsapp: {
      enabled: Boolean(settings?.whatsappEnabled && whatsappContact),
      contact: settings?.whatsappEnabled && whatsappContact ? whatsappContact : null,
      description: settings?.whatsappDescription?.trim() || null,
    },
    email: {
      enabled: Boolean(settings?.emailEnabled && emailContact),
      contact: settings?.emailEnabled && emailContact ? emailContact : null,
      description: settings?.emailDescription?.trim() || null,
    },
    phone: {
      enabled: Boolean(settings?.phoneEnabled && phoneContact),
      contact: settings?.phoneEnabled && phoneContact ? phoneContact : null,
      description: settings?.phoneDescription?.trim() || null,
    },
  };
}

function formatAdminChannels(settings: SupportContactSetting | undefined): AdminSupportContactChannelsResponse {
  return {
    channels: {
      whatsapp: {
        enabled: Boolean(settings?.whatsappEnabled),
        contact: settings?.whatsappNumber?.trim() || null,
        description: settings?.whatsappDescription?.trim() || null,
      },
      email: {
        enabled: Boolean(settings?.emailEnabled),
        contact: settings?.supportEmail?.trim() || null,
        description: settings?.emailDescription?.trim() || null,
      },
      phone: {
        enabled: Boolean(settings?.phoneEnabled),
        contact: settings?.customerServicePhone?.trim() || null,
        description: settings?.phoneDescription?.trim() || null,
      },
    },
    resendFromEmail: settings?.resendFromEmail?.trim() || null,
  };
}

function formatMessageSummary(row: SupportMessage) {
  return {
    id: row.id,
    reference: row.reference,
    fullName: row.fullName,
    email: row.email,
    userId: row.userId,
    inquiryType: row.inquiryType as SupportInquiryType,
    orderReference: row.orderReference,
    subject: row.subject,
    status: row.status as SupportMessageStatus,
    emailNotification: row.emailNotificationStatus,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export async function getPublicSupportContactChannels(): Promise<SupportContactChannelsResponse> {
  const settings = await loadContactSettings();
  return { channels: formatChannels(settings) };
}

export async function getAdminSupportContactChannels(
  adminUserId: string,
): Promise<AdminSupportContactChannelsResponse> {
  await requireActiveAdmin(adminUserId);
  const settings = await loadContactSettings();
  return formatAdminChannels(settings);
}

export async function updateAdminSupportContactChannels(
  adminUserId: string,
  input: UpdateSupportContactChannelsRequest,
): Promise<AdminSupportContactChannelsResponse> {
  await requireActiveAdmin(adminUserId);

  const normalizePhoneChannel = (
    channel: UpdateSupportContactChannelsRequest["whatsapp"],
    field: "whatsapp" | "phone",
  ) => {
    const raw = channel.contact ? normalizeInternationalPhone(channel.contact) : null;
    if (raw && !INTERNATIONAL_PHONE_PATTERN.test(raw)) {
      throw new AuthError(
        400,
        "INVALID_CHANNEL_CONTACT",
        "Phone and WhatsApp numbers must include a country code (e.g. +963...).",
        `${field}.contact`,
      );
    }
    if (channel.enabled && !raw) {
      throw new AuthError(
        400,
        "CHANNEL_CONTACT_REQUIRED",
        "A valid contact number is required to enable this channel.",
        `${field}.contact`,
      );
    }
    const description = channel.description ? sanitizeSingleLine(channel.description) : null;
    return {
      enabled: channel.enabled,
      contact: raw,
      description: description || null,
    };
  };

  const whatsapp = normalizePhoneChannel(input.whatsapp, "whatsapp");
  const phone = normalizePhoneChannel(input.phone, "phone");

  const supportEmail = input.email.contact ? normalizeEmail(input.email.contact) : null;
  if (supportEmail && !isValidContact(supportEmail, "email")) {
    throw new AuthError(
      400,
      "INVALID_EMAIL",
      "Enter a valid official support email address.",
      "email.contact",
    );
  }
  if (input.email.enabled && !supportEmail) {
    throw new AuthError(
      400,
      "CHANNEL_CONTACT_REQUIRED",
      "A valid support email address is required to enable the email channel.",
      "email.contact",
    );
  }
  const emailDescription = input.email.description
    ? sanitizeSingleLine(input.email.description) || null
    : null;

  const resendFromEmail = input.resendFromEmail
    ? normalizeEmail(input.resendFromEmail)
    : null;
  if (resendFromEmail && !isValidContact(resendFromEmail, "email")) {
    throw new AuthError(
      400,
      "INVALID_EMAIL",
      "Enter a valid verified Resend sender email address.",
      "resendFromEmail",
    );
  }

  const [saved] = await db
    .insert(supportContactSettings)
    .values({
      id: DEFAULT_SETTINGS_ID,
      whatsappEnabled: whatsapp.enabled,
      whatsappNumber: whatsapp.contact,
      whatsappDescription: whatsapp.description,
      emailEnabled: input.email.enabled,
      supportEmail,
      emailDescription,
      phoneEnabled: phone.enabled,
      customerServicePhone: phone.contact,
      phoneDescription: phone.description,
      resendFromEmail,
      updatedBy: adminUserId,
    })
    .onConflictDoUpdate({
      target: supportContactSettings.id,
      set: {
        whatsappEnabled: whatsapp.enabled,
        whatsappNumber: whatsapp.contact,
        whatsappDescription: whatsapp.description,
        emailEnabled: input.email.enabled,
        supportEmail,
        emailDescription,
        phoneEnabled: phone.enabled,
        customerServicePhone: phone.contact,
        phoneDescription: phone.description,
        resendFromEmail,
        updatedBy: adminUserId,
        updatedAt: new Date(),
      },
    })
    .returning();

  return formatAdminChannels(saved);
}

async function validateOrderReference(
  rawReference: string,
  userId: string | null,
  normalizedEmail: string,
): Promise<string> {
  const normalized = sanitizeSingleLine(rawReference).replace(/^#/, "").toUpperCase();
  if (!ORDER_REFERENCE_PATTERN.test(normalized)) {
    throw new AuthError(
      400,
      "INVALID_ORDER_REFERENCE",
      "Enter a valid HoneyFlow order reference (for example HF-2026-1048).",
      "orderReference",
    );
  }

  const [orderRow] = await db
    .select({
      id: orders.id,
      reference: orders.reference,
      userId: orders.userId,
      ownerEmail: users.email,
    })
    .from(orders)
    .innerJoin(users, eq(orders.userId, users.id))
    .where(eq(orders.reference, normalized))
    .limit(1);

  if (!orderRow) {
    throw new AuthError(
      400,
      "INVALID_ORDER_REFERENCE",
      "This order reference could not be verified for your request.",
      "orderReference",
    );
  }

  if (userId) {
    if (orderRow.userId !== userId) {
      const [caller] = await db
        .select({ accountType: users.accountType, status: users.status })
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);
      if (!caller || caller.accountType !== "admin" || caller.status !== "active") {
        throw new AuthError(
          400,
          "INVALID_ORDER_REFERENCE",
          "This order reference could not be verified for your account.",
          "orderReference",
        );
      }
    }
  } else if (normalizeEmail(orderRow.ownerEmail) !== normalizedEmail) {
    throw new AuthError(
      400,
      "INVALID_ORDER_REFERENCE",
      "This order reference could not be verified with the provided email.",
      "orderReference",
    );
  }

  return orderRow.reference;
}

export async function submitSupportMessage(
  input: SubmitSupportMessageRequest,
  context: { userId: string | null; ip: string },
): Promise<{ status: 200 | 201; body: SupportMessageSubmissionResult }> {
  const fullName = sanitizeSingleLine(input.fullName);
  const email = normalizeEmail(input.email);
  const subject = sanitizeSingleLine(input.subject);
  const message = sanitizeMultiline(input.message);
  const idempotencyKey = input.idempotencyKey.trim();

  if (fullName.length < 2 || fullName.length > 160) {
    throw new AuthError(400, "INVALID_NAME", "Enter your full name.", "fullName");
  }
  if (!isValidContact(email, "email")) {
    throw new AuthError(400, "INVALID_EMAIL", "Enter a valid email address.", "email");
  }
  if (subject.length < 3 || subject.length > 120) {
    throw new AuthError(
      400,
      "INVALID_SUBJECT",
      "Enter a concise subject between 3 and 120 characters.",
      "subject",
    );
  }
  if (message.length < 20 || message.length > 3000) {
    throw new AuthError(
      400,
      "INVALID_MESSAGE",
      "Enter message details between 20 and 3000 characters.",
      "message",
    );
  }
  if (PAYMENT_CARD_PATTERN.test(message) || PAYMENT_CARD_PATTERN.test(subject)) {
    throw new AuthError(
      400,
      "SENSITIVE_DATA_REJECTED",
      "Do not include payment card numbers or passwords in support messages.",
      "message",
    );
  }
  if (idempotencyKey.length < 16 || idempotencyKey.length > 128) {
    throw new AuthError(
      400,
      "INVALID_IDEMPOTENCY_KEY",
      "A valid request identifier is required.",
      "idempotencyKey",
    );
  }

  const normalizedOrderRef = input.orderReference?.trim()
    ? await validateOrderReference(input.orderReference, context.userId, email)
    : null;

  const idempotencyKeyHash = hashSecret(`support-idempotency:${idempotencyKey}`);
  const requestFingerprint = hashSecret(
    `support-fp:${JSON.stringify({
      email,
      inquiryType: input.inquiryType,
      orderReference: normalizedOrderRef,
      subject,
      message,
    })}`,
  );

  // Check idempotent retry BEFORE rate-limit consumption so retries succeed cleanly.
  const [existingByKey] = await db
    .select()
    .from(supportMessages)
    .where(eq(supportMessages.idempotencyKeyHash, idempotencyKeyHash))
    .limit(1);

  if (existingByKey) {
    if (existingByKey.requestFingerprint !== requestFingerprint) {
      throw new AuthError(
        409,
        "IDEMPOTENCY_CONFLICT",
        "This submission key was already used for a different message.",
      );
    }
    return {
      status: 200,
      body: {
        reference: existingByKey.reference,
        duplicate: true,
        emailNotification: existingByKey.emailNotificationStatus,
      },
    };
  }

  await enforceRateLimit({
    action: "support_submit_ip",
    subject: context.ip || "unknown",
    limit: 10,
    windowMs: 15 * 60 * 1000,
  });
  await enforceRateLimit({
    action: "support_submit_email",
    subject: email,
    limit: 5,
    windowMs: 15 * 60 * 1000,
  });

  const duplicateCutoff = new Date(Date.now() - DUPLICATE_WINDOW_MS);
  const [recentDuplicate] = await db
    .select({ id: supportMessages.id })
    .from(supportMessages)
    .where(
      and(
        eq(supportMessages.requestFingerprint, requestFingerprint),
        gte(supportMessages.createdAt, duplicateCutoff),
      ),
    )
    .limit(1);

  if (recentDuplicate) {
    throw new AuthError(
      409,
      "DUPLICATE_SUPPORT_MESSAGE",
      "An identical support message was already submitted recently.",
    );
  }

  let saved: SupportMessage | undefined;
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const [inserted] = await db
        .insert(supportMessages)
        .values({
          reference: generateSupportReference(),
          fullName,
          email,
          userId: context.userId,
          inquiryType: input.inquiryType,
          orderReference: normalizedOrderRef,
          subject,
          message,
          status: "new",
          emailNotificationStatus: "not_configured",
          idempotencyKeyHash,
          requestFingerprint,
        })
        .returning();
      saved = inserted;
      break;
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const [raceRow] = await db
        .select()
        .from(supportMessages)
        .where(eq(supportMessages.idempotencyKeyHash, idempotencyKeyHash))
        .limit(1);
      if (raceRow) {
        if (raceRow.requestFingerprint !== requestFingerprint) {
          throw new AuthError(
            409,
            "IDEMPOTENCY_CONFLICT",
            "This submission key was already used for a different message.",
          );
        }
        return {
          status: 200,
          body: {
            reference: raceRow.reference,
            duplicate: true,
            emailNotification: raceRow.emailNotificationStatus,
          },
        };
      }
    }
  }

  if (!saved) {
    throw new AuthError(
      500,
      "REFERENCE_GENERATION_FAILED",
      "Could not save your support message. Please try again.",
    );
  }

  const settings = await loadContactSettings();
  const emailNotification = await notifySupportInbox(settings, saved);

  if (emailNotification !== saved.emailNotificationStatus) {
    await db
      .update(supportMessages)
      .set({ emailNotificationStatus: emailNotification })
      .where(eq(supportMessages.id, saved.id));
  }

  return {
    status: 201,
    body: {
      reference: saved.reference,
      duplicate: false,
      emailNotification,
    },
  };
}

export async function listAdminSupportMessages(
  adminUserId: string,
  params: ListAdminSupportMessagesParams,
): Promise<AdminSupportMessagesResponse> {
  await requireActiveAdmin(adminUserId);

  const conditions = [];
  if (params.status) {
    conditions.push(eq(supportMessages.status, params.status));
  }
  if (params.inquiryType) {
    conditions.push(eq(supportMessages.inquiryType, params.inquiryType));
  }
  if (params.createdFrom) {
    conditions.push(gte(supportMessages.createdAt, new Date(params.createdFrom)));
  }
  if (params.createdTo) {
    conditions.push(lte(supportMessages.createdAt, new Date(params.createdTo)));
  }
  if (params.search?.trim()) {
    const pattern = `%${escapeIlike(params.search.trim())}%`;
    conditions.push(
      or(
        ilike(supportMessages.reference, pattern),
        ilike(supportMessages.email, pattern),
        ilike(supportMessages.orderReference, pattern),
      ),
    );
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
  const limit = params.limit ?? 25;
  const offset = params.offset ?? 0;

  const [countRow] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(supportMessages)
    .where(whereClause);

  const rows = await db
    .select()
    .from(supportMessages)
    .where(whereClause)
    .orderBy(desc(supportMessages.createdAt))
    .limit(limit)
    .offset(offset);

  return {
    messages: rows.map(formatMessageSummary),
    total: countRow?.total ?? 0,
    limit,
    offset,
  };
}

async function loadAdminMessageDetail(messageId: string): Promise<AdminSupportMessageDetailResponse> {
  const [row] = await db
    .select()
    .from(supportMessages)
    .where(eq(supportMessages.id, messageId))
    .limit(1);

  if (!row) {
    throw new AuthError(404, "SUPPORT_MESSAGE_NOT_FOUND", "Support message not found.");
  }

  const replies = await db
    .select()
    .from(supportMessageReplies)
    .where(eq(supportMessageReplies.supportMessageId, messageId))
    .orderBy(asc(supportMessageReplies.createdAt));

  return {
    message: {
      ...formatMessageSummary(row),
      message: row.message,
    },
    replies: replies.map((reply) => ({
      id: reply.id,
      staffUserId: reply.staffUserId,
      staffName: reply.staffName,
      message: reply.message,
      createdAt: reply.createdAt,
    })),
  };
}

export async function getAdminSupportMessage(
  adminUserId: string,
  messageId: string,
): Promise<AdminSupportMessageDetailResponse> {
  await requireActiveAdmin(adminUserId);
  return loadAdminMessageDetail(messageId);
}

export async function updateAdminSupportMessageStatus(
  adminUserId: string,
  messageId: string,
  status: SupportMessageStatus,
): Promise<AdminSupportMessageDetailResponse> {
  await requireActiveAdmin(adminUserId);

  const [updated] = await db
    .update(supportMessages)
    .set({ status, updatedAt: new Date() })
    .where(eq(supportMessages.id, messageId))
    .returning({ id: supportMessages.id });

  if (!updated) {
    throw new AuthError(404, "SUPPORT_MESSAGE_NOT_FOUND", "Support message not found.");
  }

  return loadAdminMessageDetail(messageId);
}

export async function replyToAdminSupportMessage(
  adminUserId: string,
  messageId: string,
  input: AdminSupportReplyRequest,
): Promise<AdminSupportMessageDetailResponse> {
  const admin = await requireActiveAdmin(adminUserId);
  const replyText = sanitizeMultiline(input.message);
  if (!replyText || replyText.length > 5000) {
    throw new AuthError(
      400,
      "INVALID_REPLY",
      "Enter a reply message between 1 and 5000 characters.",
      "message",
    );
  }

  const [existing] = await db
    .select({ id: supportMessages.id })
    .from(supportMessages)
    .where(eq(supportMessages.id, messageId))
    .limit(1);

  if (!existing) {
    throw new AuthError(404, "SUPPORT_MESSAGE_NOT_FOUND", "Support message not found.");
  }

  await db.transaction(async (tx) => {
    await tx.insert(supportMessageReplies).values({
      supportMessageId: messageId,
      staffUserId: admin.id,
      staffName: admin.fullName,
      message: replyText,
    });
    await tx
      .update(supportMessages)
      .set({ status: "answered", updatedAt: new Date() })
      .where(eq(supportMessages.id, messageId));
  });

  return loadAdminMessageDetail(messageId);
}
