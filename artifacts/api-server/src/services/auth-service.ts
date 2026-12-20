import { randomUUID } from "node:crypto";
import {
  accountApprovals,
  authSessions,
  db,
  verificationTokens,
  userProfiles,
  users,
} from "@workspace/db";
import type {
  AccountType,
  ApprovalStatus,
  LoginRequest,
  PasswordChangeRequest,
  PasswordRecoveryRequest,
  PasswordResetRequest,
  PublicUser,
  RegistrationRequest,
  RegistrationResult,
  ResendVerificationRequest,
  SessionData,
  SessionResult,
  VerificationChannel,
  VerificationDelivery,
  VerificationOutcome,
  VerificationPurpose,
  VerificationResult,
  VerifyCodeRequest,
} from "@workspace/api-zod";
import {
  and,
  desc,
  eq,
  gt,
  isNull,
  ne,
  sql,
} from "drizzle-orm";
import {
  constantTimeStringEqual,
  createOpaqueToken,
  createVerificationCode,
  hashPassword,
  hashSecret,
  verifyPassword,
} from "../lib/auth/crypto";
import { AuthError } from "../lib/auth/errors";
import {
  assertDeliveryConfigured,
  deliverVerificationCode,
} from "../lib/auth/delivery";
import {
  isValidContact,
  maskDestination,
  normalizeContact,
  normalizeEmail,
  normalizePhone,
  normalizeRegistrationPhone,
  getRegistrationUniqueConflict,
} from "../lib/auth/identity";
import { enforceRateLimit } from "../lib/auth/rate-limit";
import { broadcastNotificationsChanged } from "../lib/notification-realtime";
import { createAccountNotification } from "./account-notification-service";
import {
  assertDevelopmentOtpFallback,
  assertDevelopmentTestMode,
  HONEYFLOW_TEST_ACCOUNT_MARKER,
  isDevelopmentTestEmail,
} from "../lib/dev-test-safety";

export type DevelopmentTestAccountType =
  | "customer"
  | "merchant"
  | "pharmacist"
  | "delivery_agent"
  | "admin";

const PUBLIC_REGISTRATION_TYPES = [
  "customer",
  "merchant",
  "pharmacist",
] as const;

function isPublicRegistrationType(
  value: DevelopmentTestAccountType,
): value is (typeof PUBLIC_REGISTRATION_TYPES)[number] {
  return (PUBLIC_REGISTRATION_TYPES as readonly string[]).includes(value);
}

const VERIFICATION_CODE_TTL_MS = 5 * 60 * 1000;
const RESET_TOKEN_TTL_MS = 15 * 60 * 1000;
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_VERIFICATION_ATTEMPTS = 5;
const GENERIC_RECOVERY_MESSAGE =
  "If the account exists and the contact is verified, a verification code will be sent.";
const DUMMY_PASSWORD_HASH = hashPassword("HoneyFlow-invalid-login-timing-check");

export type RequestMetadata = {
  ip: string;
  userAgent?: string;
};

function isProfessionalAccount(accountType: AccountType): boolean {
  return accountType === "merchant" || accountType === "pharmacist";
}

function isVerifiedForChannel(
  user: { emailVerified: boolean; phoneVerified: boolean },
  channel: VerificationChannel,
): boolean {
  return channel === "email" ? user.emailVerified : user.phoneVerified;
}

function makeVerificationResult(
  message: string,
  verification: VerificationDelivery | null,
): VerificationResult {
  return { message, verification };
}

