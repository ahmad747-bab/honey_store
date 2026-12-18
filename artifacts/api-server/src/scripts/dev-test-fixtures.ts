import {
  db,
  deliveryMethods,
  paymentMethods,
  productCategories,
  productImages,
  products,
  userProfiles,
  users,
  pool,
} from "@workspace/db";
import type { DeliveryMethod } from "@workspace/db";
import { and, eq, inArray, like, sql } from "drizzle-orm";
import {
  assertDevelopmentTestMode,
  HONEYFLOW_TEST_ACCOUNT_MARKER,
  HONEYFLOW_TEST_DATA_MARKER,
} from "../lib/dev-test-safety";

const category = {
  slug: "hf-test-honey",
  nameAr: "عسل للاختبار فقط",
  nameEn: "TEST ONLY — Honey",
  descriptionAr: HONEYFLOW_TEST_DATA_MARKER,
  descriptionEn: HONEYFLOW_TEST_DATA_MARKER,
  iconKey: "hexagon-outline",
  isActive: true,
  sortOrder: 900,
};

const testProducts = [
  {
    slug: "hf-test-sidr-250g",
    nameAr: "اختبار فقط — عسل سدر",
    nameEn: "TEST ONLY — Sidr honey",
    descriptionAr: `${HONEYFLOW_TEST_DATA_MARKER}. منتج اصطناعي لا يمثل عرضًا تجاريًا.`,
    descriptionEn: `${HONEYFLOW_TEST_DATA_MARKER}. Synthetic fixture, not a commercial offer.`,
    retailPrice: 12_500,
    stockQuantity: 20,
    imageRef: "placeholder:product:hf-test-sidr-250g",
    altAr: "صورة بديلة لمنتج اختبار",
    altEn: "Development test product placeholder",
    sortOrder: 1,
  },
  {
    slug: "hf-test-talah-250g",
    nameAr: "اختبار فقط — عسل طلح",
    nameEn: "TEST ONLY — Talah honey",
    descriptionAr: `${HONEYFLOW_TEST_DATA_MARKER}. منتج اصطناعي لا يمثل عرضًا تجاريًا.`,
    descriptionEn: `${HONEYFLOW_TEST_DATA_MARKER}. Synthetic fixture, not a commercial offer.`,
    retailPrice: 9_500,
    stockQuantity: 15,
    imageRef: "placeholder:product:hf-test-talah-250g",
    altAr: "صورة بديلة لمنتج اختبار",
    altEn: "Development test product placeholder",
    sortOrder: 2,
  },
] as const;

const deliveryFixture: Pick<
  DeliveryMethod,
  | "code"
  | "nameAr"
  | "nameEn"
  | "descriptionAr"
  | "descriptionEn"
  | "feeSyp"
  | "currencyCode"
  | "kind"
  | "coverageCityCodes"
  | "isOperationallyVerified"
  | "coldChainVerified"
  | "estimatedMinDays"
  | "estimatedMaxDays"
  | "isActive"
  | "isTestFixture"
  | "sortOrder"
> = {
  code: "hf-test-standard-city",
  nameAr: "اختبار فقط — خيار توصيل محلي",
  nameEn: "TEST ONLY — Local checkout option",
  descriptionAr: "مسار إتمام اختبار محلي فقط؛ لا يوجد توصيل فعلي أو موعد تقديري.",
  descriptionEn: "Local test checkout only; no actual courier or delivery estimate.",
  feeSyp: "0.00",
  currencyCode: "SYP" as const,
  kind: "standard_city" as const,
  coverageCityCodes: ["damascus"],
  isOperationallyVerified: true,
  coldChainVerified: false,
  estimatedMinDays: null,
  estimatedMaxDays: null,
  isActive: true,
  isTestFixture: true,
  sortOrder: 900,
};

const paymentFixture = {
  code: "cash_on_delivery" as const,
  nameAr: "اختبار فقط — غير مدفوع",
  nameEn: "TEST ONLY — Unpaid order",
  descriptionAr: "اختبار فقط — لا يتم تحصيل أموال، ويبقى الطلب غير مدفوع.",
  descriptionEn: "TEST ONLY — no money is collected; orders remain unpaid.",
  isActive: true,
  isTestFixture: true,
  sortOrder: 900,
};

function assertOwnedFixture(
  actual: { nameEn: string },
  expectedName: string,
): void {
  if (
    actual.nameEn !== expectedName ||
    !expectedName.startsWith("TEST ONLY —")
  ) {
    throw new Error(
      "A reserved HoneyFlow test-fixture identifier is already used by non-test data; no rows were changed.",
    );
  }
}

