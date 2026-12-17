import { and, desc, eq, isNull } from "drizzle-orm";
import {
  accountApprovals,
  db,
  professionalDocuments,
  users,
  type ProfessionalDocument,
} from "@workspace/db";
import type {
  PharmacistLicenseDocument,
  PharmacistLicenseStatusResponse,
  ReviewPharmacistLicenseRequest,
} from "@workspace/api-zod";
import { AuthError } from "../lib/auth/errors";
import { broadcastNotificationsChanged } from "../lib/notification-realtime";
import {
  ALLOWED_LICENSE_MIME_TYPES,
  deletePrivateDocument,
  detectVerifiedLicenseMimeType,
  getMaxLicenseFileSizeBytes,
  readPrivateDocument,
  resolveStorageConfig,
  sanitizeDisplayFilename,
  storePrivateDocument,
} from "../lib/private-storage";
import { getCurrentUser } from "./auth-service";
import { getProfessionalApplication } from "./professional-registration-service";
import { createAccountNotification } from "./account-notification-service";

function toPublicDocument(doc: ProfessionalDocument): PharmacistLicenseDocument {
  return {
    id: doc.id,
    approvalId: doc.approvalId,
    documentType: doc.documentType,
    originalFilename: doc.originalFilename,
    mimeType: doc.mimeType,
    fileSizeBytes: doc.fileSizeBytes,
    reviewStatus: doc.reviewStatus,
    reviewNotes: doc.reviewNotes,
    reviewedAt: doc.reviewedAt,
    submittedAt: doc.createdAt,
  };
}

export async function getPharmacistLicenseStatus(
  userId: string,
): Promise<PharmacistLicenseStatusResponse> {
  const { user } = await getCurrentUser(userId);
  if (user.accountType !== "pharmacist") {
    throw new AuthError(
      403,
      "PHARMACIST_ONLY",
      "Only pharmacist accounts can access pharmacist license uploads.",
    );
  }

  const docs = await db
    .select()
    .from(professionalDocuments)
    .where(
      and(
        eq(professionalDocuments.userId, userId),
        eq(professionalDocuments.documentType, "pharmacist_license"),
      ),
    )
    .orderBy(desc(professionalDocuments.createdAt));

  const activeDoc = docs.find((d) => d.supersededAt === null) ?? docs[0] ?? null;
  const storage = resolveStorageConfig();
  const application = await getProfessionalApplication(userId);

  const canUpload =
    storage.configured &&
    application.application !== null &&
    user.approvalStatus !== "approved" &&
    (!activeDoc || activeDoc.reviewStatus === "rejected");

  return {
    document: activeDoc ? toPublicDocument(activeDoc) : null,
    historyCount: docs.length,
    approvalStatus: user.approvalStatus,
    professionalAccess: user.professionalAccess,
    maxFileSizeBytes: getMaxLicenseFileSizeBytes(),
    allowedMimeTypes: [...ALLOWED_LICENSE_MIME_TYPES],
    storageProvider: storage.provider,
    storageConfigured: storage.configured,
    canUpload,
  };
}

