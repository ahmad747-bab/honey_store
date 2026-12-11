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
  productCategories,
  products,
  quotationRequests,
  userProfiles,
  users,
} from "@workspace/db";
import app from "../app";
import { createOpaqueToken, hashSecret } from "../lib/auth/crypto";
import { runQuotationNotificationSweep } from "../services/quotation-notification-scheduler";

const runId = randomBytes(6).toString("hex");
const server = app.listen(0, "127.0.0.1");
const createdUserIds: string[] = [];
const createdProductIds: string[] = [];
let categoryId = "";
let productId = "";
let baseUrl = "";
let merchant: { userId: string; token: string };
let otherMerchant: { userId: string; token: string };
let customer: { userId: string; token: string };
let pendingMerchant: { userId: string; token: string };
let admin: { userId: string; token: string };

async function createAccount(
  role: "admin" | "customer" | "merchant" | "pharmacist",
  suffix: string,
  approval?: "pending" | "approved",
) {
  const [user] = await db
    .insert(users)
    .values({
      fullName: `QuoteDetail ${suffix}`,
      email: `hf-qdetail-${runId}-${suffix}@example.test`,
      phone: `+9639${randomInt(10_000_000, 99_999_999)}`,
      passwordHash: "test-only-hash-not-used-for-auth",
      accountType: role,
      status:
        role === "merchant" || role === "pharmacist"
          ? approval === "approved"
            ? "active"
            : "pending_approval"
          : "active",
      emailVerified: true,
      phoneVerified: true,
    })
    .returning();
  createdUserIds.push(user.id);

  await db.insert(userProfiles).values({
    userId: user.id,
    city: "damascus",
    address: "Quotation detail test address",
  });
  if (role === "merchant" || role === "pharmacist") {
    await db.insert(accountApprovals).values({
      userId: user.id,
      status: approval ?? "pending",
    });
  }

  const token = createOpaqueToken();
  await db.insert(authSessions).values({
    userId: user.id,
    tokenHash: hashSecret(token),
    expiresAt: new Date(Date.now() + 60 * 60 * 1000),
  });
  return { userId: user.id, token };
}

async function req(
  path: string,
  options: { token?: string; method?: string; body?: unknown } = {},
) {
  return fetch(`${baseUrl}${path}`, {
    method: options.method ?? "GET",
    headers: {
      ...(options.token ? { authorization: `Bearer ${options.token}` } : {}),
      ...(options.body === undefined ? {} : { "content-type": "application/json" }),
    },
    ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
  });
}

async function createRequestFor(actor: { token: string }, qty = 12) {
  const res = await req("/quotation-requests", {
    method: "POST",
    token: actor.token,
    body: {
      items: [{ productId, quantity: qty }],
      deliveryCityCode: "damascus",
      deliveryAddress: "Al-Halbouni St, Warehouse 4",
      deliveryNotes: "Morning delivery",
      additionalRequirements: "Refrigerated transport",
    },
  });
  assert.equal(res.status, 201);
  const data = (await res.json()) as {
    quotationRequest: { id: string; referenceNumber: string };
  };
  return data.quotationRequest;
}

async function prepareQuote(
  quotationId: string,
  expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
) {
  const res = await req(`/admin/quotations/${quotationId}/prepare`, {
    method: "POST",
    token: admin.token,
    body: {
      items: [
        {
          productId,
          approvedQuantity: 12,
          unitPriceSyp: "420000.00",
        },
      ],
      discountSyp: "40000.00",
      deliveryFeeSyp: "50000.00",
      expiresAt,
      adminNotes: "الكميات متوفرة في مستودع دمشق والتسليم خلال يومي عمل.",
    },
  });
  assert.equal(res.status, 200);
  return (await res.json()) as {
    quotation: {
      id: string;
      quotationStatus: string;
      financialSummary: {
        currencyCode: string;
        isPriced: boolean;
        subtotalSyp: string | null;
        discountSyp: string | null;
        deliveryFeeSyp: string | null;
        totalSyp: string | null;
      };
    };
  };
}

