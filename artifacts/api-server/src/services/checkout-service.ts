import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import type {
  CheckoutSummary,
  CreateDeliveryAddressRequest,
  CreateOrderRequest,
  DeliveryAddress as ApiDeliveryAddress,
  DeliveryMethod as ApiDeliveryMethod,
  DeliveryPickupLocation as ApiDeliveryPickupLocation,
  AdminPendingPaymentsResponse,
  OrderDetails,
  OrderPickupSnapshot,
  UpdateDeliveryAddressRequest,
} from "@workspace/api-zod";
import {
  findSyrianCity,
  HONEYFLOW_CURRENCY,
  parseSypMinorUnits,
  sypMinorUnitsToAmount,
} from "@workspace/api-zod";
import {
  accountApprovals,
  cartItems,
  db,
  deliveryAddresses,
  deliveryMethods,
  deliveryMethodRoutes,
  deliveryPickupLocations,
  orderItems,
  orders,
  paymentMethods,
  productCategories,
  productImages,
  products,
  users,
} from "@workspace/db";
import {
  getDeliveryQuoteForAddress,
  type DeliveryQuoteResult,
  type DeliveryQuoteUnavailableReason,
} from "./delivery-pricing-service";
import {
  currentPriceText,
  getUserCart,
  type CartProductRow,
} from "./commerce-service";
import { createAccountNotification } from "./account-notification-service";
import { broadcastNotificationsChanged } from "../lib/notification-realtime";

export class CheckoutActionError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "CheckoutActionError";
  }
}

function cityLabel(cityCode: string) {
  const city = findSyrianCity(cityCode);
  if (!city) {
    throw new Error(`Unsupported delivery city code: ${cityCode}`);
  }
  return city;
}

function toApiPickupLocation(
  row: typeof deliveryPickupLocations.$inferSelect,
): ApiDeliveryPickupLocation {
  const city = cityLabel(row.cityCode);
  return {
    id: row.id,
    code: row.code,
    nameAr: row.nameAr,
    nameEn: row.nameEn,
    cityCode: row.cityCode,
    cityAr: city.ar,
    cityEn: city.en,
    addressAr: row.addressAr,
    addressEn: row.addressEn,
    operatingHoursAr: row.operatingHoursAr,
    operatingHoursEn: row.operatingHoursEn,
  };
}

function toApiDeliveryMethod(
  row: typeof deliveryMethods.$inferSelect,
  address: typeof deliveryAddresses.$inferSelect | null,
  routes: Array<typeof deliveryMethodRoutes.$inferSelect>,
  pickupRows: Array<typeof deliveryPickupLocations.$inferSelect>,
  cartPricing?: { subtotalSyp: string | null; discountSyp: string },
  pricingResult: DeliveryQuoteResult | null = null,
): ApiDeliveryMethod {
  const route =
    row.kind === "intercity_refrigerated" && address
      ? routes.find((candidate) => candidate.destinationCityCode === address.cityCode)
      : undefined;
  const eligiblePickupRows =
    row.kind === "pickup" && address
      ? pickupRows.filter((location) =>
          location.eligibleCustomerCityCodes.includes(address.cityCode),
        )
      : [];
  const distanceBased =
    row.kind === "standard_city" || row.kind === "intercity_refrigerated";
  const feeValue = distanceBased
    ? pricingResult?.quote?.feeSyp ?? null
    : route?.feeSyp ?? row.feeSyp;
  const feeMinor =
    feeValue === null ? null : parseSypMinorUnits(feeValue);
  const feeConfigured =
    row.isOperationallyVerified &&
    (distanceBased
      ? feeMinor !== null && feeMinor >= 0n
      : feeMinor !== null && feeMinor >= 0n);

  let unavailableReason: ApiDeliveryMethod["unavailableReason"] = null;
  if (!address) {
    unavailableReason = "ADDRESS_REQUIRED";
  } else if (!row.kind) {
    unavailableReason = "METHOD_TYPE_NOT_CONFIGURED";
  } else if (!row.isOperationallyVerified) {
    unavailableReason = "SERVICE_NOT_VERIFIED";
  } else if (
    row.kind === "intercity_refrigerated" &&
    !row.coldChainVerified
  ) {
    unavailableReason = "COLD_CHAIN_NOT_VERIFIED";
  } else if (
    row.kind === "standard_city" &&
    !row.coverageCityCodes.includes(address.cityCode)
  ) {
    unavailableReason = "CITY_NOT_COVERED";
  } else if (
    row.kind === "intercity_refrigerated" &&
    (!row.originCityCode || !route)
  ) {
    unavailableReason = "INTERCITY_ROUTE_NOT_CONFIGURED";
  } else if (
    row.kind === "pickup" &&
    eligiblePickupRows.length === 0
  ) {
    unavailableReason = "PICKUP_LOCATION_NOT_CONFIGURED";
  } else if (
    distanceBased &&
    pricingResult &&
    pricingResult.unavailableReason !== null
  ) {
    unavailableReason = pricingResult.unavailableReason;
  } else if (!feeConfigured) {
    unavailableReason = "FEE_NOT_CONFIGURED";
  }

  const canShowFee =
    feeConfigured &&
    (row.kind !== "intercity_refrigerated" || Boolean(route));
  const feeSyp =
    canShowFee && feeMinor !== null ? sypMinorUnitsToAmount(feeMinor) : null;
  const estimateMinDays =
    route?.estimatedMinDays ?? row.estimatedMinDays ?? null;
  const estimateMaxDays =
    route?.estimatedMaxDays ?? row.estimatedMaxDays ?? null;

  return {
    code: row.code,
    nameAr: row.nameAr,
    nameEn: row.nameEn,
    descriptionAr: row.descriptionAr,
    descriptionEn: row.descriptionEn,
    feeSyp,
    estimatedTotalSyp: cartPricing
      ? estimateCheckoutTotalSyp(
          cartPricing.subtotalSyp,
          feeSyp,
          cartPricing.discountSyp,
        )
      : null,
    currencyCode: HONEYFLOW_CURRENCY.code,
    kind: row.kind,
    isAvailable: unavailableReason === null,
    unavailableReason,
    originCityCode:
      row.kind === "intercity_refrigerated" ? row.originCityCode : null,
    estimatedMinDays: canShowFee ? estimateMinDays : null,
    estimatedMaxDays: canShowFee ? estimateMaxDays : null,
    pickupLocations: eligiblePickupRows.map(toApiPickupLocation),
  };
}

