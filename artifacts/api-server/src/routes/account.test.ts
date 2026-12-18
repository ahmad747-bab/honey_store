import assert from "node:assert/strict";
import { randomBytes, randomInt, randomUUID } from "node:crypto";
import { once } from "node:events";
import { after, before, test } from "node:test";
import type { AddressInfo } from "node:net";
import { and, eq, inArray } from "drizzle-orm";
import { db, users, userProfiles, orders, orderItems, accountNotifications } from "@workspace/db";
import app from "../app";
import type { AccountData, MyOrders, AccountNotifications, RegistrationResult, SessionResult } from "@workspace/api-zod";

const runId = randomBytes(6).toString("hex");
const server = app.listen(0);
let url = "";
const ids: string[] = [];
const tokens: string[] = [];
const ip = `198.19.${randomInt(1, 250)}.${randomInt(1, 250)}`;
async function request(path: string, method = "GET", data?: unknown, token = tokens[0]) {
  const response = await fetch(`${url}${path}`, {
    method,
    headers: {
      "x-forwarded-for": ip,
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(data !== undefined ? { "content-type": "application/json" } : {}),
    },
    ...(data !== undefined ? { body: JSON.stringify(data) } : {}),
  });
  return response as Omit<Response, "json"> & {
    json: () => Promise<AccountData & MyOrders & AccountNotifications & RegistrationResult & SessionResult>;
  };
}
before(async () => {
  await once(server, "listening");
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
  for (let i = 0; i < 2; i++) {
    const phone = `+9639${randomInt(10_000_000, 99_999_999)}`;
    const response = await request("/auth/register", "POST", {
      fullName: `Account fixture ${i}`, email: `hf-account-${runId}-${i}@example.test`,
      phone, password: "Account-Fixture-123", city: "Damascus",
      accountType: "customer", acceptedTerms: true,
    }, "");
    assert.equal(response.status, 201);
    const created = await response.json();
    ids.push(created.user.id);
    const verifiedResponse = await request("/auth/verification/verify", "POST", {
      contact: created.user.email, channel: "email", purpose: "registration",
      code: created.verification.developmentCode,
    }, "");
    assert.equal(verifiedResponse.status, 200);
    tokens.push((await verifiedResponse.json()).session.accessToken);
  }
});
after(async () => {
  if (ids.length) await db.delete(users).where(inArray(users.id, ids));
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

test("account editing is self-scoped, validated, persisted and cannot grant privileges", async () => {
  assert.equal((await request("/account", "GET", undefined, "")).status, 401);
  const before = await (await request("/account")).json();
  assert.equal(before.user.id, ids[0]);
  assert.equal(before.user.emailVerified, true);
  assert.equal("passwordHash" in before.user, false);
  assert.deepEqual(before.appPreferences, {
    locale: "ar",
    theme: "system",
    automaticDirection: true,
    layoutDirection: "rtl",
  });
  assert.equal((await request("/account", "PATCH", { fullName: "  " })).status, 400);
  for (const body of [{ accountType: "admin" }, { professionalAccess: true }, { userId: ids[1] }, { status: "active" }]) {
    assert.equal((await request("/account", "PATCH", body)).status, 400);
  }
  assert.equal((await request("/account", "PATCH", { city: "unsupported" })).status, 400);
  const updated = await request("/account", "PATCH", {
    fullName: "Updated Test Customer", city: "homs", address: "Test address only",
    preferences: {
      inAppNotifications: false,
      emailNotifications: true,
      notificationCategories: { orders: true, delivery: false, account: true },
    },
    appPreferences: {
      locale: "en",
      theme: "dark",
      automaticDirection: false,
      layoutDirection: "rtl",
    },
  });
  assert.equal(updated.status, 200);
  const data = await updated.json();
  assert.equal(data.user.fullName, "Updated Test Customer");
  assert.equal(data.user.city, "Homs");
  assert.equal(data.user.accountType, "customer");
  assert.equal(data.user.professionalAccess, false);
  assert.equal(data.address, "Test address only");
  assert.deepEqual(data.preferences, {
    inAppNotifications: false,
    emailNotifications: true,
    notificationCategories: { orders: true, delivery: false, account: true },
  });
  assert.deepEqual(data.appPreferences, {
    locale: "en",
    theme: "dark",
    automaticDirection: false,
    layoutDirection: "rtl",
  });
  const [stored] = await db.select().from(userProfiles).where(eq(userProfiles.userId, ids[0]));
  assert.equal(stored.address, "Test address only");
  assert.deepEqual(stored.profileInfo?.appPreferences, data.appPreferences);
  const other = await (await request("/account", "GET", undefined, tokens[1])).json();
  assert.notEqual(other.user.fullName, data.user.fullName);
  assert.equal((await request("/account", "PATCH", { phone: "+963944000001" })).status, 400);
  assert.equal((await request("/account", "PATCH", {
    phone: other.user.phone, currentPassword: "Account-Fixture-123",
  })).status, 409);
  const changed = await request("/account", "PATCH", {
    phone: `+9639${randomInt(10_000_000, 99_999_999)}`,
    currentPassword: "Account-Fixture-123",
  });
  assert.equal(changed.status, 200);
  assert.equal((await changed.json()).user.phoneVerified, false);
  assert.equal((await request("/account", "PATCH", { address: null })).status, 200);
  assert.equal((await (await request("/account")).json()).address, null);
  await request("/account", "PATCH", {
    preferences: {
      inAppNotifications: true,
      emailNotifications: false,
      notificationCategories: { orders: true, delivery: true, account: false },
    },
  }, tokens[1]);
  await request("/account", "PATCH", { fullName: "Hidden Account Alert" }, tokens[1]);
  assert.equal((await db.select().from(accountNotifications).where(and(
    eq(accountNotifications.userId, ids[1]),
    eq(accountNotifications.type, "account_details_updated"),
  ))).length, 0);
  await request("/account", "PATCH", {
    preferences: {
      inAppNotifications: true,
      emailNotifications: false,
      notificationCategories: { orders: true, delivery: true, account: true },
    },
  }, tokens[1]);
  assert.equal((await request(
    "/account",
    "PATCH",
    { fullName: "Notification Test Customer" },
    tokens[1],
  )).status, 200);
  const updatedAccountNotifications = await db.select().from(accountNotifications).where(
    and(
      eq(accountNotifications.userId, ids[1]),
      eq(accountNotifications.type, "account_details_updated"),
    ),
  );
  assert.equal(updatedAccountNotifications.length, 1);
  await request(
    "/account",
    "PATCH",
    { fullName: "Notification Test Customer" },
    tokens[1],
  );
  assert.equal(
    (await db.select().from(accountNotifications).where(and(
      eq(accountNotifications.userId, ids[1]),
      eq(accountNotifications.type, "account_details_updated"),
    ))).length,
    1,
  );
});

test("orders and notifications cannot leak between customers, with stable read actions", async () => {
  assert.equal((await request("/orders", "GET", undefined, "")).status, 401);
  assert.deepEqual((await (await request("/orders")).json()).orders, []);
  assert.equal((await request("/orders?page=0")).status, 400);
  const [order] = await db.insert(orders).values({
    userId: ids[0], reference: `HF-${runId}`, addressSnapshotId: randomUUID(),
    idempotencyKey: `account-fixture-${runId}`, status: "pending_confirmation",
    paymentStatus: "unpaid", paymentMethodCode: "cash_on_delivery",
    paymentMethodNameAr: "الدفع عند الاستلام", paymentMethodNameEn: "Cash on delivery",
    deliveryMethodCode: "fixture-only", deliveryMethodNameAr: "توصيل اختبار",
    deliveryMethodNameEn: "Fixture delivery", recipientName: "Fixture customer",
    recipientPhone: "+963944000000", cityCode: "damascus", area: "Fixture",
    street: "Fixture", subtotalSyp: "100.00", deliveryFeeSyp: "0.00",
    discountSyp: "0.00", totalSyp: "100.00", currencyCode: "SYP",
  }).returning();
  await db.insert(orderItems).values({
    orderId: order.id, slug: `fixture-honey-${runId}`,
    nameAr: "عسل اختبار الزيزفون", nameEn: "Fixture Linden honey",
    imageRef: "https://images.example.test/fixture-honey.jpg",
    unitPriceSyp: "50.00", quantity: 2, lineTotalSyp: "100.00",
  });
  const mine = await (await request("/orders")).json();
  assert.equal(mine.orders.length, 1);
  assert.equal(mine.orders[0].id, order.id);
  assert.equal(mine.orders[0].totalSyp, "100.00");
  assert.equal(mine.orders[0].paymentStatus, "unpaid");
  assert.equal(mine.orders[0].itemCount, 2);
  assert.equal(mine.orders[0].previewItems[0].imageRef, "https://images.example.test/fixture-honey.jpg");
  assert.equal((await (await request(`/orders?search=${encodeURIComponent(order.reference)}`)).json()).orders.length, 1);
  assert.equal((await (await request("/orders?search=Linden")).json()).orders.length, 1);
  assert.equal((await (await request("/orders?search=%D8%B2%D9%8A%D8%AA%D9%88%D9%86")).json()).orders.length, 0);
  assert.equal((await (await request("/orders?search=%D8%B9%D8%B3%D9%84%20%D8%A7%D8%AE%D8%AA%D8%A8%D8%A7%D8%B1")).json()).orders.length, 1);
  assert.equal((await (await request("/orders?status=pending_confirmation&search=Linden")).json()).orders.length, 1);
  assert.equal((await (await request("/orders?status=fulfilled&search=Linden")).json()).orders.length, 0);
  assert.equal((await request("/orders?status=in_delivery")).status, 400);
  assert.deepEqual((await (await request(`/orders?search=${encodeURIComponent(order.reference)}`, "GET", undefined, tokens[1])).json()).orders, []);
  assert.deepEqual((await (await request("/orders", "GET", undefined, tokens[1])).json()).orders, []);
  assert.equal((await request(`/orders/${order.id}`, "GET", undefined, tokens[1])).status, 404);
  assert.equal((await request("/account/notifications", "GET", undefined, "")).status, 401);
  const emptyNotifications = await (await request("/account/notifications")).json();
  assert.deepEqual(emptyNotifications.notifications, []);
  assert.equal(emptyNotifications.unreadCount, 0);
  assert.equal(emptyNotifications.totalCount, 0);
  const [notification] = await db.insert(accountNotifications).values({
    userId: ids[0], titleAr: "إشعار اختبار", titleEn: "Fixture notification",
    bodyAr: "بيانات اختبار معزولة", bodyEn: "Isolated fixture only",
    category: "orders", type: "order_received", relatedEntityType: "order",
    relatedEntityId: order.id, eventKey: `fixture:${runId}:order`,
  }).returning();
  const [deliveryNotification] = await db.insert(accountNotifications).values({
    userId: ids[0], titleAr: "تحديث توصيل اختباري", titleEn: "Fixture delivery update",
    bodyAr: "بيانات اختبار معزولة", bodyEn: "Isolated fixture only",
    category: "delivery", type: "delivery_arrived", relatedEntityType: "order",
    relatedEntityId: order.id, eventKey: `fixture:${runId}:delivery`,
  }).returning();
  assert.equal((await request(`/account/notifications/${notification.id}`, "PATCH", undefined, tokens[1])).status, 404);
  assert.equal((await request(`/account/notifications/${notification.id}`, "DELETE", undefined, tokens[1])).status, 404);
  const deliveryList = await (await request("/account/notifications?category=delivery")).json();
  assert.equal(deliveryList.notifications.length, 1);
  assert.equal(deliveryList.notifications[0].id, deliveryNotification.id);
  assert.equal(deliveryList.totalCount, 1);
  assert.equal(deliveryList.unreadCount, 2);
  const firstPage = await (await request("/account/notifications?limit=1")).json();
  assert.equal(firstPage.notifications.length, 1);
  assert.ok(firstPage.nextCursor);
  const secondPage = await (await request(`/account/notifications?limit=1&cursor=${encodeURIComponent(firstPage.nextCursor!)}`)).json();
  assert.equal(secondPage.notifications.length, 1);
  assert.notEqual(firstPage.notifications[0].id, secondPage.notifications[0].id);
  const list = await (await request("/account/notifications")).json();
  assert.equal(list.unreadCount, 2);
  const unreadNotification = list.notifications.find((item) => item.id === notification.id);
  assert.equal(unreadNotification?.readAt, null);
  assert.equal((await request(`/account/notifications/${notification.id}`, "PATCH")).status, 204);
  const read = await (await request("/account/notifications")).json();
  assert.equal(read.unreadCount, 1);
  assert.ok(read.notifications.find((item) => item.id === notification.id)?.readAt);
  assert.equal((await request(`/account/notifications/${notification.id}`, "PATCH")).status, 204);
  const reread = await (await request("/account/notifications")).json();
  assert.equal(reread.notifications.find((item) => item.id === notification.id)?.readAt,
    read.notifications.find((item) => item.id === notification.id)?.readAt);
  assert.equal((await request("/account/notifications/read-all", "POST")).status, 204);
  assert.equal((await (await request("/account/notifications")).json()).unreadCount, 0);
  assert.equal((await request(`/account/notifications/${notification.id}`, "DELETE")).status, 204);
  assert.equal((await request(`/account/notifications/${notification.id}`, "DELETE")).status, 404);
  assert.equal((await db.select({ id: orders.id }).from(orders).where(eq(orders.id, order.id))).length, 1);
  assert.equal((await request(`/account/notifications/${deliveryNotification.id}`, "DELETE")).status, 204);
  const otherNotifications = await (await request(
    "/account/notifications",
    "GET",
    undefined,
    tokens[1],
  )).json();
  assert.equal(otherNotifications.notifications.length, 1);
  assert.equal(otherNotifications.notifications[0].type, "account_details_updated");
  assert.ok(!otherNotifications.notifications.some(
    (item) => item.id === notification.id || item.id === deliveryNotification.id,
  ));
});

test("logout revokes the session and blocks private account data", async () => {
  assert.equal((await request("/auth/logout", "POST")).status, 204);
  for (const path of ["/account", "/orders", "/addresses", "/account/notifications"]) {
    assert.equal((await request(path)).status, 401);
  }
  assert.equal((await request("/account", "GET", undefined, tokens[1])).status, 200);
});
