import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import type {
  CartEntry,
  CartMutationResult,
  CartResult,
  GuestCartLineRequest,
  WishlistMutationResult,
  WishlistResult,
} from "@workspace/api-zod";
import {
  HONEYFLOW_CURRENCY,
  parseSypMinorUnits,
  sypMinorUnitsToAmount,
} from "@workspace/api-zod";
import {
  cartItems,
  cartMergeReceipts,
  db,
  productCategories,
  productImages,
  products,
  wishlistItems,
} from "@workspace/db";
import {
  canIncreaseCartQuantity,
  isCartQuantityIncrease,
} from "../lib/commerce/cart-rules";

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

export type CartProductRow = {
  productId: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  descriptionEn: string;
  weight: number | null;
  weightUnit: "g" | "kg" | "ml";
  isSample: boolean;
  priceCurrency: "SYP" | null;
  retailPriceSyp: string | null;
  professionalPriceSyp: string | null;
  stockQuantity: number | null;
  productAvailability: "available" | "unavailable";
  productStatus: "draft" | "published" | "archived";
  categoryActive: boolean;
};

export function currentPriceText(
  row: CartProductRow,
  professionalAccess: boolean,
  retailOnly = false,
): string | null {
  if (row.isSample || row.priceCurrency !== HONEYFLOW_CURRENCY.code) return null;
  const price =
    professionalAccess && !retailOnly
      ? row.professionalPriceSyp
      : row.retailPriceSyp;
  const minor = price === null ? null : parseSypMinorUnits(price);
  return minor !== null && minor > 0n ? sypMinorUnitsToAmount(minor) : null;
}

function makeCartEntry(
  row: CartProductRow,
  quantity: number,
  imageRef: string | null,
  snapshotPriceSyp: string | null,
  professionalAccess: boolean,
  retailOnly = false,
): CartEntry {
  const price = currentPriceText(row, professionalAccess, retailOnly);
  const issueCodes: CartEntry["issueCodes"] = [];
  if (
    row.productStatus !== "published" ||
    !row.categoryActive ||
    row.productAvailability !== "available"
  ) {
    issueCodes.push("PRODUCT_UNAVAILABLE");
  }
  if (row.stockQuantity === null) {
    issueCodes.push("STOCK_UNKNOWN");
  } else if (row.stockQuantity <= 0) {
    issueCodes.push("OUT_OF_STOCK");
  } else if (row.stockQuantity < quantity) {
    issueCodes.push("INSUFFICIENT_STOCK");
  }
  if (row.priceCurrency !== HONEYFLOW_CURRENCY.code) {
    issueCodes.push("PRICE_UNVERIFIED");
  } else if (price === null) {
    issueCodes.push("PRICE_UNAVAILABLE");
  }

  const currentMinor = price === null ? null : parseSypMinorUnits(price);
  const snapshotMinor =
    snapshotPriceSyp === null
      ? null
      : parseSypMinorUnits(snapshotPriceSyp);
  const priceChanged =
    currentMinor !== null &&
    currentMinor > 0n &&
    snapshotMinor !== currentMinor;
  if (priceChanged) issueCodes.push("PRICE_CHANGED");

  const available =
    row.productStatus === "published" &&
    row.categoryActive &&
    row.productAvailability === "available" &&
    row.stockQuantity !== 0 &&
    (row.stockQuantity === null || row.stockQuantity >= quantity);
  const lineTotal =
    currentMinor !== null && currentMinor > 0n
      ? sypMinorUnitsToAmount(currentMinor * BigInt(quantity))
      : null;

  return {
    productId: row.productId,
    slug: row.slug,
    nameAr: row.nameAr,
    nameEn: row.nameEn,
    descriptionAr: row.isSample ? "" : row.descriptionAr,
    descriptionEn: row.isSample ? "" : row.descriptionEn,
    isSample: row.isSample,
    imageRef,
    weight: row.weight,
    weightUnit: row.weightUnit,
    quantity,
    availability: available ? "available" : "unavailable",
    unitPriceSyp: price,
    lineTotalSyp: lineTotal,
    priceChanged,
    canIncrease: canIncreaseCartQuantity({
      available,
      stockQuantity: row.stockQuantity,
      quantity,
      currentPriceAvailable: currentMinor !== null && currentMinor > 0n,
    }),
    issueCodes: [...new Set(issueCodes)],
  };
}

function cartTotals(items: CartEntry[]): CartResult {
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const allPricesKnown = items.every((item) => item.lineTotalSyp !== null);
  const subtotalMinor =
    allPricesKnown && items.length > 0
      ? items.reduce(
          (sum, item) => sum + parseSypMinorUnits(item.lineTotalSyp!)!,
          0n,
        )
      : null;
  // The order, delivery, and payment flow is a later module, so this cart
  // endpoint never advertises checkout as available.
  const checkoutAvailable = false;

  return {
    items,
    itemCount,
    currencyCode: HONEYFLOW_CURRENCY.code,
    subtotalSyp:
      subtotalMinor === null ? null : sypMinorUnitsToAmount(subtotalMinor),
    discountSyp: "0.00",
    deliveryFeeSyp: null,
    totalSyp: null,
    checkoutAvailable,
  };
}

