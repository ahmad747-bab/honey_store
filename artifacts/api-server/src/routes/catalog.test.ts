import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import { eq } from "drizzle-orm";
import {
  db,
  pool,
  productCategories,
  productImages,
  products,
} from "@workspace/db";
import app from "../app";

const runId = randomBytes(5).toString("hex");
const categorySlug = `test-${runId}`;
const server = app.listen(0);
let baseUrl = "";
let categoryId = "";
let availableSlug = "";
let unavailableSlug = "";
let draftSlug = "";

async function request(path: string) {
  return fetch(`${baseUrl}${path}`);
}

async function readJson<T>(response: Response): Promise<T> {
  return (await response.json()) as T;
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
      items: Array<{ slug: string }>;
    }>(available);
    assert.deepEqual(
      availableResult.items.map((item) => item.slug),
      [availableSlug],
    );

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
      }>(firstPage);
      assert.equal(first.items.length, 1);
      assert.equal(first.hasMore, true);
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
});
