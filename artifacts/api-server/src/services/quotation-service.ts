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
  PrepareQuotationPayload,
  PublicUser,
  QuotationDetails,
  QuotationHistoryResponse,
  QuotationRequestDetails,
  QuotationRequestStatus,
  QuotationStatus,
  RejectQuotationPayload,
  RequestQuotationModificationPayload,
  SubmitQuotationPayload,
} from "@workspace/api-zod";
import {
  db,
  productCategories,
  productImages,
  products,
  quotationModificationRequests,
  quotationRequestItems,
  quotationRequests,
  quotationStatusHistory,
  users,
} from "@workspace/db";
import { findSyrianCity } from "@workspace/api-zod";
import { broadcastNotificationsChanged } from "../lib/notification-realtime";
import { createAccountNotification } from "./account-notification-service";

const MAX_REQUEST_ITEMS = 50;
const MAX_QUANTITY = 100_000;
const MONEY_RE = /^([0-9]+)(?:\.([0-9]{1,2}))?$/;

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

function parseSypToMinor(value: string, field: string): bigint {
  const trimmed = value.trim();
  const match = MONEY_RE.exec(trimmed);
  if (!match) {
    throw new QuotationActionError(
      400,
      "INVALID_MONETARY_AMOUNT",
      "Enter a valid non-negative SYP amount with up to 2 decimal places.",
      field,
    );
  }
  const whole = BigInt(match[1]);
  const frac = BigInt((match[2] ?? "").padEnd(2, "0"));
  return whole * 100n + frac;
}

function formatMinorToSyp(minor: bigint): string {
  const whole = minor / 100n;
  const frac = minor % 100n;
  return `${whole.toString()}.${frac.toString().padStart(2, "0")}`;
}