async function toPublicUser(
  user: typeof users.$inferSelect,
): Promise<PublicUser> {
  const [profile, approval] = await Promise.all([
    db
      .select({ city: userProfiles.city })
      .from(userProfiles)
      .where(eq(userProfiles.userId, user.id))
      .limit(1)
      .then((rows) => rows[0]),
    db
      .select({ status: accountApprovals.status })
      .from(accountApprovals)
      .where(eq(accountApprovals.userId, user.id))
      .limit(1)
      .then((rows) => rows[0]),
  ]);

  const approvalStatus = (approval?.status ?? null) as ApprovalStatus | null;
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    city: profile?.city ?? "",
    accountType: user.accountType,
    status: user.status,
    approvalStatus,
    emailVerified: user.emailVerified,
    phoneVerified: user.phoneVerified,
    professionalAccess:
      isProfessionalAccount(user.accountType) &&
      user.status === "active" &&
      approvalStatus === "approved",
    createdAt: user.createdAt,
  };
}

async function findUserByContact(
  contact: string,
  channel: VerificationChannel,
) {
  const normalizedContact = normalizeContact(contact, channel);
  const [user] = await db
    .select()
    .from(users)
    .where(
      channel === "email"
        ? eq(users.email, normalizedContact)
        : eq(users.phone, normalizedContact),
    )
    .limit(1);
  return user;
}

async function createCode(
  userId: string,
  channel: VerificationChannel,
  purpose: VerificationPurpose,
) {
  const code = createVerificationCode();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + VERIFICATION_CODE_TTL_MS);
  const [token] = await db.transaction(async (tx) => {
    await tx
      .update(verificationTokens)
      .set({ usedAt: now })
      .where(
        and(
          eq(verificationTokens.userId, userId),
          eq(verificationTokens.channel, channel),
          eq(verificationTokens.purpose, purpose),
          eq(verificationTokens.tokenKind, "code"),
          isNull(verificationTokens.usedAt),
        ),
      );
    return tx
      .insert(verificationTokens)
      .values({
        userId,
        tokenHash: hashSecret(code),
        purpose,
        channel,
        tokenKind: "code",
        attemptCount: 0,
        expiresAt,
      })
      .returning();
  });
  return { code, expiresAt, tokenId: token.id };
}

async function sendCode(
  userId: string,
  contact: string,
  channel: VerificationChannel,
  purpose: VerificationPurpose,
): Promise<VerificationDelivery> {
  const { code, expiresAt, tokenId } = await createCode(
    userId,
    channel,
    purpose,
  );
  try {
    const delivery = await deliverVerificationCode(
      channel,
      contact,
      code,
      purpose,
      tokenId,
    );
    return {
      channel,
      maskedDestination: maskDestination(contact, channel),
      expiresAt,
      ...delivery,
    };
  } catch (error) {
    await db
      .update(verificationTokens)
      .set({ usedAt: new Date() })
      .where(eq(verificationTokens.id, tokenId));
    throw error;
  }
}

async function createSession(
  userId: string,
  metadata: RequestMetadata,
): Promise<SessionData> {
  const accessToken = createOpaqueToken();
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await db.insert(authSessions).values({
    userId,
    tokenHash: hashSecret(accessToken),
    expiresAt,
    ipHash: hashSecret(metadata.ip),
    userAgent: metadata.userAgent?.slice(0, 512) ?? null,
  });
  return { accessToken, tokenType: "Bearer", expiresAt };
}

function isUniqueConstraintError(error: unknown): boolean {
  return getRegistrationUniqueConflict(error) !== null;
}