before(async () => {
  await once(server, "listening");
  const address = server.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${address.port}/api`;

  const [category] = await db
    .insert(productCategories)
    .values({
      slug: `qdetail-cat-${runId}`,
      nameAr: "تصنيف اختبار التفاصيل",
      nameEn: "Quotation detail test category",
      isActive: true,
      sortOrder: 999,
    })
    .returning();
  categoryId = category.id;

  const [product] = await db
    .insert(products)
    .values({
      slug: `qdetail-honey-${runId}`,
      categoryId,
      nameAr: "عسل سدر جبلي اختبار",
      nameEn: "Test Mountain Sidr Honey",
      descriptionAr: "وصف اختبار",
      descriptionEn: "Test description",
      isSample: false,
      weight: 1000,
      weightUnit: "g",
      status: "published",
      availability: "available",
      featured: false,
      sortOrder: 999,
    })
    .returning();
  productId = product.id;
  createdProductIds.push(product.id);

  merchant = await createAccount("merchant", "m1", "approved");
  otherMerchant = await createAccount("merchant", "m2", "approved");
  customer = await createAccount("customer", "cust");
  pendingMerchant = await createAccount("merchant", "pend", "pending");
  admin = await createAccount("admin", "admin");
});

after(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
  if (createdUserIds.length > 0) {
    await db
      .delete(quotationRequests)
      .where(inArray(quotationRequests.userId, createdUserIds));
    await db.delete(users).where(inArray(users.id, createdUserIds));
  }
  if (createdProductIds.length > 0) {
    await db.delete(products).where(inArray(products.id, createdProductIds));
  }
  if (categoryId) {
    await db
      .delete(productCategories)
      .where(eq(productCategories.id, categoryId));
  }
});

test("enforces auth, role, ownership, pending-review lock, and server financial totals", async () => {
  const created = await createRequestFor(merchant);
  const requestNotification = await db.select().from(accountNotifications).where(and(
    eq(accountNotifications.userId, merchant.userId),
    eq(accountNotifications.relatedEntityId, created.id),
    eq(accountNotifications.type, "quotation_request_received"),
  ));
  assert.equal(requestNotification.length, 1);
  assert.equal(requestNotification[0]?.category, "offers");

  // Guest denied
  assert.equal((await req(`/quotations/${created.id}`)).status, 401);
  // Customer & pending merchant denied
  assert.equal(
    (await req(`/quotations/${created.id}`, { token: customer.token })).status,
    403,
  );
  assert.equal(
    (await req(`/quotations/${created.id}`, { token: pendingMerchant.token }))
      .status,
    403,
  );
  // Other approved merchant cannot read or act on someone else's quotation
  assert.equal(
    (await req(`/quotations/${created.id}`, { token: otherMerchant.token }))
      .status,
    404,
  );
  assert.equal(
    (
      await req(`/quotations/${created.id}/accept`, {
        method: "POST",
        token: otherMerchant.token,
      })
    ).status,
    404,
  );

  // Owner sees PENDING_REVIEW without invented prices and cannot accept yet
  const pendingRes = await req(`/quotations/${created.id}`, {
    token: merchant.token,
  });
  assert.equal(pendingRes.status, 200);
  const pendingData = (await pendingRes.json()) as {
    quotation: {
      quotationStatus: string;
      financialSummary: { isPriced: boolean; totalSyp: string | null };
    };
  };
  assert.equal(pendingData.quotation.quotationStatus, "PENDING_REVIEW");
  assert.equal(pendingData.quotation.financialSummary.isPriced, false);
  assert.equal(pendingData.quotation.financialSummary.totalSyp, null);

  const prematureAccept = await req(`/quotations/${created.id}/accept`, {
    method: "POST",
    token: merchant.token,
  });
  assert.equal(prematureAccept.status, 409);

  // Non-admin cannot prepare quotation
  const nonAdminPrepare = await req(`/admin/quotations/${created.id}/prepare`, {
    method: "POST",
    token: merchant.token,
    body: {
      items: [{ productId, approvedQuantity: 12, unitPriceSyp: "1000.00" }],
      expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
    },
  });
  assert.equal(nonAdminPrepare.status, 403);

  // Admin prepares quotation; verify exact server-side SYP arithmetic
  // 12 * 420000 = 5,040,000; - 40,000 + 50,000 = 5,050,000.00 SYP
  const prepared = await prepareQuote(created.id);
  assert.equal(prepared.quotation.quotationStatus, "READY_FOR_CUSTOMER");
  assert.equal(prepared.quotation.financialSummary.currencyCode, "SYP");
  assert.equal(prepared.quotation.financialSummary.isPriced, true);
  assert.equal(prepared.quotation.financialSummary.subtotalSyp, "5040000.00");
  assert.equal(prepared.quotation.financialSummary.discountSyp, "40000.00");
  assert.equal(prepared.quotation.financialSummary.deliveryFeeSyp, "50000.00");
  assert.equal(prepared.quotation.financialSummary.totalSyp, "5050000.00");
  const readyNotification = await db.select().from(accountNotifications).where(and(
    eq(accountNotifications.userId, merchant.userId),
    eq(accountNotifications.relatedEntityId, created.id),
    eq(accountNotifications.type, "quotation_ready"),
  ));
  assert.equal(readyNotification.length, 1);

  // Accept succeeds once, blocks duplicate accept, and blocks subsequent reject
  const acceptRes = await req(`/quotations/${created.id}/accept`, {
    method: "POST",
    token: merchant.token,
  });
  assert.equal(acceptRes.status, 200);
  const accepted = (await acceptRes.json()) as {
    quotation: { quotationStatus: string; acceptedAt: string | null };
  };
  assert.equal(accepted.quotation.quotationStatus, "ACCEPTED");
  assert.ok(accepted.quotation.acceptedAt);
  const acceptedNotification = await db.select().from(accountNotifications).where(and(
    eq(accountNotifications.userId, merchant.userId),
    eq(accountNotifications.relatedEntityId, created.id),
    eq(accountNotifications.type, "quotation_accepted"),
  ));
  assert.equal(acceptedNotification.length, 1);

  const duplicateAccept = await req(`/quotations/${created.id}/accept`, {
    method: "POST",
    token: merchant.token,
  });
  assert.equal(duplicateAccept.status, 409);

  const rejectAfterAccept = await req(`/quotations/${created.id}/reject`, {
    method: "POST",
    token: merchant.token,
    body: { reason: "Changed mind" },
  });
  assert.equal(rejectAfterAccept.status, 409);
});

test("supports modification requests preserving original prices and history", async () => {
  const created = await createRequestFor(merchant);
  await prepareQuote(created.id);

  // Short message rejected
  const invalidMod = await req(
    `/quotations/${created.id}/request-modification`,
    {
      method: "POST",
      token: merchant.token,
      body: { message: "hi" },
    },
  );
  assert.equal(invalidMod.status, 400);

  // Valid modification request transitions to REVISION_REQUESTED and preserves original pricing
  const modRes = await req(`/quotations/${created.id}/request-modification`, {
    method: "POST",
    token: merchant.token,
    body: { message: "نرجو زيادة الكمية إلى 20 عبوة مع خصم إضافي." },
  });
  assert.equal(modRes.status, 200);
  const modData = (await modRes.json()) as {
    quotation: {
      quotationStatus: string;
      financialSummary: { totalSyp: string | null };
      modificationRequests: Array<{ message: string; previousStatus: string }>;
      statusHistory: Array<{ toStatus: string }>;
    };
  };
  assert.equal(modData.quotation.quotationStatus, "REVISION_REQUESTED");
  assert.equal(modData.quotation.financialSummary.totalSyp, "5050000.00");
  assert.equal(modData.quotation.modificationRequests.length, 1);
  assert.equal(
    modData.quotation.modificationRequests[0].previousStatus,
    "READY_FOR_CUSTOMER",
  );
  const modificationNotification = await db.select().from(accountNotifications).where(and(
    eq(accountNotifications.userId, merchant.userId),
    eq(accountNotifications.relatedEntityId, created.id),
    eq(accountNotifications.type, "quotation_modification_received"),
  ));
  assert.equal(modificationNotification.length, 1);

  // History endpoint returns full audit trail
  const histRes = await req(`/quotations/${created.id}/history`, {
    token: merchant.token,
  });
  assert.equal(histRes.status, 200);
  const histData = (await histRes.json()) as {
    currentStatus: string;
    statusHistory: Array<{ toStatus: string }>;
    modificationRequests: Array<{ message: string }>;
  };
  assert.equal(histData.currentStatus, "REVISION_REQUESTED");
  assert.deepEqual(
    histData.statusHistory.map((h) => h.toStatus),
    ["PENDING_REVIEW", "READY_FOR_CUSTOMER", "REVISION_REQUESTED"],
  );
  assert.equal(histData.modificationRequests.length, 1);
});

test("supports rejection with reason and blocks actions on expired quotations", async () => {
  // Reject flow
  const toReject = await createRequestFor(merchant);
  await prepareQuote(toReject.id);
  const rejRes = await req(`/quotations/${toReject.id}/reject`, {
    method: "POST",
    token: merchant.token,
    body: { reason: "السعر أعلى من الميزانية المحددة." },
  });
  assert.equal(rejRes.status, 200);
  const rejData = (await rejRes.json()) as {
    quotation: {
      quotationStatus: string;
      rejectedAt: string | null;
      rejectionReason: string | null;
    };
  };
  assert.equal(rejData.quotation.quotationStatus, "REJECTED");
  assert.ok(rejData.quotation.rejectedAt);
  assert.equal(
    rejData.quotation.rejectionReason,
    "السعر أعلى من الميزانية المحددة.",
  );
  const rejectedNotification = await db.select().from(accountNotifications).where(and(
    eq(accountNotifications.userId, merchant.userId),
    eq(accountNotifications.relatedEntityId, toReject.id),
    eq(accountNotifications.type, "quotation_rejected"),
  ));
  assert.equal(rejectedNotification.length, 1);

  // Cannot accept or re-reject a rejected quotation
  assert.equal(
    (
      await req(`/quotations/${toReject.id}/accept`, {
        method: "POST",
        token: merchant.token,
      })
    ).status,
    409,
  );
  assert.equal(
    (
      await req(`/quotations/${toReject.id}/reject`, {
        method: "POST",
        token: merchant.token,
        body: {},
      })
    ).status,
    409,
  );

  // Expiration flow
  const toExpire = await createRequestFor(merchant);
  await prepareQuote(toExpire.id);
  const sweepNow = new Date();
  await db
    .update(quotationRequests)
    .set({ expiresAt: new Date(sweepNow.getTime() + 60 * 60 * 1000) })
    .where(eq(quotationRequests.id, toExpire.id));
  await runQuotationNotificationSweep(sweepNow, [toExpire.id]);
  const expiringNotification = await db.select().from(accountNotifications).where(and(
    eq(accountNotifications.userId, merchant.userId),
    eq(accountNotifications.relatedEntityId, toExpire.id),
    eq(accountNotifications.type, "quotation_expiring_soon"),
  ));
  assert.equal(expiringNotification.length, 1);
  // Set expiresAt in the past directly in DB to simulate elapsed time
  await db
    .update(quotationRequests)
    .set({ expiresAt: new Date(Date.now() - 60_000) })
    .where(eq(quotationRequests.id, toExpire.id));

  // Reading immediately reflects EXPIRED
  const readExpired = await req(`/quotations/${toExpire.id}`, {
    token: merchant.token,
  });
  assert.equal(readExpired.status, 200);
  const readExpiredData = (await readExpired.json()) as {
    quotation: { quotationStatus: string; isExpired: boolean };
  };
  assert.equal(readExpiredData.quotation.quotationStatus, "EXPIRED");
  assert.equal(readExpiredData.quotation.isExpired, true);

  // Accepting an expired quotation returns 409 QUOTATION_EXPIRED and persists EXPIRED
  const acceptExpired = await req(`/quotations/${toExpire.id}/accept`, {
    method: "POST",
    token: merchant.token,
  });
  assert.equal(acceptExpired.status, 409);
  const acceptErr = (await acceptExpired.json()) as { code: string };
  assert.equal(acceptErr.code, "QUOTATION_EXPIRED");

  const [persisted] = await db
    .select({ quotationStatus: quotationRequests.quotationStatus })
    .from(quotationRequests)
    .where(eq(quotationRequests.id, toExpire.id));
  assert.equal(persisted.quotationStatus, "EXPIRED");
  const expiredNotification = await db.select().from(accountNotifications).where(and(
    eq(accountNotifications.userId, merchant.userId),
    eq(accountNotifications.relatedEntityId, toExpire.id),
    eq(accountNotifications.type, "quotation_expired"),
  ));
  assert.equal(expiredNotification.length, 1);
});