function estimateCheckoutTotalSyp(
  subtotalSyp: string | null,
  deliveryFeeSyp: string | null,
  discountSyp: string | null,
): string | null {
  if (subtotalSyp === null || deliveryFeeSyp === null || discountSyp === null) {
    return null;
  }
  const subtotal = parseSypMinorUnits(subtotalSyp);
  const deliveryFee = parseSypMinorUnits(deliveryFeeSyp);
  const discount = parseSypMinorUnits(discountSyp);
  if (
    subtotal === null ||
    deliveryFee === null ||
    discount === null ||
    subtotal < 0n ||
    deliveryFee < 0n ||
    discount < 0n ||
    discount > subtotal + deliveryFee
  ) {
    return null;
  }
  return sypMinorUnitsToAmount(subtotal + deliveryFee - discount);
}

function toApiAddress(row: typeof deliveryAddresses.$inferSelect): ApiDeliveryAddress {
  const city = cityLabel(row.cityCode);
  return {
    id: row.id,
    countryCode: "SY",
    addressLabel: row.addressLabel,
    recipientName: row.recipientName,
    phone: row.phone,
    cityCode: row.cityCode,
    cityAr: city.ar,
    cityEn: city.en,
    area: row.area,
    street: row.street,
    buildingApartment: row.buildingApartment,
    instructions: row.instructions,
    details: row.details,
    latitude: row.latitude,
    longitude: row.longitude,
    isDefault: row.isDefault,
  };
}

function validateAddressCoordinates(
  latitude: number | null | undefined,
  longitude: number | null | undefined,
): void {
  const hasLatitude = latitude !== undefined && latitude !== null;
  const hasLongitude = longitude !== undefined && longitude !== null;
  if (hasLatitude !== hasLongitude) {
    throw new CheckoutActionError(
      "INVALID_ADDRESS_COORDINATES",
      400,
      "Enter both latitude and longitude, or leave both empty.",
    );
  }
  if (
    hasLatitude &&
    hasLongitude &&
    (!Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude! < -90 ||
      latitude! > 90 ||
      longitude! < -180 ||
      longitude! > 180)
  ) {
    throw new CheckoutActionError(
      "INVALID_ADDRESS_COORDINATES",
      400,
      "Enter valid latitude and longitude coordinates.",
    );
  }
}

function normalizePhone(value: string): string {
  let normalized = value.replace(/[\s()-]/g, "");
  if (/^09\d{8}$/.test(normalized)) {
    normalized = `+963${normalized.slice(1)}`;
  } else if (/^9639\d{8}$/.test(normalized)) {
    normalized = `+${normalized}`;
  } else if (/^009639\d{8}$/.test(normalized)) {
    normalized = `+${normalized.slice(2)}`;
  }
  if (!/^\+9639\d{8}$/.test(normalized)) {
    throw new CheckoutActionError(
      "INVALID_ADDRESS_PHONE",
      400,
      "Enter a valid Syrian mobile number.",
    );
  }
  return normalized;
}

function normalizeText(value: string, field: string): string {
  const normalized = value.trim();
  if (!normalized) {
    throw new CheckoutActionError(
      "INVALID_ADDRESS",
      400,
      `The ${field} field is required.`,
    );
  }
  return normalized;
}

export async function listDeliveryAddresses(
  userId: string,
): Promise<ApiDeliveryAddress[]> {
  const rows = await db
    .select()
    .from(deliveryAddresses)
    .where(eq(deliveryAddresses.userId, userId))
    .orderBy(desc(deliveryAddresses.isDefault), desc(deliveryAddresses.createdAt));
  return rows.map(toApiAddress);
}

export async function createDeliveryAddress(
  userId: string,
  input: CreateDeliveryAddressRequest,
): Promise<ApiDeliveryAddress> {
  const city = findSyrianCity(input.cityCode);
  if (!city) {
    throw new CheckoutActionError(
      "INVALID_ADDRESS_CITY",
      400,
      "Select a supported Syrian city.",
    );
  }

  const recipientName = normalizeText(input.recipientName, "recipient name");
  const phone = normalizePhone(input.phone);
  const area = normalizeText(input.area, "area");
  const street = normalizeText(input.street, "street");
  const addressLabel = input.addressLabel?.trim() || null;
  const buildingApartment = input.buildingApartment?.trim() || null;
  const instructions = input.instructions?.trim() || null;
  const details = input.details?.trim() || null;
  validateAddressCoordinates(input.latitude, input.longitude);

  const [address] = await db.transaction(async (tx) => {
    await tx
      .select({ id: users.id })
      .from(users)
      .where(eq(users.id, userId))
      .for("update");
    const existing = await tx
      .select({ id: deliveryAddresses.id })
      .from(deliveryAddresses)
      .where(eq(deliveryAddresses.userId, userId))
      .for("update");
    const isDefault = input.isDefault === true || existing.length === 0;
    if (isDefault) {
      await tx
        .update(deliveryAddresses)
        .set({ isDefault: false, updatedAt: new Date() })
        .where(eq(deliveryAddresses.userId, userId));
    }
    return tx
      .insert(deliveryAddresses)
      .values({
        userId,
        addressLabel,
        recipientName,
        phone,
        cityCode: input.cityCode,
        area,
        street,
        buildingApartment,
        instructions,
        details,
        latitude: input.latitude ?? null,
        longitude: input.longitude ?? null,
        isDefault,
      })
      .returning();
  });
  return toApiAddress(address);
}