export async function registerUser(
  input: RegistrationRequest,
  metadata: RequestMetadata,
): Promise<RegistrationResult> {
  const fullName = input.fullName.trim();
  const email = normalizeEmail(input.email);
  const phone = normalizeRegistrationPhone(input.phone);
  const city = input.city.trim();
  if (fullName.length < 2) {
    throw new AuthError(400, "INVALID_FULL_NAME", "Enter your full name.", "fullName");
  }
  if (!isValidContact(email, "email")) {
    throw new AuthError(400, "INVALID_EMAIL", "Enter a valid email address.", "email");
  }
  if (!phone || !isValidContact(phone, "phone")) {
    throw new AuthError(
      400,
      "INVALID_PHONE",
      "Enter a valid phone number.",
      "phone",
    );
  }
  if (city.length < 2) {
    throw new AuthError(400, "INVALID_CITY", "Select a valid city.", "city");
  }
  if (!input.password.trim()) {
    throw new AuthError(400, "INVALID_PASSWORD", "Enter a non-empty password.", "password");
  }
  await enforceRateLimit({
    action: "registration_ip",
    subject: metadata.ip,
    limit: 5,
    windowMs: 60 * 60 * 1000,
  });
  await enforceRateLimit({
    action: "registration_email",
    subject: email,
    limit: 3,
    windowMs: 60 * 60 * 1000,
  });
  await enforceRateLimit({
    action: "registration_phone",
    subject: phone,
    limit: 3,
    windowMs: 60 * 60 * 1000,
  });

  const [emailMatch, phoneMatch] = await Promise.all([
    db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1),
    db.select({ id: users.id }).from(users).where(eq(users.phone, phone)).limit(1),
  ]);
  if (emailMatch.length > 0) {
    throw new AuthError(409, "EMAIL_ALREADY_REGISTERED", "Email is already registered.", "email");
  }
  if (phoneMatch.length > 0) {
    throw new AuthError(409, "PHONE_ALREADY_REGISTERED", "Phone is already registered.", "phone");
  }
  assertDeliveryConfigured("email");

  const passwordHash = await hashPassword(input.password);
  let user: typeof users.$inferSelect;
  try {
    user = await db.transaction(async (tx) => {
      const [createdUser] = await tx
        .insert(users)
        .values({
          fullName,
          email,
          phone,
          passwordHash,
          accountType: input.accountType,
          status: "pending_verification",
          termsAcceptedAt: new Date(),
        })
        .returning();

      if (!createdUser) throw new Error("User insert returned no record.");
      await tx.insert(userProfiles).values({
        userId: createdUser.id,
        city,
        address: input.address?.trim() || null,
      });
      if (isProfessionalAccount(createdUser.accountType)) {
        await tx.insert(accountApprovals).values({
          userId: createdUser.id,
          status: "pending",
        });
      }
      return createdUser;
    });
  } catch (error) {
    const uniqueConflict = getRegistrationUniqueConflict(error);
    if (uniqueConflict === "email") {
      throw new AuthError(
        409,
        "EMAIL_ALREADY_REGISTERED",
        "Email is already registered.",
        "email",
      );
    }
    if (uniqueConflict === "phone") {
      throw new AuthError(
        409,
        "PHONE_ALREADY_REGISTERED",
        "Phone is already registered.",
        "phone",
      );
    }
    if (uniqueConflict === "unknown") {
      throw new AuthError(
        409,
        "EMAIL_OR_PHONE_ALREADY_REGISTERED",
        "Email or phone is already registered.",
      );
    }
    throw error;
  }

  let verification: VerificationDelivery;
  try {
    verification = await sendCode(user.id, email, "email", "registration");
  } catch (error) {
    await db.delete(users).where(eq(users.id, user.id));
    throw error;
  }
  return { user: await toPublicUser(user), verification };
}

/**
 * Local-only test account provisioning. It is deliberately not mounted as an
 * HTTP route. Public roles reuse registerUser; restricted roles remain behind
 * this development-only operator tool and still require normal phone OTP.
 */