export async function uploadPharmacistLicenseDocument(params: {
  userId: string;
  buffer: Buffer;
  originalFilename: string;
  declaredMimeType?: string;
}): Promise<PharmacistLicenseStatusResponse> {
  const maxBytes = getMaxLicenseFileSizeBytes();
  if (params.buffer.length > maxBytes) {
    throw new AuthError(
      400,
      "FILE_TOO_LARGE",
      `Document exceeds the maximum allowed size of ${Math.round(maxBytes / (1024 * 1024))} MB.`,
    );
  }

  const verified = detectVerifiedLicenseMimeType(
    params.buffer,
    params.declaredMimeType,
  );
  const safeDisplayName = sanitizeDisplayFilename(params.originalFilename);

  // Pre-check user role, application existence, and eligibility BEFORE writing to storage
  const [userRow] = await db
    .select()
    .from(users)
    .where(eq(users.id, params.userId))
    .limit(1);

  if (!userRow) {
    throw new AuthError(401, "SESSION_INVALID", "Sign in again.");
  }

  if (userRow.accountType !== "pharmacist") {
    throw new AuthError(
      403,
      "PHARMACIST_ONLY",
      "Only pharmacist accounts can upload a pharmacy license document.",
    );
  }

  const [approval] = await db
    .select()
    .from(accountApprovals)
    .where(eq(accountApprovals.userId, params.userId))
    .limit(1);

  if (!approval) {
    throw new AuthError(
      409,
      "APPLICATION_REQUIRED",
      "Submit your pharmacist professional registration first.",
    );
  }

  const application = await getProfessionalApplication(params.userId);
  if (!application.application) {
    throw new AuthError(
      409,
      "APPLICATION_DETAILS_INCOMPLETE",
      "Submit your complete pharmacist professional registration first.",
    );
  }

  if (approval.status === "approved") {
    throw new AuthError(
      409,
      "APPLICATION_ALREADY_APPROVED",
      "Your pharmacist account is already approved.",
    );
  }

  const [existingActive] = await db
    .select()
    .from(professionalDocuments)
    .where(
      and(
        eq(professionalDocuments.userId, params.userId),
        eq(professionalDocuments.documentType, "pharmacist_license"),
        isNull(professionalDocuments.supersededAt),
      ),
    )
    .orderBy(desc(professionalDocuments.createdAt))
    .limit(1);

  if (existingActive && existingActive.reviewStatus === "submitted") {
    throw new AuthError(
      409,
      "DOCUMENT_ALREADY_SUBMITTED",
      "A pharmacist license document is already submitted and awaiting review.",
    );
  }

  if (existingActive && existingActive.reviewStatus === "approved") {
    throw new AuthError(
      409,
      "DOCUMENT_ALREADY_APPROVED",
      "Your pharmacist license document is already approved.",
    );
  }

  // Write to private storage (outside PostgreSQL)
  const stored = await storePrivateDocument({
    userId: params.userId,
    buffer: params.buffer,
    mimeType: verified.mimeType,
    extension: verified.extension,
  });

  // Persist metadata in PostgreSQL transaction; compensate by deleting storage object if DB fails
  try {
    await db.transaction(async (tx) => {
      const [lockedApproval] = await tx
        .select()
        .from(accountApprovals)
        .where(eq(accountApprovals.userId, params.userId))
        .for("update");

      if (!lockedApproval || lockedApproval.status === "approved") {
        throw new AuthError(
          409,
          "APPLICATION_NOT_ELIGIBLE",
          "Application is no longer eligible for document upload.",
        );
      }

      const [lockedActive] = await tx
        .select()
        .from(professionalDocuments)
        .where(
          and(
            eq(professionalDocuments.userId, params.userId),
            eq(professionalDocuments.documentType, "pharmacist_license"),
            isNull(professionalDocuments.supersededAt),
          ),
        )
        .orderBy(desc(professionalDocuments.createdAt))
        .limit(1);

      if (lockedActive && lockedActive.reviewStatus !== "rejected") {
        throw new AuthError(
          409,
          "DOCUMENT_ALREADY_SUBMITTED",
          "A pharmacist license document is already active.",
        );
      }

      const now = new Date();
      if (lockedActive && lockedActive.reviewStatus === "rejected") {
        // Preserve review history while marking previous rejected submission superseded
        await tx
          .update(professionalDocuments)
          .set({ supersededAt: now, updatedAt: now })
          .where(eq(professionalDocuments.id, lockedActive.id));
      }

      const [document] = await tx.insert(professionalDocuments).values({
        userId: params.userId,
        approvalId: lockedApproval.id,
        documentType: "pharmacist_license",
        storageProvider: stored.storageProvider,
        storageKey: stored.storageKey,
        originalFilename: safeDisplayName,
        mimeType: verified.mimeType,
        fileSizeBytes: params.buffer.length,
        reviewStatus: "submitted",
      }).returning({ id: professionalDocuments.id });
      await createAccountNotification(tx, {
        userId: params.userId,
        category: "account",
        type: "license_document_received",
        titleAr: "تم استلام وثيقة الترخيص",
        titleEn: "Your license document was received",
        bodyAr: "تم استلام الوثيقة وستظهر نتيجة مراجعتها في حالة اعتماد الحساب.",
        bodyEn: "The document was received. Its review result will appear in account status.",
        relatedEntityType: "account",
        relatedEntityId: params.userId,
        eventKey: `license:${document.id}:submitted`,
      });

      // Keep account approval status strictly pending — never auto-approve!
      if (lockedApproval.status === "rejected") {
        await tx
          .update(accountApprovals)
          .set({ status: "pending", updatedAt: now })
          .where(eq(accountApprovals.id, lockedApproval.id));
      }
    });
  } catch (err) {
    await deletePrivateDocument(stored);
    throw err;
  }

  broadcastNotificationsChanged([params.userId]);
  return getPharmacistLicenseStatus(params.userId);
}

