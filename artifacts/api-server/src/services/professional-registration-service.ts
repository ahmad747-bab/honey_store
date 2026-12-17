import { and, desc, eq, inArray, ne } from "drizzle-orm";
import {
  accountApprovals,
  db,
  professionalApplicationReviews,
  professionalDocuments,
  userProfiles,
  users,
} from "@workspace/db";
import {
  type ApprovalStatus,
  SYRIAN_CITIES,
  type AdminProfessionalApplicationsResponse,
  type ProfessionalApplicationRequest,
  type ProfessionalApplicationResponse,
  type ReviewProfessionalApplicationRequest,
} from "@workspace/api-zod";
import { AuthError } from "../lib/auth/errors";
import { isValidContact, normalizeEmail, normalizePhone } from "../lib/auth/identity";
import { broadcastNotificationsChanged } from "../lib/notification-realtime";
import { createAccountNotification } from "./account-notification-service";
import { getCurrentUser } from "./auth-service";

type StoredProfessionalApplication = {
  requestedAccountType?: "merchant" | "pharmacist";
  contactEmail?: string;
  contactPhone?: string;
  additionalInfo?: string | null;
  submittedAt?: string;
};

type ProfessionalProfile = Pick<
  typeof userProfiles.$inferSelect,
  "businessName" | "address" | "profileInfo"
>;

function getStoredProfessionalApplication(
  profile: ProfessionalProfile | null,
): StoredProfessionalApplication | null {
  const info = profile?.profileInfo;
  if (
    !info ||
    typeof info !== "object" ||
    !("professionalApplication" in info) ||
    !info.professionalApplication ||
    typeof info.professionalApplication !== "object"
  ) {
    return null;
  }
  return info.professionalApplication as StoredProfessionalApplication;
}

function profileHasSubmittedApplication(
  profile: ProfessionalProfile | null,
): boolean {
  const businessName = profile?.businessName?.trim() ?? "";
  const address = profile?.address?.trim() ?? "";
  return businessName.length >= 2 && address.length >= 3;
}

function resolveSyrianCity(rawCity: string) {
  const normalized = rawCity.trim().toLowerCase();
  if (!normalized) return null;
  return (
    SYRIAN_CITIES.find(
      (city) =>
        city.code.toLowerCase() === normalized ||
        city.en.toLowerCase() === normalized ||
        city.ar === rawCity.trim(),
    ) ?? null
  );
}

function normalizeSyrianOrIntlPhone(rawPhone: string): string {
  const trimmed = rawPhone.trim();
  if (/^09\d{8}$/.test(trimmed)) {
    return `+963${trimmed.slice(1)}`;
  }
  return normalizePhone(trimmed);
}

function determineNextStep(
  accountType: string,
  approvalStatus: string | null,
): "pharmacist_license_upload" | "verification_status" | "none" {
  if (accountType === "pharmacist" && approvalStatus === "pending") {
    return "pharmacist_license_upload";
  }
  if (
    (accountType === "merchant" || accountType === "pharmacist") &&
    approvalStatus !== null
  ) {
    return "verification_status";
  }
  return "none";
}

export async function getProfessionalApplication(
  userId: string,
): Promise<ProfessionalApplicationResponse> {
  const { user } = await getCurrentUser(userId);
  const [profile, approval, reviewHistory] = await Promise.all([
    db
      .select()
      .from(userProfiles)
      .where(eq(userProfiles.userId, userId))
      .limit(1)
      .then((rows) => rows[0] ?? null),
    db
      .select()
      .from(accountApprovals)
      .where(eq(accountApprovals.userId, userId))
      .limit(1)
      .then((rows) => rows[0] ?? null),
    db
      .select({
        decision: professionalApplicationReviews.decision,
        reviewNotes: professionalApplicationReviews.reviewNotes,
        reviewedAt: professionalApplicationReviews.reviewedAt,
      })
      .from(professionalApplicationReviews)
      .where(eq(professionalApplicationReviews.userId, userId))
      .orderBy(desc(professionalApplicationReviews.reviewedAt)),
  ]);

  const stored = getStoredProfessionalApplication(profile);

  const isProType =
    user.accountType === "merchant" || user.accountType === "pharmacist";

  if (!isProType || !approval || !profileHasSubmittedApplication(profile)) {
    return {
      user,
      application: null,
      nextStep: "none",
    };
  }

  const submittedAt =
    stored?.submittedAt && Number.isFinite(new Date(stored.submittedAt).getTime())
      ? new Date(stored.submittedAt)
      : approval.updatedAt;

  return {
    user,
    application: {
      accountType: user.accountType as "merchant" | "pharmacist",
      fullName: user.fullName,
      email: stored?.contactEmail ?? user.email,
      phone: stored?.contactPhone ?? user.phone,
      businessName: profile?.businessName ?? "",
      city: profile?.city ?? user.city,
      detailedAddress: profile?.address ?? "",
      additionalInfo: stored?.additionalInfo ?? profile?.licenseNumber ?? null,
      approvalStatus: approval.status,
      submittedAt,
      reviewedAt: approval.reviewedAt,
      reviewNotes: approval.reviewNotes,
      reviewHistory: reviewHistory.map((review) => ({
        decision: review.decision as ApprovalStatus,
        reviewNotes: review.reviewNotes,
        reviewedAt: review.reviewedAt,
      })),
    },
    nextStep: determineNextStep(user.accountType, approval.status),
  };
}

