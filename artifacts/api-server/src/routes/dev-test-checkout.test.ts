import assert from "node:assert/strict";
import { randomBytes, randomInt } from "node:crypto";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import { db, pool, products, users } from "@workspace/db";
import { eq } from "drizzle-orm";
import { createDevelopmentTestAccount } from "../services/auth-service";
import app from "../app";

const runId = randomBytes(5).toString("hex");
const testIp = `198.18.${randomInt(1, 250)}.${randomInt(1, 250)}`;
const productSlugs = ["hf-test-sidr-250g", "hf-test-talah-250g"] as const;
const originalEnvironment = {
  nodeEnv: process.env.NODE_ENV,
  testMode: process.env.HONEYFLOW_DEV_TEST_DATA,
  emailUrl: process.env.HONEYFLOW_EMAIL_WEBHOOK_URL,
  emailToken: process.env.HONEYFLOW_EMAIL_WEBHOOK_TOKEN,
  smsUrl: process.env.HONEYFLOW_SMS_WEBHOOK_URL,
  smsToken: process.env.HONEYFLOW_SMS_WEBHOOK_TOKEN,
};
const server = app.listen(0);
let baseUrl = "";
let testUserId = "";
let testProductId = "";
let accessToken = "";
let testPhone = "";
let originalTestProductStock: number | null = 20;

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

