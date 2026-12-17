import assert from "node:assert/strict";
import { randomBytes, randomInt } from "node:crypto";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import { and, eq, inArray } from "drizzle-orm";
import { db, accountApprovals, accountNotifications, authSessions, professionalDocuments, userProfiles, users } from "@workspace/db";
import app from "../app";
import { createOpaqueToken, hashPassword, hashSecret } from "../lib/auth/crypto";

const runId = randomBytes(6).toString("hex");
const server = app.listen(0, "127.0.0.1");
let apiUrl = "";
const createdUserIds: string[] = [];

async function createAccount(
  role: "admin" | "customer" | "merchant" | "pharmacist",
  suffix: string,
) {
  const [user] = await db
    .insert(users)
    .values({
      fullName: `Review ${suffix}`,
      email: `hf-review-${runId}-${suffix}@example.test`,
      phone: `+9639${randomInt(10_000_000, 99_999_999)}`,
      passwordHash: await hashPassword("Review-Test-123!"),
      accountType: role,
      status: role === "merchant" || role === "pharmacist" ? "pending_approval" : "active",
      emailVerified: true,
      phoneVerified: true,
    })
    .returning();
  createdUserIds.push(user.id);

  await db.insert(userProfiles).values({
    userId: user.id,
    city: "Damascus",
    address: "Test Street 1",
    businessName: `Business ${suffix}`,
    profileInfo: {
      professionalApplication: {
        contactEmail: user.email,
        contactPhone: user.phone,
        additionalInfo: null,
        submittedAt: new Date().toISOString(),
      },
    },
  });

  const token = createOpaqueToken();
  await db.insert(authSessions).values({
    userId: user.id,
    tokenHash: hashSecret(token),
    expiresAt: new Date(Date.now() + 60 * 60 * 1000),
  });
  return { user, token };
}

async function createPendingPro(
  role: "merchant" | "pharmacist",
  suffix: string,
) {
  const account = await createAccount(role, suffix);
  const [approval] = await db
    .insert(accountApprovals)
    .values({ userId: account.user.id, status: "pending" })
    .returning();
  return { ...account, approval };
}

