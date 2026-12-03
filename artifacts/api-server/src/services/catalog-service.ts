import { and, asc, desc, eq, gt, ilike, inArray, or, sql } from "drizzle-orm";
import type {
  CatalogProduct,
  ProductPageResult,
  ProductCategory as ProductCategoryResponse,
} from "@workspace/api-zod";
import { db, productCategories, productImages, products } from "@workspace/db";

export type CatalogCursor = { sortOrder: number; id: string };
export type CatalogFilters = {
  q?: string;
  category?: string;
  availability: "available" | "unavailable" | "all";
  featuredOnly: boolean;
  limit: number;
  cursor?: CatalogCursor;
};

function encodeCursor(cursor: CatalogCursor): string {
  return Buffer.from(JSON.stringify(cursor)).toString("base64url");
}

export function decodeCatalogCursor(value: string): CatalogCursor | null {
  try {
    const parsed: unknown = JSON.parse(
      Buffer.from(value, "base64url").toString("utf8"),
    );
    if (
      typeof parsed !== "object" ||
      parsed === null ||
      !("sortOrder" in parsed) ||
      !("id" in parsed) ||
      typeof parsed.sortOrder !== "number" ||
      !Number.isInteger(parsed.sortOrder) ||
      typeof parsed.id !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        parsed.id,
      )
    ) {
      return null;
    }
    return { sortOrder: parsed.sortOrder, id: parsed.id };
  } catch {
    return null;
  }
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}

async function readImages(productIds: string[]) {
  if (productIds.length === 0)
    return new Map<string, CatalogProduct["images"]>();

  const rows = await db
    .select({
      id: productImages.id,
      productId: productImages.productId,
      imageRef: productImages.imageRef,
      altAr: productImages.altAr,
      altEn: productImages.altEn,
      isPrimary: productImages.isPrimary,
      sortOrder: productImages.sortOrder,
    })
    .from(productImages)
    .where(inArray(productImages.productId, productIds))
    .orderBy(
      desc(productImages.isPrimary),
      asc(productImages.sortOrder),
      asc(productImages.id),
    );

  const imagesByProduct = new Map<string, CatalogProduct["images"]>();
  for (const row of rows) {
    const images = imagesByProduct.get(row.productId) ?? [];
    images.push({
      id: row.id,
      imageRef: row.imageRef,
      altAr: row.altAr,
      altEn: row.altEn,
      isPrimary: row.isPrimary,
      sortOrder: row.sortOrder,
    });
    imagesByProduct.set(row.productId, images);
  }
  return imagesByProduct;
}

function toCatalogProduct(
  row: {
    id: string;
    slug: string;
    categorySlug: string;
    categoryNameAr: string;
    categoryNameEn: string;
    nameAr: string;
    nameEn: string;
    descriptionAr: string;
    descriptionEn: string;
    isSample: boolean;
    weight: number;
    weightUnit: "g" | "kg" | "ml";
    originAr: string | null;
    originEn: string | null;
    retailPrice: number | null;
    availability: "available" | "unavailable";
    featured: boolean;
    popular: boolean;
  },
  images: CatalogProduct["images"],
): CatalogProduct {
  return {
    id: row.id,
    slug: row.slug,
    category: {
      slug: row.categorySlug,
      nameAr: row.categoryNameAr,
      nameEn: row.categoryNameEn,
    },
    nameAr: row.nameAr,
    nameEn: row.nameEn,
    descriptionAr: row.descriptionAr,
    descriptionEn: row.descriptionEn,
    isSample: row.isSample,
    weight: row.weight,
    weightUnit: row.weightUnit,
    originAr: row.originAr,
    originEn: row.originEn,
    retailPrice: row.retailPrice,
    availability: row.availability,
    featured: row.featured,
    popular: row.popular,
    images,
  };
}

export async function listCatalogCategories(): Promise<{
  items: ProductCategoryResponse[];
}> {
  const rows = await db
    .select({
      id: productCategories.id,
      slug: productCategories.slug,
      nameAr: productCategories.nameAr,
      nameEn: productCategories.nameEn,
      descriptionAr: productCategories.descriptionAr,
      descriptionEn: productCategories.descriptionEn,
      iconKey: productCategories.iconKey,
      imageRef: productCategories.imageRef,
      imageAltAr: productCategories.imageAltAr,
      imageAltEn: productCategories.imageAltEn,
      sortOrder: productCategories.sortOrder,
      productCount: sql<number>`count(${products.id})::int`,
    })
    .from(productCategories)
    .leftJoin(
      products,
      and(
        eq(products.categoryId, productCategories.id),
        eq(products.status, "published"),
      ),
    )
    .where(eq(productCategories.isActive, true))
    .groupBy(
      productCategories.id,
      productCategories.slug,
      productCategories.nameAr,
      productCategories.nameEn,
      productCategories.descriptionAr,
      productCategories.descriptionEn,
      productCategories.iconKey,
      productCategories.imageRef,
      productCategories.imageAltAr,
      productCategories.imageAltEn,
      productCategories.sortOrder,
    )
    .orderBy(asc(productCategories.sortOrder), asc(productCategories.id));
  return { items: rows };
}