async function readCartImages(productIds: string[]): Promise<Map<string, string>> {
  if (productIds.length === 0) return new Map();
  const rows = await db
    .select({
      productId: productImages.productId,
      imageRef: productImages.imageRef,
    })
    .from(productImages)
    .where(
      and(
        inArray(productImages.productId, productIds),
        eq(productImages.isPrimary, true),
      ),
    )
    .orderBy(asc(productImages.sortOrder), asc(productImages.id));
  const images = new Map<string, string>();
  for (const row of rows) {
    if (!images.has(row.productId)) images.set(row.productId, row.imageRef);
  }
  return images;
}

async function readUserCartRows(userId: string) {
  return db
    .select({
      productId: products.id,
      slug: products.slug,
      nameAr: products.nameAr,
      nameEn: products.nameEn,
      descriptionAr: products.descriptionAr,
      descriptionEn: products.descriptionEn,
      weight: products.weight,
      weightUnit: products.weightUnit,
      isSample: products.isSample,
      priceCurrency: products.priceCurrency,
      retailPriceSyp: sql<string | null>`${products.retailPrice}::text`,
      professionalPriceSyp: sql<string | null>`${products.professionalPrice}::text`,
      stockQuantity: products.stockQuantity,
      productAvailability: products.availability,
      productStatus: products.status,
      categoryActive: productCategories.isActive,
      quantity: cartItems.quantity,
      unitPriceSnapshotSyp: cartItems.unitPriceSnapshotSyp,
      updatedAt: cartItems.updatedAt,
    })
    .from(cartItems)
    .innerJoin(products, eq(cartItems.productId, products.id))
    .innerJoin(productCategories, eq(products.categoryId, productCategories.id))
    .where(eq(cartItems.userId, userId))
    .orderBy(desc(cartItems.updatedAt), asc(products.nameEn));
}

export async function getUserCart(
  userId: string,
  professionalAccess: boolean,
): Promise<CartResult> {
  const rows = await readUserCartRows(userId);
  const images = await readCartImages(rows.map((row) => row.productId));
  return cartTotals(
    rows.map((row) =>
      makeCartEntry(
        row,
        row.quantity,
        images.get(row.productId) ?? null,
        row.unitPriceSnapshotSyp,
        professionalAccess,
      ),
    ),
  );
}

type DbTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

async function readPurchaseProduct(
  tx: DbTransaction,
  productId: string,
): Promise<CartProductRow | null> {
  const [row] = await tx
    .select({
      productId: products.id,
      slug: products.slug,
      nameAr: products.nameAr,
      nameEn: products.nameEn,
      descriptionAr: products.descriptionAr,
      descriptionEn: products.descriptionEn,
      weight: products.weight,
      weightUnit: products.weightUnit,
      isSample: products.isSample,
      priceCurrency: products.priceCurrency,
      retailPriceSyp: sql<string | null>`${products.retailPrice}::text`,
      professionalPriceSyp: sql<string | null>`${products.professionalPrice}::text`,
      stockQuantity: products.stockQuantity,
      productAvailability: products.availability,
      productStatus: products.status,
      categoryActive: productCategories.isActive,
    })
    .from(products)
    .innerJoin(productCategories, eq(products.categoryId, productCategories.id))
    .where(eq(products.id, productId))
    .for("update");
  return row ?? null;
}

function assertCartable(
  row: CartProductRow | null,
  quantity: number,
): asserts row is CartProductRow {
  if (!row || row.productStatus !== "published" || !row.categoryActive) {
    throw new CommerceActionError(
      "PRODUCT_NOT_FOUND",
      404,
      "This product is no longer available.",
    );
  }
  if (row.productAvailability !== "available") {
    throw new CommerceActionError(
      "PRODUCT_UNAVAILABLE",
      409,
      "This product is currently unavailable.",
    );
  }
  if (row.stockQuantity === 0) {
    throw new CommerceActionError(
      "OUT_OF_STOCK",
      409,
      "This product is out of stock.",
    );
  }
  if (row.stockQuantity === null && quantity > 1) {
    throw new CommerceActionError(
      "STOCK_UNKNOWN",
      409,
      "Quantity cannot be increased until stock is confirmed.",
    );
  }
    if (row.stockQuantity !== null && quantity > row.stockQuantity) {
    throw new CommerceActionError(
      "INSUFFICIENT_STOCK",
      409,
      "The requested quantity exceeds available stock.",
    );
  }
}