export async function updateDeliveryAddress(
  userId: string,
  addressId: string,
  input: UpdateDeliveryAddressRequest,
): Promise<ApiDeliveryAddress> {
  if (Object.keys(input).length === 0) {
    throw new CheckoutActionError(
      "INVALID_ADDRESS",
      400,
      "Provide at least one address field to update.",
    );
  }
  const [address] = await db.transaction(async (tx) => {
    await tx
      .select({ id: users.id })
      .from(users)
      .where(eq(users.id, userId))
      .for("update");
    const [current] = await tx
      .select()
      .from(deliveryAddresses)
      .where(
        and(
          eq(deliveryAddresses.id, addressId),
          eq(deliveryAddresses.userId, userId),
        ),
      )
      .for("update");
    if (!current) {
      throw new CheckoutActionError(
        "ADDRESS_NOT_FOUND",
        404,
        "The delivery address was not found.",
      );
    }

    if (input.cityCode && !findSyrianCity(input.cityCode)) {
      throw new CheckoutActionError(
        "INVALID_ADDRESS_CITY",
        400,
        "Select a supported Syrian city.",
      );
    }
    const nextLatitude = input.latitude === undefined ? current.latitude : input.latitude;
    const nextLongitude =
      input.longitude === undefined ? current.longitude : input.longitude;
    validateAddressCoordinates(nextLatitude, nextLongitude);
    let nextIsDefault = input.isDefault ?? current.isDefault;
    if (nextIsDefault) {
      await tx
        .update(deliveryAddresses)
        .set({ isDefault: false, updatedAt: new Date() })
        .where(eq(deliveryAddresses.userId, userId));
    } else if (current.isDefault) {
      const [next] = await tx
        .select({ id: deliveryAddresses.id })
        .from(deliveryAddresses)
        .where(
          and(
            eq(deliveryAddresses.userId, userId),
            sql`${deliveryAddresses.id} <> ${addressId}::uuid`,
          ),
        )
        .orderBy(asc(deliveryAddresses.createdAt), asc(deliveryAddresses.id))
        .limit(1);
      if (next) {
        await tx
          .update(deliveryAddresses)
          .set({ isDefault: true, updatedAt: new Date() })
          .where(eq(deliveryAddresses.id, next.id));
      } else {
        nextIsDefault = true;
      }
    }

    const [updated] = await tx
      .update(deliveryAddresses)
      .set({
        ...(input.addressLabel === undefined
          ? {}
          : { addressLabel: input.addressLabel?.trim() || null }),
        ...(input.recipientName === undefined
          ? {}
          : { recipientName: normalizeText(input.recipientName, "recipient name") }),
        ...(input.phone === undefined ? {} : { phone: normalizePhone(input.phone) }),
        ...(input.cityCode === undefined ? {} : { cityCode: input.cityCode }),
        ...(input.area === undefined ? {} : { area: normalizeText(input.area, "area") }),
        ...(input.street === undefined
          ? {}
          : { street: normalizeText(input.street, "street") }),
        ...(input.buildingApartment === undefined
          ? {}
          : { buildingApartment: input.buildingApartment?.trim() || null }),
        ...(input.instructions === undefined
          ? {}
          : { instructions: input.instructions?.trim() || null }),
        ...(input.details === undefined
          ? {}
          : { details: input.details?.trim() || null }),
        ...(input.latitude === undefined ? {} : { latitude: input.latitude }),
        ...(input.longitude === undefined ? {} : { longitude: input.longitude }),
        isDefault: nextIsDefault,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(deliveryAddresses.id, addressId),
          eq(deliveryAddresses.userId, userId),
        ),
      )
      .returning();
    return [updated];
  });
  return toApiAddress(address);
}

export async function deleteDeliveryAddress(
  userId: string,
  addressId: string,
): Promise<void> {
  await db.transaction(async (tx) => {
    await tx
      .select({ id: users.id })
      .from(users)
      .where(eq(users.id, userId))
      .for("update");
    const [deleted] = await tx
      .delete(deliveryAddresses)
      .where(
        and(
          eq(deliveryAddresses.id, addressId),
          eq(deliveryAddresses.userId, userId),
        ),
      )
      .returning({ id: deliveryAddresses.id, isDefault: deliveryAddresses.isDefault });
    if (!deleted) {
      throw new CheckoutActionError(
        "ADDRESS_NOT_FOUND",
        404,
        "The delivery address was not found.",
      );
    }
    if (deleted.isDefault) {
      const [next] = await tx
        .select({ id: deliveryAddresses.id })
        .from(deliveryAddresses)
        .where(eq(deliveryAddresses.userId, userId))
        .orderBy(asc(deliveryAddresses.createdAt), asc(deliveryAddresses.id))
        .limit(1);
      if (next) {
        await tx
          .update(deliveryAddresses)
          .set({ isDefault: true, updatedAt: new Date() })
          .where(eq(deliveryAddresses.id, next.id));
      }
    }
  });
}

