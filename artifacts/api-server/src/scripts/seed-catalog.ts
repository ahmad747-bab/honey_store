import {
  db,
  pool,
  productCategories,
  productImages,
  products,
} from "@workspace/db";
import { and, eq } from "drizzle-orm";
import { logger } from "../lib/logger";

type CategorySeed = {
  slug: string;
  nameAr: string;
  nameEn: string;
  iconKey: string;
  sortOrder: number;
  legacyNameAr?: string;
  legacyNameEn?: string;
};

const categorySeeds: CategorySeed[] = [
  {
    slug: "sidr",
    nameAr: "عسل السدر",
    nameEn: "Sidr Honey",
    iconKey: "flower",
    sortOrder: 0,
    legacyNameAr: "السدر",
    legacyNameEn: "Sidr",
  },
  {
    slug: "talah",
    nameAr: "عسل الطلح",
    nameEn: "Talah Honey",
    iconKey: "pine-tree",
    sortOrder: 1,
    legacyNameAr: "الطلح",
    legacyNameEn: "Talah",
  },
  {
    slug: "flowers",
    nameAr: "عسل الزهور",
    nameEn: "Flower Honey",
    iconKey: "flower-tulip-outline",
    sortOrder: 2,
    legacyNameAr: "الزهور",
    legacyNameEn: "Flowers",
  },
  {
    slug: "manuka",
    nameAr: "عسل المانوكا",
    nameEn: "Manuka Honey",
    iconKey: "plus-box-outline",
    sortOrder: 3,
    legacyNameAr: "المانوكا",
    legacyNameEn: "Manuka",
  },
  {
    slug: "natural-hive",
    nameAr: "منتجات الخلية الطبيعية والعكبر النقي",
    nameEn: "Natural Hive Products & Pure Propolis",
    iconKey: "hexagon-outline",
    sortOrder: 4,
  },
];

const productSeeds = [
  {
    slug: "sidr-doani-500g",
    categorySlug: "sidr",
    nameAr: "عسل سدر دوعني",
    nameEn: "Doani Sidr Honey",
    legacyDescriptionAr: "عسل سدر طبيعي من دوعن، مختار بعناية.",
    legacyDescriptionEn: "Carefully selected natural Sidr honey from Doan.",
    descriptionAr: "وصف تجريبي مؤقت — الوصف النهائي قيد الإعداد.",
    descriptionEn: "Sample description — final copy is pending.",
    isSample: true,
    weight: 500,
    weightUnit: "g" as const,
    originAr: "دوعن · حضرموت",
    originEn: "Doan · Hadhramaut",
    retailPrice: 185,
    availability: "available" as const,
    status: "published" as const,
    featured: true,
    popular: true,
    sortOrder: 0,
    imageRef: "placeholder:product:sidr-doani-500g",
    legacyImageRef: "asset:product-sidr-doani",
    altAr: "صورة منتج تجريبية مؤقتة",
    altEn: "Temporary sample product image",
  },
  {
    slug: "talah-hail-500g",
    categorySlug: "talah",
    nameAr: "عسل طلح حائل",
    nameEn: "Hail Talah Honey",
    legacyDescriptionAr: "عسل طلح طبيعي من منطقة حائل.",
    legacyDescriptionEn: "Natural Talah honey harvested in Hail.",
    descriptionAr: "وصف تجريبي مؤقت — الوصف النهائي قيد الإعداد.",
    descriptionEn: "Sample description — final copy is pending.",
    isSample: true,
    weight: 500,
    weightUnit: "g" as const,
    originAr: "حائل",
    originEn: "Hail",
    retailPrice: 145,
    availability: "available" as const,
    status: "published" as const,
    featured: true,
    popular: false,
    sortOrder: 1,
    imageRef: "placeholder:product:talah-hail-500g",
    legacyImageRef: "asset:product-talah-hail",
    altAr: "صورة منتج تجريبية مؤقتة",
    altEn: "Temporary sample product image",
  },
] as const;

try {
  await db.transaction(async (tx) => {
    for (const category of categorySeeds) {
      if (category.legacyNameAr && category.legacyNameEn) {
        await tx
          .update(productCategories)
          .set({ nameAr: category.nameAr, nameEn: category.nameEn })
          .where(
            and(
              eq(productCategories.slug, category.slug),
              eq(productCategories.nameAr, category.legacyNameAr),
              eq(productCategories.nameEn, category.legacyNameEn),
            ),
          );
      }

      await tx
        .insert(productCategories)
        .values({
          slug: category.slug,
          nameAr: category.nameAr,
          nameEn: category.nameEn,
          iconKey: category.iconKey,
          isActive: true,
          sortOrder: category.sortOrder,
        })
        .onConflictDoNothing({ target: productCategories.slug });
    }

    const categoryRows = await tx
      .select({ id: productCategories.id, slug: productCategories.slug })
      .from(productCategories);
    const categoryIds = new Map(
      categoryRows.map((category) => [category.slug, category.id]),
    );

    for (const seed of productSeeds) {
      const categoryId = categoryIds.get(seed.categorySlug);
      if (!categoryId) {
        throw new Error(
          `Seed category "${seed.categorySlug}" was not created.`,
        );
      }

      await tx
        .update(products)
        .set({
          descriptionAr: seed.descriptionAr,
          descriptionEn: seed.descriptionEn,
          isSample: true,
        })
        .where(
          and(
            eq(products.slug, seed.slug),
            eq(products.descriptionAr, seed.legacyDescriptionAr),
            eq(products.descriptionEn, seed.legacyDescriptionEn),
          ),
        );

      await tx
        .insert(products)
        .values({
          slug: seed.slug,
          categoryId,
          nameAr: seed.nameAr,
          nameEn: seed.nameEn,
          descriptionAr: seed.descriptionAr,
          descriptionEn: seed.descriptionEn,
          isSample: seed.isSample,
          weight: seed.weight,
          weightUnit: seed.weightUnit,
          originAr: seed.originAr,
          originEn: seed.originEn,
          retailPrice: seed.retailPrice,
          availability: seed.availability,
          status: seed.status,
          featured: seed.featured,
          popular: seed.popular,
          sortOrder: seed.sortOrder,
        })
        .onConflictDoNothing({ target: products.slug });

      const [product] = await tx
        .select({ id: products.id })
        .from(products)
        .where(eq(products.slug, seed.slug))
        .limit(1);
      if (!product) {
        throw new Error(`Seed product "${seed.slug}" was not created.`);
      }

      await tx
        .update(productImages)
        .set({
          imageRef: seed.imageRef,
          altAr: seed.altAr,
          altEn: seed.altEn,
          isPrimary: true,
          sortOrder: 0,
        })
        .where(
          and(
            eq(productImages.productId, product.id),
            eq(productImages.imageRef, seed.legacyImageRef),
          ),
        );

      const [existingImage] = await tx
        .select({ id: productImages.id })
        .from(productImages)
        .where(eq(productImages.productId, product.id))
        .limit(1);
      if (!existingImage) {
        await tx.insert(productImages).values({
          productId: product.id,
          imageRef: seed.imageRef,
          altAr: seed.altAr,
          altEn: seed.altEn,
          isPrimary: true,
          sortOrder: 0,
        });
      }
    }
  });
  logger.info(
    { categoryCount: categorySeeds.length, productCount: productSeeds.length },
    "HoneyFlow catalog seed completed",
  );
} catch (error) {
  logger.error({ error }, "HoneyFlow catalog seed failed");
  process.exitCode = 1;
} finally {
  await pool.end();
}