export async function addUserCartItem(
  userId: string,
  productId: string,
  quantity: number,
  professionalAccess: boolean,
): Promise<CartMutationResult & { action: "added" | "increased" }> {
  const action = await db.transaction(async (tx): Promise<"added" | "increased"> => {
    const product = await readPurchaseProduct(tx, productId);
    const [existing] = await tx
      .select({
        id: cartItems.id,
        quantity: cartItems.quantity,
        unitPriceSnapshotSyp: cartItems.unitPriceSnapshotSyp,
      })
      .from(cartItems)
      .where(and(eq(cartItems.userId, userId), eq(cartItems.productId, productId)))
      .for("update");
    const nextQuantity = (existing?.quantity ?? 0) + quantity;
    assertCartable(product, nextQuantity);

    const currentPrice = currentPriceText(product, professionalAccess);
    const currentMinor =
      currentPrice === null ? null : parseSypMinorUnits(currentPrice);
    const previousMinor =
      existing?.unitPriceSnapshotSyp == null
        ? null
        : parseSypMinorUnits(existing.unitPriceSnapshotSyp);
    if (existing && previousMinor !== currentMinor) {
      throw new CommerceActionError(
        "PRICE_CHANGED",
        409,
        "The price changed. Review the updated cart before changing quantity.",
      );
    }

    if (existing) {
      await tx
        .update(cartItems)
        .set({ quantity: nextQuantity, updatedAt: new Date() })
        .where(eq(cartItems.id, existing.id));
      return "increased";
    } else {
      await tx.insert(cartItems).values({
        userId,
        productId,
        quantity,
        unitPriceSnapshotSyp:
          currentMinor === null ? null : sypMinorUnitsToAmount(currentMinor),
      });
      return "added";
    }
  });

  const cart = await getUserCart(userId, professionalAccess);
  const item = cart.items.find((entry) => entry.productId === productId);
  if (!item) throw new Error("Cart item was not returned after insertion.");
  return { item, itemCount: cart.itemCount, action };
}

export async function updateUserCartItem(
  userId: string,
  productId: string,
  quantity: number,
  professionalAccess: boolean,
  acceptPriceChange = false,
): Promise<CartMutationResult> {
  await db.transaction(async (tx) => {
    const product = await readPurchaseProduct(tx, productId);
    assertCartable(product, quantity);
    const [existing] = await tx
      .select({
        id: cartItems.id,
        quantity: cartItems.quantity,
        unitPriceSnapshotSyp: cartItems.unitPriceSnapshotSyp,
      })
      .from(cartItems)
      .where(and(eq(cartItems.userId, userId), eq(cartItems.productId, productId)))
      .for("update");
    if (!existing) {
      throw new CommerceActionError(
        "CART_ITEM_NOT_FOUND",
        404,
        "This item is no longer in your cart.",
      );
    }

    const isIncrease = isCartQuantityIncrease(existing.quantity, quantity);
    if (isIncrease) {
      assertCartable(product, quantity);
    }
    const currentPrice = product
      ? currentPriceText(product, professionalAccess)
      : null;
    const currentMinor =
      currentPrice === null ? null : parseSypMinorUnits(currentPrice);
    if (isIncrease && (currentPrice === null || currentMinor === null)) {
      const code =
        product?.priceCurrency !== HONEYFLOW_CURRENCY.code
          ? "PRICE_UNVERIFIED"
          : "PRICE_UNAVAILABLE";
      throw new CommerceActionError(
        code,
        409,
        "A verified current price is required before increasing quantity.",
      );
    }
    const snapshotMinor =
      existing.unitPriceSnapshotSyp === null
        ? null
        : parseSypMinorUnits(existing.unitPriceSnapshotSyp);
    if (
      snapshotMinor !== currentMinor &&
      isIncrease &&
      !acceptPriceChange
    ) {
      throw new CommerceActionError(
        "PRICE_CHANGED",
        409,
        "The price changed. Confirm the current price before updating quantity.",
      );
    }

    await tx
      .update(cartItems)
      .set({
        quantity,
        unitPriceSnapshotSyp: acceptPriceChange
          ? currentMinor === null
            ? null
            : sypMinorUnitsToAmount(currentMinor)
          : existing.unitPriceSnapshotSyp,
        updatedAt: new Date(),
      })
      .where(eq(cartItems.id, existing.id));
  });

  const cart = await getUserCart(userId, professionalAccess);
  const item = cart.items.find((entry) => entry.productId === productId);
  if (!item) throw new Error("Cart item was not returned after update.");
  return { item, itemCount: cart.itemCount };
}