export async function createDevelopmentTestAccount(
  input: {
    accountType: DevelopmentTestAccountType;
    email: string;
    phone: string;
    password: string;
  },
  metadata: RequestMetadata,
): Promise<{ userId: string; verification: VerificationDelivery }> {
  assertDevelopmentTestMode("Test account provisioning");
  assertDevelopmentOtpFallback();

  const email = normalizeEmail(input.email);
  const phone = normalizePhone(input.phone);
  if (!isDevelopmentTestEmail(email)) {
    throw new AuthError(
      400,
      "TEST_EMAIL_REQUIRED",
      "Use an hf-test- address at example.test for development fixtures.",
      "email",
    );
  }
  if (!isValidContact(email, "email")) {
    throw new AuthError(400, "INVALID_EMAIL", "Enter a valid email address.", "email");
  }
  if (!isValidContact(phone, "phone")) {
    throw new AuthError(400, "INVALID_PHONE", "Enter a valid phone number.", "phone");
  }
  if (input.password.length < 12) {
    throw new AuthError(
      400,
      "TEST_PASSWORD_TOO_SHORT",
      "Development test passwords must be at least 12 characters.",
      "password",
    );
  }

  if (isPublicRegistrationType(input.accountType)) {
    const result = await registerUser(
      {
        fullName: `HoneyFlow Test ${input.accountType}`,
        email,
        phone,
        password: input.password,
        city: "Damascus",
        acceptedTerms: true,
        accountType: input.accountType,
      },
      metadata,
    );
    try {
      await db
        .update(userProfiles)
        .set({
          profileInfo: {
            [HONEYFLOW_TEST_ACCOUNT_MARKER]: true,
            testRole: input.accountType,
          },
        })
        .where(eq(userProfiles.userId, result.user.id));
    } catch (error) {
      await db.delete(users).where(eq(users.id, result.user.id));
      throw error;
    }
    return {
      userId: result.user.id,
      verification: result.verification,
    };
  }

  const [emailMatch, phoneMatch] = await Promise.all([
    db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1),
    db.select({ id: users.id }).from(users).where(eq(users.phone, phone)).limit(1),
  ]);
  if (emailMatch.length > 0 || phoneMatch.length > 0) {
    throw new AuthError(
      409,
      "EMAIL_OR_PHONE_ALREADY_REGISTERED",
      "Email or phone is already registered.",
    );
  }

  const passwordHash = await hashPassword(input.password);
  const user = await db.transaction(async (tx) => {
    const [createdUser] = await tx
      .insert(users)
      .values({
        fullName: `HoneyFlow Test ${input.accountType}`,
        email,
        phone,
        passwordHash,
        accountType: input.accountType,
        status: "pending_verification",
        termsAcceptedAt: new Date(),
      })
      .returning();
    if (!createdUser) throw new Error("Test account creation failed.");
    await tx.insert(userProfiles).values({
      userId: createdUser.id,
      city: "Damascus",
      profileInfo: {
        [HONEYFLOW_TEST_ACCOUNT_MARKER]: true,
        testRole: input.accountType,
      },
    });
    return createdUser;
  });

  try {
    const verification = await sendCode(
      user.id,
      phone,
      "phone",
      "registration",
    );
    return { userId: user.id, verification };
  } catch (error) {
    await db.delete(users).where(eq(users.id, user.id));
    throw error;
  }
}

export async function verifyDevelopmentTestAccount(
  emailInput: string,
  code: string,
  metadata: RequestMetadata,
): Promise<{ accountType: DevelopmentTestAccountType; status: string }> {
  assertDevelopmentTestMode("Test account verification");
  assertDevelopmentOtpFallback();
  const email = normalizeEmail(emailInput);
  if (!isDevelopmentTestEmail(email)) {
    throw new AuthError(
      400,
      "TEST_EMAIL_REQUIRED",
      "Use the test account email created by the development tool.",
      "email",
    );
  }
  const [user] = await db
    .select({ id: users.id, email: users.email, phone: users.phone })
    .from(users)
    .innerJoin(userProfiles, eq(userProfiles.userId, users.id))
    .where(
      and(
        eq(users.email, email),
        sql`${userProfiles.profileInfo}->>${HONEYFLOW_TEST_ACCOUNT_MARKER} = 'true'`,
      ),
    )
    .limit(1);
  if (!user) {
    throw new AuthError(404, "TEST_ACCOUNT_NOT_FOUND", "Development test account not found.");
  }
  const [latestCode] = await db
    .select({ channel: verificationTokens.channel })
    .from(verificationTokens)
    .where(and(
      eq(verificationTokens.userId, user.id),
      eq(verificationTokens.purpose, "registration"),
      eq(verificationTokens.tokenKind, "code"),
      isNull(verificationTokens.usedAt),
    ))
    .orderBy(desc(verificationTokens.createdAt))
    .limit(1);
  const channel = latestCode?.channel ?? "phone";
  const result = await verifyCode(
    {
      contact: channel === "email" ? user.email : user.phone,
      channel,
      purpose: "registration",
      code,
    },
    metadata,
  );
  if (!result.user) {
    throw new AuthError(400, "TEST_ACCOUNT_VERIFICATION_FAILED", "Test account verification failed.");
  }
  return {
    accountType: result.user.accountType as DevelopmentTestAccountType,
    status: result.user.status,
  };
}