async function upsertProduct(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  categoryId: string,
  fixture: (typeof testProducts)[number],
) {
  const [existing] = await tx
    .select({
      id: products.id,
      nameEn: products.nameEn,
      categoryId: products.categoryId,
    })
    .from(products)
    .where(eq(products.slug, fixture.slug))
    .limit(1);
  if (existing) {
    assertOwnedFixture(existing, fixture.nameEn);
    if (existing.categoryId !== categoryId) {
      throw new Error("A HoneyFlow test product points to an unexpected category.");
    }
    await tx
      .update(products)
      .set({
        nameAr: fixture.nameAr,
        nameEn: fixture.nameEn,
        descriptionAr: fixture.descriptionAr,
        descriptionEn: fixture.descriptionEn,
        isSample: false,
        weight: 250,
        weightUnit: "g",
        retailPrice: fixture.retailPrice,
        professionalPrice: null,
        priceCurrency: "SYP",
        availability: "available",
        status: "published",
        featured: false,
        popular: false,
        sortOrder: fixture.sortOrder,
      })
      .where(eq(products.id, existing.id));
  } else {
    await tx.insert(products).values({
      slug: fixture.slug,
      categoryId,
      nameAr: fixture.nameAr,
      nameEn: fixture.nameEn,
      descriptionAr: fixture.descriptionAr,
      descriptionEn: fixture.descriptionEn,
      isSample: false,
      weight: 250,
      weightUnit: "g",
      retailPrice: fixture.retailPrice,
      professionalPrice: null,
      priceCurrency: "SYP",
      availability: "available",
      stockQuantity: fixture.stockQuantity,
      status: "published",
      featured: false,
      popular: false,
      sortOrder: fixture.sortOrder,
    });
  }

  const [product] = await tx
    .select({ id: products.id })
    .from(products)
    .where(eq(products.slug, fixture.slug))
    .limit(1);
  if (!product) throw new Error("HoneyFlow test product could not be loaded.");

  const [image] = await tx
    .select({ id: productImages.id, imageRef: productImages.imageRef })
    .from(productImages)
    .where(eq(productImages.productId, product.id))
    .limit(1);
  if (image) {
    if (!image.imageRef.startsWith("placeholder:product:hf-test-")) {
      throw new Error("A HoneyFlow test product has a non-test image reference.");
    }
    await tx
      .update(productImages)
      .set({
        imageRef: fixture.imageRef,
        altAr: fixture.altAr,
        altEn: fixture.altEn,
        isPrimary: true,
        sortOrder: 0,
      })
      .where(eq(productImages.id, image.id));
  } else {
    await tx.insert(productImages).values({
      productId: product.id,
      imageRef: fixture.imageRef,
      altAr: fixture.altAr,
      altEn: fixture.altEn,
      isPrimary: true,
      sortOrder: 0,
    });
  }
}

export async function seedDevelopmentTestFixtures(): Promise<void> {
  assertDevelopmentTestMode("Test fixture seeding");
  await db.transaction(async (tx) => {
    const [existingCategory] = await tx
      .select({
        id: productCategories.id,
        nameEn: productCategories.nameEn,
      })
      .from(productCategories)
      .where(eq(productCategories.slug, category.slug))
      .limit(1);
    let categoryId: string;
    if (existingCategory) {
      assertOwnedFixture(existingCategory, category.nameEn);
      categoryId = existingCategory.id;
      await tx
        .update(productCategories)
        .set(category)
        .where(eq(productCategories.id, categoryId));
    } else {
      const [createdCategory] = await tx
        .insert(productCategories)
        .values(category)
        .returning({ id: productCategories.id });
      if (!createdCategory) throw new Error("HoneyFlow test category could not be created.");
      categoryId = createdCategory.id;
    }

    for (const fixture of testProducts) {
      await upsertProduct(tx, categoryId, fixture);
    }

    const [existingDelivery] = await tx
      .select({
        id: deliveryMethods.id,
        nameEn: deliveryMethods.nameEn,
      })
      .from(deliveryMethods)
      .where(
        and(
          eq(deliveryMethods.code, deliveryFixture.code),
          eq(deliveryMethods.isTestFixture, true),
        ),
      )
      .limit(1);
    if (existingDelivery) {
      assertOwnedFixture(existingDelivery, deliveryFixture.nameEn);
      await tx
        .update(deliveryMethods)
        .set(deliveryFixture)
        .where(eq(deliveryMethods.id, existingDelivery.id));
    } else {
      await tx.insert(deliveryMethods).values(deliveryFixture);
    }

    const [existingPayment] = await tx
      .select({
        id: paymentMethods.id,
        nameEn: paymentMethods.nameEn,
      })
      .from(paymentMethods)
      .where(
        and(
          eq(paymentMethods.code, paymentFixture.code),
          eq(paymentMethods.isTestFixture, true),
        ),
      )
      .limit(1);
    if (existingPayment) {
      assertOwnedFixture(existingPayment, paymentFixture.nameEn);
      await tx
        .update(paymentMethods)
        .set(paymentFixture)
        .where(eq(paymentMethods.id, existingPayment.id));
    } else {
      await tx.insert(paymentMethods).values(paymentFixture);
    }
  });
  process.stdout.write("HoneyFlow development test products and checkout options are ready.\n");
}

