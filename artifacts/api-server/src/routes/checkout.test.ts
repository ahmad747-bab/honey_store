import assert from "node:assert/strict";
import { randomBytes, randomInt } from "node:crypto";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import { and, eq, inArray } from "drizzle-orm";
import {
  db,
  deliveryPricingSettings,
  deliveryMethods,
  deliveryMethodRoutes,
  deliveryPickupLocations,
  orders,
  paymentMethods,
  productCategories,
  products,
  users,
  accountNotifications,
} from "@workspace/db";
import app from "../app";

const runId = randomBytes(6).toString("hex");
const testPrefix = `hf-checkout-${runId}`;
const testIp = `198.18.${Number.parseInt(runId.slice(0, 2), 16)}.${Number.parseInt(runId.slice(2, 4), 16)}`;
const server = app.listen(0);
let baseUrl = "";
let categoryId = "";
let productId = "";
let sampleProductId = "";
let customerId = "";
let otherCustomerId = "";
let adminId = "";
let customerToken = "";
let otherCustomerToken = "";
let adminToken = "";
let addressId = "";
let deliveryMethodId = "";
let pickupMethodId = "";
let ownPaymentMethodId = "";

async function request(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    token?: string;
  } = {},
) {
  return fetch(`${baseUrl}${path}`, {
    method: options.method ?? "GET",
    headers: {
      "x-forwarded-for": testIp,
      ...(options.body === undefined ? {} : { "content-type": "application/json" }),
      ...(options.token ? { authorization: `Bearer ${options.token}` } : {}),
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
}

async function readJson<T>(response: Response): Promise<T> {
  return (await response.json()) as T;
}

async function registerCustomer(suffix: string) {
  const input = {
    fullName: `Checkout Test ${suffix}`,
    email: `${testPrefix}-${suffix}@example.test`,
    phone: `+9665${randomInt(10_000_000, 100_000_000)}`,
    password: "HoneyFlow-Checkout-Test-123",
    city: "Damascus",
    accountType: "customer",
    acceptedTerms: true,
  };
  const registeredResponse = await request("/auth/register", {
    method: "POST",
    body: input,
  });
  assert.equal(registeredResponse.status, 201);
  const registered = await readJson<{
    user: { id: string };
    verification: { developmentCode?: string };
  }>(registeredResponse);
  const code = registered.verification.developmentCode;
  assert.match(code ?? "", /^\d{4}$/);
  const verifiedResponse = await request("/auth/verification/verify", {
    method: "POST",
    body: {
      contact: input.email,
      channel: "email",
      purpose: "registration",
      code,
    },
  });
  assert.equal(verifiedResponse.status, 200);
  const verified = await readJson<{ session: { accessToken: string } }>(
    verifiedResponse,
  );
  return { userId: registered.user.id, token: verified.session.accessToken };
}

before(async () => {
  await once(server, "listening");
  const address = server.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${address.port}/api`;

  const [category] = await db
    .insert(productCategories)
    .values({
      slug: `checkout-test-${runId}`,
      nameAr: `تصنيف تحقق ${runId}`,
      nameEn: `Checkout test ${runId}`,
      isActive: true,
      sortOrder: 999,
    })
    .returning({ id: productCategories.id });
  categoryId = category.id;

  const [product] = await db
    .insert(products)
    .values({
      slug: `checkout-test-${runId}-real`,
      categoryId,
      nameAr: `منتج تحقق ${runId}`,
      nameEn: `Checkout product ${runId}`,
      descriptionAr: "",
      descriptionEn: "",
      isSample: false,
      weight: 250,
      weightUnit: "g",
      retailPrice: 18.25,
      professionalPrice: null,
      priceCurrency: "SYP",
      stockQuantity: 7,
      availability: "available",
      status: "published",
      featured: false,
      popular: false,
      sortOrder: 1,
    })
    .returning({ id: products.id });
  productId = product.id;

  const [sample] = await db
    .insert(products)
    .values({
      slug: `checkout-test-${runId}-sample`,
      categoryId,
      nameAr: `عينة تحقق ${runId}`,
      nameEn: `Sample checkout ${runId}`,
      descriptionAr: "",
      descriptionEn: "",
      isSample: true,
      weight: 250,
      weightUnit: "g",
      retailPrice: 11,
      professionalPrice: null,
      priceCurrency: "SYP",
      stockQuantity: 5,
      availability: "available",
      status: "published",
      featured: false,
      popular: false,
      sortOrder: 2,
    })
    .returning({ id: products.id });
  sampleProductId = sample.id;

  const customer = await registerCustomer("primary");
  customerId = customer.userId;
  customerToken = customer.token;
  const other = await registerCustomer("other");
  otherCustomerId = other.userId;
  otherCustomerToken = other.token;
  const admin = await registerCustomer("admin");
  adminId = admin.userId;
  adminToken = admin.token;
  await db
    .update(users)
    .set({ accountType: "admin" })
    .where(eq(users.id, adminId));
});

after(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
  if (customerId || otherCustomerId || adminId) {
    await db
      .delete(users)
      .where(inArray(users.id, [customerId, otherCustomerId, adminId].filter(Boolean)));
  }
  await db
    .delete(deliveryPricingSettings)
    .where(eq(deliveryPricingSettings.id, 1));
  if (deliveryMethodId) {
    await db.delete(deliveryMethods).where(eq(deliveryMethods.id, deliveryMethodId));
  }
  if (pickupMethodId) {
    await db.delete(deliveryMethods).where(eq(deliveryMethods.id, pickupMethodId));
  }
  if (ownPaymentMethodId) {
    await db.delete(paymentMethods).where(eq(paymentMethods.id, ownPaymentMethodId));
  }
  if (categoryId) {
    await db.delete(products).where(eq(products.categoryId, categoryId));
    await db.delete(productCategories).where(eq(productCategories.id, categoryId));
  }
});

test("checkout addresses, blockers, idempotency, ownership, and stock restoration", async () => {
  const unauthenticated = await request("/checkout");
  assert.equal(unauthenticated.status, 401);
  const guestOrder = await request("/orders", {
    method: "POST",
    body: {
      addressId: "20000000-0000-4000-8000-000000000001",
      deliveryMethodCode: "none",
      paymentMethodCode: "cash_on_delivery",
      idempotencyKey: `guest-${runId}-not-auth`,
    },
  });
  assert.equal(guestOrder.status, 401);

  const invalidAddress = await request("/addresses", {
    method: "POST",
    token: customerToken,
    body: {
      recipientName: "Test Recipient",
      phone: "not-a-phone",
      cityCode: "damascus",
      area: "Test area",
      street: "Test street",
      latitude: 33.5148,
      longitude: 36.2765,
    },
  });
  assert.equal(invalidAddress.status, 400);
  const invalidRequiredAddress = await request("/addresses", {
    method: "POST",
    token: customerToken,
    body: {
      recipientName: " ",
      phone: "+963 944 123 456",
      cityCode: "damascus",
      area: "Test area",
      street: "Test street",
    },
  });
  assert.equal(invalidRequiredAddress.status, 400);
  const unsupportedCity = await request("/addresses", {
    method: "POST",
    token: customerToken,
    body: {
      recipientName: "Test Recipient",
      phone: "+963 944 123 456",
      cityCode: "riyadh",
      area: "Test area",
      street: "Test street",
    },
  });
  assert.equal(unsupportedCity.status, 400);
  const incompleteCoordinates = await request("/addresses", {
    method: "POST",
    token: customerToken,
    body: {
      recipientName: "Test Recipient",
      phone: "+963 944 123 456",
      cityCode: "damascus",
      area: "Test area",
      street: "Test street",
      latitude: 33.5148,
    },
  });
  assert.equal(incompleteCoordinates.status, 400);

  const createdAddress = await request("/addresses", {
    method: "POST",
    token: customerToken,
    body: {
      addressLabel: "home",
      recipientName: "Test Recipient",
      phone: "+963 944 123 456",
      cityCode: "damascus",
      area: "Test area",
      street: "Test street",
      buildingApartment: "Building 14, Apartment 3",
      instructions: "Call when outside",
      details: "Test detail",
      latitude: 33.5148,
      longitude: 36.2765,
    },
  });
  assert.equal(createdAddress.status, 201);
  const address = await readJson<{
    id: string;
    countryCode: string;
    addressLabel: string | null;
    phone: string;
    cityCode: string;
    buildingApartment: string | null;
    instructions: string | null;
    isDefault: boolean;
    latitude: number | null;
    longitude: number | null;
  }>(createdAddress);
  addressId = address.id;
  assert.equal(address.countryCode, "SY");
  assert.equal(address.addressLabel, "home");
  assert.equal(address.phone, "+963944123456");
  assert.equal(address.cityCode, "damascus");
  assert.equal(address.buildingApartment, "Building 14, Apartment 3");
  assert.equal(address.instructions, "Call when outside");
  assert.equal(address.isDefault, true);
  assert.equal(address.latitude, 33.5148);
  assert.equal(address.longitude, 36.2765);

  const secondAddressResponse = await request("/addresses", {
    method: "POST",
    token: customerToken,
    body: {
      recipientName: "Second Recipient",
      phone: "0944123456",
      cityCode: "aleppo",
      area: "Second area",
      street: "Second street",
      isDefault: true,
    },
  });
  assert.equal(secondAddressResponse.status, 201);
  const secondAddress = await readJson<{
    id: string;
    phone: string;
    isDefault: boolean;
  }>(secondAddressResponse);
  assert.equal(secondAddress.phone, "+963944123456");
  assert.equal(secondAddress.isDefault, true);
  const addressesAfterDefaultChange = await request("/addresses", {
    token: customerToken,
  });
  const currentAddresses = (
    await readJson<{
      addresses: Array<{ id: string; isDefault: boolean }>;
    }>(addressesAfterDefaultChange)
  ).addresses;
  assert.equal(currentAddresses.filter((row) => row.isDefault).length, 1);
  assert.equal(
    currentAddresses.find((row) => row.id === addressId)?.isDefault,
    false,
  );
  await request(`/addresses/${addressId}`, {
    method: "PATCH",
    token: customerToken,
    body: { isDefault: true },
  });
  const addressesAfterRestore = await request("/addresses", {
    token: customerToken,
  });
  const restoredAddresses = (
    await readJson<{
      addresses: Array<{ id: string; isDefault: boolean }>;
    }>(addressesAfterRestore)
  ).addresses;
  assert.equal(restoredAddresses.filter((row) => row.isDefault).length, 1);
  assert.equal(
    restoredAddresses.find((row) => row.id === addressId)?.isDefault,
    true,
  );
  const otherAddresses = await request("/addresses", { token: otherCustomerToken });
  assert.deepEqual(
    (await readJson<{ addresses: unknown[] }>(otherAddresses)).addresses,
    [],
  );
  const foreignAddressCheckout = await request(
    `/checkout?addressId=${addressId}`,
    { token: otherCustomerToken },
  );
  assert.equal(foreignAddressCheckout.status, 404);

  const updatedAddress = await request(`/addresses/${addressId}`, {
    method: "PATCH",
    token: customerToken,
    body: { street: "Updated test street", isDefault: true },
  });
  assert.equal(updatedAddress.status, 200);
  assert.equal(
    (await readJson<{ street: string }>(updatedAddress)).street,
    "Updated test street",
  );
  const otherUserDelete = await request(`/addresses/${addressId}`, {
    method: "DELETE",
    token: otherCustomerToken,
  });
  assert.equal(otherUserDelete.status, 404);

  const cartAdd = await request("/cart/items", {
    method: "POST",
    token: customerToken,
    body: { productId, quantity: 2 },
  });
  assert.equal(cartAdd.status, 200);

  const beforeConfig = await request("/checkout", { token: customerToken });
  assert.equal(beforeConfig.status, 200);
  const beforeConfigData = await readJson<{
    blockers: string[];
    checkoutAvailable: boolean;
    addresses: Array<{ id: string }>;
  }>(beforeConfig);
  assert.ok(beforeConfigData.addresses.some((row) => row.id === addressId));
  const activePaymentsBefore = await db
    .select({ id: paymentMethods.id })
    .from(paymentMethods)
    .where(eq(paymentMethods.isActive, true))
    .limit(1);
  if (activePaymentsBefore.length === 0) {
    assert.ok(beforeConfigData.blockers.includes("NO_PAYMENT_METHOD"));
  }
  const activeDeliveryBefore = await db
    .select({ id: deliveryMethods.id })
    .from(deliveryMethods)
    .where(
      and(
        eq(deliveryMethods.isActive, true),
        eq(deliveryMethods.currencyCode, "SYP"),
      ),
    )
    .limit(1);
  if (activeDeliveryBefore.length === 0) {
    assert.ok(beforeConfigData.blockers.includes("NO_DELIVERY_METHOD"));
  }
  assert.equal(
    beforeConfigData.checkoutAvailable,
    beforeConfigData.blockers.length === 0,
  );

  const [delivery] = await db
    .insert(deliveryMethods)
    .values({
      code: `test-${runId}`,
      nameAr: "توصيل اختبار",
      nameEn: "Test delivery",
      descriptionAr: null,
      descriptionEn: null,
      feeSyp: "2.50",
      currencyCode: "SYP",
      kind: "standard_city",
      coverageCityCodes: ["damascus"],
      isOperationallyVerified: true,
      coldChainVerified: false,
      estimatedMinDays: 1,
      estimatedMaxDays: 2,
      isActive: true,
      sortOrder: 999,
    })
    .returning({ id: deliveryMethods.id, code: deliveryMethods.code });
  deliveryMethodId = delivery.id;

  const customerPricingAccess = await request("/admin/delivery-pricing", {
    token: customerToken,
  });
  assert.equal(customerPricingAccess.status, 403);
  const unconfiguredPricing = await request("/admin/delivery-pricing", {
    token: adminToken,
  });
  assert.equal(unconfiguredPricing.status, 200);
  assert.equal(
    (await readJson<{ settings: unknown }>(unconfiguredPricing)).settings,
    null,
  );
  const checkoutWithoutPricing = await request(
    `/checkout?addressId=${addressId}`,
    { token: customerToken },
  );
  const checkoutWithoutPricingData = await readJson<{
    deliveryMethods: Array<{ code: string; unavailableReason: string | null }>;
  }>(checkoutWithoutPricing);
  assert.equal(
    checkoutWithoutPricingData.deliveryMethods.find((row) => row.code === delivery.code)
      ?.unavailableReason,
    "NO_DELIVERY_PRICING",
  );

  const pricingRequest = {
    mode: "distance_tiers",
    isActive: true,
    originLatitude: 33.5138,
    originLongitude: 36.2765,
    maximumDistanceKm: 100,
    baseFeeSyp: null,
    pricePerKmSyp: null,
    includedDistanceKm: null,
    minimumFeeSyp: null,
    maximumFeeSyp: null,
    tiers: [
      { fromKm: 0, toKm: 10, feeSyp: "2.75", sortOrder: 0 },
      { fromKm: 10, toKm: 100, feeSyp: "5.00", sortOrder: 1 },
    ],
    zones: [],
  } as const;
  const savePricing = await request("/admin/delivery-pricing", {
    method: "PUT",
    token: adminToken,
    body: pricingRequest,
  });
  assert.equal(savePricing.status, 200);
  const savedPricing = await readJson<{
    settings: { isActive: boolean; mode: string; revision: number } | null;
  }>(savePricing);
  assert.equal(savedPricing.settings?.isActive, true);
  assert.equal(savedPricing.settings?.mode, "distance_tiers");
  assert.equal(savedPricing.settings?.revision, 1);

  const invalidPricing = await request("/admin/delivery-pricing", {
    method: "PUT",
    token: adminToken,
    body: {
      ...pricingRequest,
      tiers: [
        { fromKm: 0, toKm: 10, feeSyp: "2.75", sortOrder: 0 },
        { fromKm: 11, toKm: 100, feeSyp: "5.00", sortOrder: 1 },
      ],
    },
  });
  assert.equal(invalidPricing.status, 400);
  assert.equal(
    (await readJson<{ code: string }>(invalidPricing)).code,
    "INVALID_DELIVERY_PRICING",
  );

  const pricingPreview = await request("/admin/delivery-pricing/preview", {
    method: "POST",
    token: adminToken,
    body: {
      settings: pricingRequest,
      cityCode: "damascus",
      destinationLatitude: 33.5148,
      destinationLongitude: 36.2765,
    },
  });
  assert.equal(pricingPreview.status, 200);
  const preview = await readJson<{
    distanceMethod: string;
    directDistanceKm: number;
    feeSyp: string;
  }>(pricingPreview);
  assert.equal(preview.distanceMethod, "direct_line");
  assert.equal(preview.directDistanceKm, 0.111);
  assert.equal(preview.feeSyp, "2.75");

  const noCoordinatesAddress = await request("/addresses", {
    method: "POST",
    token: customerToken,
    body: {
      recipientName: "No Coordinates",
      phone: "+963944123457",
      cityCode: "damascus",
      area: "Test area",
      street: "Test street",
      isDefault: false,
    },
  });
  assert.equal(noCoordinatesAddress.status, 201);
  const noCoordinatesAddressId = (
    await readJson<{ id: string }>(noCoordinatesAddress)
  ).id;
  const missingCoordinatesCheckout = await request(
    `/checkout?addressId=${noCoordinatesAddressId}`,
    { token: customerToken },
  );
  const missingCoordinatesData = await readJson<{
    deliveryMethods: Array<{ code: string; unavailableReason: string | null }>;
  }>(missingCoordinatesCheckout);
  assert.equal(
    missingCoordinatesData.deliveryMethods.find((row) => row.code === delivery.code)
      ?.unavailableReason,
    "ADDRESS_COORDINATES_REQUIRED",
  );
  const noCoordinatesOrder = await request("/orders", {
    method: "POST",
    token: customerToken,
    body: {
      addressId: noCoordinatesAddressId,
      deliveryMethodCode: delivery.code,
      paymentMethodCode: "cash_on_delivery",
      idempotencyKey: `no-coordinates-${runId}`,
    },
  });
  assert.equal(noCoordinatesOrder.status, 409);
  assert.equal(
    (await readJson<{ code: string }>(noCoordinatesOrder)).code,
    "ADDRESS_COORDINATES_REQUIRED",
  );

  const outOfRangeAddress = await request("/addresses", {
    method: "POST",
    token: customerToken,
    body: {
      recipientName: "Out of Range",
      phone: "+963944123458",
      cityCode: "damascus",
      area: "Test area",
      street: "Test street",
      latitude: 34.5148,
      longitude: 36.2765,
      isDefault: false,
    },
  });
  assert.equal(outOfRangeAddress.status, 201);
  const outOfRangeAddressId = (
    await readJson<{ id: string }>(outOfRangeAddress)
  ).id;
  const outOfRangeCheckout = await request(
    `/checkout?addressId=${outOfRangeAddressId}`,
    { token: customerToken },
  );
  const outOfRangeData = await readJson<{
    deliveryMethods: Array<{ code: string; unavailableReason: string | null }>;
  }>(outOfRangeCheckout);
  assert.equal(
    outOfRangeData.deliveryMethods.find((row) => row.code === delivery.code)
      ?.unavailableReason,
    "DISTANCE_OUT_OF_RANGE",
  );

  const existingPayment = await db
    .select()
    .from(paymentMethods)
    .where(eq(paymentMethods.code, "cash_on_delivery"))
    .limit(1);
  let paymentCode: "cash_on_delivery" = "cash_on_delivery";
  let activePayment = existingPayment[0]?.isActive === true;
  if (!activePayment) {
    const unavailableCashOrder = await request("/orders", {
      method: "POST",
      token: customerToken,
      body: {
        addressId,
        deliveryMethodCode: delivery.code,
        paymentMethodCode: paymentCode,
        idempotencyKey: `unavailable-cod-${runId}`,
      },
    });
    assert.equal(unavailableCashOrder.status, 409);
    assert.equal(
      (await readJson<{ code: string }>(unavailableCashOrder)).code,
      "PAYMENT_METHOD_UNAVAILABLE",
    );
  }
  const unsupportedElectronicOrder = await request("/orders", {
    method: "POST",
    token: customerToken,
    body: {
      addressId,
      deliveryMethodCode: delivery.code,
      paymentMethodCode: "online",
      idempotencyKey: `unsupported-online-${runId}`,
    },
  });
  assert.equal(unsupportedElectronicOrder.status, 400);
  if (!existingPayment[0]) {
    const [payment] = await db
      .insert(paymentMethods)
      .values({
        code: "cash_on_delivery",
        nameAr: "الدفع عند الاستلام",
        nameEn: "Cash on delivery",
        descriptionAr: null,
        descriptionEn: null,
        isActive: true,
        sortOrder: 999,
      })
      .returning({ id: paymentMethods.id });
    ownPaymentMethodId = payment.id;
    activePayment = true;
  }

  const configured = await request(`/checkout?addressId=${addressId}`, {
    token: customerToken,
  });
  assert.equal(configured.status, 200);
  const configuredData = await readJson<{
    blockers: string[];
    checkoutAvailable: boolean;
    deliveryMethods: Array<{
      code: string;
      feeSyp: string | null;
      estimatedTotalSyp: string | null;
      kind: string | null;
      isAvailable: boolean;
      unavailableReason: string | null;
      estimatedMinDays: number | null;
      estimatedMaxDays: number | null;
    }>;
    paymentMethods: Array<{ code: string }>;
    deliveryDistanceKm: number | null;
    deliveryDistanceMethod: string | null;
  }>(configured);
  assert.ok(configuredData.deliveryMethods.some((row) => row.code === delivery.code));
  assert.equal(configuredData.deliveryMethods.find((row) => row.code === delivery.code)?.feeSyp, "2.75");
  assert.equal(configuredData.deliveryMethods.find((row) => row.code === delivery.code)?.estimatedTotalSyp, "39.25");
  assert.equal(configuredData.deliveryMethods.find((row) => row.code === delivery.code)?.kind, "standard_city");
  assert.equal(configuredData.deliveryMethods.find((row) => row.code === delivery.code)?.isAvailable, true);
  assert.equal(configuredData.deliveryMethods.find((row) => row.code === delivery.code)?.estimatedMinDays, 1);
  assert.equal(configuredData.deliveryDistanceKm, 0.111);
  assert.equal(configuredData.deliveryDistanceMethod, "direct_line");
  const outsideCoverage = await request(
    `/checkout?addressId=${secondAddress.id}`,
    { token: customerToken },
  );
  assert.equal(outsideCoverage.status, 200);
  const outsideCoverageData = await readJson<{
    deliveryMethods: Array<{
      code: string;
      isAvailable: boolean;
      unavailableReason: string | null;
    }>;
  }>(outsideCoverage);
  assert.equal(
    outsideCoverageData.deliveryMethods.find((row) => row.code === delivery.code)
      ?.isAvailable,
    false,
  );
  assert.equal(
    outsideCoverageData.deliveryMethods.find((row) => row.code === delivery.code)
      ?.unavailableReason,
    "CITY_NOT_COVERED",
  );
  await db
    .update(deliveryMethods)
    .set({ feeSyp: null })
    .where(eq(deliveryMethods.id, delivery.id));
  const unpricedDelivery = await request(`/checkout?addressId=${addressId}`, {
    token: customerToken,
  });
  const unpricedDeliveryData = await readJson<{
    deliveryMethods: Array<{
      code: string;
      feeSyp: string | null;
      estimatedTotalSyp: string | null;
      isAvailable: boolean;
      unavailableReason: string | null;
    }>;
  }>(unpricedDelivery);
  const unpricedOption = unpricedDeliveryData.deliveryMethods.find(
    (row) => row.code === delivery.code,
  );
  assert.equal(unpricedOption?.feeSyp, "2.75");
  assert.equal(unpricedOption?.estimatedTotalSyp, "39.25");
  assert.equal(unpricedOption?.isAvailable, true);
  assert.equal(unpricedOption?.unavailableReason, null);
  await db
    .update(deliveryMethods)
    .set({ feeSyp: "2.50" })
    .where(eq(deliveryMethods.id, delivery.id));

  await db
    .update(deliveryMethods)
    .set({
      kind: "intercity_refrigerated",
      originCityCode: "aleppo",
      coverageCityCodes: [],
      coldChainVerified: false,
      estimatedMinDays: null,
      estimatedMaxDays: null,
    })
    .where(eq(deliveryMethods.id, delivery.id));
  await db.insert(deliveryMethodRoutes).values({
    deliveryMethodId: delivery.id,
    destinationCityCode: "damascus",
    feeSyp: "3.25",
    estimatedMinDays: 2,
    estimatedMaxDays: 3,
    isActive: true,
  });
  const unverifiedColdChain = await request(`/checkout?addressId=${addressId}`, {
    token: customerToken,
  });
  const unverifiedColdChainData = await readJson<{
    deliveryMethods: Array<{
      code: string;
      isAvailable: boolean;
      unavailableReason: string | null;
    }>;
  }>(unverifiedColdChain);
  assert.equal(
    unverifiedColdChainData.deliveryMethods.find((row) => row.code === delivery.code)
      ?.isAvailable,
    false,
  );
  assert.equal(
    unverifiedColdChainData.deliveryMethods.find((row) => row.code === delivery.code)
      ?.unavailableReason,
    "COLD_CHAIN_NOT_VERIFIED",
  );
  await db
    .update(deliveryMethods)
    .set({ coldChainVerified: true })
    .where(eq(deliveryMethods.id, delivery.id));
  const eligibleIntercity = await request(`/checkout?addressId=${addressId}`, {
    token: customerToken,
  });
  const eligibleIntercityData = await readJson<{
    deliveryMethods: Array<{
      code: string;
      isAvailable: boolean;
      feeSyp: string | null;
      estimatedMinDays: number | null;
      estimatedMaxDays: number | null;
      originCityCode: string | null;
    }>;
  }>(eligibleIntercity);
  const intercityOption = eligibleIntercityData.deliveryMethods.find(
    (row) => row.code === delivery.code,
  );
  assert.equal(intercityOption?.isAvailable, true);
  assert.equal(intercityOption?.feeSyp, "2.75");
  assert.equal(intercityOption?.estimatedMinDays, 2);
  assert.equal(intercityOption?.estimatedMaxDays, 3);
  assert.equal(intercityOption?.originCityCode, "aleppo");

  if (!activePayment) {
    assert.ok(configuredData.blockers.includes("NO_PAYMENT_METHOD"));
    const blockedOrder = await request("/orders", {
      method: "POST",
      token: customerToken,
      body: {
        addressId,
        deliveryMethodCode: delivery.code,
        paymentMethodCode: paymentCode,
        idempotencyKey: `blocked-${runId}-no-method`,
      },
    });
    assert.equal(blockedOrder.status, 409);
    assert.equal((await readJson<{ code: string }>(blockedOrder)).code, "PAYMENT_METHOD_UNAVAILABLE");
    return;
  }

  assert.ok(configuredData.paymentMethods.some((row) => row.code === paymentCode));
  assert.deepEqual(
    configuredData.paymentMethods.map((row) => row.code),
    ["cash_on_delivery"],
  );
  assert.equal(configuredData.checkoutAvailable, true);
  assert.deepEqual(configuredData.blockers, []);

  await db
    .update(products)
    .set({ stockQuantity: null })
    .where(eq(products.id, productId));
  const unknownStockOrder = await request("/orders", {
    method: "POST",
    token: customerToken,
    body: {
      addressId,
      deliveryMethodCode: delivery.code,
      paymentMethodCode: paymentCode,
      idempotencyKey: `unknown-stock-${runId}`,
    },
  });
  assert.equal(unknownStockOrder.status, 409);
  assert.equal(
    (await readJson<{ code: string }>(unknownStockOrder)).code,
    "STOCK_UNKNOWN",
  );
  await db
    .update(products)
    .set({ stockQuantity: 7 })
    .where(eq(products.id, productId));

  await db
    .update(products)
    .set({ retailPrice: 19 })
    .where(eq(products.id, productId));
  const changedPriceOrder = await request("/orders", {
    method: "POST",
    token: customerToken,
    body: {
      addressId,
      deliveryMethodCode: delivery.code,
      paymentMethodCode: paymentCode,
      idempotencyKey: `price-changed-${runId}`,
    },
  });
  assert.equal(changedPriceOrder.status, 409);
  assert.equal(
    (await readJson<{ code: string }>(changedPriceOrder)).code,
    "PRICE_CHANGED",
  );
  await db
    .update(products)
    .set({ retailPrice: 18.25 })
    .where(eq(products.id, productId));

  const createBody = {
    addressId,
    deliveryMethodCode: delivery.code,
    paymentMethodCode: paymentCode,
    idempotencyKey: `order-${runId}-primary`,
  };
  const clientFeeTampering = await request("/orders", {
    method: "POST",
    token: customerToken,
    body: { ...createBody, deliveryFeeSyp: "0.01" },
  });
  assert.equal(clientFeeTampering.status, 400);
  const createdOrder = await request("/orders", {
    method: "POST",
    token: customerToken,
    body: createBody,
  });
  assert.equal(createdOrder.status, 201);
  const order = await readJson<{
    id: string;
    reference: string;
    status: string;
    paymentStatus: string;
    paymentMethodCode: string;
    createdAt: string;
    subtotalSyp: string;
    deliveryFeeSyp: string;
    deliveryDistanceKm: number | null;
    deliveryDistanceMethod: string | null;
    deliveryPricingMode: string | null;
    deliveryPricingRevision: number | null;
    totalSyp: string;
    currencyCode: string;
    deliveryMethodKind: string | null;
    deliveryOriginCityCode: string | null;
    deliveryEstimatedMinDays: number | null;
    deliveryEstimatedMaxDays: number | null;
    pickupLocation: null;
    items: Array<{ productId: string | null; quantity: number; unitPriceSyp: string }>;
    address: {
      countryCode: string;
      addressLabel: string | null;
      street: string;
      buildingApartment: string | null;
      instructions: string | null;
    };
  }>(createdOrder);
  assert.match(order.reference, /^HF-[0-9A-F]{20}$/);
  assert.ok(Number.isFinite(Date.parse(order.createdAt)));
  assert.equal(order.status, "pending_confirmation");
  assert.equal(order.paymentStatus, "unpaid");
  assert.equal(order.paymentMethodCode, "cash_on_delivery");
  assert.equal(order.subtotalSyp, "36.50");
  assert.equal(order.deliveryFeeSyp, "2.75");
  assert.equal(order.totalSyp, "39.25");
  assert.equal(order.deliveryDistanceKm, 0.111);
  assert.equal(order.deliveryDistanceMethod, "direct_line");
  assert.equal(order.deliveryPricingMode, "distance_tiers");
  assert.equal(order.deliveryPricingRevision, 1);
  assert.equal(order.currencyCode, "SYP");
  assert.equal(order.deliveryMethodKind, "intercity_refrigerated");
  assert.equal(order.deliveryOriginCityCode, "aleppo");
  assert.equal(order.deliveryEstimatedMinDays, 2);
  assert.equal(order.deliveryEstimatedMaxDays, 3);
  assert.equal(order.pickupLocation, null);
  assert.equal(order.items[0]?.productId, productId);
  assert.equal(order.items[0]?.quantity, 2);
  assert.equal(order.items[0]?.unitPriceSyp, "18.25");
  assert.equal(order.address.countryCode, "SY");
  assert.equal(order.address.addressLabel, "home");
  assert.equal(order.address.street, "Updated test street");
  assert.equal(order.address.buildingApartment, "Building 14, Apartment 3");
  assert.equal(order.address.instructions, "Call when outside");
  const persistedOrderRows = await db
    .select({
      deliveryPricingRevision: orders.deliveryPricingRevision,
      deliveryPricingSnapshot: orders.deliveryPricingSnapshot,
    })
    .from(orders)
    .where(eq(orders.id, order.id));
  const pricingSnapshot = persistedOrderRows[0]?.deliveryPricingSnapshot as
    | { feeSyp?: string; directDistanceKm?: number }
    | null;
  assert.equal(persistedOrderRows[0]?.deliveryPricingRevision, 1);
  assert.equal(pricingSnapshot?.feeSyp, "2.75");
  assert.equal(pricingSnapshot?.directDistanceKm, 0.111);

  const stockAfterCreate = await db
    .select({ stockQuantity: products.stockQuantity })
    .from(products)
    .where(eq(products.id, productId));
  assert.equal(stockAfterCreate[0]?.stockQuantity, 5);
  const duplicateOrder = await request("/orders", {
    method: "POST",
    token: customerToken,
    body: createBody,
  });
  assert.equal(duplicateOrder.status, 201);
  assert.equal(
    (await readJson<{ id: string }>(duplicateOrder)).id,
    order.id,
  );
  const stockAfterDuplicate = await db
    .select({ stockQuantity: products.stockQuantity })
    .from(products)
    .where(eq(products.id, productId));
  assert.equal(stockAfterDuplicate[0]?.stockQuantity, 5);
  const reprice = await request("/admin/delivery-pricing", {
    method: "PUT",
    token: adminToken,
    body: {
      ...pricingRequest,
      tiers: [
        { fromKm: 0, toKm: 10, feeSyp: "9.00", sortOrder: 0 },
        { fromKm: 10, toKm: 100, feeSyp: "12.00", sortOrder: 1 },
      ],
    },
  });
  assert.equal(reprice.status, 200);
  const oldOrderDetails = await request(`/orders/${order.id}`, {
    token: customerToken,
  });
  const oldOrderPricing = await readJson<{
    deliveryFeeSyp: string;
    deliveryPricingRevision: number | null;
    deliveryDistanceKm: number | null;
  }>(oldOrderDetails);
  assert.equal(oldOrderPricing.deliveryFeeSyp, "2.75");
  assert.equal(oldOrderPricing.deliveryPricingRevision, 1);
  assert.equal(oldOrderPricing.deliveryDistanceKm, 0.111);
  const restorePricing = await request("/admin/delivery-pricing", {
    method: "PUT",
    token: adminToken,
    body: pricingRequest,
  });
  assert.equal(restorePricing.status, 200);
  const orderNotifications = await db.select().from(accountNotifications)
    .where(eq(accountNotifications.userId, customerId));
  assert.equal(orderNotifications.length, 1);
  assert.equal(orderNotifications[0].category, "orders");
  assert.equal(orderNotifications[0].type, "order_received");
  assert.equal(orderNotifications[0].relatedEntityId, order.id);
  assert.ok(orderNotifications[0].bodyEn.includes(order.reference));
  assert.equal(orderNotifications[0].readAt, null);

  const foreignOrder = await request(`/orders/${order.id}`, {
    token: otherCustomerToken,
  });
  assert.equal(foreignOrder.status, 404);

  const cancel = await request(`/orders/${order.id}/cancel`, {
    method: "POST",
    token: customerToken,
  });
  assert.equal(cancel.status, 200);
  assert.equal((await readJson<{ status: string }>(cancel)).status, "cancelled");
  const afterCancelNotifications = await db.select().from(accountNotifications)
    .where(eq(accountNotifications.userId, customerId));
  assert.equal(afterCancelNotifications.filter((n) => n.type === "order_cancelled").length, 1);
  assert.equal(afterCancelNotifications.length, 2);
  const stockAfterCancel = await db
    .select({ stockQuantity: products.stockQuantity })
    .from(products)
    .where(eq(products.id, productId));
  assert.equal(stockAfterCancel[0]?.stockQuantity, 7);
  await request(`/orders/${order.id}/cancel`, {
    method: "POST",
    token: customerToken,
  });
  const afterRepeatedCancelNotifications = await db.select().from(accountNotifications)
    .where(eq(accountNotifications.userId, customerId));
  assert.equal(afterRepeatedCancelNotifications.length, 2);
  const stockAfterRepeatedCancel = await db
    .select({ stockQuantity: products.stockQuantity })
    .from(products)
    .where(eq(products.id, productId));
  assert.equal(stockAfterRepeatedCancel[0]?.stockQuantity, 7);

  await request(`/addresses/${addressId}`, {
    method: "DELETE",
    token: customerToken,
  });
  const orderAfterAddressDelete = await request(`/orders/${order.id}`, {
    token: customerToken,
  });
  assert.equal(orderAfterAddressDelete.status, 200);
  const retrievedOrder = await readJson<{
    id: string;
    reference: string;
    status: string;
    paymentStatus: string;
    totalSyp: string;
    createdAt: string;
    address: {
      countryCode: string;
      addressLabel: string | null;
      street: string;
      buildingApartment: string | null;
      instructions: string | null;
    };
  }>(orderAfterAddressDelete);
  assert.equal(retrievedOrder.address.street, "Updated test street");
  assert.equal(retrievedOrder.id, order.id);
  assert.equal(retrievedOrder.reference, order.reference);
  assert.equal(retrievedOrder.status, "cancelled");
  assert.equal(retrievedOrder.paymentStatus, "unpaid");
  assert.equal(retrievedOrder.totalSyp, "39.25");
  assert.equal(retrievedOrder.createdAt, order.createdAt);

  const sampleCartAdd = await request("/cart/items", {
    method: "POST",
    token: customerToken,
    body: { productId: sampleProductId, quantity: 1 },
  });
  assert.equal(sampleCartAdd.status, 200);
  const sampleAddress = await request("/addresses", {
    method: "POST",
    token: customerToken,
    body: {
      recipientName: "Sample Test",
      phone: "+963944000111",
      cityCode: "damascus",
      area: "Test area",
      street: "Test street",
      latitude: 33.5148,
      longitude: 36.2765,
    },
  });
  const sampleAddressId = (
    await readJson<{ id: string }>(sampleAddress)
  ).id;
  const sampleOrder = await request("/orders", {
    method: "POST",
    token: customerToken,
    body: {
      addressId: sampleAddressId,
      deliveryMethodCode: delivery.code,
      paymentMethodCode: paymentCode,
      idempotencyKey: `sample-${runId}-reject`,
    },
  });
  assert.equal(sampleOrder.status, 409);
  assert.equal((await readJson<{ code: string }>(sampleOrder)).code, "SAMPLE_PRODUCT");

  const [pickupMethod] = await db
    .insert(deliveryMethods)
    .values({
      code: `test-pickup-${runId}`,
      nameAr: "استلام اختبار",
      nameEn: "Test pickup",
      descriptionAr: null,
      descriptionEn: null,
      feeSyp: "1.75",
      currencyCode: "SYP",
      kind: "pickup",
      coverageCityCodes: [],
      isOperationallyVerified: true,
      coldChainVerified: false,
      estimatedMinDays: null,
      estimatedMaxDays: null,
      isActive: true,
      sortOrder: 1000,
    })
    .returning({ id: deliveryMethods.id, code: deliveryMethods.code });
  pickupMethodId = pickupMethod.id;
  const [pickupLocation] = await db
    .insert(deliveryPickupLocations)
    .values({
      deliveryMethodId: pickupMethod.id,
      code: `pickup-${runId}`,
      nameAr: "نقطة اختبار",
      nameEn: "Test location",
      cityCode: "damascus",
      addressAr: "عنوان اختبار",
      addressEn: "Test address",
      operatingHoursAr: "ساعات اختبار",
      operatingHoursEn: "Test hours",
      eligibleCustomerCityCodes: ["damascus"],
      isActive: true,
    })
    .returning({ id: deliveryPickupLocations.id });
  const otherCustomerAddress = await request("/addresses", {
    method: "POST",
    token: otherCustomerToken,
    body: {
      recipientName: "Pickup Customer",
      phone: "+963944000333",
      cityCode: "damascus",
      area: "Pickup test area",
      street: "Pickup test street",
    },
  });
  assert.equal(otherCustomerAddress.status, 201);
  const otherCustomerAddressId = (
    await readJson<{ id: string }>(otherCustomerAddress)
  ).id;
  const otherCartAdd = await request("/cart/items", {
    method: "POST",
    token: otherCustomerToken,
    body: { productId, quantity: 1 },
  });
  assert.equal(otherCartAdd.status, 200);
  const pickupCheckout = await request(
    `/checkout?addressId=${otherCustomerAddressId}`,
    { token: otherCustomerToken },
  );
  const pickupCheckoutData = await readJson<{
    deliveryMethods: Array<{
      code: string;
      isAvailable: boolean;
      pickupLocations: Array<{ id: string; addressAr: string }>;
    }>;
  }>(pickupCheckout);
  const pickupOption = pickupCheckoutData.deliveryMethods.find(
    (method) => method.code === pickupMethod.code,
  );
  assert.equal(pickupOption?.isAvailable, true);
  assert.equal(pickupOption?.pickupLocations[0]?.id, pickupLocation.id);
  assert.equal(pickupOption?.pickupLocations[0]?.addressAr, "عنوان اختبار");
  await db
    .update(deliveryPickupLocations)
    .set({ isActive: false })
    .where(eq(deliveryPickupLocations.id, pickupLocation.id));
  const inactivePickupCheckout = await request(
    `/checkout?addressId=${otherCustomerAddressId}`,
    { token: otherCustomerToken },
  );
  const inactivePickupData = await readJson<{
    deliveryMethods: Array<{
      code: string;
      isAvailable: boolean;
      unavailableReason: string | null;
      pickupLocations: unknown[];
    }>;
  }>(inactivePickupCheckout);
  const inactivePickupOption = inactivePickupData.deliveryMethods.find(
    (method) => method.code === pickupMethod.code,
  );
  assert.equal(inactivePickupOption?.isAvailable, false);
  assert.equal(
    inactivePickupOption?.unavailableReason,
    "PICKUP_LOCATION_NOT_CONFIGURED",
  );
  assert.deepEqual(inactivePickupOption?.pickupLocations, []);
  await db
    .update(deliveryPickupLocations)
    .set({ isActive: true })
    .where(eq(deliveryPickupLocations.id, pickupLocation.id));

  const missingPickup = await request("/orders", {
    method: "POST",
    token: otherCustomerToken,
    body: {
      addressId: otherCustomerAddressId,
      deliveryMethodCode: pickupMethod.code,
      paymentMethodCode: paymentCode,
      idempotencyKey: `pickup-${runId}-missing`,
    },
  });
  assert.equal(missingPickup.status, 409);
  assert.equal(
    (await readJson<{ code: string }>(missingPickup)).code,
    "DELIVERY_METHOD_UNAVAILABLE",
  );
  const invalidPickup = await request("/orders", {
    method: "POST",
    token: otherCustomerToken,
    body: {
      addressId: otherCustomerAddressId,
      deliveryMethodCode: pickupMethod.code,
      pickupLocationId: delivery.id,
      paymentMethodCode: paymentCode,
      idempotencyKey: `pickup-${runId}-invalid`,
    },
  });
  assert.equal(invalidPickup.status, 409);
  assert.equal(
    (await readJson<{ code: string }>(invalidPickup)).code,
    "DELIVERY_METHOD_UNAVAILABLE",
  );

  const pickupOrderResponse = await request("/orders", {
    method: "POST",
    token: otherCustomerToken,
    body: {
      addressId: otherCustomerAddressId,
      deliveryMethodCode: pickupMethod.code,
      pickupLocationId: pickupLocation.id,
      paymentMethodCode: paymentCode,
      idempotencyKey: `pickup-${runId}-created`,
    },
  });
  assert.equal(pickupOrderResponse.status, 201);
  const pickupOrder = await readJson<{
    deliveryMethodKind: string | null;
    deliveryFeeSyp: string;
    pickupLocation: {
      id: string | null;
      nameAr: string;
      addressAr: string;
      operatingHoursAr: string | null;
    } | null;
  }>(pickupOrderResponse);
  assert.equal(pickupOrder.deliveryMethodKind, "pickup");
  assert.equal(pickupOrder.deliveryFeeSyp, "1.75");
  assert.equal(pickupOrder.pickupLocation?.id, pickupLocation.id);
  assert.equal(pickupOrder.pickupLocation?.nameAr, "نقطة اختبار");
  assert.equal(pickupOrder.pickupLocation?.addressAr, "عنوان اختبار");
  assert.equal(pickupOrder.pickupLocation?.operatingHoursAr, "ساعات اختبار");
});
