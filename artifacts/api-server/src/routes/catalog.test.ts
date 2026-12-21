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
const testIp = `198.20.${Number.parseInt(runId.slice(0, 2), 16)}.${Number.parseInt(runId.slice(2, 4), 16)}`;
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

async function createSession(
  accountType: "customer" | "merchant" | "pharmacist" = "merchant",
) {
  const suffix = randomBytes(4).toString("hex");
  const input = {
    fullName: `HoneyFlow Catalog ${suffix}`,
    email: `${authTestPrefix}-${suffix}@example.test`,
    phone: `+9665${randomInt(10_000_000, 100_000_000)}`,
    password: "HoneyFlow-Test-Password-123",
    city: "Riyadh",
    accountType,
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
      benefitsAr: [{ label: "الفائدة", text: "محتوى عربي للاختبار" }],
      benefitsEn: [{ label: "Benefit", text: "English test content" }],
      specsAr: [{ label: "المواصفة", text: "محتوى عربي للاختبار" }],
      specsEn: [{ label: "Specification", text: "English test content" }],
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
        priceCurrency: "SYP" as const,
        stockQuantity: 10,
      })),
    )
    .returning({ id: products.id, slug: products.slug });
  const newestCreatedAt = new Date();
  await db
    .update(products)
    .set({ createdAt: new Date(newestCreatedAt.getTime() - 60_000) })
    .where(eq(products.id, inserted[0].id));
  await db
    .update(products)
    .set({ createdAt: newestCreatedAt })
    .where(eq(products.id, inserted[1].id));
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

    const partialName = await request(
      `/products?q=${encodeURIComponent("HoneyFlow Test Avail")}`,
    );
    assert.equal(partialName.status, 200);
    const partialResult = await readJson<{
      items: Array<{ slug: string }>;
    }>(partialName);
    assert.deepEqual(
      partialResult.items.map((item) => item.slug),
      [availableSlug],
    );

    const categoryName = await request(
      `/products?q=${encodeURIComponent(`Test category ${runId}`)}`,
    );
    const categoryResult = await readJson<{
      items: Array<{ slug: string }>;
    }>(categoryName);
    assert.deepEqual(
      categoryResult.items.map((item) => item.slug),
      [availableSlug],
    );

    const description = await request(
      `/products?q=${encodeURIComponent(`Test description ${runId}`)}`,
    );
    const descriptionResult = await readJson<{
      items: Array<{ slug: string }>;
    }>(description);
    assert.deepEqual(
      descriptionResult.items.map((item) => item.slug),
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
    const unavailableDefault = await request(
      `/products?q=${encodeURIComponent(`HoneyFlow Test Unavailable ${runId}`)}`,
    );
    const unavailableDefaultResult = await readJson<{
      items: Array<{ slug: string }>;
    }>(unavailableDefault);
    assert.equal(
      unavailableDefaultResult.items.some(
        (item) => item.slug === unavailableSlug,
      ),
      false,
    );

    const noMatches = await request(
      `/products?q=${encodeURIComponent(`no-match-${runId}`)}`,
    );
    assert.equal(noMatches.status, 200);
    const noMatchesResult = await readJson<{
      items: unknown[];
      totalCount: number;
      hasMore: boolean;
      nextCursor: string | null;
    }>(noMatches);
    assert.deepEqual(noMatchesResult.items, []);
    assert.equal(noMatchesResult.totalCount, 0);
    assert.equal(noMatchesResult.hasMore, false);
    assert.equal(noMatchesResult.nextCursor, null);
  });

  await t.test("filters availability and featured products", async () => {
    const available = await request(
      `/products?category=${categorySlug}&availability=available`,
    );
    const availableResult = await readJson<{
      items: Array<{
        slug: string;
        professionalPrice?: unknown;
        benefitsAr: Array<{ label: string; text: string }> | null;
        benefitsEn: Array<{ label: string; text: string }> | null;
        specsAr: Array<{ label: string; text: string }> | null;
        specsEn: Array<{ label: string; text: string }> | null;
      }>;
      totalCount: number;
    }>(available);
    assert.deepEqual(
      availableResult.items.map((item) => item.slug),
      [availableSlug],
    );
    assert.equal(availableResult.totalCount, 1);
    assert.equal("professionalPrice" in availableResult.items[0], false);
    assert.deepEqual(availableResult.items[0].benefitsAr, [
      { label: "الفائدة", text: "محتوى عربي للاختبار" },
    ]);
    assert.deepEqual(availableResult.items[0].benefitsEn, [
      { label: "Benefit", text: "English test content" },
    ]);
    assert.deepEqual(availableResult.items[0].specsAr, [
      { label: "المواصفة", text: "محتوى عربي للاختبار" },
    ]);
    assert.deepEqual(availableResult.items[0].specsEn, [
      { label: "Specification", text: "English test content" },
    ]);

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

    const packageSize = await request(
      `/products?category=${categorySlug}&availability=all&weight=250&weightUnit=g`,
    );
    const packageSizeResult = await readJson<{
      items: Array<{ slug: string }>;
    }>(packageSize);
    assert.deepEqual(
      packageSizeResult.items.map((item) => item.slug).sort(),
      [availableSlug, unavailableSlug].sort(),
    );

    const missingWeightUnit = await request(
      `/products?category=${categorySlug}&weight=250`,
    );
    assert.equal(missingWeightUnit.status, 400);
    const reversedPriceRange = await request(
      `/products?category=${categorySlug}&minPrice=100&maxPrice=20`,
    );
    assert.equal(reversedPriceRange.status, 400);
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

      const sortCases: Array<{
        sortBy: string;
        expectedFirst: string;
        extraParams?: string;
        query?: string;
      }> = [
        {
          sortBy: "newest",
          expectedFirst: unavailableSlug,
          extraParams: "locale=en",
        },
        {
          sortBy: "price_asc",
          expectedFirst: unavailableSlug,
        },
        {
          sortBy: "price_desc",
          expectedFirst: unavailableSlug,
        },
        {
          sortBy: "name_asc",
          expectedFirst: availableSlug,
          extraParams: "locale=en",
        },
        {
          sortBy: "relevance",
          expectedFirst: availableSlug,
          extraParams: "locale=en",
          query: `q=${encodeURIComponent("HoneyFlow Test")}&`,
        },
      ];
      for (const sortCase of sortCases) {
        const query = sortCase.query ?? "";
        const extras = sortCase.extraParams ? `&${sortCase.extraParams}` : "";
        const firstResponse = await request(
          `/products?${query}category=${categorySlug}&availability=all&sortBy=${sortCase.sortBy}&limit=1${extras}`,
        );
        assert.equal(firstResponse.status, 200, `sort ${sortCase.sortBy}`);
        const firstSortedPage = await readJson<{
          items: Array<{ slug: string }>;
          nextCursor: string | null;
          hasMore: boolean;
        }>(firstResponse);
        assert.equal(firstSortedPage.items[0]?.slug, sortCase.expectedFirst);
        assert.ok(firstSortedPage.hasMore);
        assert.ok(firstSortedPage.nextCursor);

        const secondResponse = await request(
          `/products?${query}category=${categorySlug}&availability=all&sortBy=${sortCase.sortBy}&limit=1${extras}&cursor=${encodeURIComponent(firstSortedPage.nextCursor!)}`,
        );
        if (secondResponse.status !== 200) {
          throw new Error(
            `cursor sort ${sortCase.sortBy}: ${await secondResponse.text()}`,
          );
        }
        const secondSortedPage = await readJson<{
          items: Array<{ slug: string }>;
          nextCursor: string | null;
          hasMore: boolean;
        }>(secondResponse);
        assert.equal(secondSortedPage.items.length, 1);
        assert.notEqual(firstSortedPage.items[0]?.slug, secondSortedPage.items[0]?.slug);
        assert.equal(secondSortedPage.hasMore, false);
        assert.equal(secondSortedPage.nextCursor, null);
      }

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

      const relevanceWithoutQuery = await request(
        "/products?sortBy=relevance",
      );
      assert.equal(relevanceWithoutQuery.status, 400);
    },
  );

  await t.test("returns package and visible-price options from PostgreSQL", async () => {
    const optionsResponse = await request(
      `/filter-options?category=${categorySlug}`,
    );
    assert.equal(optionsResponse.status, 200);
    const options = await readJson<{
      packageSizes: Array<{ weight: number; weightUnit: string }>;
      priceRange: { min: number; max: number } | null;
    }>(optionsResponse);
    assert.deepEqual(options.packageSizes, [{ weight: 250, weightUnit: "g" }]);
    assert.deepEqual(options.priceRange, { min: 72.5, max: 72.5 });

    const sampleOnlyOptionsResponse = await request(
      `/filter-options?q=${encodeURIComponent(`HoneyFlow Test Available ${runId}`)}`,
    );
    const sampleOnlyOptions = await readJson<{
      packageSizes: Array<{ weight: number; weightUnit: string }>;
      priceRange: { min: number; max: number } | null;
    }>(sampleOnlyOptionsResponse);
    assert.deepEqual(sampleOnlyOptions.packageSizes, [
      { weight: 250, weightUnit: "g" },
    ]);
    assert.equal(sampleOnlyOptions.priceRange, null);
  });

  await t.test("sorts and filters two priced products in PostgreSQL", async () => {
    const priceCategorySlug = `${categorySlug}-priced`;
    const [priceCategory] = await db
      .insert(productCategories)
      .values({
        slug: priceCategorySlug,
        nameAr: `تصنيف أسعار تجريبي ${runId}`,
        nameEn: `Test price category ${runId}`,
        isActive: true,
        sortOrder: 901,
      })
      .returning({ id: productCategories.id });
    const pricedProducts = await db
      .insert(products)
      .values([
        {
          slug: `hf-test-${runId}-price-low`,
          categoryId: priceCategory.id,
          nameAr: `منتج منخفض السعر ${runId}`,
          nameEn: `Low priced honey ${runId}`,
          descriptionAr: "وصف اختباري",
          descriptionEn: "Test description",
          weight: 250,
          weightUnit: "g",
          originAr: null,
          originEn: null,
          retailPrice: 15,
          professionalPrice: 10,
          priceCurrency: "SYP",
          stockQuantity: 10,
          availability: "available",
          status: "published",
          featured: false,
          popular: false,
          isSample: false,
          sortOrder: 1,
        },
        {
          slug: `hf-test-${runId}-price-high`,
          categoryId: priceCategory.id,
          nameAr: `منتج مرتفع السعر ${runId}`,
          nameEn: `High priced honey ${runId}`,
          descriptionAr: "وصف اختباري",
          descriptionEn: "Test description",
          weight: 1,
          weightUnit: "kg",
          originAr: null,
          originEn: null,
          retailPrice: 85,
          professionalPrice: 70,
          priceCurrency: "SYP",
          stockQuantity: 10,
          availability: "available",
          status: "published",
          featured: false,
          popular: false,
          isSample: false,
          sortOrder: 2,
        },
      ])
      .returning({ slug: products.slug });

    try {
      for (const sortCase of [
        {
          sortBy: "price_asc",
          firstSlug: `hf-test-${runId}-price-low`,
          secondSlug: `hf-test-${runId}-price-high`,
        },
        {
          sortBy: "price_desc",
          firstSlug: `hf-test-${runId}-price-high`,
          secondSlug: `hf-test-${runId}-price-low`,
        },
      ]) {
        const firstResponse = await request(
          `/products?category=${priceCategorySlug}&sortBy=${sortCase.sortBy}&limit=1`,
        );
        const firstPage = await readJson<{
          items: Array<{ slug: string }>;
          nextCursor: string | null;
        }>(firstResponse);
        assert.equal(firstResponse.status, 200);
        assert.equal(firstPage.items[0]?.slug, sortCase.firstSlug);
        assert.ok(firstPage.nextCursor);
        const nextResponse = await request(
          `/products?category=${priceCategorySlug}&sortBy=${sortCase.sortBy}&limit=1&cursor=${encodeURIComponent(firstPage.nextCursor!)}`,
        );
        const nextPage = await readJson<{ items: Array<{ slug: string }> }>(
          nextResponse,
        );
        assert.equal(nextResponse.status, 200);
        assert.equal(nextPage.items[0]?.slug, sortCase.secondSlug);
      }

      const minimumPrice = await request(
        `/products?category=${priceCategorySlug}&minPrice=80`,
      );
      const minimumResult = await readJson<{
        items: Array<{ slug: string }>;
      }>(minimumPrice);
      assert.deepEqual(
        minimumResult.items.map((item) => item.slug),
        [`hf-test-${runId}-price-high`],
      );
      const maximumPrice = await request(
        `/products?category=${priceCategorySlug}&maxPrice=20`,
      );
      const maximumResult = await readJson<{
        items: Array<{ slug: string }>;
      }>(maximumPrice);
      assert.deepEqual(
        maximumResult.items.map((item) => item.slug),
        [`hf-test-${runId}-price-low`],
      );
      const packageFilter = await request(
        `/products?category=${priceCategorySlug}&weight=1&weightUnit=kg`,
      );
      const packageFilterResult = await readJson<{
        items: Array<{ slug: string }>;
      }>(packageFilter);
      assert.deepEqual(
        packageFilterResult.items.map((item) => item.slug),
        [`hf-test-${runId}-price-high`],
      );
      const packageOptions = await readJson<{
        packageSizes: Array<{ weight: number; weightUnit: string }>;
      }>(
        await request(`/filter-options?category=${priceCategorySlug}`),
      );
      assert.deepEqual(
        packageOptions.packageSizes,
        [
          { weight: 250, weightUnit: "g" },
          { weight: 1, weightUnit: "kg" },
        ],
      );
      assert.equal(pricedProducts.length, 2);
    } finally {
      await db
        .delete(products)
        .where(eq(products.categoryId, priceCategory.id));
      await db
        .delete(productCategories)
        .where(eq(productCategories.id, priceCategory.id));
    }
  });

  await t.test("returns detail images and hides draft products", async () => {
    const detail = await request(`/products/${availableSlug}`);
    assert.equal(detail.status, 200);
    const result = await readJson<{
      product: {
        slug: string;
        isSample: boolean;
        retailPrice: number | null;
          benefitsAr: Array<{ label: string; text: string }> | null;
          benefitsEn: Array<{ label: string; text: string }> | null;
          specsAr: Array<{ label: string; text: string }> | null;
          specsEn: Array<{ label: string; text: string }> | null;
        images: Array<{ imageRef: string; altAr: string | null }>;
      };
    }>(detail);
    assert.equal(result.product.slug, availableSlug);
    assert.equal(result.product.isSample, true);
    assert.equal(result.product.retailPrice, null);
      assert.deepEqual(result.product.benefitsAr, [
        { label: "الفائدة", text: "محتوى عربي للاختبار" },
      ]);
      assert.deepEqual(result.product.benefitsEn, [
        { label: "Benefit", text: "English test content" },
      ]);
      assert.deepEqual(result.product.specsAr, [
        { label: "المواصفة", text: "محتوى عربي للاختبار" },
      ]);
      assert.deepEqual(result.product.specsEn, [
        { label: "Specification", text: "English test content" },
      ]);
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
    "returns missing display fields so cards can use safe fallbacks",
    async () => {
      const slug = `hf-test-${runId}-missing-display`;
      const [product] = await db
        .insert(products)
        .values({
          slug,
          categoryId,
          nameAr: `منتج اختبار ${runId}`,
          nameEn: `Test product ${runId}`,
          descriptionAr: "",
          descriptionEn: "   ",
          isSample: false,
          weight: 0,
          weightUnit: "g",
          originAr: null,
          originEn: null,
          retailPrice: 34,
          professionalPrice: null,
          priceCurrency: null,
          availability: "available",
          status: "published",
          featured: false,
          popular: false,
          sortOrder: 40,
        })
        .returning({ id: products.id });

      try {
        const response = await request(`/products/${slug}`);
        assert.equal(response.status, 200);
        const result = await readJson<{
          product: {
            nameAr: string;
            descriptionAr: string;
            descriptionEn: string;
            weight: number;
            retailPrice: number | null;
            priceCurrency: string | null;
            canPurchase: boolean;
            benefitsAr: unknown;
            benefitsEn: unknown;
            specsAr: unknown;
            specsEn: unknown;
            images: unknown[];
          };
        }>(response);
        assert.equal(result.product.nameAr, `منتج اختبار ${runId}`);
        assert.equal(result.product.descriptionAr, "");
        assert.equal(result.product.descriptionEn, "   ");
        assert.equal(result.product.weight, 0);
        assert.equal(result.product.retailPrice, null);
        assert.equal(result.product.priceCurrency, null);
        assert.equal(result.product.canPurchase, false);
        assert.equal(result.product.benefitsAr, null);
        assert.equal(result.product.benefitsEn, null);
        assert.equal(result.product.specsAr, null);
        assert.equal(result.product.specsEn, null);
        assert.deepEqual(result.product.images, []);
      } finally {
        await db.delete(products).where(eq(products.id, product.id));
      }
    },
  );

  await t.test("preserves an unknown product weight as null", async () => {
    const slug = `hf-test-${runId}-unknown-weight`;
    const [product] = await db
      .insert(products)
      .values({
        slug,
        categoryId,
        nameAr: `منتج بلا وزن ${runId}`,
        nameEn: `Product with unknown weight ${runId}`,
        descriptionAr: "",
        descriptionEn: "",
        isSample: false,
        weight: null,
        weightUnit: "g",
        retailPrice: 34,
        professionalPrice: null,
        priceCurrency: "SYP",
        stockQuantity: 10,
        availability: "available",
        status: "published",
        featured: false,
        popular: false,
        sortOrder: 41,
      })
      .returning({ id: products.id });

    try {
      const response = await request(`/products/${slug}`);
      assert.equal(response.status, 200);
      const result = await readJson<{
        product: { weight: number | null; canPurchase: boolean };
      }>(response);
      assert.equal(result.product.weight, null);
      assert.equal(result.product.canPurchase, true);
    } finally {
      await db.delete(products).where(eq(products.id, product.id));
    }
  });

  await t.test(
    "returns professional prices only to approved professional accounts",
    async () => {
      const [completeProduct] = await db
        .insert(products)
        .values({
          slug: `hf-test-${runId}-complete`,
          categoryId,
          nameAr: `عسل اختبار مكتمل ${runId}`,
          nameEn: `Complete test honey ${runId}`,
          descriptionAr: `وصف اختبار مكتمل ${runId}`,
          descriptionEn: `Complete test description ${runId}`,
          isSample: false,
          weight: 250,
          weightUnit: "g",
          originAr: null,
          originEn: null,
          retailPrice: 89.5,
          professionalPrice: 64.25,
          priceCurrency: "SYP",
          stockQuantity: 10,
          availability: "available",
          status: "published",
          featured: false,
          popular: false,
          sortOrder: 40,
        })
        .returning({ id: products.id, slug: products.slug });
      await db.insert(productImages).values({
        productId: completeProduct.id,
        imageRef: "https://images.example.test/complete-honey.jpg",
        altAr: "صورة اختبار",
        altEn: "Test image",
        isPrimary: true,
        sortOrder: 0,
      });

      try {
        const sampleDetailResponse = await request(`/products/${availableSlug}`);
        const sampleDetail = await readJson<{
          product: {
            retailPrice: number | null;
            professionalPrice?: unknown;
          };
        }>(sampleDetailResponse);
        assert.equal(sampleDetail.product.retailPrice, null);
        assert.equal("professionalPrice" in sampleDetail.product, false);

        const guestResponse = await request(
          `/products?q=${encodeURIComponent(`Complete test honey ${runId}`)}`,
        );
        const guest = await readJson<{
          items: Array<{
            slug: string;
            retailPrice: number | null;
            professionalPrice?: unknown;
          }>;
        }>(guestResponse);
        assert.equal(guestResponse.status, 200);
        const guestSearchProduct = guest.items.find(
          (item) => item.slug === completeProduct.slug,
        );
        assert.ok(guestSearchProduct);
        assert.equal(guestSearchProduct.retailPrice, 89.5);
        assert.equal("professionalPrice" in guestSearchProduct, false);
        const guestOptionsResponse = await request(
          `/filter-options?q=${encodeURIComponent(`Complete test honey ${runId}`)}`,
        );
        const guestOptions = await readJson<{
          priceRange: { min: number; max: number } | null;
        }>(guestOptionsResponse);
        assert.deepEqual(guestOptions.priceRange, { min: 89.5, max: 89.5 });
        const guestWholesaleProbe = await request(
          `/products?q=${encodeURIComponent(`Complete test honey ${runId}`)}&minPrice=64.25&maxPrice=70`,
        );
        const guestWholesaleProbeResult = await readJson<{
          items: Array<{ slug: string }>;
        }>(guestWholesaleProbe);
        assert.equal(guestWholesaleProbeResult.items.length, 0);

        const customer = await createSession("customer");
        const customerSearchResponse = await request(
          `/products?q=${encodeURIComponent(`Complete test honey ${runId}`)}`,
          { token: customer.token },
        );
        const customerSearch = await readJson<{
          items: Array<{ professionalPrice?: unknown }>;
        }>(customerSearchResponse);
        assert.equal(customerSearchResponse.status, 200);
        assert.equal(
          "professionalPrice" in (customerSearch.items[0] ?? {}),
          false,
        );
        const customerOptions = await readJson<{
          priceRange: { min: number; max: number } | null;
        }>(
          await request(
            `/filter-options?q=${encodeURIComponent(`Complete test honey ${runId}`)}`,
            { token: customer.token },
          ),
        );
        assert.deepEqual(customerOptions.priceRange, { min: 89.5, max: 89.5 });

        const professional = await createSession();
        const pendingResponse = await request(
          `/products?q=${encodeURIComponent(`Complete test honey ${runId}`)}`,
          { token: professional.token },
        );
        const pending = await readJson<{
          items: Array<{ professionalPrice?: unknown }>;
        }>(pendingResponse);
        assert.equal(pendingResponse.status, 200);
        assert.equal(
          "professionalPrice" in (pending.items[0] ?? {}),
          false,
        );
        const pendingOptions = await readJson<{
          priceRange: { min: number; max: number } | null;
        }>(
          await request(
            `/filter-options?q=${encodeURIComponent(`Complete test honey ${runId}`)}`,
            { token: professional.token },
          ),
        );
        assert.deepEqual(pendingOptions.priceRange, { min: 89.5, max: 89.5 });

        await db
          .update(accountApprovals)
          .set({ status: "rejected", reviewedAt: new Date() })
          .where(eq(accountApprovals.userId, professional.userId));
        const rejectedResponse = await request(
          `/products?q=${encodeURIComponent(`Complete test honey ${runId}`)}`,
          { token: professional.token },
        );
        const rejected = await readJson<{
          items: Array<{ professionalPrice?: unknown }>;
        }>(rejectedResponse);
        assert.equal(rejectedResponse.status, 200);
        assert.equal("professionalPrice" in (rejected.items[0] ?? {}), false);
        const rejectedOptions = await readJson<{
          priceRange: { min: number; max: number } | null;
        }>(
          await request(
            `/filter-options?q=${encodeURIComponent(`Complete test honey ${runId}`)}`,
            { token: professional.token },
          ),
        );
        assert.deepEqual(rejectedOptions.priceRange, { min: 89.5, max: 89.5 });

        await db
          .update(accountApprovals)
          .set({ status: "approved", reviewedAt: new Date() })
          .where(eq(accountApprovals.userId, professional.userId));
        await db
          .update(users)
          .set({ status: "active" })
          .where(eq(users.id, professional.userId));

        const approvedResponse = await request(
          `/products?q=${encodeURIComponent(`Complete test honey ${runId}`)}`,
          { token: professional.token },
        );
        const approved = await readJson<{
          items: Array<{
            slug: string;
            professionalPrice?: number | null;
          }>;
        }>(approvedResponse);
        assert.equal(approvedResponse.status, 200);
        const approvedProduct = approved.items.find(
          (item) => item.slug === completeProduct.slug,
        );
        assert.equal(approvedProduct?.professionalPrice, 64.25);
        const approvedOptions = await readJson<{
          priceRange: { min: number; max: number } | null;
        }>(
          await request(
            `/filter-options?q=${encodeURIComponent(`Complete test honey ${runId}`)}`,
            { token: professional.token },
          ),
        );
        assert.deepEqual(approvedOptions.priceRange, {
          min: 64.25,
          max: 64.25,
        });
        const approvedPriceFilter = await request(
          `/products?q=${encodeURIComponent(`Complete test honey ${runId}`)}&minPrice=64&maxPrice=65`,
          { token: professional.token },
        );
        const approvedPriceFilterResult = await readJson<{
          items: Array<{ slug: string }>;
        }>(approvedPriceFilter);
        assert.equal(
          approvedPriceFilterResult.items[0]?.slug,
          completeProduct.slug,
        );

        const pharmacist = await createSession("pharmacist");
        await db
          .update(accountApprovals)
          .set({ status: "approved", reviewedAt: new Date() })
          .where(eq(accountApprovals.userId, pharmacist.userId));
        await db
          .update(users)
          .set({ status: "active" })
          .where(eq(users.id, pharmacist.userId));
        const pharmacistOptions = await readJson<{
          priceRange: { min: number; max: number } | null;
        }>(
          await request(
            `/filter-options?q=${encodeURIComponent(`Complete test honey ${runId}`)}`,
            { token: pharmacist.token },
          ),
        );
        assert.deepEqual(pharmacistOptions.priceRange, {
          min: 64.25,
          max: 64.25,
        });
      } finally {
        await db
          .delete(products)
          .where(eq(products.id, completeProduct.id));
      }
    },
  );
});