export async function loginUser(
  input: LoginRequest,
  metadata: RequestMetadata,
): Promise<SessionResult> {
  const identifier = input.identifier.trim();
  const isEmail = identifier.includes("@");
  const normalizedIdentifier = isEmail
    ? normalizeEmail(identifier)
    : normalizePhone(identifier);
  await enforceRateLimit({
    action: "login_ip",
    subject: metadata.ip,
    limit: 12,
    windowMs: 15 * 60 * 1000,
  });
  await enforceRateLimit({
    action: "login_identifier",
    subject: normalizedIdentifier,
    limit: 8,
    windowMs: 15 * 60 * 1000,
  });

  const [user] = await db
    .select()
    .from(users)
    .where(
      isEmail
        ? eq(users.email, normalizedIdentifier)
        : eq(users.phone, normalizedIdentifier),
    )
    .limit(1);

  const passwordMatches = await verifyPassword(
    input.password,
    user?.passwordHash ?? (await DUMMY_PASSWORD_HASH),
  );
  if (!user || !passwordMatches) {
    throw new AuthError(401, "INVALID_CREDENTIALS", "Email, phone, or password is incorrect.");
  }
  if (user.status === "pending_verification") {
    throw new AuthError(
      403,
      "ACCOUNT_PENDING_VERIFICATION",
      "Verify your email address or phone number before signing in.",
    );
  }
  if (user.status === "suspended") {
    throw new AuthError(403, "ACCOUNT_SUSPENDED", "This account is unavailable.");
  }

  return {
    user: await toPublicUser(user),
    session: await createSession(user.id, metadata),
  };
}

export async function requestPasswordReset(
  input: PasswordRecoveryRequest,
  metadata: RequestMetadata,
): Promise<VerificationResult> {
  assertDeliveryConfigured(input.channel);
  if (!isValidContact(input.contact, input.channel)) {
    throw new AuthError(
      400,
      "INVALID_CONTACT",
      "Enter a valid email or phone number.",
      "contact",
    );
  }
  const contact = normalizeContact(input.contact, input.channel);
  await enforceRateLimit({
    action: "password_reset_ip",
    subject: metadata.ip,
    limit: 5,
    windowMs: 60 * 60 * 1000,
  });
  await enforceRateLimit({
    action: "password_reset_contact",
    subject: contact,
    limit: 3,
    windowMs: 15 * 60 * 1000,
  });
  const user = await findUserByContact(contact, input.channel);
  if (!user || !isVerifiedForChannel(user, input.channel)) {
    return makeVerificationResult(GENERIC_RECOVERY_MESSAGE, null);
  }

  const verification = await sendCode(
    user.id,
    contact,
    input.channel,
    "password_reset",
  );
  if (verification.deliveryMode === "development") {
    return makeVerificationResult(
      "Development-only code created; no email or SMS was sent.",
      verification,
    );
  }
  return makeVerificationResult(GENERIC_RECOVERY_MESSAGE, null);
}