export async function listProfessionalApplicationsForReview(
  adminUserId: string,
  status?: ApprovalStatus,
): Promise<AdminProfessionalApplicationsResponse> {
  const [admin] = await db
    .select({ id: users.id, accountType: users.accountType, status: users.status })
    .from(users)
    .where(eq(users.id, adminUserId))
    .limit(1);
  if (!admin || admin.accountType !== "admin" || admin.status !== "active") {
    throw new AuthError(403, "ADMIN_ONLY", "Administrator access is required.");
  }

  const conditions = [
    inArray(users.accountType, ["merchant", "pharmacist"] as const),
    ne(users.status, "suspended"),
  ];
  if (status) conditions.push(eq(accountApprovals.status, status) as never);

  const rows = await db
    .select({
      userId: users.id,
      accountType: users.accountType,
      approvalId: accountApprovals.id,
    })
    .from(accountApprovals)
    .innerJoin(users, eq(accountApprovals.userId, users.id))
    .where(and(...conditions))
    .orderBy(desc(accountApprovals.updatedAt))
    .limit(100);

  const applicationResults = await Promise.all(
    rows.map(async (row) => {
      const [application, docs] = await Promise.all([
        getProfessionalApplication(row.userId),
        row.accountType === "pharmacist"
          ? db
              .select()
              .from(professionalDocuments)
              .where(
                and(
                  eq(professionalDocuments.approvalId, row.approvalId),
                  eq(professionalDocuments.documentType, "pharmacist_license"),
                ),
              )
              .orderBy(desc(professionalDocuments.createdAt))
              .limit(10)
          : Promise.resolve([] as (typeof professionalDocuments.$inferSelect)[]),
      ]);
      const activeDoc = docs.find((doc) => doc.supersededAt === null) ?? null;
      if (!application.application) return null;
      return {
        userId: row.userId,
        emailVerified: application.user.emailVerified,
        phoneVerified: application.user.phoneVerified,
        ...application.application,
        licenseDocument: activeDoc
          ? {
              id: activeDoc.id,
              approvalId: activeDoc.approvalId,
              documentType: activeDoc.documentType,
              originalFilename: activeDoc.originalFilename,
              mimeType: activeDoc.mimeType,
              fileSizeBytes: activeDoc.fileSizeBytes,
              reviewStatus: activeDoc.reviewStatus,
              reviewNotes: activeDoc.reviewNotes,
              reviewedAt: activeDoc.reviewedAt,
              submittedAt: activeDoc.createdAt,
            }
          : null,
      };
    }),
  );

  return {
    applications: applicationResults.filter(
      (application): application is NonNullable<typeof application> =>
        application !== null,
    ),
  };
}