export async function listCatalogProducts(
  filters: CatalogFilters,
): Promise<ProductPageResult> {
  const conditions = [
    eq(products.status, "published"),
    eq(productCategories.isActive, true),
  ];
  if (filters.availability !== "all") {
    conditions.push(eq(products.availability, filters.availability));
  }
  if (filters.category) {
    conditions.push(eq(productCategories.slug, filters.category));
  }
  if (filters.featuredOnly) {
    conditions.push(eq(products.featured, true));
  }
  if (filters.q) {
    const search = `%${escapeLike(filters.q)}%`;
    conditions.push(
      or(
        ilike(products.nameAr, search),
        ilike(products.nameEn, search),
        ilike(products.descriptionAr, search),
        ilike(products.descriptionEn, search),
        ilike(products.originAr, search),
        ilike(products.originEn, search),
        ilike(productCategories.nameAr, search),
        ilike(productCategories.nameEn, search),
      )!,
    );
  }
  if (filters.cursor) {
    conditions.push(
      or(
        gt(products.sortOrder, filters.cursor.sortOrder),
        and(
          eq(products.sortOrder, filters.cursor.sortOrder),
          gt(products.id, filters.cursor.id),
        ),
      )!,
    );
  }

  const rows = await db
    .select({
      id: products.id,
      slug: products.slug,
      categorySlug: productCategories.slug,
      categoryNameAr: productCategories.nameAr,
      categoryNameEn: productCategories.nameEn,
      nameAr: products.nameAr,
      nameEn: products.nameEn,
      descriptionAr: products.descriptionAr,
      descriptionEn: products.descriptionEn,
      isSample: products.isSample,
      weight: products.weight,
      weightUnit: products.weightUnit,
      originAr: products.originAr,
      originEn: products.originEn,
      retailPrice: products.retailPrice,
      availability: products.availability,
      featured: products.featured,
      popular: products.popular,
      sortOrder: products.sortOrder,
    })
    .from(products)
    .innerJoin(productCategories, eq(products.categoryId, productCategories.id))
    .where(and(...conditions))
    .orderBy(asc(products.sortOrder), asc(products.id))
    .limit(filters.limit + 1);

  const hasMore = rows.length > filters.limit;
  const pageRows = hasMore ? rows.slice(0, filters.limit) : rows;
  const imagesByProduct = await readImages(pageRows.map((row) => row.id));
  const items = pageRows.map((row) =>
    toCatalogProduct(row, imagesByProduct.get(row.id) ?? []),
  );
  const lastRow = pageRows.at(-1);

  return {
    items,
    nextCursor:
      hasMore && lastRow
        ? encodeCursor({ sortOrder: lastRow.sortOrder, id: lastRow.id })
        : null,
    hasMore,
  };
}

export async function getCatalogProduct(
  slug: string,
): Promise<CatalogProduct | null> {
  const [row] = await db
    .select({
      id: products.id,
      slug: products.slug,
      categorySlug: productCategories.slug,
      categoryNameAr: productCategories.nameAr,
      categoryNameEn: productCategories.nameEn,
      nameAr: products.nameAr,
      nameEn: products.nameEn,
      descriptionAr: products.descriptionAr,
      descriptionEn: products.descriptionEn,
      isSample: products.isSample,
      weight: products.weight,
      weightUnit: products.weightUnit,
      originAr: products.originAr,
      originEn: products.originEn,
      retailPrice: products.retailPrice,
      availability: products.availability,
      featured: products.featured,
      popular: products.popular,
    })
    .from(products)
    .innerJoin(productCategories, eq(products.categoryId, productCategories.id))
    .where(
      and(
        eq(products.slug, slug),
        eq(products.status, "published"),
        eq(productCategories.isActive, true),
      ),
    )
    .limit(1);

  if (!row) return null;
  const imagesByProduct = await readImages([row.id]);
  return toCatalogProduct(row, imagesByProduct.get(row.id) ?? []);
}
