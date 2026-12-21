import {
  and,
  asc,
  desc,
  eq,
  gt,
  gte,
  ilike,
  inArray,
  isNull,
  isNotNull,
  lt,
  lte,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import type {
  CatalogProduct,
  ProductFamilyDetailResult,
  ProductPageResult,
  ProductCategory as ProductCategoryResponse,
} from "@workspace/api-zod";
import {
  db,
  productCategories,
  productFamilies,
  productImages,
  products,
  type ProductContentItem,
} from "@workspace/db";

export type CatalogSort =
  | "catalog"
  | "popular"
  | "newest"
  | "price_asc"
  | "price_desc"
  | "name_asc"
  | "relevance";
export type CatalogCursor = {
  sortBy: CatalogSort;
  id: string;
  sortOrder?: number;
  popular?: boolean;
  createdAt?: string;
  price?: number | null;
  name?: string;
  relevanceRank?: number;
};
export type CatalogFilters = {
  q?: string;
  category?: string;
  minPrice?: number;
  maxPrice?: number;
  weight?: number;
  weightUnit?: "g" | "kg" | "ml";
  availability: "available" | "unavailable" | "all";
  featuredOnly: boolean;
  sortBy: CatalogSort;
  locale: "ar" | "en";
  limit: number;
  cursor?: CatalogCursor;
};

function encodeCursor(cursor: CatalogCursor): string {
  return Buffer.from(JSON.stringify(cursor)).toString("base64url");
}

const catalogSorts: CatalogSort[] = [
  "catalog",
  "popular",
  "newest",
  "price_asc",
  "price_desc",
  "name_asc",
  "relevance",
];

export function decodeCatalogCursor(value: string): CatalogCursor | null {
  try {
    const parsed: unknown = JSON.parse(
      Buffer.from(value, "base64url").toString("utf8"),
    );
    if (
      typeof parsed !== "object" ||
      parsed === null ||
      !("id" in parsed) ||
      typeof parsed.id !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        parsed.id,
      )
    ) {
      return null;
    }
    if (
      !("sortBy" in parsed) ||
      typeof parsed.sortBy !== "string" ||
      !catalogSorts.includes(parsed.sortBy as CatalogSort)
    ) return null;
    const sortBy = parsed.sortBy as CatalogSort;
    const sortOrder =
      "sortOrder" in parsed &&
      typeof parsed.sortOrder === "number" &&
      Number.isInteger(parsed.sortOrder)
        ? parsed.sortOrder
        : undefined;
    const base = { sortBy, id: parsed.id };
    switch (sortBy) {
      case "catalog":
        return sortOrder === undefined ? null : { ...base, sortOrder };
      case "popular":
        return sortOrder === undefined ||
          !("popular" in parsed) ||
          typeof parsed.popular !== "boolean"
          ? null
          : { ...base, sortOrder, popular: parsed.popular };
      case "newest":
        return !("createdAt" in parsed) ||
          typeof parsed.createdAt !== "string" ||
          !Number.isFinite(Date.parse(parsed.createdAt))
          ? null
          : { ...base, createdAt: parsed.createdAt };
      case "price_asc":
      case "price_desc":
        return !("price" in parsed) ||
          (parsed.price !== null &&
            (typeof parsed.price !== "number" || !Number.isFinite(parsed.price)))
          ? null
          : { ...base, price: parsed.price as number | null };
      case "name_asc":
        return !("name" in parsed) || typeof parsed.name !== "string"
          ? null
          : { ...base, name: parsed.name };
      case "relevance":
        return sortOrder === undefined ||
          !("relevanceRank" in parsed) ||
          typeof parsed.relevanceRank !== "number" ||
          !Number.isInteger(parsed.relevanceRank) ||
          parsed.relevanceRank < 0 ||
          parsed.relevanceRank > 3
          ? null
          : { ...base, sortOrder, relevanceRank: parsed.relevanceRank };
    }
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
    familySlug: string | null;
    familyNameAr: string | null;
    familyNameEn: string | null;
    sizeLabelAr: string | null;
    sizeLabelEn: string | null;
    nameAr: string;
    nameEn: string;
    descriptionAr: string;
    descriptionEn: string;
    benefitsAr: ProductContentItem[] | null;
    benefitsEn: ProductContentItem[] | null;
    specsAr: ProductContentItem[] | null;
    specsEn: ProductContentItem[] | null;
    isSample: boolean;
    weight: number | null;
    weightUnit: "g" | "kg" | "ml";
    originAr: string | null;
    originEn: string | null;
    retailPrice: number | null;
    professionalPrice: number | null;
    priceCurrency: "SYP" | null;
    availability: "available" | "unavailable";
    stockQuantity: number | null;
    featured: boolean;
    popular: boolean;
  },
  images: CatalogProduct["images"],
  includeProfessionalPrice = false,
): CatalogProduct {
  return {
    id: row.id,
    slug: row.slug,
      family: row.familySlug
        ? {
            slug: row.familySlug,
            nameAr: row.familyNameAr ?? "",
            nameEn: row.familyNameEn ?? "",
          }
        : null,
      sizeLabelAr: row.sizeLabelAr,
      sizeLabelEn: row.sizeLabelEn,
    category: {
      slug: row.categorySlug,
      nameAr: row.categoryNameAr,
      nameEn: row.categoryNameEn,
    },
    nameAr: row.nameAr,
    nameEn: row.nameEn,
    descriptionAr: row.descriptionAr,
    descriptionEn: row.descriptionEn,
    benefitsAr: row.benefitsAr,
    benefitsEn: row.benefitsEn,
    specsAr: row.specsAr,
    specsEn: row.specsEn,
    isSample: row.isSample,
    weight: row.weight,
    weightUnit: row.weightUnit,
    originAr: row.originAr,
    originEn: row.originEn,
    retailPrice:
      row.isSample || row.priceCurrency !== "SYP" ? null : row.retailPrice,
    priceCurrency: row.priceCurrency,
    ...(includeProfessionalPrice &&
    !row.isSample &&
    row.priceCurrency === "SYP"
      ? { professionalPrice: row.professionalPrice }
      : {}),
    availability: row.availability,
    canPurchase: Boolean(
      !row.isSample &&
        row.priceCurrency === "SYP" &&
        row.availability === "available" &&
        row.stockQuantity !== null &&
        row.stockQuantity > 0 &&
        (includeProfessionalPrice
          ? row.professionalPrice !== null && row.professionalPrice > 0
          : row.retailPrice !== null && row.retailPrice > 0),
    ),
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

function visiblePriceExpression(includeProfessionalPrice: boolean) {
  const priceColumn = includeProfessionalPrice
    ? products.professionalPrice
    : products.retailPrice;
  return sql<number | null>`case
    when ${products.isSample}
      or ${products.priceCurrency} is distinct from 'SYP'
    then null
    else ${priceColumn}
  end`.mapWith((value) => (value === null ? null : Number(value)));
}

function buildCatalogConditions(
  filters: Pick<
    CatalogFilters,
    | "q"
    | "category"
    | "availability"
    | "featuredOnly"
    | "minPrice"
    | "maxPrice"
    | "weight"
    | "weightUnit"
  >,
  visiblePrice: SQL,
): SQL[] {
  const conditions: SQL[] = [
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
    const exactProductId =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        filters.q,
      );
    conditions.push(
      or(
        ilike(products.nameAr, search),
        ilike(products.nameEn, search),
        ilike(products.slug, search),
        ilike(products.descriptionAr, search),
        ilike(products.descriptionEn, search),
        ilike(products.originAr, search),
        ilike(products.originEn, search),
        ilike(productCategories.nameAr, search),
        ilike(productCategories.nameEn, search),
        sql`${products.weight}::text ilike ${search}`,
        ...(exactProductId ? [eq(products.id, filters.q)] : []),
      )!,
    );
  }
  if (filters.minPrice !== undefined) {
    conditions.push(gte(visiblePrice, filters.minPrice));
  }
  if (filters.maxPrice !== undefined) {
    conditions.push(lte(visiblePrice, filters.maxPrice));
  }
  if (filters.weight !== undefined && filters.weightUnit) {
    conditions.push(
      eq(products.weight, filters.weight),
      eq(products.weightUnit, filters.weightUnit),
    );
  }
  return conditions;
}

function relevanceRankExpression(query: string) {
  const term = query.trim().toLocaleLowerCase();
  return sql<number>`case
    when lower(${products.nameAr}) = ${term}
      or lower(${products.nameEn}) = ${term} then 0
    when position(${term} in lower(${products.nameAr})) = 1
      or position(${term} in lower(${products.nameEn})) = 1 then 1
    when lower(${productCategories.nameAr}) = ${term}
      or lower(${productCategories.nameEn}) = ${term} then 2
    when position(${term} in lower(${productCategories.nameAr})) = 1
      or position(${term} in lower(${productCategories.nameEn})) = 1 then 3
    else 4
  end`;
}

export async function getCatalogFilterOptions(
  filters: Pick<CatalogFilters, "q" | "category">,
  includeProfessionalPrice = false,
) {
  const visiblePrice = visiblePriceExpression(includeProfessionalPrice);
  const conditions = buildCatalogConditions(
    {
      ...filters,
      availability: "all",
      featuredOnly: false,
    },
    visiblePrice,
  );
  const [packageSizes, [priceRange]] = await Promise.all([
    db
      .selectDistinct({
        weight: products.weight,
        weightUnit: products.weightUnit,
      })
      .from(products)
      .innerJoin(
        productCategories,
        eq(products.categoryId, productCategories.id),
      )
      .where(and(...conditions))
      .orderBy(asc(products.weightUnit), asc(products.weight)),
    db
      .select({
        min: sql<number | null>`min(${visiblePrice})`.mapWith((value) =>
          value === null ? null : Number(value),
        ),
        max: sql<number | null>`max(${visiblePrice})`.mapWith((value) =>
          value === null ? null : Number(value),
        ),
      })
      .from(products)
      .innerJoin(
        productCategories,
        eq(products.categoryId, productCategories.id),
      )
      .where(and(...conditions, isNotNull(visiblePrice))),
  ]);

  const minPrice = priceRange?.min ?? null;
  const maxPrice = priceRange?.max ?? null;
  return {
    packageSizes: packageSizes
      .filter(
        (size): size is typeof size & { weight: number } =>
          size.weight !== null && size.weight > 0,
      )
      .sort((left, right) => {
        const normalizedLeft =
          left.weightUnit === "kg" ? left.weight * 1000 : left.weight;
        const normalizedRight =
          right.weightUnit === "kg" ? right.weight * 1000 : right.weight;
        if (left.weightUnit === "ml" || right.weightUnit === "ml") {
          if (left.weightUnit !== right.weightUnit) {
            return left.weightUnit === "ml" ? 1 : -1;
          }
        }
        return normalizedLeft - normalizedRight;
      }),
    priceRange:
      minPrice === null || maxPrice === null ? null : { min: minPrice, max: maxPrice },
  };
}

function cursorCondition(
  filters: CatalogFilters,
  visiblePrice: SQL,
  nameSortValue: SQL,
  relevanceRank: SQL,
): SQL | null {
  const cursor = filters.cursor;
  if (!cursor) return null;
  const afterId = gt(products.id, cursor.id);
  switch (filters.sortBy) {
    case "catalog": {
      if (cursor.sortOrder === undefined) return null;
      return or(
        gt(products.sortOrder, cursor.sortOrder),
        and(eq(products.sortOrder, cursor.sortOrder), afterId),
      )!;
    }
    case "popular": {
      if (cursor.sortOrder === undefined || cursor.popular === undefined) {
        return null;
      }
      const sameSortOrderAfterCursor = or(
        gt(products.sortOrder, cursor.sortOrder),
        and(eq(products.sortOrder, cursor.sortOrder), afterId),
      )!;
      return cursor.popular
        ? or(
            eq(products.popular, false),
            and(eq(products.popular, true), sameSortOrderAfterCursor),
          )!
        : and(eq(products.popular, false), sameSortOrderAfterCursor)!;
    }
    case "newest": {
      if (!cursor.createdAt) return null;
      const createdAt = new Date(cursor.createdAt);
      return or(
        lt(products.createdAt, createdAt),
        and(eq(products.createdAt, createdAt), afterId),
      )!;
    }
    case "price_asc":
    case "price_desc": {
      if (!("price" in cursor)) return null;
      if (cursor.price === null) {
        return and(isNull(visiblePrice), afterId)!;
      }
      const comparison =
        filters.sortBy === "price_asc"
          ? gt(visiblePrice, cursor.price)
          : lt(visiblePrice, cursor.price);
      return or(
        comparison,
        isNull(visiblePrice),
        and(eq(visiblePrice, cursor.price), afterId),
      )!;
    }
    case "name_asc": {
      if (cursor.name === undefined) return null;
      return or(
        gt(nameSortValue, cursor.name),
        and(eq(nameSortValue, cursor.name), afterId),
      )!;
    }
    case "relevance": {
      if (
        cursor.relevanceRank === undefined ||
        cursor.sortOrder === undefined
      ) return null;
      return or(
        gt(relevanceRank, cursor.relevanceRank),
        and(
          eq(relevanceRank, cursor.relevanceRank),
          gt(products.sortOrder, cursor.sortOrder),
        ),
        and(
          eq(relevanceRank, cursor.relevanceRank),
          eq(products.sortOrder, cursor.sortOrder),
          afterId,
        ),
      )!;
    }
  }
}

export async function listCatalogProducts(
  filters: CatalogFilters,
  includeProfessionalPrice = false,
): Promise<ProductPageResult> {
  const visiblePrice = visiblePriceExpression(includeProfessionalPrice);
  const nameSortValue =
    filters.locale === "ar"
      ? sql<string>`lower(${products.nameAr})`
      : sql<string>`lower(${products.nameEn})`;
  const relevanceRank = relevanceRankExpression(filters.q ?? "");
  const conditions = buildCatalogConditions(filters, visiblePrice);
  const listConditions = [...conditions];
  const afterCursor = cursorCondition(
    filters,
    visiblePrice,
    nameSortValue,
    relevanceRank,
  );
  if (afterCursor) listConditions.push(afterCursor);

  let orderBy: SQL[];
  switch (filters.sortBy) {
    case "popular":
      orderBy = [
        desc(products.popular),
        asc(products.sortOrder),
        asc(products.id),
      ];
      break;
    case "newest":
      orderBy = [desc(products.createdAt), asc(products.id)];
      break;
    case "price_asc":
      orderBy = [sql`${visiblePrice} asc nulls last`, asc(products.id)];
      break;
    case "price_desc":
      orderBy = [sql`${visiblePrice} desc nulls last`, asc(products.id)];
      break;
    case "name_asc":
      orderBy = [asc(nameSortValue), asc(products.id)];
      break;
    case "relevance":
      orderBy = [
        asc(relevanceRank),
        asc(products.sortOrder),
        asc(products.id),
      ];
      break;
    case "catalog":
      orderBy = [asc(products.sortOrder), asc(products.id)];
      break;
  }

  const [countRows, rows] = await Promise.all([
    db
      .select({ totalCount: sql<number>`count(${products.id})::int` })
      .from(products)
      .innerJoin(
        productCategories,
        eq(products.categoryId, productCategories.id),
      )
      .where(and(...conditions)),
    db
      .select({
      id: products.id,
      slug: products.slug,
      categorySlug: productCategories.slug,
      categoryNameAr: productCategories.nameAr,
      categoryNameEn: productCategories.nameEn,
      familySlug: productFamilies.slug,
      familyNameAr: productFamilies.nameAr,
      familyNameEn: productFamilies.nameEn,
      sizeLabelAr: products.sizeLabelAr,
      sizeLabelEn: products.sizeLabelEn,
      nameAr: products.nameAr,
      nameEn: products.nameEn,
      descriptionAr: products.descriptionAr,
      descriptionEn: products.descriptionEn,
      benefitsAr: products.benefitsAr,
      benefitsEn: products.benefitsEn,
      specsAr: products.specsAr,
      specsEn: products.specsEn,
      isSample: products.isSample,
      weight: products.weight,
      weightUnit: products.weightUnit,
      originAr: products.originAr,
      originEn: products.originEn,
      retailPrice: products.retailPrice,
      professionalPrice: products.professionalPrice,
      priceCurrency: products.priceCurrency,
      availability: products.availability,
      stockQuantity: products.stockQuantity,
      featured: products.featured,
      popular: products.popular,
      sortOrder: products.sortOrder,
       createdAt: products.createdAt,
       visiblePrice,
       nameSortValue,
       relevanceRank,
      })
      .from(products)
      .innerJoin(
        productCategories,
        eq(products.categoryId, productCategories.id),
      )
      .leftJoin(productFamilies, eq(products.familyId, productFamilies.id))
      .where(and(...listConditions))
      .orderBy(...orderBy)
      .limit(filters.limit + 1),
  ]);

  const hasMore = rows.length > filters.limit;
  const pageRows = hasMore ? rows.slice(0, filters.limit) : rows;
  const imagesByProduct = await readImages(pageRows.map((row) => row.id));
  const items = pageRows.map((row) =>
    toCatalogProduct(
      row,
      imagesByProduct.get(row.id) ?? [],
      includeProfessionalPrice,
    ),
  );
  const lastRow = pageRows.at(-1);
  const nextCursor: CatalogCursor | null =
    hasMore && lastRow
      ? (() => {
          const base = { sortBy: filters.sortBy, id: lastRow.id };
          switch (filters.sortBy) {
            case "catalog":
              return { ...base, sortOrder: lastRow.sortOrder };
            case "popular":
              return {
                ...base,
                sortOrder: lastRow.sortOrder,
                popular: lastRow.popular,
              };
            case "newest":
              return { ...base, createdAt: lastRow.createdAt.toISOString() };
            case "price_asc":
            case "price_desc":
              return { ...base, price: lastRow.visiblePrice };
            case "name_asc":
              return { ...base, name: lastRow.nameSortValue };
            case "relevance":
              return {
                ...base,
                sortOrder: lastRow.sortOrder,
                relevanceRank: lastRow.relevanceRank,
              };
          }
        })()
      : null;

  return {
    items,
    nextCursor: nextCursor ? encodeCursor(nextCursor) : null,
    hasMore,
    totalCount: countRows[0]?.totalCount ?? 0,
  };
}

export async function getCatalogProduct(
  slug: string,
  includeProfessionalPrice = false,
): Promise<CatalogProduct | null> {
  const [row] = await db
    .select({
      id: products.id,
      slug: products.slug,
      categorySlug: productCategories.slug,
      categoryNameAr: productCategories.nameAr,
      categoryNameEn: productCategories.nameEn,
      familySlug: productFamilies.slug,
      familyNameAr: productFamilies.nameAr,
      familyNameEn: productFamilies.nameEn,
      sizeLabelAr: products.sizeLabelAr,
      sizeLabelEn: products.sizeLabelEn,
      nameAr: products.nameAr,
      nameEn: products.nameEn,
      descriptionAr: products.descriptionAr,
      descriptionEn: products.descriptionEn,
      benefitsAr: products.benefitsAr,
      benefitsEn: products.benefitsEn,
      specsAr: products.specsAr,
      specsEn: products.specsEn,
      isSample: products.isSample,
      weight: products.weight,
      weightUnit: products.weightUnit,
      originAr: products.originAr,
      originEn: products.originEn,
      retailPrice: products.retailPrice,
      professionalPrice: products.professionalPrice,
      priceCurrency: products.priceCurrency,
      availability: products.availability,
      stockQuantity: products.stockQuantity,
      featured: products.featured,
      popular: products.popular,
    })
    .from(products)
    .innerJoin(productCategories, eq(products.categoryId, productCategories.id))
    .leftJoin(productFamilies, eq(products.familyId, productFamilies.id))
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
  return toCatalogProduct(
    row,
    imagesByProduct.get(row.id) ?? [],
    includeProfessionalPrice,
  );
}

export async function getCatalogProductFamily(
  slug: string,
  includeProfessionalPrice = false,
): Promise<ProductFamilyDetailResult | null> {
  const [family] = await db
    .select({
      id: productFamilies.id,
      slug: productFamilies.slug,
      nameAr: productFamilies.nameAr,
      nameEn: productFamilies.nameEn,
      categorySlug: productCategories.slug,
      categoryNameAr: productCategories.nameAr,
      categoryNameEn: productCategories.nameEn,
    })
    .from(productFamilies)
    .innerJoin(
      productCategories,
      eq(productFamilies.categoryId, productCategories.id),
    )
    .where(
      and(
        eq(productFamilies.slug, slug),
        eq(productCategories.isActive, true),
      ),
    )
    .limit(1);
  if (!family) return null;

  const rows = await db
    .select({
      id: products.id,
      slug: products.slug,
      categorySlug: productCategories.slug,
      categoryNameAr: productCategories.nameAr,
      categoryNameEn: productCategories.nameEn,
      familySlug: productFamilies.slug,
      familyNameAr: productFamilies.nameAr,
      familyNameEn: productFamilies.nameEn,
      sizeLabelAr: products.sizeLabelAr,
      sizeLabelEn: products.sizeLabelEn,
      nameAr: products.nameAr,
      nameEn: products.nameEn,
      descriptionAr: products.descriptionAr,
      descriptionEn: products.descriptionEn,
      benefitsAr: products.benefitsAr,
      benefitsEn: products.benefitsEn,
      specsAr: products.specsAr,
      specsEn: products.specsEn,
      isSample: products.isSample,
      weight: products.weight,
      weightUnit: products.weightUnit,
      originAr: products.originAr,
      originEn: products.originEn,
      retailPrice: products.retailPrice,
      professionalPrice: products.professionalPrice,
      priceCurrency: products.priceCurrency,
      availability: products.availability,
      stockQuantity: products.stockQuantity,
      featured: products.featured,
      popular: products.popular,
    })
    .from(products)
    .innerJoin(productCategories, eq(products.categoryId, productCategories.id))
    .innerJoin(productFamilies, eq(products.familyId, productFamilies.id))
    .where(
      and(
        eq(productFamilies.id, family.id),
        eq(products.status, "published"),
        eq(productCategories.isActive, true),
      ),
    )
    .orderBy(
      asc(products.weightUnit),
      asc(products.weight),
      asc(products.sortOrder),
      asc(products.id),
    );
  const imagesByProduct = await readImages(rows.map((row) => row.id));
  return {
    family: {
      slug: family.slug,
      nameAr: family.nameAr,
      nameEn: family.nameEn,
      category: {
        slug: family.categorySlug,
        nameAr: family.categoryNameAr,
        nameEn: family.categoryNameEn,
      },
      variants: rows.map((row) =>
        toCatalogProduct(
          row,
          imagesByProduct.get(row.id) ?? [],
          includeProfessionalPrice,
        ),
      ),
    },
  };
}
