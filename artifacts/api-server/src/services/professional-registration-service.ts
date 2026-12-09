import { eq } from "drizzle-orm";
import {
  accountApprovals,
  db,
  userProfiles,
  users,
} from "@workspace/db";
import {
  SYRIAN_CITIES,
  type ProfessionalApplicationRequest,
  type ProfessionalApplicationResponse,
} from "@workspace/api-zod";
import { AuthError } from "../lib/auth/errors";
import { isValidContact, normalizeEmail, normalizePhone } from "../lib/auth/identity";
import { getCurrentUser } from "./auth-service";

type StoredProfessionalApplication = {
  requestedAccountType?: "merchant" | "pharmacist";
  contactEmail?: string;
  contactPhone?: string;
  additionalInfo?: string | null;
  submittedAt?: string;
};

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
  const [profile, approval] = await Promise.all([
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
  ]);

  const stored =
    profile?.profileInfo &&
    typeof profile.profileInfo === "object" &&
    "professionalApplication" in profile.profileInfo &&
    profile.profileInfo.professionalApplication &&
    typeof profile.profileInfo.professionalApplication === "object"
      ? (profile.profileInfo.professionalApplication as StoredProfessionalApplication)
      : null;

  const isProType =
    user.accountType === "merchant" || user.accountType === "pharmacist";

  if (!isProType || !approval) {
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
    },
    nextStep: determineNextStep(user.accountType, approval.status),
  };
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

    if (existingApproval?.status === "pending") {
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

    const [profile] = await tx
      .select()
      .from(userProfiles)
      .where(eq(userProfiles.userId, userId))
      .limit(1);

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

    await tx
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
      });
  });

  return getProfessionalApplication(userId);
}