export async function getCheckoutSummary(
  userId: string,
  professionalAccess: boolean,
  accountActive = true,
  addressId?: string,
): Promise<CheckoutSummary> {
  const [
    cart,
    addresses,
    deliveryRows,
    paymentRows,
    selectedAddressRows,
  ] = await Promise.all([
    getUserCart(userId, professionalAccess),
    listDeliveryAddresses(userId),
    db
      .select()
      .from(deliveryMethods)
      .where(
        and(
          eq(deliveryMethods.isActive, true),
          eq(deliveryMethods.isTestFixture, false),
          eq(deliveryMethods.currencyCode, HONEYFLOW_CURRENCY.code),
        ),
      )
      .orderBy(asc(deliveryMethods.sortOrder), asc(deliveryMethods.id)),
    db
      .select()
      .from(paymentMethods)
      .where(
        and(
          eq(paymentMethods.isActive, true),
          eq(paymentMethods.isTestFixture, false),
        ),
      )
      .orderBy(asc(paymentMethods.sortOrder), asc(paymentMethods.id)),
    addressId
      ? db
          .select()
          .from(deliveryAddresses)
          .where(
            and(
              eq(deliveryAddresses.id, addressId),
              eq(deliveryAddresses.userId, userId),
            ),
          )
          .limit(1)
      : Promise.resolve([] as Array<typeof deliveryAddresses.$inferSelect>),
  ]);
  const selectedAddress = selectedAddressRows[0] ?? null;
  if (addressId && !selectedAddress) {
    throw new CheckoutActionError(
      "ADDRESS_NOT_FOUND",
      404,
      "Select a saved delivery address.",
    );
  }

  const methodIds = deliveryRows.map((method) => method.id);
  const [routeRows, pickupRows] =
    methodIds.length > 0
      ? await Promise.all([
          db
            .select()
            .from(deliveryMethodRoutes)
            .where(
              and(
                inArray(deliveryMethodRoutes.deliveryMethodId, methodIds),
                eq(deliveryMethodRoutes.isActive, true),
              ),
            ),
          db
            .select()
            .from(deliveryPickupLocations)
            .where(
              and(
                inArray(
                  deliveryPickupLocations.deliveryMethodId,
                  methodIds,
                ),
                eq(deliveryPickupLocations.isActive, true),
              ),
            ),
        ])
      : [[], []];
  const pricingResult = selectedAddress
    ? await getDeliveryQuoteForAddress(selectedAddress)
    : null;
  const deliveryOptions = deliveryRows.map((method) =>
    toApiDeliveryMethod(
      method,
      selectedAddress,
      routeRows.filter((route) => route.deliveryMethodId === method.id),
      pickupRows.filter((location) => location.deliveryMethodId === method.id),
      { subtotalSyp: cart.subtotalSyp, discountSyp: cart.discountSyp },
      pricingResult,
    ),
  );

  const blockers = new Set<CheckoutSummary["blockers"][number]>();
  if (!accountActive) blockers.add("ACCOUNT_INACTIVE");
  if (cart.items.length === 0) blockers.add("EMPTY_CART");
  if (addresses.length === 0) blockers.add("NO_ADDRESS");
  if (!deliveryOptions.some((method) => method.isAvailable)) {
    blockers.add("NO_DELIVERY_METHOD");
  }
  if (paymentRows.length === 0) blockers.add("NO_PAYMENT_METHOD");

  for (const item of cart.items) {
    if (item.isSample) blockers.add("SAMPLE_PRODUCT");
    if (item.priceChanged || item.issueCodes.includes("PRICE_CHANGED")) {
      blockers.add("PRICE_CHANGED");
    }
    for (const code of item.issueCodes) {
      if (
        code === "PRICE_UNVERIFIED" ||
        code === "PRICE_UNAVAILABLE" ||
        code === "STOCK_UNKNOWN" ||
        code === "OUT_OF_STOCK" ||
        code === "INSUFFICIENT_STOCK" ||
        code === "PRODUCT_UNAVAILABLE"
      ) {
        blockers.add(code);
      }
    }
  }

  return {
    cart,
    addresses,
    deliveryMethods: deliveryOptions,
    paymentMethods: paymentRows
      .filter(
        (method) =>
          method.code !== "sham_cash" ||
          Boolean(method.descriptionAr?.trim() && method.descriptionEn?.trim()),
      )
      .map((method) => ({
      code: method.code,
      nameAr: method.nameAr,
      nameEn: method.nameEn,
      descriptionAr: method.descriptionAr,
      descriptionEn: method.descriptionEn,
      })),
    deliveryDistanceKm: pricingResult?.quote?.directDistanceKm ?? null,
    deliveryDistanceMethod: pricingResult?.quote ? "direct_line" : null,
    deliveryPricingRevision: pricingResult?.quote?.revision ?? null,
    blockers: [...blockers],
    checkoutAvailable: blockers.size === 0,
  };
}