function requireProfessional(user: PublicUser) {
  if (
    !user.professionalAccess ||
    (user.accountType !== "merchant" && user.accountType !== "pharmacist")
  ) {
    throw new QuotationActionError(
      403,
      "PROFESSIONAL_APPROVAL_REQUIRED",
      "Only approved merchant and pharmacist accounts can access quotations.",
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

function computeEffectiveStatus(
  row: RequestRow,
  now = new Date(),
): { quotationStatus: QuotationStatus; isExpired: boolean } {
  if (row.quotationStatus === "EXPIRED") {
    return { quotationStatus: "EXPIRED", isExpired: true };
  }
  if (
    row.quotationStatus === "READY_FOR_CUSTOMER" &&
    row.expiresAt !== null &&
    row.expiresAt.getTime() <= now.getTime()
  ) {
    return { quotationStatus: "EXPIRED", isExpired: true };
  }
  return {
    quotationStatus: row.quotationStatus as QuotationStatus,
    isExpired: false,
  };
}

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

async function getFullQuotationDetails(
  rows: RequestRow[],
): Promise<QuotationDetails[]> {
  if (rows.length === 0) return [];
  const requestIds = rows.map((row) => row.id);
  const requesterIds = [...new Set(rows.map((row) => row.userId))];

  const [itemRows, requesterRows, modRows, historyRows] = await Promise.all([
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
        requestedQuantity: quotationRequestItems.quantity,
        approvedQuantity: quotationRequestItems.approvedQuantity,
        unitPriceSyp: quotationRequestItems.unitPriceSyp,
        lineTotalSyp: quotationRequestItems.lineTotalSyp,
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
    db
      .select()
      .from(quotationModificationRequests)
      .where(inArray(quotationModificationRequests.quotationRequestId, requestIds))
      .orderBy(
        desc(quotationModificationRequests.createdAt),
        desc(quotationModificationRequests.id),
      ),
    db
      .select()
      .from(quotationStatusHistory)
      .where(inArray(quotationStatusHistory.quotationRequestId, requestIds))
      .orderBy(
        asc(quotationStatusHistory.createdAt),
        asc(quotationStatusHistory.id),
      ),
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

  const itemsByRequestId = new Map<string, QuotationDetails["items"]>();
  for (const item of itemRows) {
    const list = itemsByRequestId.get(item.quotationRequestId) ?? [];
    list.push({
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
      requestedQuantity: item.requestedQuantity,
      approvedQuantity: item.approvedQuantity,
      unitPriceSyp: item.unitPriceSyp,
      lineTotalSyp: item.lineTotalSyp,
    });
    itemsByRequestId.set(item.quotationRequestId, list);
  }

  const modsByRequestId = new Map<
    string,
    QuotationDetails["modificationRequests"]
  >();
  for (const mod of modRows) {
    const list = modsByRequestId.get(mod.quotationRequestId) ?? [];
    list.push({
      id: mod.id,
      userId: mod.userId,
      message: mod.message,
      previousStatus: mod.previousStatus,
      createdAt: mod.createdAt,
    });
    modsByRequestId.set(mod.quotationRequestId, list);
  }

  const historyByRequestId = new Map<
    string,
    QuotationDetails["statusHistory"]
  >();
  for (const entry of historyRows) {
    const list = historyByRequestId.get(entry.quotationRequestId) ?? [];
    list.push({
      id: entry.id,
      fromStatus: entry.fromStatus,
      toStatus: entry.toStatus,
      actorUserId: entry.actorUserId,
      note: entry.note,
      createdAt: entry.createdAt,
    });
    historyByRequestId.set(entry.quotationRequestId, list);
  }

  const now = new Date();
  return rows.map((row) => {
    const { quotationStatus, isExpired } = computeEffectiveStatus(row, now);
    const requester = requesterById.get(row.userId);
    const isPriced = row.subtotalSyp !== null && row.totalSyp !== null;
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
      quotationStatus,
      isExpired,
      deliveryCityCode: row.deliveryCityCode,
      deliveryCityNameAr: row.deliveryCityNameAr,
      deliveryCityNameEn: row.deliveryCityNameEn,
      deliveryAddress: row.deliveryAddress,
      deliveryNotes: row.deliveryNotes,
      additionalRequirements: row.additionalRequirements,
      adminNotes: row.adminNotes,
      expiresAt: row.expiresAt,
      pricedAt: row.pricedAt,
      acceptedAt: row.acceptedAt,
      rejectedAt: row.rejectedAt,
      rejectionReason: row.rejectionReason,
      financialSummary: {
        currencyCode: row.currencyCode,
        isPriced,
        subtotalSyp: row.subtotalSyp,
        discountSyp: row.discountSyp,
        deliveryFeeSyp: row.deliveryFeeSyp,
        additionalChargesSyp: row.additionalChargesSyp,
        totalSyp: row.totalSyp,
      },
      items: itemsByRequestId.get(row.id) ?? [],
      modificationRequests: modsByRequestId.get(row.id) ?? [],
      statusHistory: historyByRequestId.get(row.id) ?? [],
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

async function fullDetailsForId(id: string) {
  const row = await findRequestById(id);
  if (!row) {
    throw new QuotationActionError(
      404,
      "QUOTATION_NOT_FOUND",
      "Quotation was not found.",
    );
  }
  const [details] = await getFullQuotationDetails([row]);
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
      const referenceNumber = createReferenceNumber();
      const [created] = await tx
        .insert(quotationRequests)
        .values({
          referenceNumber,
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
          quotationStatus: "PENDING_REVIEW",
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
        await tx.insert(quotationStatusHistory).values({
          quotationRequestId: created.id,
          fromStatus: null,
          toStatus: "PENDING_REVIEW",
          actorUserId: user.id,
          note: "Quotation request submitted",
        });
        await createAccountNotification(tx, {
          userId: user.id,
          category: "offers",
          type: "quotation_request_received",
          titleAr: "تم استلام طلب عرض السعر",
          titleEn: "Your quotation request was received",
          bodyAr: `تم استلام طلب عرض السعر ${referenceNumber}.`,
          bodyEn: `Quotation request ${referenceNumber} was received.`,
          relatedEntityType: "quotation",
          relatedEntityId: created.id,
          eventKey: `quotation:${created.id}:request-received`,
        });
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

  broadcastNotificationsChanged([user.id]);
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

export async function listUserQuotations(user: PublicUser) {
  requireProfessional(user);
  const rows = await db
    .select()
    .from(quotationRequests)
    .where(eq(quotationRequests.userId, user.id))
    .orderBy(desc(quotationRequests.createdAt), desc(quotationRequests.id));
  return getFullQuotationDetails(rows);
}

export async function getQuotationDetailsForUser(
  user: PublicUser,
  quotationId: string,
) {
  if (user.accountType === "admin") requireAdmin(user);
  else requireProfessional(user);
  const row = await findRequestById(quotationId);
  if (!row || (user.accountType !== "admin" && row.userId !== user.id)) {
    throw new QuotationActionError(
      404,
      "QUOTATION_NOT_FOUND",
      "Quotation was not found.",
    );
  }
  const [details] = await getFullQuotationDetails([row]);
  return details;
}

export async function getQuotationHistoryForUser(
  user: PublicUser,
  quotationId: string,
): Promise<QuotationHistoryResponse> {
  const details = await getQuotationDetailsForUser(user, quotationId);
  return {
    quotationId: details.id,
    referenceNumber: details.referenceNumber,
    currentStatus: details.quotationStatus,
    statusHistory: details.statusHistory,
    modificationRequests: details.modificationRequests,
  };
}

export async function prepareAdminQuotation(
  user: PublicUser,
  quotationId: string,
  input: PrepareQuotationPayload,
) {
  requireAdmin(user);
  const expiresAt = new Date(input.expiresAt);
  if (Number.isNaN(expiresAt.getTime()) || expiresAt.getTime() <= Date.now()) {
    throw new QuotationActionError(
      400,
      "INVALID_EXPIRATION_DATE",
      "Expiration date must be a valid future timestamp.",
      "expiresAt",
    );
  }

  const discountMinor = input.discountSyp
    ? parseSypToMinor(input.discountSyp, "discountSyp")
    : null;
  const deliveryFeeMinor = input.deliveryFeeSyp
    ? parseSypToMinor(input.deliveryFeeSyp, "deliveryFeeSyp")
    : null;
  const additionalChargesMinor = input.additionalChargesSyp
    ? parseSypToMinor(input.additionalChargesSyp, "additionalChargesSyp")
    : null;
  const adminNotes = input.adminNotes?.trim() || null;
  let requesterUserId: string | null = null;

  await db.transaction(async (tx) => {
    const [row] = await tx
      .select()
      .from(quotationRequests)
      .where(eq(quotationRequests.id, quotationId))
      .for("update");
    if (!row) {
      throw new QuotationActionError(
        404,
        "QUOTATION_NOT_FOUND",
        "Quotation was not found.",
      );
    }
    requesterUserId = row.userId;
    if (
      row.quotationStatus !== "PENDING_REVIEW" &&
      row.quotationStatus !== "REVISION_REQUESTED"
    ) {
      throw new QuotationActionError(
        409,
        "QUOTATION_NOT_PREPARABLE",
        "Only pending or revision-requested quotations can be priced.",
      );
    }

    const existingItems = await tx
      .select()
      .from(quotationRequestItems)
      .where(eq(quotationRequestItems.quotationRequestId, row.id));
    if (existingItems.length === 0) {
      throw new QuotationActionError(
        409,
        "QUOTATION_HAS_NO_ITEMS",
        "Quotation has no items to price.",
      );
    }

    const inputByProductId = new Map<
      string,
      { approvedQuantity: number; unitPriceMinor: bigint }
    >();
    for (const [index, item] of input.items.entries()) {
      if (inputByProductId.has(item.productId)) {
        throw new QuotationActionError(
          400,
          "DUPLICATE_QUOTATION_PRODUCT",
          "Duplicate product pricing entry.",
          `items.${index}.productId`,
        );
      }
      const unitPriceMinor = parseSypToMinor(
        item.unitPriceSyp,
        `items.${index}.unitPriceSyp`,
      );
      if (unitPriceMinor <= 0n) {
        throw new QuotationActionError(
          400,
          "INVALID_UNIT_PRICE",
          "Unit price must be greater than zero.",
          `items.${index}.unitPriceSyp`,
        );
      }
      inputByProductId.set(item.productId, {
        approvedQuantity: item.approvedQuantity,
        unitPriceMinor,
      });
    }

    if (inputByProductId.size !== existingItems.length) {
      throw new QuotationActionError(
        400,
        "INCOMPLETE_ITEM_PRICING",
        "Pricing must be provided for every item in the quotation.",
        "items",
      );
    }

    let subtotalMinor = 0n;
    for (const existing of existingItems) {
      const priced = inputByProductId.get(existing.productId);
      if (!priced) {
        throw new QuotationActionError(
          400,
          "INCOMPLETE_ITEM_PRICING",
          "Pricing must match the exact products in the quotation.",
          "items",
        );
      }
      const lineTotalMinor =
        BigInt(priced.approvedQuantity) * priced.unitPriceMinor;
      subtotalMinor += lineTotalMinor;
      await tx
        .update(quotationRequestItems)
        .set({
          approvedQuantity: priced.approvedQuantity,
          unitPriceSyp: formatMinorToSyp(priced.unitPriceMinor),
          lineTotalSyp: formatMinorToSyp(lineTotalMinor),
        })
        .where(eq(quotationRequestItems.id, existing.id));
    }

    const effectiveDiscount = discountMinor ?? 0n;
    if (effectiveDiscount > subtotalMinor) {
      throw new QuotationActionError(
        400,
        "DISCOUNT_EXCEEDS_SUBTOTAL",
        "Discount cannot exceed the products subtotal.",
        "discountSyp",
      );
    }

    const totalMinor =
      subtotalMinor -
      effectiveDiscount +
      (deliveryFeeMinor ?? 0n) +
      (additionalChargesMinor ?? 0n);

    const now = new Date();
    await tx
      .update(quotationRequests)
      .set({
        status: "quoted",
        quotationStatus: "READY_FOR_CUSTOMER",
        expiresAt,
        subtotalSyp: formatMinorToSyp(subtotalMinor),
        discountSyp:
          discountMinor !== null ? formatMinorToSyp(discountMinor) : null,
        deliveryFeeSyp:
          deliveryFeeMinor !== null ? formatMinorToSyp(deliveryFeeMinor) : null,
        additionalChargesSyp:
          additionalChargesMinor !== null
            ? formatMinorToSyp(additionalChargesMinor)
            : null,
        totalSyp: formatMinorToSyp(totalMinor),
        adminNotes,
        pricedBy: user.id,
        pricedAt: now,
      })
      .where(eq(quotationRequests.id, row.id));

    const [history] = await tx.insert(quotationStatusHistory).values({
      quotationRequestId: row.id,
      fromStatus: row.quotationStatus,
      toStatus: "READY_FOR_CUSTOMER",
      actorUserId: user.id,
      note: adminNotes ?? "Quotation priced and ready for customer review",
    }).returning({ id: quotationStatusHistory.id });
    const revised = row.quotationStatus === "REVISION_REQUESTED";
    await createAccountNotification(tx, {
      userId: row.userId,
      category: "offers",
      type: revised ? "quotation_updated" : "quotation_ready",
      titleAr: revised ? "تم تعديل عرض السعر" : "أصبح عرض السعر جاهزًا للمراجعة",
      titleEn: revised ? "Your quotation was updated" : "Your quotation is ready for review",
      bodyAr: `أصبح طلب عرض السعر ${row.referenceNumber} جاهزًا للمراجعة.`,
      bodyEn: `Quotation ${row.referenceNumber} is ready for review.`,
      relatedEntityType: "quotation",
      relatedEntityId: row.id,
      eventKey: `quotation:${row.id}:history:${history.id}`,
    });
  });

  if (requesterUserId) broadcastNotificationsChanged([requesterUserId]);
  return fullDetailsForId(quotationId);
}

async function markExpiredIfNeeded(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  row: RequestRow,
  now: Date,
): Promise<boolean> {
  if (
    row.quotationStatus === "READY_FOR_CUSTOMER" &&
    row.expiresAt !== null &&
    row.expiresAt.getTime() <= now.getTime()
  ) {
    await tx
      .update(quotationRequests)
      .set({ quotationStatus: "EXPIRED" })
      .where(eq(quotationRequests.id, row.id));
    const [history] = await tx.insert(quotationStatusHistory).values({
      quotationRequestId: row.id,
      fromStatus: "READY_FOR_CUSTOMER",
      toStatus: "EXPIRED",
      actorUserId: null,
      note: "Quotation expired before customer decision",
    }).returning({ id: quotationStatusHistory.id });
    await createAccountNotification(tx, {
      userId: row.userId,
      category: "offers",
      type: "quotation_expired",
      titleAr: "انتهت صلاحية عرض السعر",
      titleEn: "Your quotation expired",
      bodyAr: `انتهت صلاحية عرض السعر ${row.referenceNumber}.`,
      bodyEn: `Quotation ${row.referenceNumber} has expired.`,
      relatedEntityType: "quotation",
      relatedEntityId: row.id,
      eventKey: `quotation:${row.id}:expired:${row.expiresAt.toISOString()}:${history.id}`,
    });
    return true;
  }
  return false;
}

export async function acceptUserQuotation(
  user: PublicUser,
  quotationId: string,
) {
  requireProfessional(user);
  let expiredDuringAction = false;

  await db.transaction(async (tx) => {
    const [row] = await tx
      .select()
      .from(quotationRequests)
      .where(eq(quotationRequests.id, quotationId))
      .for("update");
    if (!row || row.userId !== user.id) {
      throw new QuotationActionError(
        404,
        "QUOTATION_NOT_FOUND",
        "Quotation was not found.",
      );
    }

    const now = new Date();
    if (await markExpiredIfNeeded(tx, row, now)) {
      expiredDuringAction = true;
      return;
    }

    if (row.quotationStatus === "EXPIRED") {
      throw new QuotationActionError(
        409,
        "QUOTATION_EXPIRED",
        "This quotation has expired and can no longer be accepted.",
      );
    }
    if (row.quotationStatus === "ACCEPTED") {
      throw new QuotationActionError(
        409,
        "QUOTATION_ALREADY_ACCEPTED",
        "This quotation has already been accepted.",
      );
    }
    if (row.quotationStatus === "REJECTED") {
      throw new QuotationActionError(
        409,
        "QUOTATION_ALREADY_REJECTED",
        "A rejected quotation cannot be accepted.",
      );
    }
    if (row.quotationStatus !== "READY_FOR_CUSTOMER") {
      throw new QuotationActionError(
        409,
        "QUOTATION_NOT_READY",
        "Only quotations ready for customer review can be accepted.",
      );
    }

    const items = await tx
      .select()
      .from(quotationRequestItems)
      .where(eq(quotationRequestItems.quotationRequestId, row.id));
    const hasInvalidFinancials =
      items.length === 0 ||
      row.subtotalSyp === null ||
      row.totalSyp === null ||
      items.some(
        (item) =>
          item.approvedQuantity === null ||
          item.approvedQuantity < 1 ||
          item.unitPriceSyp === null ||
          item.lineTotalSyp === null,
      );
    if (hasInvalidFinancials) {
      throw new QuotationActionError(
        409,
        "QUOTATION_FINANCIALS_INCOMPLETE",
        "Quotation pricing is incomplete and cannot be accepted.",
      );
    }

    await tx
      .update(quotationRequests)
      .set({
        status: "closed",
        quotationStatus: "ACCEPTED",
        acceptedAt: now,
        acceptedBy: user.id,
      })
      .where(eq(quotationRequests.id, row.id));

    const [history] = await tx.insert(quotationStatusHistory).values({
      quotationRequestId: row.id,
      fromStatus: "READY_FOR_CUSTOMER",
      toStatus: "ACCEPTED",
      actorUserId: user.id,
      note: "Quotation accepted by customer",
    }).returning({ id: quotationStatusHistory.id });
    await createAccountNotification(tx, {
      userId: user.id,
      category: "offers",
      type: "quotation_accepted",
      titleAr: "تم قبول طلب عرض السعر",
      titleEn: "Your quotation was accepted",
      bodyAr: `تم قبول عرض السعر ${row.referenceNumber}.`,
      bodyEn: `Quotation ${row.referenceNumber} was accepted.`,
      relatedEntityType: "quotation",
      relatedEntityId: row.id,
      eventKey: `quotation:${row.id}:history:${history.id}`,
    });
  });

  if (expiredDuringAction) {
    broadcastNotificationsChanged([user.id]);
    throw new QuotationActionError(
      409,
      "QUOTATION_EXPIRED",
      "This quotation has expired and can no longer be accepted.",
    );
  }

  broadcastNotificationsChanged([user.id]);
  return fullDetailsForId(quotationId);
}

export async function requestUserQuotationModification(
  user: PublicUser,
  quotationId: string,
  input: RequestQuotationModificationPayload,
) {
  requireProfessional(user);
  const message = input.message.trim();
  if (message.length < 5 || message.length > 1000) {
    throw new QuotationActionError(
      400,
      "INVALID_MODIFICATION_MESSAGE",
      "Enter a modification request between 5 and 1000 characters.",
      "message",
    );
  }

  let expiredDuringAction = false;

  await db.transaction(async (tx) => {
    const [row] = await tx
      .select()
      .from(quotationRequests)
      .where(eq(quotationRequests.id, quotationId))
      .for("update");
    if (!row || row.userId !== user.id) {
      throw new QuotationActionError(
        404,
        "QUOTATION_NOT_FOUND",
        "Quotation was not found.",
      );
    }

    const now = new Date();
    if (await markExpiredIfNeeded(tx, row, now)) {
      expiredDuringAction = true;
      return;
    }

    if (row.quotationStatus === "EXPIRED") {
      throw new QuotationActionError(
        409,
        "QUOTATION_EXPIRED",
        "This quotation has expired.",
      );
    }
    if (row.quotationStatus !== "READY_FOR_CUSTOMER") {
      throw new QuotationActionError(
        409,
        "QUOTATION_MODIFICATION_NOT_ALLOWED",
        "Modifications can only be requested on a quotation ready for customer review.",
      );
    }

    await tx.insert(quotationModificationRequests).values({
      quotationRequestId: row.id,
      userId: user.id,
      message,
      previousStatus: row.quotationStatus,
    });

    await tx
      .update(quotationRequests)
      .set({
        status: "in_review",
        quotationStatus: "REVISION_REQUESTED",
      })
      .where(eq(quotationRequests.id, row.id));

    const [history] = await tx.insert(quotationStatusHistory).values({
      quotationRequestId: row.id,
      fromStatus: "READY_FOR_CUSTOMER",
      toStatus: "REVISION_REQUESTED",
      actorUserId: user.id,
      note: message,
    }).returning({ id: quotationStatusHistory.id });
    await createAccountNotification(tx, {
      userId: user.id,
      category: "offers",
      type: "quotation_modification_received",
      titleAr: "تم استلام طلب تعديل عرض السعر",
      titleEn: "Your quotation revision request was received",
      bodyAr: `تم استلام طلب تعديل عرض السعر ${row.referenceNumber}.`,
      bodyEn: `A revision request for quotation ${row.referenceNumber} was received.`,
      relatedEntityType: "quotation",
      relatedEntityId: row.id,
      eventKey: `quotation:${row.id}:history:${history.id}`,
    });
  });

  if (expiredDuringAction) {
    broadcastNotificationsChanged([user.id]);
    throw new QuotationActionError(
      409,
      "QUOTATION_EXPIRED",
      "This quotation has expired.",
    );
  }

  broadcastNotificationsChanged([user.id]);
  return fullDetailsForId(quotationId);
}

export async function rejectUserQuotation(
  user: PublicUser,
  quotationId: string,
  input: RejectQuotationPayload,
) {
  requireProfessional(user);
  const rejectionReason = input.reason?.trim() || null;
  if (rejectionReason && rejectionReason.length > 500) {
    throw new QuotationActionError(
      400,
      "INVALID_REJECTION_REASON",
      "Rejection reason cannot exceed 500 characters.",
      "reason",
    );
  }

  let expiredDuringAction = false;

  await db.transaction(async (tx) => {
    const [row] = await tx
      .select()
      .from(quotationRequests)
      .where(eq(quotationRequests.id, quotationId))
      .for("update");
    if (!row || row.userId !== user.id) {
      throw new QuotationActionError(
        404,
        "QUOTATION_NOT_FOUND",
        "Quotation was not found.",
      );
    }

    const now = new Date();
    if (await markExpiredIfNeeded(tx, row, now)) {
      expiredDuringAction = true;
      return;
    }

    if (row.quotationStatus === "EXPIRED") {
      throw new QuotationActionError(
        409,
        "QUOTATION_EXPIRED",
        "This quotation has already expired.",
      );
    }
    if (row.quotationStatus === "ACCEPTED") {
      throw new QuotationActionError(
        409,
        "QUOTATION_ALREADY_ACCEPTED",
        "An accepted quotation cannot be rejected.",
      );
    }
    if (row.quotationStatus === "REJECTED") {
      throw new QuotationActionError(
        409,
        "QUOTATION_ALREADY_REJECTED",
        "This quotation has already been rejected.",
      );
    }
    if (row.quotationStatus !== "READY_FOR_CUSTOMER") {
      throw new QuotationActionError(
        409,
        "QUOTATION_NOT_READY",
        "Only quotations ready for customer review can be rejected.",
      );
    }

    await tx
      .update(quotationRequests)
      .set({
        status: "cancelled",
        quotationStatus: "REJECTED",
        rejectedAt: now,
        rejectedBy: user.id,
        rejectionReason,
      })
      .where(eq(quotationRequests.id, row.id));

    const [history] = await tx.insert(quotationStatusHistory).values({
      quotationRequestId: row.id,
      fromStatus: "READY_FOR_CUSTOMER",
      toStatus: "REJECTED",
      actorUserId: user.id,
      note: rejectionReason ?? "Quotation rejected by customer",
    }).returning({ id: quotationStatusHistory.id });
    await createAccountNotification(tx, {
      userId: user.id,
      category: "offers",
      type: "quotation_rejected",
      titleAr: "تم رفض عرض السعر",
      titleEn: "Your quotation was rejected",
      bodyAr: `تم رفض عرض السعر ${row.referenceNumber}.`,
      bodyEn: `Quotation ${row.referenceNumber} was rejected.`,
      relatedEntityType: "quotation",
      relatedEntityId: row.id,
      eventKey: `quotation:${row.id}:history:${history.id}`,
    });
  });

  if (expiredDuringAction) {
    broadcastNotificationsChanged([user.id]);
    throw new QuotationActionError(
      409,
      "QUOTATION_EXPIRED",
      "This quotation has already expired.",
    );
  }

  broadcastNotificationsChanged([user.id]);
  return fullDetailsForId(quotationId);
}
