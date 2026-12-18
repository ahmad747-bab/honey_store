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
      contact: input.email,
      channel: "email",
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
      priceCurrency: "SYP",
      stockQuantity: 10,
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
      priceCurrency: "SYP",
      stockQuantity: 10,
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
      priceCurrency: "SYP",
      stockQuantity: 10,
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
      priceCurrency: "SYP",
      stockQuantity: 10,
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
    action: "added" | "increased";
  }>(firstAdd);
  assert.equal(firstResult.item.productId, productId);
  assert.equal(firstResult.item.quantity, 2);
  assert.equal(firstResult.itemCount, 2);
  assert.equal(firstResult.action, "added");

  const duplicateAdd = await request("/cart/items", {
    method: "POST",
    body: { productId, quantity: 3 },
    token: customerToken,
  });
  const duplicateResult = await readJson<{
    item: { quantity: number; professionalPrice?: unknown };
    itemCount: number;
    action: "added" | "increased";
  }>(duplicateAdd);
  assert.equal(duplicateAdd.status, 200);
  assert.equal(duplicateResult.item.quantity, 5);
  assert.equal(duplicateResult.itemCount, 5);
  assert.equal(duplicateResult.action, "increased");
  assert.equal("professionalPrice" in duplicateResult.item, false);

  const cart = await readJson<{
    items: Array<{
      productId: string;
      quantity: number;
      unitPriceSyp: string | null;
      lineTotalSyp: string | null;
      issueCodes: string[];
    }>;
    itemCount: number;
    currencyCode: string;
    subtotalSyp: string | null;
    deliveryFeeSyp: string | null;
    totalSyp: string | null;
    checkoutAvailable: boolean;
  }>(await request("/cart", { token: customerToken }));
  assert.equal(cart.items.length, 1);
  assert.equal(cart.items[0].productId, productId);
  assert.equal(cart.items[0].quantity, 5);
  assert.equal(cart.items[0].unitPriceSyp, "20.00");
  assert.equal(cart.items[0].lineTotalSyp, "100.00");
  assert.deepEqual(cart.items[0].issueCodes, []);
  assert.equal(cart.itemCount, 5);
  assert.equal(cart.currencyCode, "SYP");
  assert.equal(cart.subtotalSyp, "100.00");
  assert.equal(cart.deliveryFeeSyp, null);
  assert.equal(cart.totalSyp, null);
  assert.equal(cart.checkoutAvailable, false);

  const overStockAdd = await request("/cart/items", {
    method: "POST",
    body: { productId, quantity: 6 },
    token: customerToken,
  });
  assert.equal(overStockAdd.status, 409);

  const update = await request("/cart/items", {
    method: "PATCH",
    body: { productId, quantity: 4 },
    token: customerToken,
  });
  assert.equal(update.status, 200);
  assert.equal(
    (await readJson<{ item: { quantity: number } }>(update)).item.quantity,
    4,
  );
  await db
    .update(products)
    .set({ retailPrice: 21 })
    .where(eq(products.id, productId));
  const unconfirmedPriceChange = await request("/cart/items", {
    method: "PATCH",
    body: { productId, quantity: 5 },
    token: customerToken,
  });
  assert.equal(unconfirmedPriceChange.status, 409);
  assert.equal(
    (await readJson<{ code: string }>(unconfirmedPriceChange)).code,
    "PRICE_CHANGED",
  );
  const confirmedPriceChange = await request("/cart/items", {
    method: "PATCH",
    body: { productId, quantity: 5, acceptPriceChange: true },
    token: customerToken,
  });
  assert.equal(confirmedPriceChange.status, 200);
  assert.equal(
    (
      await readJson<{
        item: { unitPriceSyp: string | null; lineTotalSyp: string | null };
      }>(confirmedPriceChange)
    ).item.lineTotalSyp,
    "105.00",
  );
  await db
    .update(products)
    .set({ retailPrice: 20 })
    .where(eq(products.id, productId));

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
  assert.equal(sampleAdd.status, 200);
  await request(`/cart/items?productId=${sampleProductId}`, {
    method: "DELETE",
    token: customerToken,
  });

  const remove = await request(`/cart/items?productId=${productId}`, {
    method: "DELETE",
    token: customerToken,
  });
  assert.equal(remove.status, 204);
  const emptyCart = await readJson<{
    items: unknown[];
    itemCount: number;
    subtotalSyp: string | null;
    totalSyp: string | null;
  }>(
    await request("/cart", { token: customerToken }),
  );
  assert.deepEqual(emptyCart.items, []);
  assert.equal(emptyCart.itemCount, 0);
  assert.equal(emptyCart.subtotalSyp, null);
  assert.equal(emptyCart.totalSyp, null);

  const guestPreview = await request("/cart/preview", {
    method: "POST",
    body: {
      items: [
        { productId, quantity: 2, priceSnapshotSyp: "20.00" },
      ],
    },
  });
  assert.equal(guestPreview.status, 200);
  const guestCartPreview = await readJson<{
    items: Array<{ unitPriceSyp: string | null; issueCodes: string[] }>;
    subtotalSyp: string | null;
    totalSyp: string | null;
  }>(guestPreview);
  assert.equal(guestCartPreview.items[0].unitPriceSyp, "20.00");
  assert.deepEqual(guestCartPreview.items[0].issueCodes, []);
  assert.equal(guestCartPreview.subtotalSyp, "40.00");
  assert.equal(guestCartPreview.totalSyp, null);

  const mergeBody = {
    mergeId: `merge-${runId}`,
    items: [{ productId, quantity: 2, priceSnapshotSyp: "999.99" }],
  };
  const merged = await request("/cart/merge", {
    method: "POST",
    body: mergeBody,
    token: customerToken,
  });
  assert.equal(merged.status, 200);
  const mergedCart = await readJson<{
    items: Array<{ productId: string; quantity: number; unitPriceSyp: string | null }>;
  }>(merged);
  assert.equal(mergedCart.items[0].quantity, 2);
  assert.equal(mergedCart.items[0].unitPriceSyp, "20.00");
  const duplicateMerge = await request("/cart/merge", {
    method: "POST",
    body: mergeBody,
    token: customerToken,
  });
  assert.equal(duplicateMerge.status, 200);
  assert.equal(
    (await readJson<{ items: Array<{ quantity: number }> }>(duplicateMerge))
      .items[0].quantity,
    2,
  );

  const incompleteProducts = await db
    .insert(products)
    .values([
      {
        slug: `commerce-test-${runId}-unverified-currency`,
        categoryId,
        nameAr: `منتج عملة غير مؤكدة ${runId}`,
        nameEn: `Unverified currency ${runId}`,
        descriptionAr: "",
        descriptionEn: "",
        isSample: false,
        weight: 250,
        weightUnit: "g",
        retailPrice: 777,
        professionalPrice: null,
        priceCurrency: null,
        stockQuantity: 10,
        availability: "available",
        status: "published",
        featured: false,
        popular: false,
        sortOrder: 5,
      },
      {
        slug: `commerce-test-${runId}-unknown-stock`,
        categoryId,
        nameAr: `منتج مخزون غير معروف ${runId}`,
        nameEn: `Unknown stock ${runId}`,
        descriptionAr: "",
        descriptionEn: "",
        isSample: false,
        weight: 250,
        weightUnit: "g",
        retailPrice: 24,
        professionalPrice: null,
        priceCurrency: "SYP",
        stockQuantity: null,
        availability: "available",
        status: "published",
        featured: false,
        popular: false,
        sortOrder: 6,
      },
    ])
    .returning({ id: products.id });
  for (const [index, expectedIssue] of [
    [0, "PRICE_UNVERIFIED"],
    [1, "STOCK_UNKNOWN"],
  ] as const) {
    const invalidPriceAdd = await request("/cart/items", {
      method: "POST",
      body: { productId: incompleteProducts[index].id, quantity: 1 },
      token: customerToken,
    });
    assert.equal(invalidPriceAdd.status, 200);
    const result = await readJson<{
      item: { unitPriceSyp: string | null; issueCodes: string[] };
    }>(invalidPriceAdd);
    assert.ok(result.item.issueCodes.includes(expectedIssue));
    if (index === 0) assert.equal(result.item.unitPriceSyp, null);
  }
  const incompleteCart = await readJson<{
    items: Array<{ isSample: boolean; unitPriceSyp: string | null }>;
    subtotalSyp: string | null;
    checkoutAvailable: boolean;
  }>(await request("/cart", { token: customerToken }));
  assert.equal(incompleteCart.items.some((item) => item.isSample), false);
  assert.equal(incompleteCart.subtotalSyp, null);
  assert.equal(incompleteCart.checkoutAvailable, false);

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
  await request(`/cart/items?productId=${noProfessionalPriceId}`, {
    method: "DELETE",
    token: merchantToken,
  });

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
  assert.equal(approvedProfessionalNoPrice.status, 200);
  const noProPriceResult = await readJson<{
    item: { unitPriceSyp: string | null; issueCodes: string[] };
  }>(approvedProfessionalNoPrice);
  assert.equal(noProPriceResult.item.unitPriceSyp, null);
  assert.ok(noProPriceResult.item.issueCodes.includes("PRICE_UNAVAILABLE"));
  const approvedProfessionalValidPrice = await request("/cart/items", {
    method: "POST",
    body: { productId, quantity: 1 },
    token: merchantToken,
  });
  assert.equal(approvedProfessionalValidPrice.status, 200);
  const approvedCartItem = await readJson<{
    item: {
      productId: string;
      quantity: number;
      unitPriceSyp: string | null;
      professionalPrice?: unknown;
    };
  }>(approvedProfessionalValidPrice);
  assert.equal(approvedCartItem.item.productId, productId);
  assert.equal(approvedCartItem.item.quantity, 1);
  assert.equal(approvedCartItem.item.unitPriceSyp, "12.00");
  assert.equal("professionalPrice" in approvedCartItem.item, false);
});
