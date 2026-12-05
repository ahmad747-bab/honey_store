import assert from "node:assert/strict";
import { randomBytes, randomInt } from "node:crypto";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import { and, eq, inArray } from "drizzle-orm";
import {
  db,
  deliveryMethods,
  paymentMethods,
  productCategories,
  products,
  users,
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
let customerToken = "";
let otherCustomerToken = "";
let addressId = "";
let deliveryMethodId = "";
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
      contact: input.phone,
      channel: "phone",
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
});

after(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
  if (customerId || otherCustomerId) {
    await db
      .delete(users)
      .where(inArray(users.id, [customerId, otherCustomerId].filter(Boolean)));
  }
  if (deliveryMethodId) {
    await db.delete(deliveryMethods).where(eq(deliveryMethods.id, deliveryMethodId));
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
  }>(createdAddress);
  addressId = address.id;
  assert.equal(address.countryCode, "SY");
  assert.equal(address.addressLabel, "home");
  assert.equal(address.phone, "+963944123456");
  assert.equal(address.cityCode, "damascus");
  assert.equal(address.buildingApartment, "Building 14, Apartment 3");
  assert.equal(address.instructions, "Call when outside");
  assert.equal(address.isDefault, true);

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
  assert.equal(beforeConfigData.checkoutAvailable, false);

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
      isActive: true,
      sortOrder: 999,
    })
    .returning({ id: deliveryMethods.id, code: deliveryMethods.code });
  deliveryMethodId = delivery.id;

  const existingPayment = await db
    .select()
    .from(paymentMethods)
    .where(eq(paymentMethods.code, "cash_on_delivery"))
    .limit(1);
  let paymentCode: "cash_on_delivery" = "cash_on_delivery";
  let activePayment = existingPayment[0]?.isActive === true;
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

  const configured = await request("/checkout", { token: customerToken });
  assert.equal(configured.status, 200);
  const configuredData = await readJson<{
    blockers: string[];
    checkoutAvailable: boolean;
    deliveryMethods: Array<{ code: string; feeSyp: string }>;
    paymentMethods: Array<{ code: string }>;
  }>(configured);
  assert.ok(configuredData.deliveryMethods.some((row) => row.code === delivery.code));
  assert.equal(configuredData.deliveryMethods.find((row) => row.code === delivery.code)?.feeSyp, "2.50");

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
    subtotalSyp: string;
    deliveryFeeSyp: string;
    totalSyp: string;
    currencyCode: string;
    items: Array<{ productId: string | null; quantity: number; unitPriceSyp: string }>;
    address: {
      countryCode: string;
      addressLabel: string | null;
      street: string;
      buildingApartment: string | null;
      instructions: string | null;
    };
  }>(createdOrder);
  assert.equal(order.status, "pending_confirmation");
  assert.equal(order.subtotalSyp, "36.50");
  assert.equal(order.deliveryFeeSyp, "2.50");
  assert.equal(order.totalSyp, "39.00");
  assert.equal(order.currencyCode, "SYP");
  assert.equal(order.items[0]?.productId, productId);
  assert.equal(order.items[0]?.quantity, 2);
  assert.equal(order.items[0]?.unitPriceSyp, "18.25");
  assert.equal(order.address.countryCode, "SY");
  assert.equal(order.address.addressLabel, "home");
  assert.equal(order.address.street, "Updated test street");
  assert.equal(order.address.buildingApartment, "Building 14, Apartment 3");
  assert.equal(order.address.instructions, "Call when outside");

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
  const stockAfterCancel = await db
    .select({ stockQuantity: products.stockQuantity })
    .from(products)
    .where(eq(products.id, productId));
  assert.equal(stockAfterCancel[0]?.stockQuantity, 7);
  await request(`/orders/${order.id}/cancel`, {
    method: "POST",
    token: customerToken,
  });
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
  assert.equal(
    (
      await readJson<{
        address: {
          countryCode: string;
          addressLabel: string | null;
          street: string;
          buildingApartment: string | null;
          instructions: string | null;
        };
      }>(orderAfterAddressDelete)
    ).address.street,
    "Updated test street",
  );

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
});