async function readOrderDetails(
  userId: string,
  orderId: string,
): Promise<OrderDetails> {
  const [order] = await db
    .select()
    .from(orders)
    .where(and(eq(orders.id, orderId), eq(orders.userId, userId)))
    .limit(1);
  if (!order) {
    throw new CheckoutActionError("ORDER_NOT_FOUND", 404, "Order not found.");
  }
  const items = await db
    .select()
    .from(orderItems)
    .where(eq(orderItems.orderId, order.id))
    .orderBy(asc(orderItems.createdAt), asc(orderItems.id));
  const city = cityLabel(order.cityCode);
  const pickupCity = order.pickupLocationCityCode
    ? cityLabel(order.pickupLocationCityCode)
    : null;
  const pickupLocation: OrderPickupSnapshot =
    order.pickupLocationCode &&
    order.pickupLocationNameAr &&
    order.pickupLocationNameEn &&
    order.pickupLocationCityCode &&
    pickupCity &&
    order.pickupLocationAddressAr &&
    order.pickupLocationAddressEn
      ? {
          id: order.pickupLocationId,
          code: order.pickupLocationCode,
          nameAr: order.pickupLocationNameAr,
          nameEn: order.pickupLocationNameEn,
          cityCode: order.pickupLocationCityCode,
          cityAr: pickupCity.ar,
          cityEn: pickupCity.en,
          addressAr: order.pickupLocationAddressAr,
          addressEn: order.pickupLocationAddressEn,
          operatingHoursAr: order.pickupOperatingHoursAr,
          operatingHoursEn: order.pickupOperatingHoursEn,
        }
      : null;
  return {
    id: order.id,
    reference: order.reference,
    status: order.status,
    paymentStatus: order.paymentStatus,
    paymentConfirmedAt: order.paymentConfirmedAt,
    paymentMethodCode: order.paymentMethodCode,
    paymentMethodNameAr: order.paymentMethodNameAr,
    paymentMethodNameEn: order.paymentMethodNameEn,
    deliveryMethodCode: order.deliveryMethodCode,
    deliveryMethodNameAr: order.deliveryMethodNameAr,
    deliveryMethodNameEn: order.deliveryMethodNameEn,
    deliveryMethodKind: order.deliveryMethodKind,
    deliveryOriginCityCode: order.deliveryOriginCityCode,
    deliveryEstimatedMinDays: order.deliveryEstimatedMinDays,
    deliveryEstimatedMaxDays: order.deliveryEstimatedMaxDays,
    deliveryDistanceKm:
      order.deliveryDistanceKm === null ? null : Number(order.deliveryDistanceKm),
    deliveryDistanceMethod:
      order.deliveryDistanceKm === null ? null : "direct_line",
    deliveryPricingMode: order.deliveryPricingMode,
    deliveryPricingRevision: order.deliveryPricingRevision,
    pickupLocation,
    address: {
      id: order.addressSnapshotId,
      countryCode: "SY",
      addressLabel: order.addressLabel,
      recipientName: order.recipientName,
      phone: order.recipientPhone,
      cityCode: order.cityCode,
      cityAr: city.ar,
      cityEn: city.en,
      area: order.area,
      street: order.street,
      buildingApartment: order.buildingApartment,
      instructions: order.deliveryInstructions,
      details: order.addressDetails,
    },
    itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
    subtotalSyp: order.subtotalSyp,
    deliveryFeeSyp: order.deliveryFeeSyp,
    discountSyp: order.discountSyp,
    totalSyp: order.totalSyp,
    currencyCode: HONEYFLOW_CURRENCY.code,
    items: items.map((item) => ({
      productId: item.productId,
      slug: item.slug,
      nameAr: item.nameAr,
      nameEn: item.nameEn,
      imageRef: item.imageRef,
      unitPriceSyp: item.unitPriceSyp,
      quantity: item.quantity,
      lineTotalSyp: item.lineTotalSyp,
    })),
    createdAt: order.createdAt,
  };
}

export async function getOrder(
  userId: string,
  orderId: string,
): Promise<OrderDetails> {
  return readOrderDetails(userId, orderId);
}

export async function getAdminPendingPayments(
  adminId: string,
): Promise<AdminPendingPaymentsResponse> {
  const [admin] = await db
    .select({ accountType: users.accountType, status: users.status })
    .from(users)
    .where(eq(users.id, adminId))
    .limit(1);
  if (!admin || admin.accountType !== "admin" || admin.status !== "active") {
    throw new CheckoutActionError(
      "ADMIN_ONLY",
      403,
      "Active administrator access is required.",
    );
  }
  const rows = await db
    .select({
      id: orders.id,
      reference: orders.reference,
      paymentMethodCode: orders.paymentMethodCode,
      paymentMethodNameAr: orders.paymentMethodNameAr,
      paymentMethodNameEn: orders.paymentMethodNameEn,
      totalSyp: orders.totalSyp,
      currencyCode: orders.currencyCode,
      status: orders.status,
      createdAt: orders.createdAt,
    })
    .from(orders)
    .where(
      and(
        eq(orders.paymentStatus, "unpaid"),
        inArray(orders.status, ["pending_confirmation", "fulfilled"]),
      ),
    )
    .orderBy(asc(orders.createdAt), asc(orders.id))
    .limit(100);
  return { orders: rows };
}

export async function confirmOrderPayment(
  adminId: string,
  orderId: string,
): Promise<{ orderId: string; paymentStatus: "paid"; paymentConfirmedAt: string }> {
  const confirmation = await db.transaction(async (tx) => {
    const [admin] = await tx
      .select({ accountType: users.accountType, status: users.status })
      .from(users)
      .where(eq(users.id, adminId))
      .for("share")
      .limit(1);
    if (!admin || admin.accountType !== "admin" || admin.status !== "active") {
      throw new CheckoutActionError(
        "ADMIN_ONLY",
        403,
        "Active administrator access is required.",
      );
    }

    const [order] = await tx
      .select({
        status: orders.status,
        paymentStatus: orders.paymentStatus,
        paymentConfirmedAt: orders.paymentConfirmedAt,
      })
      .from(orders)
      .where(eq(orders.id, orderId))
      .for("update")
      .limit(1);
    if (!order) {
      throw new CheckoutActionError("ORDER_NOT_FOUND", 404, "Order not found.");
    }
    if (order.status === "cancelled") {
      throw orderConflict(
        "PAYMENT_CONFIRMATION_UNAVAILABLE",
        "Cancelled orders cannot be marked as paid.",
      );
    }
    if (order.paymentStatus === "paid") {
      if (!order.paymentConfirmedAt) {
        throw orderConflict(
          "PAYMENT_CONFIRMATION_UNAVAILABLE",
          "This order is already marked paid without a confirmation record.",
        );
      }
      return order.paymentConfirmedAt;
    }
    if (order.paymentStatus !== "unpaid") {
      throw orderConflict(
        "PAYMENT_CONFIRMATION_UNAVAILABLE",
        "Only unpaid orders can be confirmed as paid.",
      );
    }

    const paymentConfirmedAt = new Date();
    await tx
      .update(orders)
      .set({
        paymentStatus: "paid",
        paymentConfirmedAt,
        paymentConfirmedBy: adminId,
        updatedAt: paymentConfirmedAt,
      })
      .where(eq(orders.id, orderId));
    return paymentConfirmedAt;
  });
  return {
    orderId,
    paymentStatus: "paid",
    paymentConfirmedAt: confirmation.toISOString(),
  };
}