export async function previewGuestCart(
  inputItems: GuestCartLineRequest[],
): Promise<CartResult> {
  const quantities = new Map<
    string,
    { quantity: number; snapshot: string | null }
  >();
  for (const item of inputItems) {
    const current = quantities.get(item.productId);
    quantities.set(item.productId, {
      quantity: (current?.quantity ?? 0) + item.quantity,
      snapshot: current?.snapshot ?? item.priceSnapshotSyp,
    });
  }
  if (quantities.size === 0) return cartTotals([]);

  const productIds = [...quantities.keys()];
  const rows = await db
    .select({
      productId: products.id,
      slug: products.slug,
      nameAr: products.nameAr,
      nameEn: products.nameEn,
      descriptionAr: products.descriptionAr,
      descriptionEn: products.descriptionEn,
      weight: products.weight,
      weightUnit: products.weightUnit,
      isSample: products.isSample,
      priceCurrency: products.priceCurrency,
      retailPriceSyp: sql<string | null>`${products.retailPrice}::text`,
      professionalPriceSyp: sql<string | null>`${products.professionalPrice}::text`,
      stockQuantity: products.stockQuantity,
      productAvailability: products.availability,
      productStatus: products.status,
      categoryActive: productCategories.isActive,
    })
    .from(products)
    .innerJoin(productCategories, eq(products.categoryId, productCategories.id))
    .where(inArray(products.id, productIds));
  const byId = new Map(rows.map((row) => [row.productId, row]));
  const images = await readCartImages(rows.map((row) => row.productId));
  const items = productIds.map((productId) => {
    const line = quantities.get(productId)!;
    const row = byId.get(productId);
    if (!row) {
      return {
        productId,
        slug: "",
        nameAr: "منتج غير متاح",
        nameEn: "Unavailable product",
        descriptionAr: "",
        descriptionEn: "",
        isSample: false,
        imageRef: null,
        weight: null,
        weightUnit: "g" as const,
        quantity: line.quantity,
        availability: "unavailable" as const,
        unitPriceSyp: null,
        lineTotalSyp: null,
        priceChanged: false,
        canIncrease: false,
        issueCodes: ["PRODUCT_UNAVAILABLE"] as CartEntry["issueCodes"],
      } satisfies CartEntry;
    }
    return makeCartEntry(
      row,
      line.quantity,
      images.get(productId) ?? null,
      line.snapshot,
      false,
      true,
    );
  });
  return cartTotals(items);
}

export async function mergeGuestCart(
  userId: string,
  mergeId: string,
  inputItems: GuestCartLineRequest[],
  professionalAccess: boolean,
): Promise<CartResult> {
  const quantities = new Map<
    string,
    { quantity: number; snapshotMinor: bigint | null }
  >();
  for (const item of inputItems) {
    const current = quantities.get(item.productId);
    const snapshotMinor =
      item.priceSnapshotSyp === null
        ? null
        : parseSypMinorUnits(item.priceSnapshotSyp);
    quantities.set(item.productId, {
      quantity: (current?.quantity ?? 0) + item.quantity,
      snapshotMinor: current ? current.snapshotMinor : snapshotMinor,
    });
  }

  if (quantities.size > 0) {
    await db.transaction(async (tx) => {
      const [receipt] = await tx
        .insert(cartMergeReceipts)
        .values({ userId, mergeId })
        .onConflictDoNothing({
          target: [cartMergeReceipts.userId, cartMergeReceipts.mergeId],
        })
        .returning({ id: cartMergeReceipts.id });
      if (!receipt) return;

      for (const [productId, guestLine] of quantities) {
        const product = await readPurchaseProduct(tx, productId);
        assertCartable(product, guestLine.quantity);
        const [existing] = await tx
          .select({
            id: cartItems.id,
            quantity: cartItems.quantity,
            unitPriceSnapshotSyp: cartItems.unitPriceSnapshotSyp,
          })
          .from(cartItems)
          .where(
            and(eq(cartItems.userId, userId), eq(cartItems.productId, productId)),
          )
          .for("update");
        const nextQuantity = (existing?.quantity ?? 0) + guestLine.quantity;
        assertCartable(product, nextQuantity);

        if (existing) {
          await tx
            .update(cartItems)
            .set({ quantity: nextQuantity, updatedAt: new Date() })
            .where(eq(cartItems.id, existing.id));
        } else {
          const currentPrice = currentPriceText(product, professionalAccess);
          const currentMinor =
            currentPrice === null ? null : parseSypMinorUnits(currentPrice);
          await tx.insert(cartItems).values({
            userId,
            productId,
            quantity: guestLine.quantity,
            unitPriceSnapshotSyp:
              guestLine.snapshotMinor !== null
                ? sypMinorUnitsToAmount(guestLine.snapshotMinor)
                : currentMinor === null
                  ? null
                  : sypMinorUnitsToAmount(currentMinor),
          });
        }
      }
    });
  }

  return getUserCart(userId, professionalAccess);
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