export async function resendVerification(
  input: ResendVerificationRequest,
  metadata: RequestMetadata,
): Promise<VerificationResult> {
  assertDeliveryConfigured(input.channel);
  if (!isValidContact(input.contact, input.channel)) {
    throw new AuthError(
      400,
      "INVALID_CONTACT",
      "Enter a valid email or phone number.",
      "contact",
    );
  }
  const contact = normalizeContact(input.contact, input.channel);
  await enforceRateLimit({
    action: "verification_resend_ip",
    subject: metadata.ip,
    limit: 10,
    windowMs: 60 * 60 * 1000,
  });
  await enforceRateLimit({
    action: `verification_resend_${input.purpose}`,
    subject: contact,
    limit: 3,
    windowMs: 15 * 60 * 1000,
  });

  const user = await findUserByContact(contact, input.channel);
  const eligible =
    user &&
    (input.purpose === "registration"
      ? !isVerifiedForChannel(user, input.channel) &&
        (user.status === "pending_verification" ||
          (isProfessionalAccount(user.accountType) &&
            user.status === "pending_approval"))
      : isVerifiedForChannel(user, input.channel));
  if (!user || !eligible) {
    return makeVerificationResult(GENERIC_RECOVERY_MESSAGE, null);
  }

  const verification = await sendCode(
    user.id,
    contact,
    input.channel,
    input.purpose,
  );
  if (verification.deliveryMode === "sent") {
    return makeVerificationResult(GENERIC_RECOVERY_MESSAGE, null);
  }
  const message =
    verification.deliveryMode === "development"
      ? "Development-only code created; no email or SMS was sent."
      : "Verification message accepted by the configured provider.";
  return makeVerificationResult(message, verification);
}

