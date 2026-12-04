import assert from "node:assert/strict";
import { randomBytes, randomInt } from "node:crypto";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import { eq, like } from "drizzle-orm";
import {
  accountApprovals,
  db,
  pool,
  productCategories,
  productImages,
  products,
  users,
} from "@workspace/db";
import app from "../app";

const runId = randomBytes(5).toString("hex");
const categorySlug = `test-${runId}`;
const authTestPrefix = `hf-catalog-auth-${runId}`;
const server = app.listen(0);
let baseUrl = "";
let categoryId = "";
let availableSlug = "";
let unavailableSlug = "";
let draftSlug = "";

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

async function createProfessionalSession() {
  const suffix = randomBytes(4).toString("hex");
  const input = {
    fullName: `HoneyFlow Catalog ${suffix}`,
    email: `${authTestPrefix}-${suffix}@example.test`,
    phone: `+9665${randomInt(10_000_000, 100_000_000)}`,
    password: "HoneyFlow-Test-Password-123",
    city: "Riyadh",
    accountType: "merchant" as const,
    acceptedTerms: true as const,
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
  return {
    userId: registered.user.id,
    token: verified.session.accessToken,
  };
}

before(async () => {
  await once(server, "listening");
  const address = server.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${address.port}/api`;

  const [category] = await db
    .insert(productCategories)
    .values({
      slug: categorySlug,
      nameAr: `تصنيف تجريبي ${runId}`,
      nameEn: `Test category ${runId}`,
      isActive: true,
      sortOrder: 900,
    })
    .returning({ id: productCategories.id });
  categoryId = category.id;

  const seeds = [
    {
      slug: `hf-test-${runId}-available`,
      nameAr: `عسل تجريبي متوفر ${runId}`,
      nameEn: `HoneyFlow Test Available ${runId}`,
      availability: "available" as const,
      status: "published" as const,
      featured: true,
      popular: false,
      professionalPrice: 48.25,
      isSample: true,
      sortOrder: 10,
    },
    {
      slug: `hf-test-${runId}-unavailable`,
      nameAr: `عسل تجريبي غير متوفر ${runId}`,
      nameEn: `HoneyFlow Test Unavailable ${runId}`,
      availability: "unavailable" as const,
      status: "published" as const,
      featured: false,
      popular: true,
      professionalPrice: null,
      isSample: false,
      sortOrder: 20,
    },
    {
      slug: `hf-test-${runId}-draft`,
      nameAr: `عسل تجريبي مسودة ${runId}`,
      nameEn: `HoneyFlow Test Draft ${runId}`,
      availability: "available" as const,
      status: "draft" as const,
      featured: true,
      professionalPrice: 42,
      isSample: false,
      sortOrder: 30,
    },
  ];

  const inserted = await db
    .insert(products)
    .values(
      seeds.map((seed) => ({
        ...seed,
        categoryId,
        descriptionAr: `وصف تجريبي ${runId}`,
        descriptionEn: `Test description ${runId}`,
        weight: 250,
        weightUnit: "g" as const,
        originAr: "اليمن",
        originEn: "Yemen",
        retailPrice: 72.5,
      })),
    )
    .returning({ id: products.id, slug: products.slug });
  availableSlug = seeds[0].slug;
  unavailableSlug = seeds[1].slug;
  draftSlug = seeds[2].slug;

  await db.insert(productImages).values({
    productId: inserted[0].id,
    imageRef: "https://images.example.test/honey.jpg",
    altAr: "عسل تجريبي",
    altEn: "Test honey",
    isPrimary: true,
    sortOrder: 0,
  });
});

after(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
  if (categoryId) {
    await db.delete(products).where(eq(products.categoryId, categoryId));
    await db
      .delete(productCategories)
      .where(eq(productCategories.id, categoryId));
  }
  await db.delete(users).where(like(users.email, `${authTestPrefix}%`));
  await pool.end();
});

test("public catalog supports categories, filters, cursor pages, and details", async (t) => {
  await t.test("lists active categories", async () => {
    const response = await request("/categories");
    assert.equal(response.status, 200);
    const result = await readJson<{
      items: Array<{
        slug: string;
        nameAr: string;
        nameEn: string;
        descriptionAr: string | null;
        imageRef: string | null;
        productCount: number;
      }>;
    }>(response);
    const category = result.items.find((item) => item.slug === categorySlug);
    assert.ok(category);
    assert.equal(category.descriptionAr, null);
    assert.equal(category.imageRef, null);
    assert.equal(category.productCount, 2);
  });

  await t.test("searches Arabic and English catalog text", async () => {
    const arabic = await request(
      `/products?q=${encodeURIComponent(`عسل تجريبي متوفر ${runId}`)}&category=${categorySlug}`,
    );
    assert.equal(arabic.status, 200);
    const arabicResult = await readJson<{ items: Array<{ slug: string }> }>(
      arabic,
    );
    assert.deepEqual(
      arabicResult.items.map((item) => item.slug),
      [availableSlug],
    );

    const english = await request(
      `/products?q=${encodeURIComponent(`HoneyFlow Test Unavailable ${runId}`)}&availability=all`,
    );
    assert.equal(english.status, 200);
    const englishResult = await readJson<{ items: Array<{ slug: string }> }>(
      english,
    );
    assert.ok(
      englishResult.items.some((item) => item.slug === unavailableSlug),
    );
  });

  await t.test("filters availability and featured products", async () => {
    const available = await request(
      `/products?category=${categorySlug}&availability=available`,
    );
    const availableResult = await readJson<{
      items: Array<{ slug: string; professionalPrice?: unknown }>;
      totalCount: number;
    }>(available);
    assert.deepEqual(
      availableResult.items.map((item) => item.slug),
      [availableSlug],
    );
    assert.equal(availableResult.totalCount, 1);
    assert.equal("professionalPrice" in availableResult.items[0], false);

    const unavailable = await request(
      `/products?category=${categorySlug}&availability=unavailable`,
    );
    const unavailableResult = await readJson<{
      items: Array<{ slug: string }>;
    }>(unavailable);
    assert.deepEqual(
      unavailableResult.items.map((item) => item.slug),
      [unavailableSlug],
    );

    const featured = await request(
      `/products?category=${categorySlug}&availability=all&featuredOnly=true`,
    );
    const featuredResult = await readJson<{
      items: Array<{ slug: string }>;
    }>(featured);
    assert.deepEqual(
      featuredResult.items.map((item) => item.slug),
      [availableSlug],
    );

    const invalidBoolean = await request(`/products?featuredOnly=perhaps`);
    assert.equal(invalidBoolean.status, 400);
  });

  await t.test(
    "paginates without repeating products and rejects bad cursors",
    async () => {
      const firstPage = await request(
        `/products?category=${categorySlug}&availability=all&limit=1`,
      );
      assert.equal(firstPage.status, 200);
      const first = await readJson<{
        items: Array<{ slug: string }>;
        nextCursor: string | null;
        hasMore: boolean;
        totalCount: number;
      }>(firstPage);
      assert.equal(first.items.length, 1);
      assert.equal(first.hasMore, true);
      assert.equal(first.totalCount, 2);
      assert.ok(first.nextCursor);

      const secondPage = await request(
        `/products?category=${categorySlug}&availability=all&limit=1&cursor=${encodeURIComponent(first.nextCursor!)}`,
      );
      assert.equal(secondPage.status, 200);
      const second = await readJson<{
        items: Array<{ slug: string }>;
        nextCursor: string | null;
        hasMore: boolean;
      }>(secondPage);
      assert.equal(second.items.length, 1);
      assert.notEqual(first.items[0].slug, second.items[0].slug);
      assert.equal(second.hasMore, false);
      assert.equal(second.nextCursor, null);

      const popularFirstPage = await request(
        `/products?category=${categorySlug}&availability=all&sortBy=popular&limit=1`,
      );
      const popularFirst = await readJson<{
        items: Array<{ slug: string }>;
        nextCursor: string | null;
      }>(popularFirstPage);
      assert.equal(popularFirst.items[0].slug, unavailableSlug);
      assert.ok(popularFirst.nextCursor);
      const popularSecondPage = await request(
        `/products?category=${categorySlug}&availability=all&sortBy=popular&limit=1&cursor=${encodeURIComponent(popularFirst.nextCursor!)}`,
      );
      const popularSecond = await readJson<{
        items: Array<{ slug: string }>;
        nextCursor: string | null;
      }>(popularSecondPage);
      assert.equal(popularSecond.items[0].slug, availableSlug);
      assert.equal(popularSecond.nextCursor, null);

      const mismatchedSortCursor = await request(
        `/products?category=${categorySlug}&availability=all&sortBy=catalog&limit=1&cursor=${encodeURIComponent(popularFirst.nextCursor!)}`,
      );
      assert.equal(mismatchedSortCursor.status, 400);

      const invalidCursor = await request(
        `/products?cursor=${encodeURIComponent("not-a-cursor")}`,
      );
      assert.equal(invalidCursor.status, 400);
    },
  );

  await t.test("returns detail images and hides draft products", async () => {
    const detail = await request(`/products/${availableSlug}`);
    assert.equal(detail.status, 200);
    const result = await readJson<{
      product: {
        slug: string;
        isSample: boolean;
        retailPrice: number | null;
        images: Array<{ imageRef: string; altAr: string | null }>;
      };
    }>(detail);
    assert.equal(result.product.slug, availableSlug);
    assert.equal(result.product.isSample, true);
    assert.equal(typeof result.product.retailPrice, "number");
    assert.equal("professionalPrice" in result.product, false);
    assert.equal(
      result.product.images[0].imageRef,
      "https://images.example.test/honey.jpg",
    );
    assert.equal(result.product.images[0].altAr, "عسل تجريبي");

    const hiddenDraft = await request(`/products/${draftSlug}`);
    assert.equal(hiddenDraft.status, 404);

    const missing = await request(`/products/missing-product`);
    assert.equal(missing.status, 404);
  });

  await t.test(
    "returns professional prices only to approved professional accounts",
    async () => {
      const guestList = await request(
        `/products?category=${categorySlug}&availability=all`,
      );
      const guest = await readJson<{
        items: Array<{ slug: string; professionalPrice?: unknown }>;
      }>(guestList);
      const guestProduct = guest.items.find(
        (product) => product.slug === availableSlug,
      );
      assert.ok(guestProduct);
      assert.equal("professionalPrice" in guestProduct, false);

      const professional = await createProfessionalSession();
      const pendingResponse = await request(`/products/${availableSlug}`, {
        token: professional.token,
      });
      const pending = await readJson<{
        product: { professionalPrice?: unknown };
      }>(pendingResponse);
      assert.equal(pendingResponse.status, 200);
      assert.equal("professionalPrice" in pending.product, false);

      await db
        .update(accountApprovals)
        .set({ status: "rejected", reviewedAt: new Date() })
        .where(eq(accountApprovals.userId, professional.userId));
      const rejectedResponse = await request(`/products/${availableSlug}`, {
        token: professional.token,
      });
      const rejected = await readJson<{
        product: { professionalPrice?: unknown };
      }>(rejectedResponse);
      assert.equal(rejectedResponse.status, 200);
      assert.equal("professionalPrice" in rejected.product, false);

      await db
        .update(accountApprovals)
        .set({ status: "approved", reviewedAt: new Date() })
        .where(eq(accountApprovals.userId, professional.userId));
      await db
        .update(users)
        .set({ status: "active" })
        .where(eq(users.id, professional.userId));

      const approvedResponse = await request(
        `/products?category=${categorySlug}&availability=all`,
        { token: professional.token },
      );
      const approved = await readJson<{
        items: Array<{ slug: string; professionalPrice?: number | null }>;
      }>(approvedResponse);
      const approvedProduct = approved.items.find(
        (product) => product.slug === availableSlug,
      );
      assert.ok(approvedProduct);
      assert.equal(approvedProduct.professionalPrice, 48.25);

      const approvedDetailResponse = await request(
        `/products/${availableSlug}`,
        { token: professional.token },
      );
      const approvedDetail = await readJson<{
        product: { professionalPrice?: number | null };
      }>(approvedDetailResponse);
      assert.equal(approvedDetail.product.professionalPrice, 48.25);
    },
  );
});
