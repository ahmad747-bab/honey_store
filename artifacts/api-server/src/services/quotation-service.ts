import { randomBytes } from "node:crypto";
import {
  and,
  asc,
  desc,
  eq,
  inArray,
  like,
  not,
} from "drizzle-orm";
import type {
  PublicUser,
  QuotationRequestDetails,
  QuotationRequestStatus,
  SubmitQuotationPayload,
} from "@workspace/api-zod";
import {
  db,
  productCategories,
  productImages,
  products,
  quotationRequestItems,
  quotationRequests,
  users,
} from "@workspace/db";
import { findSyrianCity } from "@workspace/api-zod";

const MAX_REQUEST_ITEMS = 50;
const MAX_QUANTITY = 100_000;

export class QuotationActionError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly field: string | null = null,
  ) {
    super(message);
    this.name = "QuotationActionError";
  }
}

function requireProfessional(user: PublicUser) {
  if (
    !user.professionalAccess ||
    (user.accountType !== "merchant" && user.accountType !== "pharmacist")
  ) {
    throw new QuotationActionError(
      403,
      "PROFESSIONAL_APPROVAL_REQUIRED",
      "Only approved merchant and pharmacist accounts can request quotations.",
    );
  }
}

function requireAdmin(user: PublicUser) {
  if (user.accountType !== "admin" || user.status !== "active") {
    throw new QuotationActionError(
      403,
      "ADMIN_REQUIRED",
      "Administrator access is required.",
    );
  }
}

function createReferenceNumber() {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const suffix = randomBytes(5).toString("hex").toUpperCase();
  return `HFQ-${date}-${suffix}`;
}

type RequestRow = typeof quotationRequests.$inferSelect;

