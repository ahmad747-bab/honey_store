import { asc, eq } from "drizzle-orm";
import type {
  AdminProductFamily,
  AdminProductFamilyAssignmentRequest,
  AdminProductFamilyCreateRequest,
  AdminProductFamilyUpdateRequest,
  AdminProductVariant,
} from "@workspace/api-zod";
import {
  db,
  productCategories,
  productFamilies,
  products,
  users,
} from "@workspace/db";
import { AuthError } from "../lib/auth/errors";

function getDatabaseErrorCode(error: unknown): string | null {
  if (!error || typeof error !== "object") return null;
  const candidate = error as {
    code?: string;
    cause?: { code?: string };
  };
  return candidate.code ?? candidate.cause?.code ?? null;
}

async function requireActiveAdmin(userId: string): Promise<void> {
  const [user] = await db
    .select({ accountType: users.accountType, status: users.status })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (!user || user.accountType !== "admin" || user.status !== "active") {
    throw new AuthError(403, "ADMIN_ONLY", "Administrator access is required.");
  }
}

function toAdminVariant(row: {
  id: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  sourceSku: string | null;
  sizeLabelAr: string | null;
  sizeLabelEn: string | null;
  weight: number | null;
  weightUnit: "g" | "kg" | "ml";
  retailPrice: number | null;
  professionalPrice: number | null;
  priceCurrency: "SYP" | null;
  availability: "available" | "unavailable";
  stockQuantity: number | null;
  status: "draft" | "published" | "archived";
}): AdminProductVariant {
  return {
    id: row.id,
    slug: row.slug,
    nameAr: row.nameAr,
    nameEn: row.nameEn,
    sourceSku: row.sourceSku,
    sizeLabelAr: row.sizeLabelAr,
    sizeLabelEn: row.sizeLabelEn,
    weight: row.weight,
    weightUnit: row.weightUnit,
    retailPrice: row.retailPrice,
    professionalPrice: row.professionalPrice,
    priceCurrency: row.priceCurrency,
    availability: row.availability,
    stockQuantity: row.stockQuantity,
    status: row.status,
  };
}

export async function getAdminProductFamilies(userId: string): Promise<{
  items: AdminProductFamily[];
  unassignedProducts: AdminProductVariant[];
}> {
  await requireActiveAdmin(userId);
  const [families, productRows] = await Promise.all([
    db
      .select({
        id: productFamilies.id,
        slug: productFamilies.slug,
        categoryId: productFamilies.categoryId,
        categoryNameAr: productCategories.nameAr,
        categoryNameEn: productCategories.nameEn,
        nameAr: productFamilies.nameAr,
        nameEn: productFamilies.nameEn,
      })
      .from(productFamilies)
      .innerJoin(
        productCategories,
        eq(productFamilies.categoryId, productCategories.id),
      )
      .orderBy(asc(productFamilies.nameAr), asc(productFamilies.id)),
    db
      .select({
        id: products.id,
        slug: products.slug,
        familyId: products.familyId,
        sourceSku: products.sourceSku,
        sizeLabelAr: products.sizeLabelAr,
        sizeLabelEn: products.sizeLabelEn,
        nameAr: products.nameAr,
        nameEn: products.nameEn,
        weight: products.weight,
        weightUnit: products.weightUnit,
        retailPrice: products.retailPrice,
        professionalPrice: products.professionalPrice,
        priceCurrency: products.priceCurrency,
        availability: products.availability,
        stockQuantity: products.stockQuantity,
        status: products.status,
        sortOrder: products.sortOrder,
      })
      .from(products)
      .orderBy(
        asc(products.familyId),
        asc(products.sortOrder),
        asc(products.weightUnit),
        asc(products.weight),
        asc(products.id),
      ),
  ]);

  const variantsByFamily = new Map<string, AdminProductVariant[]>();
  const unassignedProducts: AdminProductVariant[] = [];
  for (const row of productRows) {
    const variant = toAdminVariant(row);
    if (!row.familyId) {
      unassignedProducts.push(variant);
      continue;
    }
    const variants = variantsByFamily.get(row.familyId) ?? [];
    variants.push(variant);
    variantsByFamily.set(row.familyId, variants);
  }
  return {
    items: families.map((family) => ({
      ...family,
      variants: variantsByFamily.get(family.id) ?? [],
    })),
    unassignedProducts,
  };
}

export async function createAdminProductFamily(
  userId: string,
  input: AdminProductFamilyCreateRequest,
): Promise<AdminProductFamily> {
  await requireActiveAdmin(userId);
  const slug = input.slug.trim();
  const nameAr = input.nameAr.trim();
  const nameEn = input.nameEn.trim();
  const [category] = await db
    .select({ id: productCategories.id })
    .from(productCategories)
    .where(eq(productCategories.id, input.categoryId))
    .limit(1);
  if (!category || !nameAr || !nameEn) {
    throw new AuthError(400, "INVALID_PRODUCT_FAMILY", "Choose a category and enter both family names.");
  }
  try {
    const [created] = await db
      .insert(productFamilies)
      .values({
        slug,
        categoryId: input.categoryId,
        nameAr,
        nameEn,
        createdBy: userId,
        updatedBy: userId,
      })
      .returning({ id: productFamilies.id });
    const result = await getAdminProductFamilies(userId);
    const family = result.items.find((item) => item.id === created.id);
    if (!family) throw new Error("Created product family could not be reloaded.");
    return family;
  } catch (error) {
    if (getDatabaseErrorCode(error) === "23505") {
      throw new AuthError(409, "PRODUCT_FAMILY_SLUG_EXISTS", "That family slug is already in use.", "slug");
    }
    if (getDatabaseErrorCode(error) === "23503") {
      throw new AuthError(400, "INVALID_PRODUCT_CATEGORY", "Choose an existing product category.", "categoryId");
    }
    throw error;
  }
}