before(async () => {
  process.env.NODE_ENV = "development";
  process.env.HONEYFLOW_DEV_TEST_DATA = "enabled";
  delete process.env.HONEYFLOW_EMAIL_WEBHOOK_URL;
  delete process.env.HONEYFLOW_EMAIL_WEBHOOK_TOKEN;
  delete process.env.HONEYFLOW_SMS_WEBHOOK_URL;
  delete process.env.HONEYFLOW_SMS_WEBHOOK_TOKEN;

  await once(server, "listening");
  const address = server.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${address.port}/api`;
});

after(async () => {
  if (accessToken) {
    await request("/auth/logout", {
      method: "POST",
      token: accessToken,
    }).catch(() => undefined);
  }
  await new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
  if (testUserId) {
    await db.delete(users).where(eq(users.id, testUserId));
  }
  if (testProductId) {
    await db
      .update(products)
      .set({
        stockQuantity: originalTestProductStock,
        availability: "available",
        status: "published",
      })
      .where(eq(products.id, testProductId));
  }

  const restore = (
    key: string,
    value: string | undefined,
  ) => {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  };
  restore("NODE_ENV", originalEnvironment.nodeEnv);
  restore("HONEYFLOW_DEV_TEST_DATA", originalEnvironment.testMode);
  restore("HONEYFLOW_EMAIL_WEBHOOK_URL", originalEnvironment.emailUrl);
  restore("HONEYFLOW_EMAIL_WEBHOOK_TOKEN", originalEnvironment.emailToken);
  restore("HONEYFLOW_SMS_WEBHOOK_URL", originalEnvironment.smsUrl);
  restore("HONEYFLOW_SMS_WEBHOOK_TOKEN", originalEnvironment.smsToken);
  await pool.end();
});

test("seeded HoneyFlow test products complete an unpaid development order", async () => {
  const [product] = await db
    .select({ id: products.id, stockQuantity: products.stockQuantity })
    .from(products)
    .where(eq(products.slug, productSlugs[0]))
    .limit(1);
  assert.ok(product, "Run dev:test-fixtures seed before this workflow test.");
  testProductId = product.id;
  originalTestProductStock = product.stockQuantity;

  const email = `hf-test-checkout-${runId}@example.test`;
  const password = `${randomBytes(24).toString("base64url")}Aa1!`;
  testPhone = `+9639${randomInt(10_000_000, 100_000_000)}`;
  const created = await createDevelopmentTestAccount(
    { accountType: "customer", email, phone: testPhone, password },
    { ip: testIp, userAgent: "HoneyFlow development checkout test" },
  );
  testUserId = created.userId;
  assert.ok(created.verification.developmentCode);

  const verified = await request("/auth/verification/verify", {
    method: "POST",
    body: {
      contact: testPhone,
      channel: "phone",
      purpose: "registration",
      code: created.verification.developmentCode,
    },
  });
  assert.equal(verified.status, 200);

  const login = await request("/auth/login", {
    method: "POST",
    body: { identifier: email, password },
  });
  assert.equal(login.status, 200);
  const session = await readJson<{ session: { accessToken: string } }>(login);
  accessToken = session.session.accessToken;

  const catalog = await request("/products?category=hf-test-honey&limit=10");
  assert.equal(catalog.status, 200);
  const catalogData = await readJson<{
    items: Array<{
      slug: string;
      isSample: boolean;
      priceCurrency: string | null;
      retailPrice: number | null;
      professionalPrice?: number | null;
    }>;
  }>(catalog);
  const testProduct = catalogData.items.find(
    (item) => item.slug === productSlugs[0],
  );
  assert.ok(testProduct);
  assert.equal(testProduct.isSample, false);
  assert.equal(testProduct.priceCurrency, "SYP");
  assert.equal(testProduct.retailPrice, 12_500);
  assert.equal(testProduct.professionalPrice, undefined);

  const cart = await request("/cart/items", {
    method: "POST",
    token: accessToken,
    body: { productId: testProductId, quantity: 1 },
  });
  assert.equal(cart.status, 200);

  const address = await request("/addresses", {
    method: "POST",
    token: accessToken,
    body: {
      addressLabel: "home",
      recipientName: "HoneyFlow Test Customer",
      phone: testPhone,
      cityCode: "damascus",
      area: "TEST ONLY",
      street: "TEST ONLY",
      details: "Development fixture; not a real delivery destination.",
    },
  });
  assert.equal(address.status, 201);
  const addressData = await readJson<{ id: string }>(address);

  const checkout = await request(`/checkout?addressId=${addressData.id}`, {
    token: accessToken,
  });
  assert.equal(checkout.status, 200);
  const checkoutData = await readJson<{
    blockers: string[];
    checkoutAvailable: boolean;
    deliveryMethods: Array<{
      code: string;
      isAvailable: boolean;
      feeSyp: string | null;
      estimatedMinDays: number | null;
      estimatedMaxDays: number | null;
    }>;
    paymentMethods: Array<{ code: string; nameEn: string }>;
  }>(checkout);
  assert.deepEqual(checkoutData.blockers, []);
  assert.equal(checkoutData.checkoutAvailable, true);
  const delivery = checkoutData.deliveryMethods.find(
    (method) => method.code === "hf-test-standard-city",
  );
  assert.ok(delivery?.isAvailable);
  assert.equal(delivery.feeSyp, "0.00");
  assert.equal(delivery.estimatedMinDays, null);
  assert.equal(delivery.estimatedMaxDays, null);
  assert.ok(
    checkoutData.paymentMethods.some(
      (method) =>
        method.code === "cash_on_delivery" &&
        method.nameEn.startsWith("TEST ONLY"),
    ),
  );

  const orderResponse = await request("/orders", {
    method: "POST",
    token: accessToken,
    body: {
      addressId: addressData.id,
      deliveryMethodCode: "hf-test-standard-city",
      paymentMethodCode: "cash_on_delivery",
      idempotencyKey: `hf-dev-checkout-${runId}`,
    },
  });
  assert.equal(orderResponse.status, 201);
  const order = await readJson<{
    id: string;
    status: string;
    paymentStatus: string;
    deliveryEstimatedMinDays: number | null;
    deliveryEstimatedMaxDays: number | null;
    items: Array<{ productId: string | null; unitPriceSyp: string }>;
  }>(orderResponse);
  assert.equal(order.status, "pending_confirmation");
  assert.equal(order.paymentStatus, "unpaid");
  assert.equal(order.deliveryEstimatedMinDays, null);
  assert.equal(order.deliveryEstimatedMaxDays, null);
  assert.equal(order.items[0]?.productId, testProductId);
  assert.equal(order.items[0]?.unitPriceSyp, "12500.00");

  const orderRead = await request(`/orders/${order.id}`, {
    token: accessToken,
  });
  assert.equal(orderRead.status, 200);
  const orderDetails = await readJson<{ id: string; paymentStatus: string }>(
    orderRead,
  );
  assert.equal(orderDetails.id, order.id);
  assert.equal(orderDetails.paymentStatus, "unpaid");
});
