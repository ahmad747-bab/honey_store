import assert from "node:assert/strict";
import { randomBytes, randomInt } from "node:crypto";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import { eq } from "drizzle-orm";
import {
  accountApprovals,
  cartItems,
  db,
  pool,
  productCategories,
  products,
  users,
  wishlistItems,
} from "@workspace/db";
import app from "../app";

const runId = randomBytes(5).toString("hex");
const testPrefix = `hf-commerce-${runId}`;
const testIp = `198.19.${Number.parseInt(runId.slice(0, 2), 16)}.${Number.parseInt(runId.slice(2, 4), 16)}`;
const server = app.listen(0);
let baseUrl = "";
let categoryId = "";
let customerId = "";
let customerToken = "";
let merchantId = "";
let merchantToken = "";
let productId = "";
let noProfessionalPriceId = "";
let sampleProductId = "";
let unavailableProductId = "";

async function request(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    token?: string;
  } = {},
) {
  return fetch(`${baseUrl}${path}`, {
    method: options.method ?? "GET",
    headers: {
      "x-forwarded-for": testIp,
      ...(options.body === undefined
        ? {}
        : { "content-type": "application/json" }),
      ...(options.token
        ? { authorization: `Bearer ${options.token}` }
        : {}),
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
}

async function readJson<T>(response: Response): Promise<T> {
  return (await response.json()) as T;
}

async function registerSession(
  suffix: string,
  accountType: "customer" | "merchant",
) {
  const input = {
    fullName: `HoneyFlow Commerce ${suffix}`,
    email: `${testPrefix}-${suffix}@example.test`,
    phone: `+9665${randomInt(10_000_000, 100_000_000)}`,
    password: "HoneyFlow-Test-Password-123",
    city: "Riyadh",
    accountType,
    acceptedTerms: true,
  };
  const registeredResponse = await request("/auth/register", {
    method: "POST",
    body: input,
  });
  assert.equal(registeredResponse.status, 201);
  const registered = await readJson<{
    user: { id: string };
    verification: { developmentCode?: string };
  }>(registeredResponse);
  assert.match(registered.verification.developmentCode ?? "", /^\d{4}$/);

  const verifiedResponse = await request("/auth/verification/verify", {
    method: "POST",
    body: {
      contact: input.phone,
      channel: "phone",
      purpose: "registration",
      code: registered.verification.developmentCode,
    },
  });
  assert.equal(verifiedResponse.status, 200);
  const verified = await readJson<{
    session: { accessToken: string };
  }>(verifiedResponse);
  return { userId: registered.user.id, token: verified.session.accessToken };
}

before(async () => {
  await once(server, "listening");
  const address = server.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${address.port}/api`;

  const [category] = await db
    .insert(productCategories)
    .values({
      slug: `commerce-test-${runId}`,
      nameAr: `تصنيف اختبار ${runId}`,
      nameEn: `Commerce test ${runId}`,
      isActive: true,
      sortOrder: 900,
    })
    .returning({ id: productCategories.id });
  categoryId = category.id;

  const [product] = await db
    .insert(products)
    .values({
      slug: `commerce-test-${runId}-professional`,
      categoryId,
      nameAr: `منتج اختبار مهني ${runId}`,
      nameEn: `Professional test ${runId}`,
      descriptionAr: "",
      descriptionEn: "",
      isSample: false,
      weight: 250,
      weightUnit: "g",
      originAr: null,
      originEn: null,
      retailPrice: 20,
      professionalPrice: 12,
      availability: "available",
      status: "published",
      featured: false,
      popular: false,
      sortOrder: 1,
    })
    .returning({ id: products.id });
  productId = product.id;

  const [noProfessionalPrice] = await db
    .insert(products)
    .values({
      slug: `commerce-test-${runId}-no-professional-price`,
      categoryId,
      nameAr: `منتج سعر اختبار ${runId}`,
      nameEn: `Missing pro price ${runId}`,
      descriptionAr: "",
      descriptionEn: "",
      isSample: false,
      weight: 250,
      weightUnit: "g",
      originAr: null,
      originEn: null,
      retailPrice: 20,
      professionalPrice: null,
      availability: "available",
      status: "published",
      featured: false,
      popular: false,
      sortOrder: 2,
    })
    .returning({ id: products.id });
  noProfessionalPriceId = noProfessionalPrice.id;

  const [sample] = await db
    .insert(products)
    .values({
      slug: `commerce-test-${runId}-sample`,
      categoryId,
      nameAr: `منتج عينة ${runId}`,
      nameEn: `Sample product ${runId}`,
      descriptionAr: "",
      descriptionEn: "",
      isSample: true,
      weight: 250,
      weightUnit: "g",
      originAr: null,
      originEn: null,
      retailPrice: 30,
      professionalPrice: 18,
      availability: "available",
      status: "published",
      featured: false,
      popular: false,
      sortOrder: 3,
    })
    .returning({ id: products.id });
  sampleProductId = sample.id;

  const [unavailable] = await db
    .insert(products)
    .values({
      slug: `commerce-test-${runId}-unavailable`,
      categoryId,
      nameAr: `منتج غير متاح ${runId}`,
      nameEn: `Unavailable test ${runId}`,
      descriptionAr: "",
      descriptionEn: "",
      isSample: false,
      weight: 250,
      weightUnit: "g",
      originAr: null,
      originEn: null,
      retailPrice: 20,
      professionalPrice: 12,
      availability: "unavailable",
      status: "published",
      featured: false,
      popular: false,
      sortOrder: 4,
    })
    .returning({ id: products.id });
  unavailableProductId = unavailable.id;

  const customer = await registerSession("customer", "customer");
  customerId = customer.userId;
  customerToken = customer.token;
  const merchant = await registerSession("merchant", "merchant");
  merchantId = merchant.userId;
  merchantToken = merchant.token;
});

after(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
  await db.delete(cartItems).where(eq(cartItems.productId, productId));
  await db
    .delete(wishlistItems)
    .where(eq(wishlistItems.productId, productId));
  if (categoryId) {
    await db.delete(products).where(eq(products.categoryId, categoryId));
    await db
      .delete(productCategories)
      .where(eq(productCategories.id, categoryId));
  }
  if (customerId) await db.delete(users).where(eq(users.id, customerId));
  if (merchantId) await db.delete(users).where(eq(users.id, merchantId));
  await pool.end();
});

test("cart and wishlist persist with authenticated access", async () => {
  const guestCart = await request("/cart");
  assert.equal(guestCart.status, 401);
  const guestWishlist = await request("/wishlist");
  assert.equal(guestWishlist.status, 401);

  const invalidQuantity = await request("/cart/items", {
    method: "POST",
    body: { productId, quantity: 0 },
    token: customerToken,
  });
  assert.equal(invalidQuantity.status, 400);

  const firstAdd = await request("/cart/items", {
    method: "POST",
    body: { productId, quantity: 2 },
    token: customerToken,
  });
  assert.equal(firstAdd.status, 200);
  const firstResult = await readJson<{
    item: { productId: string; quantity: number };
    itemCount: number;
  }>(firstAdd);
  assert.equal(firstResult.item.productId, productId);
  assert.equal(firstResult.item.quantity, 2);
  assert.equal(firstResult.itemCount, 2);

  const duplicateAdd = await request("/cart/items", {
    method: "POST",
    body: { productId, quantity: 3 },
    token: customerToken,
  });
  const duplicateResult = await readJson<{
    item: { quantity: number; professionalPrice?: unknown };
    itemCount: number;
  }>(duplicateAdd);
  assert.equal(duplicateAdd.status, 200);
  assert.equal(duplicateResult.item.quantity, 5);
  assert.equal(duplicateResult.itemCount, 5);
  assert.equal("professionalPrice" in duplicateResult.item, false);

  const cart = await readJson<{
    items: Array<{ productId: string; quantity: number }>;
    itemCount: number;
  }>(await request("/cart", { token: customerToken }));
  assert.deepEqual(cart.items, [
    {
      productId,
      slug: `commerce-test-${runId}-professional`,
      nameAr: `منتج اختبار مهني ${runId}`,
      nameEn: `Professional test ${runId}`,
      quantity: 5,
      availability: "available",
    },
  ]);
  assert.equal(cart.itemCount, 5);

  const unavailableAdd = await request("/cart/items", {
    method: "POST",
    body: { productId: unavailableProductId, quantity: 1 },
    token: customerToken,
  });
  assert.equal(unavailableAdd.status, 409);

  const sampleAdd = await request("/cart/items", {
    method: "POST",
    body: { productId: sampleProductId, quantity: 1 },
    token: customerToken,
  });
  assert.equal(sampleAdd.status, 409);

  const remove = await request(`/cart/items?productId=${productId}`, {
    method: "DELETE",
    token: customerToken,
  });
  assert.equal(remove.status, 204);
  const emptyCart = await readJson<{ items: unknown[]; itemCount: number }>(
    await request("/cart", { token: customerToken }),
  );
  assert.deepEqual(emptyCart.items, []);
  assert.equal(emptyCart.itemCount, 0);

  const wishlistFirst = await request("/wishlist/items", {
    method: "POST",
    body: { productId },
    token: customerToken,
  });
  assert.equal(wishlistFirst.status, 200);
  const wishlistDuplicate = await request("/wishlist/items", {
    method: "POST",
    body: { productId },
    token: customerToken,
  });
  assert.equal(wishlistDuplicate.status, 200);
  const wishlist = await readJson<{ productIds: string[] }>(
    await request("/wishlist", { token: customerToken }),
  );
  assert.deepEqual(wishlist.productIds, [productId]);

  const removeFavorite = await request(`/wishlist/items?productId=${productId}`, {
    method: "DELETE",
    token: customerToken,
  });
  assert.equal(removeFavorite.status, 204);
  const emptyWishlist = await readJson<{ productIds: string[] }>(
    await request("/wishlist", { token: customerToken }),
  );
  assert.deepEqual(emptyWishlist.productIds, []);

  const pendingProfessionalNoPrice = await request("/cart/items", {
    method: "POST",
    body: { productId: noProfessionalPriceId, quantity: 1 },
    token: merchantToken,
  });
  assert.equal(pendingProfessionalNoPrice.status, 200);

  await db
    .update(users)
    .set({ status: "active" })
    .where(eq(users.id, merchantId));
  await db
    .update(accountApprovals)
    .set({ status: "approved", reviewedAt: new Date() })
    .where(eq(accountApprovals.userId, merchantId));
  const approvedProfessionalNoPrice = await request("/cart/items", {
    method: "POST",
    body: { productId: noProfessionalPriceId, quantity: 1 },
    token: merchantToken,
  });
  assert.equal(approvedProfessionalNoPrice.status, 409);
  const approvedProfessionalValidPrice = await request("/cart/items", {
    method: "POST",
    body: { productId, quantity: 1 },
    token: merchantToken,
  });
  assert.equal(approvedProfessionalValidPrice.status, 200);
  const approvedCartItem = await readJson<{
    item: { productId: string; quantity: number; professionalPrice?: unknown };
  }>(approvedProfessionalValidPrice);
  assert.equal(approvedCartItem.item.productId, productId);
  assert.equal(approvedCartItem.item.quantity, 1);
  assert.equal("professionalPrice" in approvedCartItem.item, false);
});