export async function reviewProfessionalApplication(params: {
  adminUserId: string;
  targetUserId: string;
  input: ReviewProfessionalApplicationRequest;
}): Promise<ProfessionalApplicationResponse> {
  const reviewNotes = params.input.reviewNotes.trim();
  if (reviewNotes.length < 5) {
    throw new AuthError(
      400,
      "REVIEW_REASON_REQUIRED",
      "Provide a meaningful review note of at least five characters.",
      "reviewNotes",
    );
  }

  await db.transaction(async (tx) => {
    const [admin] = await tx
      .select({ id: users.id, accountType: users.accountType, status: users.status })
      .from(users)
      .where(eq(users.id, params.adminUserId))
      .for("update");
    if (!admin || admin.accountType !== "admin" || admin.status !== "active") {
      throw new AuthError(
        403,
        "ADMIN_ONLY",
        "Only authorized administrators can review applications.",
      );
    }

    const [target] = await tx
      .select()
      .from(users)
      .where(eq(users.id, params.targetUserId))
      .for("update");
    if (
      !target ||
      target.status === "suspended" ||
      (target.accountType !== "merchant" && target.accountType !== "pharmacist")
    ) {
      throw new AuthError(
        404,
        "APPLICATION_NOT_FOUND",
        "Professional application not found.",
      );
    }

    const [approval] = await tx
      .select()
      .from(accountApprovals)
      .where(eq(accountApprovals.userId, params.targetUserId))
      .for("update");
    if (!approval) {
      throw new AuthError(
        404,
        "APPLICATION_NOT_FOUND",
        "Professional application not found.",
      );
    }
    if (approval.status !== "pending") {
      throw new AuthError(
        409,
        "APPLICATION_NOT_PENDING",
        "Only pending applications can receive a new review decision.",
      );
    }

    const [profile] = await tx
      .select()
      .from(userProfiles)
      .where(eq(userProfiles.userId, params.targetUserId))
      .for("update");
    if (!profileHasSubmittedApplication(profile ?? null)) {
      throw new AuthError(
        409,
        "APPLICATION_DETAILS_INCOMPLETE",
        "The applicant must submit complete professional business details before review.",
      );
    }

    const stored = getStoredProfessionalApplication(profile ?? null);
    if (
      (stored?.contactEmail &&
        normalizeEmail(stored.contactEmail) !== normalizeEmail(target.email)) ||
      (stored?.contactPhone &&
        normalizeSyrianOrIntlPhone(stored.contactPhone) !==
          normalizeSyrianOrIntlPhone(target.phone))
    ) {
      throw new AuthError(
        409,
        "PROFESSIONAL_CONTACT_MISMATCH",
        "The application contact details must match the verified account contacts.",
      );
    }

    if (
      params.input.decision === "approved" &&
      (!target.emailVerified || !target.phoneVerified)
    ) {
      throw new AuthError(
        409,
        "CONTACT_VERIFICATION_REQUIRED",
        "The applicant must verify their email address and phone number before approval.",
      );
    }

    if (params.input.decision === "approved" && target.accountType === "pharmacist") {
      const [approvedLicense] = await tx
        .select({ id: professionalDocuments.id })
        .from(professionalDocuments)
        .where(
          and(
            eq(professionalDocuments.approvalId, approval.id),
            eq(professionalDocuments.documentType, "pharmacist_license"),
            eq(professionalDocuments.reviewStatus, "approved"),
          ),
        )
        .limit(1);
      if (!approvedLicense) {
        throw new AuthError(
          409,
          "LICENSE_NOT_APPROVED",
          "Approve a pharmacist license document before approving the account.",
        );
      }
    }

    const now = new Date();
    const [review] = await tx.insert(professionalApplicationReviews).values({
      approvalId: approval.id,
      userId: target.id,
      reviewerId: admin.id,
      decision: params.input.decision,
      reviewNotes,
      reviewedAt: now,
    }).returning({ id: professionalApplicationReviews.id });
    await tx
      .update(accountApprovals)
      .set({
        status: params.input.decision,
        reviewNotes,
        reviewedBy: admin.id,
        reviewedAt: now,
        updatedAt: now,
      })
      .where(eq(accountApprovals.id, approval.id));
    await tx
      .update(users)
      .set({
        status:
          params.input.decision === "approved"
            ? "active"
            : "pending_approval",
        updatedAt: now,
      })
      .where(eq(users.id, target.id));
    const approved = params.input.decision === "approved";
    await createAccountNotification(tx, {
      userId: target.id,
      category: "account",
      type: approved ? "professional_application_approved" : "professional_application_rejected",
      titleAr: approved ? "تم اعتماد حسابك المهني" : "تم رفض طلب اعتماد الحساب",
      titleEn: approved ? "Your professional account was approved" : "Your professional application was rejected",
      bodyAr: approved
        ? "أصبح حسابك المهني معتمدًا."
        : `سبب الرفض: ${(reviewNotes ?? "يرجى مراجعة حالة الاعتماد").slice(0, 180)}`,
      bodyEn: approved
        ? "Your professional account is now approved."
        : `Reason: ${(reviewNotes ?? "Review your account status").slice(0, 180)}`,
      relatedEntityType: "account",
      relatedEntityId: target.id,
      eventKey: `account:${approval.id}:review:${review.id}`,
    });
  });

  broadcastNotificationsChanged([params.targetUserId]);
  return getProfessionalApplication(params.targetUserId);
}