async function getRequestDetails(
  rows: RequestRow[],
): Promise<QuotationRequestDetails[]> {
  if (rows.length === 0) return [];
  const requestIds = rows.map((row) => row.id);
  const requesterIds = [...new Set(rows.map((row) => row.userId))];

  const [itemRows, requesterRows] = await Promise.all([
    db
      .select({
        id: quotationRequestItems.id,
        quotationRequestId: quotationRequestItems.quotationRequestId,
        productId: products.id,
        productSlug: products.slug,
        nameAr: products.nameAr,
        nameEn: products.nameEn,
        weight: products.weight,
        weightUnit: products.weightUnit,
        categoryNameAr: productCategories.nameAr,
        categoryNameEn: productCategories.nameEn,
        quantity: quotationRequestItems.quantity,
      })
      .from(quotationRequestItems)
      .innerJoin(products, eq(quotationRequestItems.productId, products.id))
      .innerJoin(productCategories, eq(products.categoryId, productCategories.id))
      .where(inArray(quotationRequestItems.quotationRequestId, requestIds))
      .orderBy(asc(quotationRequestItems.createdAt), asc(quotationRequestItems.id)),
    db
      .select({
        id: users.id,
        fullName: users.fullName,
        email: users.email,
        phone: users.phone,
      })
      .from(users)
      .where(inArray(users.id, requesterIds)),
  ]);

  const productIds = [...new Set(itemRows.map((item) => item.productId))];
  const imageRows =
    productIds.length === 0
      ? []
      : await db
          .select({
            productId: productImages.productId,
            imageRef: productImages.imageRef,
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

  const requesterById = new Map(requesterRows.map((row) => [row.id, row]));
  const imageByProductId = new Map<string, string>();
  for (const image of imageRows) {
    if (!imageByProductId.has(image.productId)) {
      imageByProductId.set(image.productId, image.imageRef);
    }
  }
  const itemsByRequestId = new Map<
    string,
    QuotationRequestDetails["items"]
  >();
  for (const item of itemRows) {
    const items = itemsByRequestId.get(item.quotationRequestId) ?? [];
    items.push({
      id: item.id,
      productId: item.productId,
      productSlug: item.productSlug,
      nameAr: item.nameAr,
      nameEn: item.nameEn,
      weight: item.weight,
      weightUnit: item.weightUnit,
      categoryNameAr: item.categoryNameAr,
      categoryNameEn: item.categoryNameEn,
      primaryImageRef: imageByProductId.get(item.productId) ?? null,
      quantity: item.quantity,
    });
    itemsByRequestId.set(item.quotationRequestId, items);
  }

  return rows.map((row) => {
    const items = itemsByRequestId.get(row.id) ?? [];
    const requester = requesterById.get(row.userId);
    return {
      id: row.id,
      referenceNumber: row.referenceNumber,
      userId: row.userId,
      requester: requester
        ? {
            id: requester.id,
            fullName: requester.fullName,
            email: requester.email,
            phone: requester.phone,
          }
        : null,
      professionalAccountType: row.professionalAccountType as
        | "merchant"
        | "pharmacist",
      deliveryCityCode: row.deliveryCityCode,
      deliveryCityNameAr: row.deliveryCityNameAr,
      deliveryCityNameEn: row.deliveryCityNameEn,
      deliveryAddress: row.deliveryAddress,
      deliveryNotes: row.deliveryNotes,
      additionalRequirements: row.additionalRequirements,
      status: row.status,
      selectedProductCount: items.length,
      totalQuantity: items.reduce((total, item) => total + item.quantity, 0),
      items,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  });
}

async function findRequestById(id: string) {
  const [row] = await db
    .select()
    .from(quotationRequests)
    .where(eq(quotationRequests.id, id))
    .limit(1);
  return row ?? null;
}

async function findByIdempotencyKey(userId: string, idempotencyKey: string) {
  const [row] = await db
    .select()
    .from(quotationRequests)
    .where(
      and(
        eq(quotationRequests.userId, userId),
        eq(quotationRequests.idempotencyKey, idempotencyKey),
      ),
    )
    .limit(1);
  return row ?? null;
}

async function detailsForId(id: string) {
  const row = await findRequestById(id);
  if (!row) {
    throw new QuotationActionError(
      404,
      "QUOTATION_REQUEST_NOT_FOUND",
      "Quotation request was not found.",
    );
  }
  const [details] = await getRequestDetails([row]);
  return details;
}

export async function createUserQuotationRequest(
  user: PublicUser,
  input: SubmitQuotationPayload,
) {
  requireProfessional(user);
  const idempotencyKey = input.idempotencyKey?.trim() || null;
  if (idempotencyKey) {
    const existing = await findByIdempotencyKey(user.id, idempotencyKey);
    if (existing) return detailsForId(existing.id);
  }

  if (input.items.length < 1 || input.items.length > MAX_REQUEST_ITEMS) {
    throw new QuotationActionError(
      400,
      "INVALID_QUOTATION_ITEMS",
      `Select between 1 and ${MAX_REQUEST_ITEMS} different products.`,
      "items",
    );
  }

  const seen = new Set<string>();
  for (const [index, item] of input.items.entries()) {
    if (seen.has(item.productId)) {
      throw new QuotationActionError(
        400,
        "DUPLICATE_QUOTATION_PRODUCT",
        "A product can only be included once.",
        `items.${index}.productId`,
      );
    }
    seen.add(item.productId);
    if (
      !Number.isSafeInteger(item.quantity) ||
      item.quantity < 1 ||
      item.quantity > MAX_QUANTITY
    ) {
      throw new QuotationActionError(
        400,
        "INVALID_QUOTATION_QUANTITY",
        `Quantity must be between 1 and ${MAX_QUANTITY}.`,
        `items.${index}.quantity`,
      );
    }
  }

  const city = findSyrianCity(input.deliveryCityCode);
  if (!city) {
    throw new QuotationActionError(
      400,
      "INVALID_QUOTATION_CITY",
      "Choose a supported Syrian delivery city.",
      "deliveryCityCode",
    );
  }
  const deliveryAddress = input.deliveryAddress.trim();
  if (deliveryAddress.length < 5 || deliveryAddress.length > 500) {
    throw new QuotationActionError(
      400,
      "INVALID_QUOTATION_ADDRESS",
      "Enter a delivery address between 5 and 500 characters.",
      "deliveryAddress",
    );
  }

  const productIds = input.items.map((item) => item.productId);
  const eligibleProducts = await db
    .select({ id: products.id })
    .from(products)
    .innerJoin(productCategories, eq(products.categoryId, productCategories.id))
    .where(
      and(
        inArray(products.id, productIds),
        eq(products.status, "published"),
        eq(products.availability, "available"),
        eq(products.isSample, false),
        eq(productCategories.isActive, true),
        // Development catalog fixtures are never quoteable.
        not(like(products.slug, "hf-test-%")),
      ),
    );
  const eligibleIds = new Set(eligibleProducts.map((product) => product.id));
  const unavailable = productIds.find((productId) => !eligibleIds.has(productId));
  if (unavailable) {
    throw new QuotationActionError(
      422,
      "QUOTATION_PRODUCT_UNAVAILABLE",
      "One or more selected products are no longer available for quotation.",
      "items",
    );
  }

  const deliveryNotes = input.deliveryNotes?.trim() || null;
  const additionalRequirements = input.additionalRequirements?.trim() || null;
  const createdId = await db.transaction(async (tx) => {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const [created] = await tx
        .insert(quotationRequests)
        .values({
          referenceNumber: createReferenceNumber(),
          userId: user.id,
          professionalAccountType: user.accountType,
          deliveryCityCode: city.code,
          deliveryCityNameAr: city.ar,
          deliveryCityNameEn: city.en,
          deliveryAddress,
          deliveryNotes,
          additionalRequirements,
          idempotencyKey,
          status: "pending_review",
        })
        .onConflictDoNothing()
        .returning({ id: quotationRequests.id });
      if (created) {
        await tx.insert(quotationRequestItems).values(
          input.items.map((item) => ({
            quotationRequestId: created.id,
            productId: item.productId,
            quantity: item.quantity,
          })),
        );
        return created.id;
      }

      if (idempotencyKey) {
        const [existing] = await tx
          .select({ id: quotationRequests.id })
          .from(quotationRequests)
          .where(
            and(
              eq(quotationRequests.userId, user.id),
              eq(quotationRequests.idempotencyKey, idempotencyKey),
            ),
          )
          .limit(1);
        if (existing) return existing.id;
      }
    }
    throw new QuotationActionError(
      409,
      "QUOTATION_REFERENCE_CONFLICT",
      "Could not reserve a unique quotation reference. Retry the request.",
    );
  });

  return detailsForId(createdId);
}

export async function listUserQuotationRequests(user: PublicUser) {
  requireProfessional(user);
  const rows = await db
    .select()
    .from(quotationRequests)
    .where(eq(quotationRequests.userId, user.id))
    .orderBy(desc(quotationRequests.createdAt), desc(quotationRequests.id));
  return getRequestDetails(rows);
}

export async function getUserQuotationRequest(
  user: PublicUser,
  requestId: string,
) {
  if (user.accountType === "admin") requireAdmin(user);
  else requireProfessional(user);
  const row = await findRequestById(requestId);
  if (!row || (user.accountType !== "admin" && row.userId !== user.id)) {
    throw new QuotationActionError(
      404,
      "QUOTATION_REQUEST_NOT_FOUND",
      "Quotation request was not found.",
    );
  }
  const [details] = await getRequestDetails([row]);
  return details;
}

export async function listAdminQuotationRequests(
  user: PublicUser,
  status?: QuotationRequestStatus,
) {
  requireAdmin(user);
  const rows = await db
    .select()
    .from(quotationRequests)
    .where(status ? eq(quotationRequests.status, status) : undefined)
    .orderBy(asc(quotationRequests.createdAt), asc(quotationRequests.id))
    .limit(200);
  return getRequestDetails(rows);
}
