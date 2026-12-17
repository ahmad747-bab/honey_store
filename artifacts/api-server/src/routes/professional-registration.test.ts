import assert from "node:assert/strict";
import { randomBytes, randomInt } from "node:crypto";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import { and, eq, inArray } from "drizzle-orm";
import {
  accountApprovals,
  accountNotifications,
  authSessions,
  db,
  userProfiles,
  users,
} from "@workspace/db";
import app from "../app";
import {
  createOpaqueToken,
  hashPassword,
  hashSecret,
} from "../lib/auth/crypto";

const runId = randomBytes(6).toString("hex");
const server = app.listen(0, "127.0.0.1");
let apiUrl = "";

const createdUserIds: string[] = [];

async function createUserWithSession(
  role: "customer" | "admin" | "delivery_agent",
  suffix: string,
) {
  const passwordHash = await hashPassword("ProReg-Test-123!");
  const phone = `+9639${randomInt(10_000_000, 99_999_999)}`;
  const [user] = await db
    .insert(users)
    .values({
      fullName: `ProTest ${suffix}`,
      email: `hf-pro-${runId}-${suffix}@example.test`,
      phone,
      passwordHash,
      accountType: role,
      status: "active",
      emailVerified: true,
      phoneVerified: true,
    })
    .returning();
  createdUserIds.push(user.id);

  await db.insert(userProfiles).values({
    userId: user.id,
    city: "Damascus",
  });

  const token = createOpaqueToken();
  await db.insert(authSessions).values({
    userId: user.id,
    tokenHash: hashSecret(token),
    expiresAt: new Date(Date.now() + 60 * 60 * 1000),
  });
  return { user, token };
}