export async function updateAdminProductFamily(
  userId: string,
  familyId: string,
  input: AdminProductFamilyUpdateRequest,
): Promise<AdminProductFamily> {
  await requireActiveAdmin(userId);
  const [existing] = await db
    .select({
      id: productFamilies.id,
      categoryId: productFamilies.categoryId,
    })
    .from(productFamilies)
    .where(eq(productFamilies.id, familyId))
    .limit(1);
  if (!existing) {
    throw new AuthError(404, "PRODUCT_FAMILY_NOT_FOUND", "Product family was not found.");
  }

  if (input.categoryId) {
    const [category] = await db
      .select({ id: productCategories.id })
      .from(productCategories)
      .where(eq(productCategories.id, input.categoryId))
      .limit(1);
    if (!category) {
      throw new AuthError(400, "INVALID_PRODUCT_CATEGORY", "Choose an existing product category.", "categoryId");
    }
    if (input.categoryId !== existing.categoryId) {
      const [linkedProduct] = await db
        .select({ id: products.id })
        .from(products)
        .where(eq(products.familyId, familyId))
        .limit(1);
      if (linkedProduct) {
        throw new AuthError(409, "PRODUCT_FAMILY_HAS_VARIANTS", "Move or unlink the family variants before changing its category.", "categoryId");
      }
    }
  }

  const update = {
    ...(input.slug === undefined ? {} : { slug: input.slug.trim() }),
    ...(input.categoryId === undefined ? {} : { categoryId: input.categoryId }),
    ...(input.nameAr === undefined ? {} : { nameAr: input.nameAr.trim() }),
    ...(input.nameEn === undefined ? {} : { nameEn: input.nameEn.trim() }),
    updatedBy: userId,
    updatedAt: new Date(),
  };
  if (
    ("slug" in update && !update.slug) ||
    ("nameAr" in update && !update.nameAr) ||
    ("nameEn" in update && !update.nameEn)
  ) {
    throw new AuthError(400, "INVALID_PRODUCT_FAMILY", "Family names cannot be blank.");
  }
  try {
    await db
      .update(productFamilies)
      .set(update)
      .where(eq(productFamilies.id, familyId));
  } catch (error) {
    if (getDatabaseErrorCode(error) === "23505") {
      throw new AuthError(409, "PRODUCT_FAMILY_SLUG_EXISTS", "That family slug is already in use.", "slug");
    }
    if (getDatabaseErrorCode(error) === "23503") {
      throw new AuthError(400, "INVALID_PRODUCT_CATEGORY", "Choose an existing product category.", "categoryId");
    }
    throw error;
  }
  const result = await getAdminProductFamilies(userId);
  const family = result.items.find((item) => item.id === familyId);
  if (!family) throw new Error("Updated product family could not be reloaded.");
  return family;
}

export async function setAdminProductFamily(
  userId: string,
  productId: string,
  input: AdminProductFamilyAssignmentRequest,
): Promise<AdminProductVariant> {
  await requireActiveAdmin(userId);
  const [product] = await db
    .select({ id: products.id, categoryId: products.categoryId })
    .from(products)
    .where(eq(products.id, productId))
    .limit(1);
  if (!product) {
    throw new AuthError(404, "PRODUCT_NOT_FOUND", "Product was not found.");
  }

  if (input.familyId) {
    const [family] = await db
      .select({
        id: productFamilies.id,
        categoryId: productFamilies.categoryId,
      })
      .from(productFamilies)
      .where(eq(productFamilies.id, input.familyId))
      .limit(1);
    if (!family) {
      throw new AuthError(404, "PRODUCT_FAMILY_NOT_FOUND", "Product family was not found.");
    }
    if (family.categoryId !== product.categoryId) {
      throw new AuthError(409, "PRODUCT_FAMILY_CATEGORY_MISMATCH", "A product can only be linked to a family in the same category.");
    }
  }

  const sourceSku = input.sourceSku?.trim() || null;
  const sizeLabelAr = input.sizeLabelAr?.trim() || null;
  const sizeLabelEn = input.sizeLabelEn?.trim() || null;
  try {
    const [updated] = await db
      .update(products)
      .set({
        familyId: input.familyId,
        sourceSku,
        sizeLabelAr,
        sizeLabelEn,
        updatedBy: userId,
        updatedAt: new Date(),
      })
      .where(eq(products.id, productId))
      .returning({
        id: products.id,
        slug: products.slug,
        nameAr: products.nameAr,
        nameEn: products.nameEn,
        sourceSku: products.sourceSku,
        sizeLabelAr: products.sizeLabelAr,
        sizeLabelEn: products.sizeLabelEn,
        weight: products.weight,
        weightUnit: products.weightUnit,
        retailPrice: products.retailPrice,
        professionalPrice: products.professionalPrice,
        priceCurrency: products.priceCurrency,
        availability: products.availability,
        stockQuantity: products.stockQuantity,
        status: products.status,
      });
    return toAdminVariant(updated);
  } catch (error) {
    if (getDatabaseErrorCode(error) === "23505") {
      throw new AuthError(409, "SOURCE_SKU_EXISTS", "That source SKU is already assigned to another product.", "sourceSku");
    }
    if (getDatabaseErrorCode(error) === "23503") {
      throw new AuthError(409, "PRODUCT_FAMILY_CATEGORY_MISMATCH", "A product can only be linked to a family in the same category.");
    }
    throw error;
  }
}