function orderConflict(code: string, message: string) {
  return new CheckoutActionError(code, 409, message);
}

export async function createOrder(
  userId: string,
  input: CreateOrderRequest,
): Promise<OrderDetails> {
  const orderId = await db.transaction(async (tx) => {
    const [account] = await tx
      .select({
        id: users.id,
        accountType: users.accountType,
        status: users.status,
      })
      .from(users)
      .where(eq(users.id, userId))
      .for("update");
    if (!account) {
      throw new CheckoutActionError("UNAUTHENTICATED", 401, "Sign in to continue.");
    }
    if (account.status !== "active") {
      throw new CheckoutActionError(
        "ACCOUNT_INACTIVE",
        403,
        "This account is not currently authorized to place orders.",
      );
    }

    const [existingOrder] = await tx
      .select({ id: orders.id })
      .from(orders)
      .where(
        and(
          eq(orders.userId, userId),
          eq(orders.idempotencyKey, input.idempotencyKey),
        ),
      )
      .limit(1);
    if (existingOrder) return existingOrder.id;

    const [address] = await tx
      .select()
      .from(deliveryAddresses)
      .where(
        and(
          eq(deliveryAddresses.id, input.addressId),
          eq(deliveryAddresses.userId, userId),
        ),
      )
      .for("update");
    if (!address) {
      throw new CheckoutActionError(
        "ADDRESS_NOT_FOUND",
        404,
        "Select a saved delivery address.",
      );
    }

    const [delivery] = await tx
      .select()
      .from(deliveryMethods)
      .where(
        and(
          eq(deliveryMethods.code, input.deliveryMethodCode),
          eq(deliveryMethods.isActive, true),
          eq(deliveryMethods.isTestFixture, false),
          eq(deliveryMethods.currencyCode, HONEYFLOW_CURRENCY.code),
        ),
      )
      .limit(1);
    if (!delivery) {
      throw orderConflict(
        "DELIVERY_METHOD_UNAVAILABLE",
        "The selected delivery method is not configured.",
      );
    }
    const deliveryRoutes =
      delivery.kind === "intercity_refrigerated"
        ? await tx
            .select()
            .from(deliveryMethodRoutes)
            .where(
              and(
                eq(deliveryMethodRoutes.deliveryMethodId, delivery.id),
                eq(deliveryMethodRoutes.destinationCityCode, address.cityCode),
                eq(deliveryMethodRoutes.isActive, true),
              ),
            )
        : [];
    const activePickupLocations =
      delivery.kind === "pickup"
        ? await tx
            .select()
            .from(deliveryPickupLocations)
            .where(
              and(
                eq(deliveryPickupLocations.deliveryMethodId, delivery.id),
                eq(deliveryPickupLocations.isActive, true),
              ),
            )
        : [];
    const pricingResult =
      delivery.kind === "standard_city" ||
      delivery.kind === "intercity_refrigerated"
        ? await getDeliveryQuoteForAddress(address, tx, true)
        : null;
    const deliveryOption = toApiDeliveryMethod(
      delivery,
      address,
      deliveryRoutes,
      activePickupLocations,
      undefined,
      pricingResult,
    );
    if (!deliveryOption.isAvailable || !deliveryOption.feeSyp) {
      if (
        pricingResult &&
        pricingResult.quote === null &&
        deliveryOption.unavailableReason === pricingResult.unavailableReason
      ) {
        const pricingMessages: Record<DeliveryQuoteUnavailableReason, string> = {
          NO_DELIVERY_PRICING: "Delivery pricing has not been configured.",
          ADDRESS_COORDINATES_REQUIRED: "Add coordinates to the delivery address.",
          DISTANCE_OUT_OF_RANGE: "The delivery address is beyond the covered range.",
          ZONE_NOT_COVERED: "The delivery address is outside the configured zones.",
        };
        throw orderConflict(
          pricingResult.unavailableReason,
          pricingMessages[pricingResult.unavailableReason],
        );
      }
      throw orderConflict(
        "DELIVERY_METHOD_UNAVAILABLE",
        "The selected delivery method is not available for this address.",
      );
    }
    const selectedPickupLocation =
      delivery.kind === "pickup"
        ? activePickupLocations.find(
            (location) =>
              location.id === input.pickupLocationId &&
              location.eligibleCustomerCityCodes.includes(address.cityCode),
          )
        : undefined;
    if (
      (delivery.kind === "pickup" && !selectedPickupLocation) ||
      (delivery.kind !== "pickup" && input.pickupLocationId)
    ) {
      throw orderConflict(
        "DELIVERY_METHOD_UNAVAILABLE",
        "Choose an available pickup location for this delivery method.",
      );
    }

    const [payment] = await tx
      .select()
      .from(paymentMethods)
      .where(
        and(
          eq(paymentMethods.code, input.paymentMethodCode),
          eq(paymentMethods.isActive, true),
          eq(paymentMethods.isTestFixture, false),
        ),
      )
      .limit(1);
    if (!payment) {
      throw orderConflict(
        "PAYMENT_METHOD_UNAVAILABLE",
        "The selected payment method is not configured.",
      );
    }
    if (
      payment.code === "sham_cash" &&
      (!payment.descriptionAr?.trim() || !payment.descriptionEn?.trim())
    ) {
      throw orderConflict(
        "PAYMENT_METHOD_UNAVAILABLE",
        "The selected payment method is not fully configured.",
      );
    }

    const approvals =
      account.accountType === "merchant" || account.accountType === "pharmacist"
        ? await tx
            .select({ status: accountApprovals.status })
            .from(accountApprovals)
            .where(eq(accountApprovals.userId, userId))
            .limit(1)
        : [];
    const professionalAccess =
      account.status === "active" && approvals[0]?.status === "approved";

    const cartRows = await tx
      .select()
      .from(cartItems)
      .where(eq(cartItems.userId, userId))
      .orderBy(asc(cartItems.createdAt), asc(cartItems.id))
      .for("update");
    if (cartRows.length === 0) {
      throw orderConflict("EMPTY_CART", "Add products before confirming an order.");
    }

    const currentItems: Array<{
      productId: string;
      slug: string;
      nameAr: string;
      nameEn: string;
      quantity: number;
      unitPriceSyp: string;
      lineTotalSyp: string;
      imageRef: string | null;
    }> = [];
    let subtotalMinor = 0n;

    for (const cartItem of cartRows) {
      const [product] = await tx
        .select({
          id: products.id,
          categoryId: products.categoryId,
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
          availability: products.availability,
          status: products.status,
        })
        .from(products)
        .where(eq(products.id, cartItem.productId))
        .for("update");
      if (!product) {
        throw orderConflict("PRODUCT_UNAVAILABLE", "A product in the cart is unavailable.");
      }
      const [category] = await tx
        .select({ isActive: productCategories.isActive })
        .from(productCategories)
        .where(eq(productCategories.id, product.categoryId))
        .limit(1);
      const row: CartProductRow = {
        productId: product.id,
        slug: product.slug,
        nameAr: product.nameAr,
        nameEn: product.nameEn,
        descriptionAr: product.descriptionAr,
        descriptionEn: product.descriptionEn,
        weight: product.weight,
        weightUnit: product.weightUnit,
        isSample: product.isSample,
        priceCurrency: product.priceCurrency,
        retailPriceSyp: product.retailPriceSyp,
        professionalPriceSyp: product.professionalPriceSyp,
        stockQuantity: product.stockQuantity,
        productAvailability: product.availability,
        productStatus: product.status,
        categoryActive: category?.isActive === true,
      };

      if (product.isSample) {
        throw orderConflict("SAMPLE_PRODUCT", "Sample products cannot be ordered.");
      }
      if (
        product.status !== "published" ||
        !category?.isActive ||
        product.availability !== "available"
      ) {
        throw orderConflict("PRODUCT_UNAVAILABLE", "A product in the cart is unavailable.");
      }
      if (product.priceCurrency !== HONEYFLOW_CURRENCY.code) {
        throw orderConflict("PRICE_UNVERIFIED", "A product price currency is not verified.");
      }
      if (product.stockQuantity === null) {
        throw orderConflict("STOCK_UNKNOWN", "A product's available stock is not confirmed.");
      }
      if (product.stockQuantity < cartItem.quantity) {
        throw orderConflict("INSUFFICIENT_STOCK", "A product no longer has enough stock.");
      }
      const visiblePrice = currentPriceText(row, professionalAccess);
      const unitMinor =
        visiblePrice === null ? null : parseSypMinorUnits(visiblePrice);
      if (unitMinor === null || unitMinor <= 0n) {
        throw orderConflict("PRICE_UNAVAILABLE", "A valid SYP product price is unavailable.");
      }
      const snapshotMinor =
        cartItem.unitPriceSnapshotSyp === null
          ? null
          : parseSypMinorUnits(cartItem.unitPriceSnapshotSyp);
      if (snapshotMinor !== unitMinor && !input.acceptPriceChanges) {
        throw orderConflict(
          "PRICE_CHANGED",
          "A product price changed. Review and accept the current price.",
        );
      }

      const lineMinor = unitMinor * BigInt(cartItem.quantity);
      subtotalMinor += lineMinor;
      const [image] = await tx
        .select({ imageRef: productImages.imageRef })
        .from(productImages)
        .where(
          and(
            eq(productImages.productId, product.id),
            eq(productImages.isPrimary, true),
          ),
        )
        .orderBy(asc(productImages.sortOrder), asc(productImages.id))
        .limit(1);

      await tx
        .update(products)
        .set({
          stockQuantity: product.stockQuantity - cartItem.quantity,
          updatedAt: new Date(),
        })
        .where(eq(products.id, product.id));

      currentItems.push({
        productId: product.id,
        slug: product.slug,
        nameAr: product.nameAr,
        nameEn: product.nameEn,
        quantity: cartItem.quantity,
        unitPriceSyp: sypMinorUnitsToAmount(unitMinor),
        lineTotalSyp: sypMinorUnitsToAmount(lineMinor),
        imageRef: image?.imageRef ?? null,
      });
    }

    const deliveryFeeMinor = parseSypMinorUnits(deliveryOption.feeSyp);
    if (deliveryFeeMinor === null || deliveryFeeMinor < 0n) {
      throw orderConflict("DELIVERY_METHOD_UNAVAILABLE", "The delivery fee is invalid.");
    }
    const totalMinor = subtotalMinor + deliveryFeeMinor;
    const reference = `HF-${randomUUID().replaceAll("-", "").slice(0, 20).toUpperCase()}`;
    const [createdOrder] = await tx
      .insert(orders)
      .values({
        reference,
        userId,
        addressId: address.id,
        addressSnapshotId: address.id,
        addressLabel: address.addressLabel,
        idempotencyKey: input.idempotencyKey,
        status: "pending_confirmation",
        paymentStatus: "unpaid",
        paymentMethodCode: payment.code,
        paymentMethodNameAr: payment.nameAr,
        paymentMethodNameEn: payment.nameEn,
        deliveryMethodCode: delivery.code,
        deliveryMethodNameAr: delivery.nameAr,
        deliveryMethodNameEn: delivery.nameEn,
        deliveryMethodKind: delivery.kind,
        deliveryOriginCityCode: deliveryOption.originCityCode,
        deliveryEstimatedMinDays: deliveryOption.estimatedMinDays,
        deliveryEstimatedMaxDays: deliveryOption.estimatedMaxDays,
        pickupLocationId: selectedPickupLocation?.id ?? null,
        pickupLocationCode: selectedPickupLocation?.code ?? null,
        pickupLocationNameAr: selectedPickupLocation?.nameAr ?? null,
        pickupLocationNameEn: selectedPickupLocation?.nameEn ?? null,
        pickupLocationCityCode: selectedPickupLocation?.cityCode ?? null,
        pickupLocationAddressAr: selectedPickupLocation?.addressAr ?? null,
        pickupLocationAddressEn: selectedPickupLocation?.addressEn ?? null,
        pickupOperatingHoursAr:
          selectedPickupLocation?.operatingHoursAr ?? null,
        pickupOperatingHoursEn:
          selectedPickupLocation?.operatingHoursEn ?? null,
        recipientName: address.recipientName,
        recipientPhone: address.phone,
        cityCode: address.cityCode,
        area: address.area,
        street: address.street,
        buildingApartment: address.buildingApartment,
        deliveryInstructions: address.instructions,
        addressDetails: address.details,
        subtotalSyp: sypMinorUnitsToAmount(subtotalMinor),
        deliveryFeeSyp: sypMinorUnitsToAmount(deliveryFeeMinor),
        deliveryDistanceKm:
          pricingResult?.quote?.directDistanceKm.toFixed(3) ?? null,
        deliveryPricingMode: pricingResult?.quote?.mode ?? null,
        deliveryPricingRevision: pricingResult?.quote?.revision ?? null,
        deliveryPricingSnapshot: pricingResult?.quote?.snapshot ?? null,
        discountSyp: "0.00",
        totalSyp: sypMinorUnitsToAmount(totalMinor),
        currencyCode: HONEYFLOW_CURRENCY.code,
      })
      .returning({ id: orders.id });
    if (!createdOrder) throw new Error("Order was not persisted.");
    await createAccountNotification(tx, {
      userId,
      category: "orders",
      type: "order_received",
      titleAr: "تم تسجيل طلبك",
      titleEn: "Your order was recorded",
      bodyAr:
        payment.code === "cash_on_delivery"
          ? `تم تسجيل الطلب ${reference}. لم يتم تحصيل الدفع عند الاستلام بعد.`
          : `تم تسجيل الطلب ${reference}. يبقى الدفع عبر شام كاش غير مؤكد حتى مراجعة المسؤول.`,
      bodyEn:
        payment.code === "cash_on_delivery"
          ? `Order ${reference} was recorded. Cash on delivery has not been collected.`
          : `Order ${reference} was recorded. Sham Cash remains unconfirmed until an administrator reviews receipt.`,
      relatedEntityType: "order",
      relatedEntityId: createdOrder.id,
      eventKey: `order:${createdOrder.id}:created`,
    });

    await tx.insert(orderItems).values(
      currentItems.map(({ productId, slug, nameAr, nameEn, quantity, unitPriceSyp, lineTotalSyp, imageRef }) => ({
        orderId: createdOrder.id,
        productId,
        slug,
        nameAr,
        nameEn,
        imageRef,
        unitPriceSyp,
        quantity,
        lineTotalSyp,
      })),
    );
    await tx.delete(cartItems).where(eq(cartItems.userId, userId));
    return createdOrder.id;
  });

  broadcastNotificationsChanged([userId]);
  return readOrderDetails(userId, orderId);
}