async function request(
  path: string,
  token: string | undefined,
  method = "GET",
  body?: unknown,
): Promise<{ status: number; json: any }> {
  const response = await fetch(`${apiUrl}${path}`, {
    method,
    headers: {
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(body !== undefined ? { "content-type": "application/json" } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  return {
    status: response.status,
    json: response.status === 204 ? null : await response.json(),
  };
}

before(async () => {
  await once(server, "listening");
  apiUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
});

after(async () => {
  if (createdUserIds.length) {
    await db.delete(users).where(
      // User FKs cascade to applications, documents, sessions, and review history.
      inArray(users.id, createdUserIds),
    );
  }
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

test("only admins can list and decide applications; review reasons and pharmacist license review are enforced", async () => {
  const admin = await createAccount("admin", "admin");
  const customer = await createAccount("customer", "customer");
  const merchant = await createPendingPro("merchant", "merchant");
  const pharmacist = await createPendingPro("pharmacist", "pharmacist");
  const incompleteMerchant = await createPendingPro("merchant", "incomplete");
  await db
    .update(userProfiles)
    .set({ businessName: null, address: null })
    .where(eq(userProfiles.userId, incompleteMerchant.user.id));

  // Admin list is restricted to real professional applications.
  const list = await request("/admin/professional-applications?status=pending", admin.token);
  assert.equal(list.status, 200);
  const listedUserIds = list.json.applications.map(
    (app: { userId: string }) => app.userId,
  );
  assert.ok(listedUserIds.includes(merchant.user.id));
  assert.ok(listedUserIds.includes(pharmacist.user.id));
  assert.equal(listedUserIds.includes(incompleteMerchant.user.id), false);
  const incompleteReview = await request(
    `/admin/professional-applications/${incompleteMerchant.user.id}/review`,
    admin.token,
    "POST",
    { decision: "rejected", reviewNotes: "Application details are missing." },
  );
  assert.equal(incompleteReview.status, 409);
  assert.equal(incompleteReview.json.code, "APPLICATION_DETAILS_INCOMPLETE");
  assert.equal(list.json.applications[0].emailVerified, true);
  assert.equal(list.json.applications[0].phoneVerified, true);

  assert.equal(
    (await request("/admin/professional-applications", customer.token)).status,
    403,
  );
  assert.equal(
    (
      await request(
        `/admin/professional-applications/${merchant.user.id}/review`,
        customer.token,
        "POST",
        { decision: "approved", reviewNotes: "Approved by applicant" },
      )
    ).status,
    403,
  );

  // Schema rejects missing / meaningless decision notes.
  assert.equal(
    (
      await request(
        `/admin/professional-applications/${merchant.user.id}/review`,
        admin.token,
        "POST",
        { decision: "rejected", reviewNotes: "no" },
      )
    ).status,
    400,
  );

  // Rejecting requires a meaningful reason and stores an immutable review entry.
  const rejected = await request(
    `/admin/professional-applications/${merchant.user.id}/review`,
    admin.token,
    "POST",
    { decision: "rejected", reviewNotes: "Please provide a valid commercial record." },
  );
  assert.equal(rejected.status, 200);
  assert.equal(rejected.json.application.approvalStatus, "rejected");
  assert.equal(rejected.json.application.reviewNotes, "Please provide a valid commercial record.");
  assert.equal(rejected.json.application.reviewHistory.length, 1);
  assert.equal(rejected.json.application.reviewHistory[0].decision, "rejected");
  assert.equal(rejected.json.user.status, "pending_approval");
  assert.equal(rejected.json.user.professionalAccess, false);
  const rejectedNotification = await db.select().from(accountNotifications).where(
    and(
      eq(accountNotifications.userId, merchant.user.id),
      eq(accountNotifications.type, "professional_application_rejected"),
    ),
  );
  assert.equal(rejectedNotification.length, 1);

  // A pharmacist account cannot be approved until an administrator approves the license document.
  const missingLicense = await request(
    `/admin/professional-applications/${pharmacist.user.id}/review`,
    admin.token,
    "POST",
    { decision: "approved", reviewNotes: "All details verified." },
  );
  assert.equal(missingLicense.status, 409);
  assert.equal(missingLicense.json.code, "LICENSE_NOT_APPROVED");

  await db.insert(professionalDocuments).values({
    userId: pharmacist.user.id,
    approvalId: pharmacist.approval.id,
    documentType: "pharmacist_license",
    storageProvider: "local_private",
    storageKey: `pharmacist-licenses/${pharmacist.user.id}/review-test.pdf`,
    originalFilename: "review-test.pdf",
    mimeType: "application/pdf",
    fileSizeBytes: 32,
    reviewStatus: "approved",
    reviewedBy: admin.user.id,
    reviewedAt: new Date(),
  });

  const approved = await request(
    `/admin/professional-applications/${pharmacist.user.id}/review`,
    admin.token,
    "POST",
    { decision: "approved", reviewNotes: "License and application verified." },
  );
  assert.equal(approved.status, 200);
  assert.equal(approved.json.application.approvalStatus, "approved");
  assert.equal(approved.json.user.status, "active");
  assert.equal(approved.json.user.professionalAccess, true);
  assert.equal(approved.json.application.reviewHistory.length, 1);
  const approvedNotification = await db.select().from(accountNotifications).where(
    and(
      eq(accountNotifications.userId, pharmacist.user.id),
      eq(accountNotifications.type, "professional_application_approved"),
    ),
  );
  assert.equal(approvedNotification.length, 1);

  // Repeating a decision cannot silently overwrite the review record.
  const duplicateReview = await request(
    `/admin/professional-applications/${pharmacist.user.id}/review`,
    admin.token,
    "POST",
    { decision: "rejected", reviewNotes: "Changed my mind." },
  );
  assert.equal(duplicateReview.status, 409);
});