export async function resetDevelopmentTestAccounts(): Promise<void> {
  assertDevelopmentTestMode("Test data reset");
  await db.transaction(async (tx) => {
    const fixtureUsers = await tx
      .select({ id: users.id })
      .from(users)
      .innerJoin(userProfiles, eq(userProfiles.userId, users.id))
      .where(
        and(
          like(users.email, "hf-test-%@example.test"),
          sql`${userProfiles.profileInfo}->>${HONEYFLOW_TEST_ACCOUNT_MARKER} = 'true'`,
        ),
      );
    const fixtureUserIds = fixtureUsers.map((user) => user.id);
    if (fixtureUserIds.length > 0) {
      await tx.delete(users).where(inArray(users.id, fixtureUserIds));
    }

    for (const fixture of testProducts) {
      const [product] = await tx
        .select({
          id: products.id,
          nameEn: products.nameEn,
          descriptionEn: products.descriptionEn,
        })
        .from(products)
        .where(eq(products.slug, fixture.slug))
        .limit(1);
      if (!product) continue;
      assertOwnedFixture(product, fixture.nameEn);
      await tx
        .update(products)
        .set({
          stockQuantity: fixture.stockQuantity,
          availability: "available",
          status: "published",
        })
        .where(eq(products.id, product.id));
    }
  });
  process.stdout.write(
    "Reset marked test accounts and their linked data; restored test stock. Test catalog and options remain ready.\n",
  );
}

async function main() {
  assertDevelopmentTestMode("HoneyFlow test fixtures");
  const action = process.argv[2] ?? "status";
  if (action === "seed") {
    await seedDevelopmentTestFixtures();
    return;
  }
  if (action === "reset") {
    const confirmation = process.env.HONEYFLOW_CONFIRM_TEST_RESET;
    if (confirmation !== "YES") {
      throw new Error(
        "To reset only marked development test accounts and stock, add HONEYFLOW_CONFIRM_TEST_RESET=YES to this command.",
      );
    }
    await resetDevelopmentTestAccounts();
    return;
  }
  if (action === "status") {
    const [accountCount] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(users)
      .innerJoin(userProfiles, eq(userProfiles.userId, users.id))
      .where(
        and(
          like(users.email, "hf-test-%@example.test"),
          sql`${userProfiles.profileInfo}->>${HONEYFLOW_TEST_ACCOUNT_MARKER} = 'true'`,
        ),
      );
    const productCount = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(products)
      .where(inArray(products.slug, testProducts.map((product) => product.slug)));
    const [delivery] = await db
      .select({ code: deliveryMethods.code })
      .from(deliveryMethods)
      .where(
        and(
          eq(deliveryMethods.code, deliveryFixture.code),
          eq(deliveryMethods.isTestFixture, true),
          eq(deliveryMethods.nameEn, deliveryFixture.nameEn),
        ),
      )
      .limit(1);
    const [payment] = await db
      .select({ code: paymentMethods.code })
      .from(paymentMethods)
      .where(
        and(
          eq(paymentMethods.code, paymentFixture.code),
          eq(paymentMethods.isTestFixture, true),
          eq(paymentMethods.nameEn, paymentFixture.nameEn),
        ),
      )
      .limit(1);
    process.stdout.write(
      `Marked test accounts: ${accountCount?.count ?? 0}; reserved test products: ${productCount.reduce((sum, row) => sum + row.count, 0)}; test delivery option: ${delivery ? "ready" : "missing"}; test payment option: ${payment ? "ready" : "missing"}.\n`,
    );
    return;
  }
  throw new Error("Use seed, reset, or status.");
}

try {
  await main();
} catch (error) {
  process.stderr.write(
    `${error instanceof Error ? error.message : "HoneyFlow test fixture operation failed."}\n`,
  );
  process.exitCode = 1;
} finally {
  await pool.end().catch(() => undefined);
}