export async function cancelOrder(
  userId: string,
  orderId: string,
): Promise<OrderDetails> {
  await db.transaction(async (tx) => {
    const [order] = await tx
      .select()
      .from(orders)
      .where(and(eq(orders.id, orderId), eq(orders.userId, userId)))
      .for("update");
    if (!order) {
      throw new CheckoutActionError("ORDER_NOT_FOUND", 404, "Order not found.");
    }
    if (order.status === "cancelled") return;
    if (order.status !== "pending_confirmation" || order.paymentStatus !== "unpaid") {
      throw orderConflict("ORDER_NOT_CANCELLABLE", "This order can no longer be cancelled.");
    }

    const items = await tx
      .select()
      .from(orderItems)
      .where(eq(orderItems.orderId, order.id))
      .orderBy(asc(orderItems.id));
    for (const item of items) {
      if (!item.productId) continue;
      const [product] = await tx
        .select({ stockQuantity: products.stockQuantity })
        .from(products)
        .where(eq(products.id, item.productId))
        .for("update");
      if (!product || product.stockQuantity === null) {
        throw orderConflict(
          "STOCK_UNKNOWN",
          "Inventory could not be safely restored for this order.",
        );
      }
      await tx
        .update(products)
        .set({
          stockQuantity: product.stockQuantity + item.quantity,
          updatedAt: new Date(),
        })
        .where(eq(products.id, item.productId));
    }
    await tx
      .update(orders)
      .set({
        status: "cancelled",
        cancelledAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(orders.id, order.id));
    await createAccountNotification(tx, {
      userId,
      category: "orders",
      type: "order_cancelled",
      titleAr: "تم إلغاء الطلب",
      titleEn: "Order cancelled",
      bodyAr: `تم إلغاء الطلب ${order.reference}.`,
      bodyEn: `Order ${order.reference} was cancelled.`,
      relatedEntityType: "order",
      relatedEntityId: order.id,
      eventKey: `order:${order.id}:cancelled`,
    });
  });
  const { stopTrackingForCancelledOrder } = await import("./tracking-service");
  const { broadcastOrderStatusUpdate } = await import("../lib/tracking-realtime");
  await stopTrackingForCancelledOrder(orderId);
  broadcastOrderStatusUpdate(orderId, {
    orderStatus: "cancelled",
    assignmentStatus: "cancelled",
    trackingActive: false,
    updatedAt: new Date().toISOString(),
  });
  broadcastNotificationsChanged([userId]);
  return readOrderDetails(userId, orderId);
}
