import assert from "node:assert/strict";
import { randomBytes, randomInt } from "node:crypto";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import { and, eq, inArray } from "drizzle-orm";
import {
  accountApprovals,
  authSessions,
  db,
  productCategories,
  products,
  quotationRequestItems,
  quotationRequests,
  userProfiles,
  users,
} from "@workspace/db";
import app from "../app";
import { createOpaqueToken, hashSecret } from "../lib/auth/crypto";

const runId = randomBytes(6).toString("hex");
const server = app.listen(0, "127.0.0.1");
const createdUserIds: string[] = [];
const createdProductIds: string[] = [];
let categoryId = "";
let baseUrl = "";
let merchant: { userId: string; token: string };
let secondMerchant: { userId: string; token: string };
let pharmacist: { userId: string; token: string };
let customer: { userId: string; token: string };
let pendingMerchant: { userId: string; token: string };
let admin: { userId: string; token: string };
let inactiveAdmin: { userId: string; token: string };
let eligibleProductId = "";
let testFixtureProductId = "";
let sampleProductId = "";
let eligibleProductSlug = "";

async function createAccount(
  role: "admin" | "customer" | "merchant" | "pharmacist",
  suffix: string,
  approval?: "pending" | "approved",
) {
  const [user] = await db
    .insert(users)
    .values({
      fullName: `Quotation ${suffix}`,
      email: `hf-quotation-${runId}-${suffix}@example.test`,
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
    address: "Quotation test address",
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

async function request(
  path: string,
  options: {
    token?: string;
    method?: string;
    body?: unknown;
  } = {},
) {
  return fetch(`${baseUrl}${path}`, {
    method: options.method ?? "GET",
    headers: {
      ...(options.token ? { authorization: `Bearer ${options.token}` } : {}),
      ...(options.body === undefined ? {} : { "content-type": "application/json" }),
    },
    ...(options.body === undefined
      ? {}
      : { body: JSON.stringify(options.body) }),
  });
}

async function json<T>(response: Response) {
  return (await response.json()) as T;
}

async function createProduct(slug: string, isSample = false) {
  const [product] = await db
    .insert(products)
    .values({
      slug,
      categoryId,
      nameAr: "عسل اختبار عرض السعر",
      nameEn: "Quotation test honey",
      descriptionAr: "منتج اختبار مؤقت",
      descriptionEn: "Temporary test product",
      isSample,
      weight: 500,
      weightUnit: "g",
      availability: "available",
      status: "published",
    })
    .returning();
  createdProductIds.push(product.id);
  return product;
}

const validPayload = (idempotencyKey: string) => ({
  items: [{ productId: eligibleProductId, quantity: 12 }],
  deliveryCityCode: "damascus",
  deliveryAddress: "شارع الاختبار، بناء 4",
  deliveryNotes: "الاتصال قبل الوصول",
  additionalRequirements: "توريد شهري",
  idempotencyKey,
});

before(async () => {
  await once(server, "listening");
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
  const [category] = await db
    .insert(productCategories)
    .values({
      slug: `quotation-test-${runId}`,
      nameAr: "اختبار عرض السعر",
      nameEn: "Quotation test",
      isActive: true,
    })
    .returning();
  categoryId = category.id;

  const eligibleProduct = await createProduct(`quotation-${runId}-honey`);
  eligibleProductId = eligibleProduct.id;
  eligibleProductSlug = eligibleProduct.slug;
  const testFixture = await createProduct(`hf-test-${runId}-hidden`);
  testFixtureProductId = testFixture.id;
  const sampleProduct = await createProduct(`quotation-${runId}-sample`, true);
  sampleProductId = sampleProduct.id;

  merchant = await createAccount("merchant", "merchant", "approved");
  secondMerchant = await createAccount("merchant", "merchant-2", "approved");
  pharmacist = await createAccount("pharmacist", "pharmacist", "approved");
  customer = await createAccount("customer", "customer");
  pendingMerchant = await createAccount("merchant", "pending", "pending");
  admin = await createAccount("admin", "admin");
  inactiveAdmin = await createAccount("admin", "inactive-admin");
  await db
    .update(users)
    .set({ status: "pending_verification" })
    .where(eq(users.id, inactiveAdmin.userId));
});

after(async () => {
  if (createdUserIds.length > 0) {
    await db.delete(users).where(inArray(users.id, createdUserIds));
  }
  if (createdProductIds.length > 0) {
    await db.delete(products).where(inArray(products.id, createdProductIds));
  }
  if (categoryId) {
    await db.delete(productCategories).where(eq(productCategories.id, categoryId));
  }
  await new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
});

test("only approved merchants and pharmacists can submit, and successful submissions persist", async () => {
  const guest = await request("/quotation-requests", {
    method: "POST",
    body: validPayload(`guest-${runId}-key`),
  });
  assert.equal(guest.status, 401);

  const customerResponse = await request("/quotation-requests", {
    token: customer.token,
    method: "POST",
    body: validPayload(`customer-${runId}-key`),
  });
  assert.equal(customerResponse.status, 403);

  const pendingResponse = await request("/quotation-requests", {
    token: pendingMerchant.token,
    method: "POST",
    body: validPayload(`pending-${runId}-key`),
  });
  assert.equal(pendingResponse.status, 403);

  const merchantResponse = await request("/quotation-requests", {
    token: merchant.token,
    method: "POST",
    body: validPayload(`merchant-${runId}-key`),
  });
  assert.equal(merchantResponse.status, 201);
  const merchantResult = await json<{
    quotationRequest: {
      id: string;
      referenceNumber: string;
      userId: string;
      professionalAccountType: string;
      deliveryCityCode: string;
      deliveryCityNameAr: string;
      deliveryAddress: string;
      status: string;
      selectedProductCount: number;
      totalQuantity: number;
      items: Array<{ productId: string; quantity: number }>;
    };
  }>(merchantResponse);
  const saved = merchantResult.quotationRequest;
  assert.match(saved.referenceNumber, /^HFQ-\d{8}-[A-F0-9]{10}$/);
  assert.equal(saved.userId, merchant.userId);
  assert.equal(saved.professionalAccountType, "merchant");
  assert.equal(saved.deliveryCityCode, "damascus");
  assert.equal(saved.deliveryCityNameAr, "دمشق");
  assert.equal(saved.deliveryAddress, "شارع الاختبار، بناء 4");
  assert.equal(saved.status, "pending_review");
  assert.equal(saved.selectedProductCount, 1);
  assert.equal(saved.totalQuantity, 12);
  assert.equal(saved.items[0]?.productId, eligibleProductId);
  assert.equal(saved.items[0]?.quantity, 12);

  const [storedRequest] = await db
    .select()
    .from(quotationRequests)
    .where(eq(quotationRequests.id, saved.id));
  assert.equal(storedRequest?.status, "pending_review");
  const storedItems = await db
    .select()
    .from(quotationRequestItems)
    .where(eq(quotationRequestItems.quotationRequestId, saved.id));
  assert.equal(storedItems.length, 1);
  assert.equal(storedItems[0]?.productId, eligibleProductId);
  assert.equal(storedItems[0]?.quantity, 12);

  const pharmacistResponse = await request("/quotation-requests", {
    token: pharmacist.token,
    method: "POST",
    body: {
      ...validPayload(`pharmacist-${runId}-key`),
      items: [{ productId: eligibleProductId, quantity: 1 }],
    },
  });
  assert.equal(pharmacistResponse.status, 201);
  const pharmacistResult = await json<{
    quotationRequest: { professionalAccountType: string };
  }>(pharmacistResponse);
  assert.equal(
    pharmacistResult.quotationRequest.professionalAccountType,
    "pharmacist",
  );
});

test("idempotency prevents duplicates and ownership prevents cross-account reads", async () => {
  const idempotencyKey = `retry-${runId}-stable`;
  const first = await request("/quotation-requests", {
    token: merchant.token,
    method: "POST",
    body: validPayload(idempotencyKey),
  });
  const second = await request("/quotation-requests", {
    token: merchant.token,
    method: "POST",
    body: validPayload(idempotencyKey),
  });
  assert.equal(first.status, 201);
  assert.equal(second.status, 201);
  const firstResult = await json<{ quotationRequest: { id: string } }>(first);
  const secondResult = await json<{ quotationRequest: { id: string } }>(second);
  assert.equal(firstResult.quotationRequest.id, secondResult.quotationRequest.id);

  const persisted = await db
    .select({ id: quotationRequests.id })
    .from(quotationRequests)
    .where(
      and(
        eq(quotationRequests.userId, merchant.userId),
        eq(quotationRequests.idempotencyKey, idempotencyKey),
      ),
    );
  assert.equal(persisted.length, 1);

  const otherUserResponse = await request(
    `/quotation-requests/${firstResult.quotationRequest.id}`,
    { token: secondMerchant.token },
  );
  assert.equal(otherUserResponse.status, 404);

  const ownerResponse = await request(
    `/quotation-requests/${firstResult.quotationRequest.id}`,
    { token: merchant.token },
  );
  assert.equal(ownerResponse.status, 200);
});

test("invalid quantities, duplicate products, invalid cities, and test products are rejected", async () => {
  const invalidQuantity = await request("/quotation-requests", {
    token: merchant.token,
    method: "POST",
    body: {
      ...validPayload(`bad-quantity-${runId}`),
      items: [{ productId: eligibleProductId, quantity: 100001 }],
    },
  });
  assert.equal(invalidQuantity.status, 400);

  const duplicateProducts = await request("/quotation-requests", {
    token: merchant.token,
    method: "POST",
    body: {
      ...validPayload(`duplicate-${runId}-key`),
      items: [
        { productId: eligibleProductId, quantity: 1 },
        { productId: eligibleProductId, quantity: 2 },
      ],
    },
  });
  assert.equal(duplicateProducts.status, 400);

  const invalidCity = await request("/quotation-requests", {
    token: merchant.token,
    method: "POST",
    body: {
      ...validPayload(`bad-city-${runId}`),
      deliveryCityCode: "riyadh",
    },
  });
  assert.equal(invalidCity.status, 400);

  for (const productId of [testFixtureProductId, sampleProductId]) {
    const rejectedProduct = await request("/quotation-requests", {
      token: merchant.token,
      method: "POST",
      body: {
        ...validPayload(`fixture-${runId}-${productId.slice(0, 6)}`),
        items: [{ productId, quantity: 1 }],
      },
    });
    assert.equal(rejectedProduct.status, 422);
  }
});

test("administrator review listing is role-protected and user lists remain private", async () => {
  const ownList = await request("/quotation-requests", { token: merchant.token });
  assert.equal(ownList.status, 200);
  const ownBody = await json<{
    quotationRequests: Array<{ userId: string }>;
  }>(ownList);
  assert.ok(ownBody.quotationRequests.length >= 1);
  assert.ok(ownBody.quotationRequests.every((item) => item.userId === merchant.userId));

  const adminList = await request("/admin/quotation-requests?status=pending_review", {
    token: admin.token,
  });
  assert.equal(adminList.status, 200);
  const adminBody = await json<{
    quotationRequests: Array<{
      id: string;
      userId: string;
      requester: { fullName: string; email: string };
    }>;
  }>(adminList);
  assert.ok(adminBody.quotationRequests.some((item) => item.userId === merchant.userId));
  assert.ok(
    adminBody.quotationRequests
      .filter((item) => item.userId === merchant.userId)
      .every((item) => item.requester.fullName && item.requester.email),
  );
  const knownRequest = adminBody.quotationRequests.find(
    (item) => item.userId === merchant.userId,
  );
  assert.ok(knownRequest);

  const forbiddenList = await request("/admin/quotation-requests", {
    token: merchant.token,
  });
  assert.equal(forbiddenList.status, 403);
  const inactiveAdminRead = await request(
    `/quotation-requests/${knownRequest.id}`,
    { token: inactiveAdmin.token },
  );
  assert.equal(inactiveAdminRead.status, 403);
  const inactiveAdminList = await request("/admin/quotation-requests", {
    token: inactiveAdmin.token,
  });
  assert.equal(inactiveAdminList.status, 403);

  const catalogSearch = await request(
    `/products?q=${encodeURIComponent(eligibleProductSlug)}&availability=available`,
  );
  assert.equal(catalogSearch.status, 200);
  const catalogBody = await json<{
    items: Array<{ id: string; isSample: boolean }>;
  }>(catalogSearch);
  assert.ok(catalogBody.items.some((item) => item.id === eligibleProductId));
});