export async function downloadAuthorizedPharmacistLicense(params: {
  requesterUserId: string;
  documentId: string;
}): Promise<{ buffer: Buffer; mimeType: string; filename: string }> {
  const [requester] = await db
    .select({ id: users.id, accountType: users.accountType, status: users.status })
    .from(users)
    .where(eq(users.id, params.requesterUserId))
    .limit(1);

  if (!requester) {
    throw new AuthError(401, "SESSION_INVALID", "Sign in again.");
  }

  const [doc] = await db
    .select()
    .from(professionalDocuments)
    .where(eq(professionalDocuments.id, params.documentId))
    .limit(1);

  if (!doc) {
    throw new AuthError(404, "DOCUMENT_NOT_FOUND", "Document not found.");
  }

  const isOwner = doc.userId === requester.id;
  const isAdmin =
    requester.accountType === "admin" && requester.status === "active";

  if (!isOwner && !isAdmin) {
    throw new AuthError(
      403,
      "FORBIDDEN",
      "You are not authorized to access this document.",
    );
  }

  const buffer = await readPrivateDocument({
    storageProvider: doc.storageProvider,
    storageKey: doc.storageKey,
  });

  return {
    buffer,
    mimeType: doc.mimeType,
    filename: doc.originalFilename,
  };
}

export async function reviewPharmacistLicenseDocument(params: {
  adminUserId: string;
  documentId: string;
  input: ReviewPharmacistLicenseRequest;
}): Promise<PharmacistLicenseDocument> {
  const [admin] = await db
    .select({ id: users.id, accountType: users.accountType, status: users.status })
    .from(users)
    .where(eq(users.id, params.adminUserId))
    .limit(1);

  if (!admin || admin.accountType !== "admin" || admin.status !== "active") {
    throw new AuthError(
      403,
      "ADMIN_ONLY",
      "Only authorized administrators can review pharmacist license documents.",
    );
  }

  const reviewNotes = params.input.reviewNotes?.trim() || null;
  if (params.input.decision === "rejected" && (!reviewNotes || reviewNotes.length < 5)) {
    throw new AuthError(
      400,
      "REVIEW_REASON_REQUIRED",
      "Provide a meaningful reason when rejecting a license document.",
      "reviewNotes",
    );
  }

  const updated = await db.transaction(async (tx) => {
    const [current] = await tx
      .select()
      .from(professionalDocuments)
      .where(eq(professionalDocuments.id, params.documentId))
      .for("update");
    if (!current) {
      throw new AuthError(404, "DOCUMENT_NOT_FOUND", "Document not found.");
    }
    if (current.reviewStatus !== "submitted") {
      throw new AuthError(
        409,
        "DOCUMENT_ALREADY_REVIEWED",
        "Only submitted license documents can be reviewed.",
      );
    }

    const now = new Date();
    const [result] = await tx
      .update(professionalDocuments)
      .set({
        reviewStatus: params.input.decision,
        reviewNotes,
        reviewedBy: admin.id,
        reviewedAt: now,
        updatedAt: now,
      })
      .where(eq(professionalDocuments.id, params.documentId))
      .returning();
    const approved = params.input.decision === "approved";
    await createAccountNotification(tx, {
      userId: current.userId,
      category: "account",
      type: approved ? "license_document_approved" : "license_document_rejected",
      titleAr: approved ? "تم اعتماد وثيقة الترخيص" : "يرجى إعادة رفع وثيقة الترخيص",
      titleEn: approved ? "Your license document was approved" : "Please upload your license document again",
      bodyAr: approved
        ? "تم اعتماد وثيقة الترخيص."
        : `سبب الرفض: ${(reviewNotes ?? "يرجى رفع وثيقة واضحة").slice(0, 180)}`,
      bodyEn: approved
        ? "Your license document was approved."
        : `Reason: ${(reviewNotes ?? "Please upload a clear document").slice(0, 180)}`,
      relatedEntityType: "account",
      relatedEntityId: current.userId,
      eventKey: `license:${current.id}:review:${params.input.decision}`,
    });
    return result;
  });

  broadcastNotificationsChanged([updated.userId]);
  return toPublicDocument(updated);
}
