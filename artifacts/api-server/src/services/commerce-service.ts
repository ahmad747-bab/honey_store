import { and, asc, desc, eq, sql } from "drizzle-orm";
import type {
  CartEntry,
  CartMutationResult,
  CartResult,
  WishlistMutationResult,
  WishlistResult,
} from "@workspace/api-zod";
import {
  cartItems,
  db,
  productCategories,
  products,
  wishlistItems,
} from "@workspace/db";

export class CommerceActionError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "CommerceActionError";
  }
}

export async function getUserCart(userId: string): Promise<CartResult> {
  const rows = await db
    .select({
      productId: products.id,
      slug: products.slug,
      nameAr: products.nameAr,
      nameEn: products.nameEn,
      quantity: cartItems.quantity,
      productAvailability: products.availability,
      productStatus: products.status,
      categoryActive: productCategories.isActive,
      updatedAt: cartItems.updatedAt,
    })
    .from(cartItems)
    .innerJoin(products, eq(cartItems.productId, products.id))
    .innerJoin(productCategories, eq(products.categoryId, productCategories.id))
    .where(eq(cartItems.userId, userId))
    .orderBy(desc(cartItems.updatedAt), asc(products.nameEn));

  const items: CartEntry[] = rows.map((row) => ({
    productId: row.productId,
    slug: row.slug,
    nameAr: row.nameAr,
    nameEn: row.nameEn,
    quantity: row.quantity,
    availability:
      row.productStatus === "published" &&
      row.categoryActive &&
      row.productAvailability === "available"
        ? "available"
        : "unavailable",
  }));

  return {
    items,
    itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
  };
}

export async function addUserCartItem(
  userId: string,
  productId: string,
  quantity: number,
  professionalAccess: boolean,
): Promise<CartMutationResult> {
  const item = await db.transaction(async (tx) => {
    const [product] = await tx
      .select({
        id: products.id,
        slug: products.slug,
        nameAr: products.nameAr,
        nameEn: products.nameEn,
        isSample: products.isSample,
        retailPrice: products.retailPrice,
        professionalPrice: products.professionalPrice,
        availability: products.availability,
        status: products.status,
        categoryActive: productCategories.isActive,
      })
      .from(products)
      .innerJoin(productCategories, eq(products.categoryId, productCategories.id))
      .where(eq(products.id, productId))
      .for("update");

    if (!product || product.status !== "published" || !product.categoryActive) {
      throw new CommerceActionError(
        "PRODUCT_NOT_FOUND",
        404,
        "This product is no longer available.",
      );
    }
    if (product.availability !== "available") {
      throw new CommerceActionError(
        "PRODUCT_UNAVAILABLE",
        409,
        "This product is currently unavailable.",
      );
    }

    const authorizedPrice = professionalAccess
      ? product.professionalPrice
      : product.retailPrice;
    if (
      product.isSample ||
      authorizedPrice === null ||
      !Number.isFinite(authorizedPrice) ||
      authorizedPrice <= 0
    ) {
      throw new CommerceActionError(
        "PRICE_UNAVAILABLE",
        409,
        "A valid price is not available for this account.",
      );
    }

    const [updatedItem] = await tx
      .insert(cartItems)
      .values({ userId, productId, quantity })
      .onConflictDoUpdate({
        target: [cartItems.userId, cartItems.productId],
        set: {
          quantity: sql`${cartItems.quantity} + ${quantity}`,
          updatedAt: new Date(),
        },
      })
      .returning({ quantity: cartItems.quantity });

    return {
      productId: product.id,
      slug: product.slug,
      nameAr: product.nameAr,
      nameEn: product.nameEn,
      quantity: updatedItem.quantity,
      availability: "available" as const,
    };
  });

  const cart = await getUserCart(userId);
  return { item, itemCount: cart.itemCount };
}

export async function removeUserCartItem(
  userId: string,
  productId: string,
): Promise<void> {
  await db
    .delete(cartItems)
    .where(and(eq(cartItems.userId, userId), eq(cartItems.productId, productId)));
}

export async function getUserWishlist(
  userId: string,
): Promise<WishlistResult> {
  const rows = await db
    .select({ productId: wishlistItems.productId })
    .from(wishlistItems)
    .where(eq(wishlistItems.userId, userId))
    .orderBy(desc(wishlistItems.createdAt), asc(wishlistItems.productId));
  return { productIds: rows.map((row) => row.productId) };
}

export async function addUserWishlistItem(
  userId: string,
  productId: string,
): Promise<WishlistMutationResult> {
  const [publishedProduct] = await db
    .select({ id: products.id })
    .from(products)
    .innerJoin(productCategories, eq(products.categoryId, productCategories.id))
    .where(
      and(
        eq(products.id, productId),
        eq(products.status, "published"),
        eq(productCategories.isActive, true),
      ),
    )
    .limit(1);

  if (!publishedProduct) {
    throw new CommerceActionError(
      "PRODUCT_NOT_FOUND",
      404,
      "This product is not available for saving.",
    );
  }

  await db
    .insert(wishlistItems)
    .values({ userId, productId })
    .onConflictDoNothing({
      target: [wishlistItems.userId, wishlistItems.productId],
    });

  return { productId, favorited: true };
}

export async function removeUserWishlistItem(
  userId: string,
  productId: string,
): Promise<void> {
  await db
    .delete(wishlistItems)
    .where(
      and(
        eq(wishlistItems.userId, userId),
        eq(wishlistItems.productId, productId),
      ),
    );
}