export async function verifyCode(
  input: VerifyCodeRequest,
  metadata: RequestMetadata,
): Promise<VerificationOutcome> {
  if (!isValidContact(input.contact, input.channel)) {
    throw new AuthError(
      400,
      "INVALID_CONTACT",
      "Enter a valid email or phone number.",
      "contact",
    );
  }
  const contact = normalizeContact(input.contact, input.channel);
  await enforceRateLimit({
    action: "verification_check_ip",
    subject: metadata.ip,
    limit: 20,
    windowMs: 15 * 60 * 1000,
  });
  await enforceRateLimit({
    action: "verification_check_contact",
    subject: `${contact}:${input.purpose}`,
    limit: 10,
    windowMs: 15 * 60 * 1000,
  });

  const user = await findUserByContact(contact, input.channel);
  if (!user) {
    throw new AuthError(400, "INVALID_VERIFICATION_CODE", "The verification code is invalid.");
  }
  const [token] = await db
    .select()
    .from(verificationTokens)
    .where(
      and(
        eq(verificationTokens.userId, user.id),
        eq(verificationTokens.channel, input.channel),
        eq(verificationTokens.purpose, input.purpose),
        eq(verificationTokens.tokenKind, "code"),
        isNull(verificationTokens.usedAt),
      ),
    )
    .orderBy(desc(verificationTokens.createdAt))
    .limit(1);

  const now = new Date();
  if (!token || token.expiresAt <= now) {
    throw new AuthError(
      410,
      "VERIFICATION_CODE_EXPIRED",
      "The verification code has expired or is no longer valid.",
    );
  }
  if (token.attemptCount >= MAX_VERIFICATION_ATTEMPTS) {
    throw new AuthError(
      410,
      "VERIFICATION_ATTEMPTS_EXCEEDED",
      "Too many incorrect verification attempts. Request a new code.",
    );
  }

  const codeMatches = constantTimeStringEqual(token.tokenHash, hashSecret(input.code));
  if (!codeMatches) {
    const [attempt] = await db
      .update(verificationTokens)
      .set({ attemptCount: sql`${verificationTokens.attemptCount} + 1` })
      .where(
        and(
          eq(verificationTokens.id, token.id),
          isNull(verificationTokens.usedAt),
        ),
      )
      .returning({ attemptCount: verificationTokens.attemptCount });
    if (attempt && attempt.attemptCount >= MAX_VERIFICATION_ATTEMPTS) {
      await db
        .update(verificationTokens)
        .set({ usedAt: now })
        .where(eq(verificationTokens.id, token.id));
    }
    throw new AuthError(400, "INVALID_VERIFICATION_CODE", "The verification code is incorrect.");
  }

  if (input.purpose === "password_reset") {
    const resetToken = createOpaqueToken();
    const resetExpiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);
    await db.transaction(async (tx) => {
      const [consumed] = await tx
        .update(verificationTokens)
        .set({ usedAt: now })
        .where(
          and(
            eq(verificationTokens.id, token.id),
            isNull(verificationTokens.usedAt),
            gt(verificationTokens.expiresAt, now),
          ),
        )
        .returning({ id: verificationTokens.id });
      if (!consumed) {
        throw new AuthError(410, "VERIFICATION_CODE_EXPIRED", "The verification code is no longer valid.");
      }
      await tx.insert(verificationTokens).values({
        userId: user.id,
        tokenHash: hashSecret(resetToken),
        purpose: "password_reset",
        channel: input.channel,
        tokenKind: "reset_token",
        attemptCount: 0,
        expiresAt: resetExpiresAt,
      });
    });
    return {
      purpose: input.purpose,
      user: null,
      session: null,
      resetToken,
    };
  }

  const verifiedUser = await db.transaction(async (tx) => {
    const [consumed] = await tx
      .update(verificationTokens)
      .set({ usedAt: now })
      .where(
        and(
          eq(verificationTokens.id, token.id),
          isNull(verificationTokens.usedAt),
          gt(verificationTokens.expiresAt, now),
        ),
      )
      .returning({ id: verificationTokens.id });
    if (!consumed) {
      throw new AuthError(410, "VERIFICATION_CODE_EXPIRED", "The verification code is no longer valid.");
    }

    const phoneVerified = user.phoneVerified || input.channel === "phone";
    const emailVerified = user.emailVerified || input.channel === "email";
    const hasVerifiedContact = phoneVerified || emailVerified;
    const status = !hasVerifiedContact
      ? "pending_verification"
      : isProfessionalAccount(user.accountType)
        ? "pending_approval"
        : "active";
    const [updatedUser] = await tx
      .update(users)
      .set({
        phoneVerified,
        emailVerified,
        status,
        updatedAt: now,
      })
      .where(eq(users.id, user.id))
      .returning();
    if (!updatedUser) throw new Error("Verified user could not be reloaded.");
    return updatedUser;
  });

  return {
    purpose: input.purpose,
    user: await toPublicUser(verifiedUser),
    session: await createSession(verifiedUser.id, metadata),
    resetToken: null,
  };
}

export async function completePasswordReset(
  input: PasswordResetRequest,
  metadata: RequestMetadata,
): Promise<{ success: boolean; message: string }> {
  await enforceRateLimit({
    action: "password_reset_complete_ip",
    subject: metadata.ip,
    limit: 8,
    windowMs: 60 * 60 * 1000,
  });
  const tokenHash = hashSecret(input.resetToken);
  const now = new Date();
  const [token] = await db
    .select()
    .from(verificationTokens)
    .where(
      and(
        eq(verificationTokens.tokenHash, tokenHash),
        eq(verificationTokens.purpose, "password_reset"),
        eq(verificationTokens.tokenKind, "reset_token"),
        isNull(verificationTokens.usedAt),
      ),
    )
    .limit(1);
  if (!token || token.expiresAt <= now) {
    throw new AuthError(410, "RESET_TOKEN_EXPIRED", "The reset token has expired or was already used.");
  }

  const passwordHash = await hashPassword(input.password);
  await db.transaction(async (tx) => {
    const [consumed] = await tx
      .update(verificationTokens)
      .set({ usedAt: now })
      .where(
        and(
          eq(verificationTokens.id, token.id),
          isNull(verificationTokens.usedAt),
          gt(verificationTokens.expiresAt, now),
        ),
      )
      .returning({ id: verificationTokens.id });
    if (!consumed) {
      throw new AuthError(410, "RESET_TOKEN_EXPIRED", "The reset token has expired or was already used.");
    }
    await tx
      .update(users)
      .set({ passwordHash, updatedAt: now })
      .where(eq(users.id, token.userId));
    await tx
      .update(authSessions)
      .set({ revokedAt: now })
      .where(
        and(
          eq(authSessions.userId, token.userId),
          isNull(authSessions.revokedAt),
        ),
      );
  });
  return { success: true, message: "Password changed. Sign in with your new password." };
}

