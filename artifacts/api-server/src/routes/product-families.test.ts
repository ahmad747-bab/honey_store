import assert from "node:assert/strict";
import { randomBytes, randomInt } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import { and, eq, inArray } from "drizzle-orm";
import {
  authSessions,
  db,
  pool,
  productCategories,
  productFamilies,
  productImages,
  products,
  users,
} from "@workspace/db";
import app from "../app";
import { createOpaqueToken, hashPassword, hashSecret } from "../lib/auth/crypto";

const runId = randomBytes(6).toString("hex");
const testPrefix = `hf-product-family-${runId}`;
const testIp = `198.19.${Number.parseInt(runId.slice(0, 2), 16)}.${Number.parseInt(runId.slice(2, 4), 16)}`;
const server = createServer(app);
const createdUserIds: string[] = [];
let baseUrl = "";
let categoryId = "";
let otherCategoryId = "";
let familyId = "";
let otherFamilyId = "";
let product250Id = "";
let product500Id = "";
let unassignedProductId = "";
let adminToken = "";
let customerToken = "";
let inactiveAdminToken = "";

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
      ...(options.body === undefined ? {} : { "content-type": "application/json" }),
      ...(options.token ? { authorization: `Bearer ${options.token}` } : {}),
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
}

async function createTestUser(
  role: "admin" | "customer",
  status: "active" | "suspended" = "active",
) {
  const suffix = randomBytes(4).toString("hex");
  const [user] = await db
    .insert(users)
    .values({
      fullName: `Family test ${role}`,
      email: `${testPrefix}-${role}-${suffix}@example.test`,
      phone: `+9639${randomInt(10_000_000, 99_999_999)}`,
      passwordHash: await hashPassword("Family-Test-Only-123!"),
      accountType: role,
      status,
      emailVerified: true,
      phoneVerified: true,
    })
    .returning({ id: users.id });
  createdUserIds.push(user.id);

  const token = createOpaqueToken();
  await db.insert(authSessions).values({
    userId: user.id,
    tokenHash: hashSecret(token),
    expiresAt: new Date(Date.now() + 60 * 60 * 1000),
  });
  return token;
}

before(async () => {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const { port } = server.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${port}/api`;

  const [category] = await db
    .insert(productCategories)
    .values({
      slug: `family-test-${runId}`,
      nameAr: `تصنيف عائلات ${runId}`,
      nameEn: `Family test category ${runId}`,
      isActive: true,
      sortOrder: 990,
    })
    .returning({ id: productCategories.id });
  categoryId = category.id;

  const [otherCategory] = await db
    .insert(productCategories)
    .values({
      slug: `family-test-other-${runId}`,
      nameAr: `تصنيف آخر ${runId}`,
      nameEn: `Other family category ${runId}`,
      isActive: true,
      sortOrder: 991,
    })
    .returning({ id: productCategories.id });
  otherCategoryId = otherCategory.id;

  const [product250, product500, unassigned] = await db
    .insert(products)
    .values([
      {
        slug: `family-test-${runId}-250g`,
        categoryId,
        nameAr: "عسل اختبار 250 غ",
        nameEn: "Test honey 250 g",
        descriptionAr: "",
        descriptionEn: "",
        weight: 250,
        weightUnit: "g",
        retailPrice: 101.25,
        professionalPrice: null,
        priceCurrency: "SYP",
        stockQuantity: 0,
        availability: "available",
        status: "published",
        isSample: false,
        featured: false,
        popular: false,
        sortOrder: 1,
      },
      {
        slug: `family-test-${runId}-500g`,
        categoryId,
        nameAr: "عسل اختبار 500 غ",
        nameEn: "Test honey 500 g",
        descriptionAr: "",
        descriptionEn: "",
        weight: 500,
        weightUnit: "g",
        retailPrice: 207.5,
        professionalPrice: 180,
        priceCurrency: "SYP",
        stockQuantity: 8,
        availability: "available",
        status: "published",
        isSample: false,
        featured: false,
        popular: false,
        sortOrder: 2,
      },
      {
        slug: `family-test-${runId}-unassigned`,
        categoryId,
        nameAr: "منتج مستقل",
        nameEn: "Independent product",
        descriptionAr: "",
        descriptionEn: "",
        weight: 100,
        weightUnit: "g",
        retailPrice: 33,
        professionalPrice: null,
        priceCurrency: "SYP",
        stockQuantity: 2,
        availability: "available",
        status: "published",
        isSample: false,
        featured: false,
        popular: false,
        sortOrder: 3,
      },
    ])
    .returning({ id: products.id });
  [product250Id, product500Id, unassignedProductId] = [
    product250.id,
    product500.id,
    unassigned.id,
  ];

  await db.insert(productImages).values([
    {
      productId: product250Id,
      imageRef: `https://images.example.test/${runId}-250.jpg`,
      altAr: "صورة عبوة اختبار 250 غ",
      altEn: "Test 250 g jar image",
      isPrimary: true,
    },
    {
      productId: product500Id,
      imageRef: `https://images.example.test/${runId}-500.jpg`,
      altAr: "صورة عبوة اختبار 500 غ",
      altEn: "Test 500 g jar image",
      isPrimary: true,
    },
  ]);

  adminToken = await createTestUser("admin");
  customerToken = await createTestUser("customer");
  inactiveAdminToken = await createTestUser("admin", "suspended");
});