export async function submitProfessionalApplication(
  userId: string,
  input: ProfessionalApplicationRequest,
): Promise<ProfessionalApplicationResponse> {
  const fullName = input.fullName.trim();
  if (fullName.length < 2) {
    throw new AuthError(
      400,
      "INVALID_NAME",
      "Enter a full name of at least two characters.",
      "fullName",
    );
  }

  const email = normalizeEmail(input.email);
  if (!isValidContact(email, "email")) {
    throw new AuthError(
      400,
      "INVALID_EMAIL",
      "Enter a valid email address.",
      "email",
    );
  }

  const phone = normalizeSyrianOrIntlPhone(input.phone);
  if (!isValidContact(phone, "phone")) {
    throw new AuthError(
      400,
      "INVALID_PHONE",
      "Enter a valid phone number.",
      "phone",
    );
  }

  const businessName = input.businessName.trim();
  if (businessName.length < 2) {
    throw new AuthError(
      400,
      "INVALID_BUSINESS_NAME",
      "Enter your pharmacy or business name.",
      "businessName",
    );
  }

  const city = resolveSyrianCity(input.city);
  if (!city) {
    throw new AuthError(
      400,
      "INVALID_CITY",
      "Choose a supported Syrian city.",
      "city",
    );
  }

  const detailedAddress = input.detailedAddress.trim();
  if (detailedAddress.length < 3) {
    throw new AuthError(
      400,
      "INVALID_ADDRESS",
      "Enter a detailed address.",
      "detailedAddress",
    );
  }

  const additionalInfo = input.additionalInfo?.trim() || null;
  const licenseNumber = additionalInfo ? additionalInfo.slice(0, 120) : null;

  await db.transaction(async (tx) => {
    const [user] = await tx
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .for("update");

    if (!user) {
      throw new AuthError(401, "SESSION_INVALID", "Sign in again.");
    }

    if (user.accountType === "admin" || user.accountType === "delivery_agent") {
      throw new AuthError(
        403,
        "ROLE_CHANGE_FORBIDDEN",
        "This account role cannot submit a professional registration application.",
      );
    }

    if (user.status === "suspended") {
      throw new AuthError(
        403,
        "ACCOUNT_SUSPENDED",
        "This account is currently suspended.",
      );
    }

    const [existingApproval] = await tx
      .select()
      .from(accountApprovals)
      .where(eq(accountApprovals.userId, userId))
      .for("update");

    const [profile] = await tx
      .select()
      .from(userProfiles)
      .where(eq(userProfiles.userId, userId))
      .for("update");

    if (
      existingApproval?.status === "pending" &&
      profileHasSubmittedApplication(profile ?? null)
    ) {
      throw new AuthError(
        409,
        "APPLICATION_ALREADY_PENDING",
        "A professional registration application is already pending review.",
      );
    }

    if (existingApproval?.status === "approved") {
      throw new AuthError(
        409,
        "ALREADY_APPROVED_PROFESSIONAL",
        "Your professional account is already approved.",
      );
    }

    if (
      email !== normalizeEmail(user.email) ||
      phone !== normalizeSyrianOrIntlPhone(user.phone)
    ) {
      throw new AuthError(
        409,
        "PROFESSIONAL_CONTACT_MISMATCH",
        "Use the email address and phone number linked to your account.",
      );
    }

    const now = new Date();

    // Never auto-approve or elevate privileges: status becomes pending_approval,
    // and existing verification flags remain truthful.
    await tx
      .update(users)
      .set({
        fullName,
        accountType: input.accountType,
        status: "pending_approval",
        updatedAt: now,
      })
      .where(eq(users.id, userId));

    const nextProfileInfo: Record<string, unknown> = {
      ...(profile?.profileInfo ?? {}),
      professionalApplication: {
        requestedAccountType: input.accountType,
        contactEmail: email,
        contactPhone: phone,
        additionalInfo,
        submittedAt: now.toISOString(),
      } satisfies StoredProfessionalApplication,
    };

    await tx
      .insert(userProfiles)
      .values({
        userId,
        city: city.en,
        address: detailedAddress,
        businessName,
        licenseNumber,
        profileInfo: nextProfileInfo,
      })
      .onConflictDoUpdate({
        target: userProfiles.userId,
        set: {
          city: city.en,
          address: detailedAddress,
          businessName,
          licenseNumber,
          profileInfo: nextProfileInfo,
          updatedAt: now,
        },
      });

    const [approval] = await tx
      .insert(accountApprovals)
      .values({
        userId,
        status: "pending",
        reviewNotes: null,
        reviewedBy: null,
        reviewedAt: null,
      })
      .onConflictDoUpdate({
        target: accountApprovals.userId,
        set: {
          status: "pending",
          reviewNotes: null,
          reviewedBy: null,
          reviewedAt: null,
          updatedAt: now,
        },
      })
      .returning({ id: accountApprovals.id });
    await createAccountNotification(tx, {
      userId,
      category: "account",
      type: "professional_application_submitted",
      titleAr: "حسابك المهني قيد المراجعة",
      titleEn: "Your professional account is under review",
      bodyAr: "تم استلام طلب اعتماد حسابك المهني.",
      bodyEn: "Your professional account application was received.",
      relatedEntityType: "account",
      relatedEntityId: userId,
      eventKey: `account:${approval.id}:submitted:${now.getTime()}`,
    });
  });

  broadcastNotificationsChanged([userId]);
  return getProfessionalApplication(userId);
}
