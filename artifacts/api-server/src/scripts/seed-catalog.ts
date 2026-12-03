import {
  db,
  pool,
  productCategories,
  productImages,
  products,
} from "@workspace/db";
import { logger } from "../lib/logger";

const categorySeeds = [
  {
    slug: "sidr",
    nameAr: "السدر",
    nameEn: "Sidr",
    iconKey: "flower",
    sortOrder: 0,
  },
  {
    slug: "talah",
    nameAr: "الطلح",
    nameEn: "Talah",
    iconKey: "pine-tree",
    sortOrder: 1,
  },
  {
    slug: "flowers",
    nameAr: "الزهور",
    nameEn: "Flowers",
    iconKey: "flower-tulip-outline",
    sortOrder: 2,
  },
  {
    slug: "manuka",
    nameAr: "المانوكا",
    nameEn: "Manuka",
    iconKey: "plus-box-outline",
    sortOrder: 3,
  },
] as const;

const productSeeds = [
  {
    slug: "sidr-doani-500g",
    categorySlug: "sidr",
    nameAr: "عسل سدر دوعني",
    nameEn: "Doani Sidr Honey",
    descriptionAr: "عسل سدر طبيعي من دوعن، مختار بعناية.",
    descriptionEn: "Carefully selected natural Sidr honey from Doan.",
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
    imageRef: "asset:product-sidr-doani",
    altAr: "عبوة عسل سدر دوعني",
    altEn: "Jar of Doani Sidr honey",
  },
  {
    slug: "talah-hail-500g",
    categorySlug: "talah",
    nameAr: "عسل طلح حائل",
    nameEn: "Hail Talah Honey",
    descriptionAr: "عسل طلح طبيعي من منطقة حائل.",
    descriptionEn: "Natural Talah honey harvested in Hail.",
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
    imageRef: "asset:product-talah-hail",
    altAr: "عبوة عسل طلح حائل",
    altEn: "Jar of Hail Talah honey",
  },
] as const;

try {
  await db.transaction(async (tx) => {
    for (const category of categorySeeds) {
      await tx
        .insert(productCategories)
        .values({ ...category, isActive: true })
        .onConflictDoUpdate({
          target: productCategories.slug,
          set: {
            nameAr: category.nameAr,
            nameEn: category.nameEn,
            iconKey: category.iconKey,
            isActive: true,
            sortOrder: category.sortOrder,
          },
        });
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

      const [product] = await tx
        .insert(products)
        .values({
          slug: seed.slug,
          categoryId,
          nameAr: seed.nameAr,
          nameEn: seed.nameEn,
          descriptionAr: seed.descriptionAr,
          descriptionEn: seed.descriptionEn,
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
        .onConflictDoUpdate({
          target: products.slug,
          set: {
            categoryId,
            nameAr: seed.nameAr,
            nameEn: seed.nameEn,
            descriptionAr: seed.descriptionAr,
            descriptionEn: seed.descriptionEn,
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
          },
        })
        .returning({ id: products.id });

      await tx
        .insert(productImages)
        .values({
          productId: product.id,
          imageRef: seed.imageRef,
          altAr: seed.altAr,
          altEn: seed.altEn,
          isPrimary: true,
          sortOrder: 0,
        })
        .onConflictDoUpdate({
          target: [productImages.productId, productImages.imageRef],
          set: {
            altAr: seed.altAr,
            altEn: seed.altEn,
            isPrimary: true,
            sortOrder: 0,
          },
        });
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