async function apiRequest(
  path: string,
  method = "GET",
  token?: string,
  body?: unknown,
): Promise<{ status: number; json: any }> {
  const res = await fetch(`${apiUrl}${path}`, {
    method,
    headers: {
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(body !== undefined ? { "content-type": "application/json" } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const json = res.status === 204 ? null : await res.json();
  return { status: res.status, json };
}

before(async () => {
  await once(server, "listening");
  apiUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
});

after(async () => {
  if (createdUserIds.length) {
    await db.delete(users).where(inArray(users.id, createdUserIds));
  }
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

test("professional registration validates input, blocks role elevation, persists merchant & pharmacist as pending_approval, and prevents duplicates", async () => {
  const merchantCandidate = await createUserWithSession("customer", "merchant");
  const pharmacistCandidate = await createUserWithSession("customer", "pharmacist");
  const adminAccount = await createUserWithSession("admin", "admin");
  const deliveryAccount = await createUserWithSession("delivery_agent", "agent");

  // 1. Unauthenticated requests rejected
  assert.equal((await apiRequest("/account/professional-application")).status, 401);
  assert.equal(
    (
      await apiRequest("/account/professional-application", "POST", undefined, {
        accountType: "merchant",
      })
    ).status,
    401,
  );

  // 2. Role escalation & forbidden fields rejected
  for (const maliciousPayload of [
    {
      accountType: "admin",
      fullName: "Bad Actor",
      email: "bad@example.test",
      phone: "0944123456",
      businessName: "Fake Admin",
      city: "damascus",
      detailedAddress: "Street 1",
    },
    {
      accountType: "delivery_agent",
      fullName: "Bad Actor",
      email: "bad@example.test",
      phone: "0944123456",
      businessName: "Fake Agent",
      city: "damascus",
      detailedAddress: "Street 1",
    },
    {
      accountType: "merchant",
      fullName: "Bad Actor",
      email: "bad@example.test",
      phone: "0944123456",
      businessName: "Store",
      city: "damascus",
      detailedAddress: "Street 1",
      approvalStatus: "approved",
    },
    {
      accountType: "merchant",
      fullName: "Bad Actor",
      email: "bad@example.test",
      phone: "0944123456",
      businessName: "Store",
      city: "damascus",
      detailedAddress: "Street 1",
      professionalAccess: true,
    },
  ]) {
    const res = await apiRequest(
      "/account/professional-application",
      "POST",
      merchantCandidate.token,
      maliciousPayload,
    );
    assert.equal(res.status, 400);
  }

  // 3. Invalid email, phone, and unsupported city rejected
  const badEmail = await apiRequest(
    "/account/professional-application",
    "POST",
    merchantCandidate.token,
    {
      accountType: "merchant",
      fullName: "Merchant One",
      email: "not-an-email",
      phone: "0944123456",
      businessName: "Al-Sham Honey Store",
      city: "damascus",
      detailedAddress: "Mazzeh, Main St 12",
    },
  );
  assert.equal(badEmail.status, 400);

  const badPhone = await apiRequest(
    "/account/professional-application",
    "POST",
    merchantCandidate.token,
    {
      accountType: "merchant",
      fullName: "Merchant One",
      email: "merchant@example.test",
      phone: "123",
      businessName: "Al-Sham Honey Store",
      city: "damascus",
      detailedAddress: "Mazzeh, Main St 12",
    },
  );
  assert.equal(badPhone.status, 400);

  const badCity = await apiRequest(
    "/account/professional-application",
    "POST",
    merchantCandidate.token,
    {
      accountType: "merchant",
      fullName: "Merchant One",
      email: "merchant@example.test",
      phone: "0944123456",
      businessName: "Al-Sham Honey Store",
      city: "Atlantis",
      detailedAddress: "Mazzeh, Main St 12",
    },
  );
  assert.equal(badCity.status, 400);

  const mismatchedContact = await apiRequest(
    "/account/professional-application",
    "POST",
    merchantCandidate.token,
    {
      accountType: "merchant",
      fullName: "Merchant One",
      email: "another-contact@example.test",
      phone: "+963944000000",
      businessName: "Al-Sham Honey Store",
      city: "damascus",
      detailedAddress: "Mazzeh, Main St 12",
    },
  );
  assert.equal(mismatchedContact.status, 409);
  assert.equal(mismatchedContact.json.code, "PROFESSIONAL_CONTACT_MISMATCH");

  // 4. Admin and delivery_agent accounts cannot be mutated via professional registration
  for (const privileged of [adminAccount, deliveryAccount]) {
    const res = await apiRequest(
      "/account/professional-application",
      "POST",
      privileged.token,
      {
        accountType: "merchant",
        fullName: "Privileged User",
        email: "priv@example.test",
        phone: "0944123456",
        businessName: "Test Co",
        city: "damascus",
        detailedAddress: "Mazzeh, Main St 12",
      },
    );
    assert.equal(res.status, 403);
    assert.equal(res.json.code, "ROLE_CHANGE_FORBIDDEN");
  }

  // 5. Successful Merchant submission persists as pending_approval and does NOT grant professionalAccess
  const merchantRes = await apiRequest(
    "/account/professional-application",
    "POST",
    merchantCandidate.token,
    {
      accountType: "merchant",
      fullName: "أحمد التاجر",
      email: merchantCandidate.user.email,
      phone: merchantCandidate.user.phone,
      businessName: "متجر الشام للعسل",
      city: "دمشق",
      detailedAddress: "المزة، شارع الفيلات، بناء 8",
      additionalInfo: "CR-2026-8841",
    },
  );
  assert.equal(merchantRes.status, 201);
  assert.equal(merchantRes.json.user.accountType, "merchant");
  assert.equal(merchantRes.json.user.status, "pending_approval");
  assert.equal(merchantRes.json.user.approvalStatus, "pending");
  assert.equal(merchantRes.json.user.professionalAccess, false);
  assert.equal(merchantRes.json.nextStep, "verification_status");
  assert.equal(merchantRes.json.application.businessName, "متجر الشام للعسل");
  assert.equal(merchantRes.json.application.city, "Damascus");
  const applicationNotifications = await db.select().from(accountNotifications).where(
    and(
      eq(accountNotifications.userId, merchantCandidate.user.id),
      eq(accountNotifications.type, "professional_application_submitted"),
    ),
  );
  assert.equal(applicationNotifications.length, 1);

  // Verify database persistence
  const [storedApproval] = await db
    .select()
    .from(accountApprovals)
    .where(eq(accountApprovals.userId, merchantCandidate.user.id));
  assert.equal(storedApproval.status, "pending");

  // 6. Duplicate submission prevented (409)
  const dupRes = await apiRequest(
    "/account/professional-application",
    "POST",
    merchantCandidate.token,
    {
      accountType: "pharmacist",
      fullName: "أحمد التاجر",
      email: "merchant-partner@example.test",
      phone: "0944555666",
      businessName: "صيدلية أخرى",
      city: "damascus",
      detailedAddress: "المزة، شارع 2",
    },
  );
  assert.equal(dupRes.status, 409);
  assert.equal(dupRes.json.code, "APPLICATION_ALREADY_PENDING");

  // 7. Successful Pharmacist submission routes to pharmacist_license_upload
  const pharmRes = await apiRequest(
    "/account/professional-application",
    "POST",
    pharmacistCandidate.token,
    {
      accountType: "pharmacist",
      fullName: "د. سارة الصيدلانية",
      email: pharmacistCandidate.user.email,
      phone: pharmacistCandidate.user.phone,
      businessName: "صيدلية الشفاء",
      city: "aleppo",
      detailedAddress: "الشهباء، الشارع الرئيسي، بناء 4",
      additionalInfo: "PH-LIC-4092",
    },
  );
  assert.equal(pharmRes.status, 201);
  assert.equal(pharmRes.json.user.accountType, "pharmacist");
  assert.equal(pharmRes.json.user.status, "pending_approval");
  assert.equal(pharmRes.json.user.approvalStatus, "pending");
  assert.equal(pharmRes.json.user.professionalAccess, false);
  assert.equal(pharmRes.json.nextStep, "pharmacist_license_upload");
  assert.equal(pharmRes.json.application.city, "Aleppo");

  // 8. User isolation: pharmacist sees only their own application
  const getOwn = await apiRequest(
    "/account/professional-application",
    "GET",
    pharmacistCandidate.token,
  );
  assert.equal(getOwn.status, 200);
  assert.equal(getOwn.json.user.id, pharmacistCandidate.user.id);
  assert.equal(getOwn.json.application.businessName, "صيدلية الشفاء");
});