after(async () => {
  if (server.listening) {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
  if (familyId || otherFamilyId) {
    await db.delete(products).where(
      inArray(products.id, [product250Id, product500Id, unassignedProductId]),
    );
    await db
      .delete(productFamilies)
      .where(inArray(productFamilies.id, [familyId, otherFamilyId].filter(Boolean)));
  } else if (product250Id) {
    await db.delete(products).where(
      inArray(products.id, [product250Id, product500Id, unassignedProductId]),
    );
  }
  if (categoryId || otherCategoryId) {
    await db
      .delete(productCategories)
      .where(inArray(productCategories.id, [categoryId, otherCategoryId]));
  }
  if (createdUserIds.length > 0) {
    await db
      .delete(authSessions)
      .where(inArray(authSessions.userId, createdUserIds));
    await db.delete(users).where(inArray(users.id, createdUserIds));
  }
  await pool.end();
});

test("product family APIs enforce active-admin access and keep variants independent", async () => {
  const noAuth = await request("/admin/product-families");
  assert.equal(noAuth.status, 401);

  const customerAccess = await request("/admin/product-families", {
    token: customerToken,
  });
  assert.equal(customerAccess.status, 403);

  const inactiveAdminAccess = await request("/admin/product-families", {
    token: inactiveAdminToken,
  });
  assert.equal(inactiveAdminAccess.status, 403);

  const deniedCreate = await request("/admin/product-families", {
    method: "POST",
    token: customerToken,
    body: {
      slug: `denied-${runId}`,
      categoryId,
      nameAr: "لا يجب إنشاؤها",
      nameEn: "Must not be created",
    },
  });
  assert.equal(deniedCreate.status, 403);

  const createdResponse = await request("/admin/product-families", {
    method: "POST",
    token: adminToken,
    body: {
      slug: `test-honey-${runId}`,
      categoryId,
      nameAr: "عائلة عسل اختبار",
      nameEn: "Test honey family",
    },
  });
  assert.equal(createdResponse.status, 201);
  const createdBody = (await createdResponse.json()) as {
    family: { id: string; slug: string; variants: unknown[] };
  };
  familyId = createdBody.family.id;
  assert.equal(createdBody.family.variants.length, 0);

  const otherFamilyResponse = await request("/admin/product-families", {
    method: "POST",
    token: adminToken,
    body: {
      slug: `other-family-${runId}`,
      categoryId: otherCategoryId,
      nameAr: "عائلة أخرى",
      nameEn: "Other family",
    },
  });
  assert.equal(otherFamilyResponse.status, 201);
  const otherFamilyBody = (await otherFamilyResponse.json()) as {
    family: { id: string };
  };
  otherFamilyId = otherFamilyBody.family.id;

  const mismatchedCategory = await request(
    `/admin/products/${product250Id}/family`,
    {
      method: "PUT",
      token: adminToken,
      body: {
        familyId: otherFamilyId,
        sourceSku: `SRC-${runId}-BAD`,
        sizeLabelAr: "250 غ",
        sizeLabelEn: "250 g",
      },
    },
  );
  assert.equal(mismatchedCategory.status, 409, "products cannot be linked across categories");

  const familyLink250 = await request(
    `/admin/products/${product250Id}/family`,
    {
      method: "PUT",
      token: adminToken,
      body: {
        familyId,
        sourceSku: `SRC-${runId}-250`,
        sizeLabelAr: "عبوة 250 غ",
        sizeLabelEn: "250 g jar",
      },
    },
  );
  assert.equal(familyLink250.status, 200);

  const familyLink500 = await request(
    `/admin/products/${product500Id}/family`,
    {
      method: "PUT",
      token: adminToken,
      body: {
        familyId,
        sourceSku: `SRC-${runId}-500`,
        sizeLabelAr: "عبوة 500 غ",
        sizeLabelEn: "500 g jar",
      },
    },
  );
  assert.equal(familyLink500.status, 200);

  const duplicateSku = await request(
    `/admin/products/${unassignedProductId}/family`,
    {
      method: "PUT",
      token: adminToken,
      body: {
        familyId,
        sourceSku: `SRC-${runId}-250`,
        sizeLabelAr: "حجم آخر",
        sizeLabelEn: "Another size",
      },
    },
  );
  assert.equal(duplicateSku.status, 409);

  const publicFamilyResponse = await request(
    `/product-families/test-honey-${runId}`,
  );
  assert.equal(publicFamilyResponse.status, 200);
  const publicFamily = (await publicFamilyResponse.json()) as {
    family: {
      variants: Array<{
        slug: string;
        family: { slug: string } | null;
        sizeLabelAr: string | null;
        sizeLabelEn: string | null;
        retailPrice: number | null;
        canPurchase: boolean;
        images: Array<{ imageRef: string }>;
        sourceSku?: string;
      }>;
    };
  };
  assert.equal(publicFamily.family.variants.length, 2);
  const variant250 = publicFamily.family.variants.find((item) =>
    item.slug.endsWith("-250g"),
  );
  const variant500 = publicFamily.family.variants.find((item) =>
    item.slug.endsWith("-500g"),
  );
  assert.ok(variant250);
  assert.ok(variant500);
  assert.equal(variant250.family?.slug, `test-honey-${runId}`);
  assert.equal(variant250.sizeLabelAr, "عبوة 250 غ");
  assert.equal(variant250.sizeLabelEn, "250 g jar");
  assert.equal(variant250.retailPrice, 101.25);
  assert.equal(variant250.canPurchase, false, "zero stock blocks this variant only");
  assert.equal(variant250.images[0]?.imageRef, `https://images.example.test/${runId}-250.jpg`);
  assert.equal(variant500.sizeLabelAr, "عبوة 500 غ");
  assert.equal(variant500.retailPrice, 207.5);
  assert.equal(variant500.canPurchase, true, "the stocked variant remains purchasable");
  assert.equal(variant500.images[0]?.imageRef, `https://images.example.test/${runId}-500.jpg`);
  assert.equal("sourceSku" in variant250, false, "source SKU is not exposed publicly");

  const productDetailResponse = await request(
    `/products/family-test-${runId}-250g`,
  );
  assert.equal(productDetailResponse.status, 200);
  const productDetail = (await productDetailResponse.json()) as {
    product: {
      family: { slug: string; nameAr: string } | null;
      sizeLabelAr: string | null;
      sizeLabelEn: string | null;
    };
  };
  assert.equal(productDetail.product.family?.slug, `test-honey-${runId}`);
  assert.equal(productDetail.product.family?.nameAr, "عائلة عسل اختبار");
  assert.equal(productDetail.product.sizeLabelAr, "عبوة 250 غ");
  assert.equal(productDetail.product.sizeLabelEn, "250 g jar");

  const linkedProductListResponse = await request(
    `/products?q=${encodeURIComponent("Test honey")}&availability=all`,
  );
  assert.equal(linkedProductListResponse.status, 200);
  const linkedProductList = (await linkedProductListResponse.json()) as {
    items: Array<{
      slug: string;
      family: { slug: string } | null;
      sizeLabelEn: string | null;
    }>;
  };
  const listed250 = linkedProductList.items.find((item) =>
    item.slug.endsWith("-250g"),
  );
  assert.equal(listed250?.family?.slug, `test-honey-${runId}`);
  assert.equal(listed250?.sizeLabelEn, "250 g jar");

  const rowsAfterLink = await db
    .select({
      id: products.id,
      familyId: products.familyId,
      sourceSku: products.sourceSku,
      sizeLabelAr: products.sizeLabelAr,
      retailPrice: products.retailPrice,
      stockQuantity: products.stockQuantity,
    })
    .from(products)
    .where(inArray(products.id, [product250Id, product500Id]));
  const byId = new Map(rowsAfterLink.map((row) => [row.id, row]));
  assert.equal(byId.get(product250Id)?.retailPrice, 101.25);
  assert.equal(byId.get(product250Id)?.stockQuantity, 0);
  assert.equal(byId.get(product500Id)?.retailPrice, 207.5);
  assert.equal(byId.get(product500Id)?.stockQuantity, 8);
  assert.ok(byId.get(product250Id)?.familyId);
  assert.ok(byId.get(product500Id)?.familyId);

  const unassignedListResponse = await request(
    `/products?q=${encodeURIComponent("Independent product")}&availability=all`,
  );
  assert.equal(unassignedListResponse.status, 200);
  const unassignedList = (await unassignedListResponse.json()) as {
    items: Array<{
      id: string;
      family: { slug: string } | null;
      sizeLabelAr: string | null;
    }>;
  };
  const stillIndependent = unassignedList.items.find(
    (item) => item.id === unassignedProductId,
  );
  assert.ok(stillIndependent);
  assert.equal(stillIndependent.family, null);
  assert.equal(stillIndependent.sizeLabelAr, null);

  const [productBeforeCategoryCheck] = await db
    .select({
      categoryId: products.categoryId,
      familyId: products.familyId,
    })
    .from(products)
    .where(eq(products.id, product250Id));
  const [familyBeforeCategoryCheck] = await db
    .select({ categoryId: productFamilies.categoryId })
    .from(productFamilies)
    .where(eq(productFamilies.id, familyId));
  assert.equal(productBeforeCategoryCheck?.categoryId, categoryId);
  assert.equal(productBeforeCategoryCheck?.familyId, familyId);
  assert.equal(familyBeforeCategoryCheck?.categoryId, categoryId);
  assert.notEqual(otherCategoryId, categoryId);

  const duplicateCategoryLink = await db
    .update(products)
    .set({ categoryId: otherCategoryId })
    .where(eq(products.id, product250Id))
    .returning({ id: products.id })
    .then((updated) => ({ updated }))
    .catch((error: { code?: string; cause?: { code?: string } }) => ({ error }));
  assert.equal(
    "error" in duplicateCategoryLink
      ? duplicateCategoryLink.error.code ?? duplicateCategoryLink.error.cause?.code
      : undefined,
    "23503",
    "the database composite FK rejects a family from a different category",
  );

  const refreshedAdminList = await request("/admin/product-families", {
    token: adminToken,
  });
  assert.equal(refreshedAdminList.status, 200);
  const adminList = (await refreshedAdminList.json()) as {
    items: Array<{ id: string; variants: Array<{ sourceSku: string | null }> }>;
    unassignedProducts: Array<{ id: string }>;
  };
  const familyInAdminList = adminList.items.find(
    (item) => item.id === familyId,
  );
  assert.equal(familyInAdminList?.variants.length, 2);
  assert.equal(adminList.unassignedProducts.some((item) => item.id === unassignedProductId), true);
  assert.ok(familyInAdminList?.variants.some((item) => item.sourceSku === `SRC-${runId}-250`));

  const deniedAssignment = await request(
    `/admin/products/${unassignedProductId}/family`,
    {
      method: "PUT",
      token: customerToken,
      body: {
        familyId,
        sourceSku: `SRC-${runId}-DENIED`,
        sizeLabelAr: "لا يجب ربطه",
        sizeLabelEn: "Must not be linked",
      },
    },
  );
  assert.equal(deniedAssignment.status, 403);

  const deniedFamilyUpdate = await request(
    `/admin/product-families/${familyId}`,
    {
      method: "PATCH",
      token: customerToken,
      body: {
        slug: `denied-${runId}`,
        categoryId,
        nameAr: "لا يجب تعديلها",
        nameEn: "Must not be updated",
      },
    },
  );
  assert.equal(deniedFamilyUpdate.status, 403);

  const deniedCategoryChange = await request(
    `/admin/product-families/${familyId}`,
    {
      method: "PATCH",
      token: adminToken,
      body: {
        slug: `test-honey-${runId}`,
        categoryId: otherCategoryId,
        nameAr: "عائلة عسل اختبار",
        nameEn: "Test honey family",
      },
    },
  );
  assert.equal(deniedCategoryChange.status, 409);

  const familyUpdate = await request(
    `/admin/product-families/${familyId}`,
    {
      method: "PATCH",
      token: adminToken,
      body: {
        slug: `test-honey-updated-${runId}`,
        categoryId,
        nameAr: "عائلة عسل محدّثة",
        nameEn: "Updated test honey family",
      },
    },
  );
  assert.equal(familyUpdate.status, 200);
  const updatedPublicFamily = await request(
    `/product-families/test-honey-updated-${runId}`,
  );
  assert.equal(updatedPublicFamily.status, 200);

  const unlinked = await request(`/admin/products/${product250Id}/family`, {
    method: "PUT",
    token: adminToken,
    body: {
      familyId: null,
      sourceSku: `SRC-${runId}-250`,
      sizeLabelAr: "عبوة 250 غ",
      sizeLabelEn: "250 g jar",
    },
  });
  assert.equal(unlinked.status, 200);
  const [unlinkedProduct] = await db
    .select({ familyId: products.familyId, retailPrice: products.retailPrice, stockQuantity: products.stockQuantity })
    .from(products)
    .where(and(eq(products.id, product250Id), eq(products.categoryId, categoryId)));
  assert.equal(unlinkedProduct?.familyId, null);
  assert.equal(unlinkedProduct?.retailPrice, 101.25);
  assert.equal(unlinkedProduct?.stockQuantity, 0);
});