export async function changePassword(
  userId: string,
  currentSessionId: string,
  input: PasswordChangeRequest,
): Promise<{ success: true; message: string }> {
  await enforceRateLimit({
    action: "password_change",
    subject: userId,
    limit: 5,
    windowMs: 15 * 60 * 1000,
  });

  const newPasswordHash = await hashPassword(input.newPassword);
  await db.transaction(async (tx) => {
    const [user] = await tx
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .for("update");
    if (!user || user.status === "suspended") {
      throw new AuthError(401, "SESSION_INVALID", "This session is no longer available.");
    }
    if (!(await verifyPassword(input.currentPassword, user.passwordHash))) {
      throw new AuthError(400, "CURRENT_PASSWORD_INVALID", "The current password is incorrect.", "currentPassword");
    }
    if (await verifyPassword(input.newPassword, user.passwordHash)) {
      throw new AuthError(400, "PASSWORD_REUSED", "Choose a password different from your current password.", "newPassword");
    }

    const now = new Date();
    await tx
      .update(users)
      .set({ passwordHash: newPasswordHash, updatedAt: now })
      .where(eq(users.id, userId));
    await tx
      .update(authSessions)
      .set({ revokedAt: now })
      .where(
        and(
          eq(authSessions.userId, userId),
          ne(authSessions.id, currentSessionId),
          isNull(authSessions.revokedAt),
        ),
      );
    await createAccountNotification(tx, {
      userId,
      category: "account",
      type: "password_changed",
      titleAr: "تم تغيير كلمة المرور",
      titleEn: "Your password was changed",
      bodyAr: "تم تحديث كلمة مرور حسابك. أُنهِيت الجلسات الأخرى.",
      bodyEn: "Your account password was updated. Other sessions were ended.",
      relatedEntityType: "account",
      relatedEntityId: userId,
      eventKey: `security:password-changed:${userId}:${randomUUID()}`,
    });
  });

  broadcastNotificationsChanged([userId]);
  return { success: true, message: "Password updated." };
}

export async function getCurrentUser(userId: string): Promise<{ user: PublicUser }> {
  const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!user || user.status === "suspended") {
    throw new AuthError(401, "SESSION_INVALID", "This session is no longer available.");
  }
  return { user: await toPublicUser(user) };
}

export async function revokeSession(sessionId: string): Promise<void> {
  await db
    .update(authSessions)
    .set({ revokedAt: new Date() })
    .where(
      and(
        eq(authSessions.id, sessionId),
        isNull(authSessions.revokedAt),
      ),
    );
}

export async function authenticateSession(token: string) {
  const now = new Date();
  const [session] = await db
    .select({
      id: authSessions.id,
      userId: users.id,
      status: users.status,
    })
    .from(authSessions)
    .innerJoin(users, eq(authSessions.userId, users.id))
    .where(
      and(
        eq(authSessions.tokenHash, hashSecret(token)),
        isNull(authSessions.revokedAt),
        gt(authSessions.expiresAt, now),
      ),
    )
    .limit(1);
  if (!session) {
    throw new AuthError(401, "UNAUTHENTICATED", "Sign in to continue.");
  }
  if (session.status === "suspended") {
    throw new AuthError(403, "ACCOUNT_SUSPENDED", "This account is unavailable.");
  }
  await db
    .update(authSessions)
    .set({ lastUsedAt: now })
    .where(eq(authSessions.id, session.id));
  return { sessionId: session.id, userId: session.userId };
}

