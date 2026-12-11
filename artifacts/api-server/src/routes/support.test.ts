import assert from "node:assert/strict";
import { randomBytes, randomInt, randomUUID } from "node:crypto";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import { eq, inArray } from "drizzle-orm";
import {
  authSessions,
  db,
  orders,
  supportContactSettings,
  supportMessages,
  userProfiles,
  users,
} from "@workspace/db";
import app from "../app";
import { createOpaqueToken, hashSecret } from "../lib/auth/crypto";

const runId = randomBytes(6).toString("hex");
const server = app.listen(0, "127.0.0.1");
let baseUrl = "";

const createdUserIds: string[] = [];
const createdMessageRefs: string[] = [];
const createdOrderIds: string[] = [];
let originalSettings: typeof supportContactSettings.$inferSelect | undefined;

let customerA: { userId: string; email: string; token: string };
let customerB: { userId: string; email: string; token: string };
let adminUser: { userId: string; email: string; token: string };
let customerAOrderRef = "";

const ipBase = `198.18.${randomInt(1, 250)}`;
let ipCounter = 10;
function nextIp() {
  ipCounter += 1;
  return `${ipBase}.${ipCounter}`;
}

async function request(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    token?: string;
    ip?: string;
  } = {},
) {
  const response = await fetch(`${baseUrl}${path}`, {
    method: options.method ?? "GET",
    headers: {
      "x-forwarded-for": options.ip ?? `${ipBase}.1`,
      ...(options.token ? { authorization: `Bearer ${options.token}` } : {}),
      ...(options.body !== undefined ? { "content-type": "application/json" } : {}),
    },
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
  });
  const text = await response.text();
  const data = text ? JSON.parse(text) : null;
  return { status: response.status, data };
}

async function createAccount(role: "customer" | "admin", suffix: string) {
  const email = `hf-support-${runId}-${suffix}@example.test`;
  const [user] = await db
    .insert(users)
    .values({
      fullName: `Support ${suffix}`,
      email,
      phone: `+9639${randomInt(10_000_000, 99_999_999)}`,
      passwordHash: "test-only-hash-not-used-for-auth",
      accountType: role,
      status: "active",
      emailVerified: true,
      phoneVerified: true,
    })
    .returning();
  createdUserIds.push(user.id);

  await db.insert(userProfiles).values({
    userId: user.id,
    city: "damascus",
    address: "Test address",
  });

  const token = createOpaqueToken();
  await db.insert(authSessions).values({
    userId: user.id,
    tokenHash: hashSecret(token),
    expiresAt: new Date(Date.now() + 60 * 60 * 1000),
  });

  return { userId: user.id, email, token };
}

before(async () => {
  await once(server, "listening");
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;

  [originalSettings] = await db
    .select()
    .from(supportContactSettings)
    .where(eq(supportContactSettings.id, "default"))
    .limit(1);

  await db.delete(supportContactSettings).where(eq(supportContactSettings.id, "default"));

  customerA = await createAccount("customer", "a");
  customerB = await createAccount("customer", "b");
  adminUser = await createAccount("admin", "admin");

  customerAOrderRef = `HF-SUP${runId.slice(0, 6).toUpperCase()}`;
  const [order] = await db
    .insert(orders)
    .values({
      reference: customerAOrderRef,
      userId: customerA.userId,
      addressSnapshotId: randomUUID(),
      idempotencyKey: `support-test-order-${runId}`,
      paymentMethodCode: "cash_on_delivery",
      paymentMethodNameAr: "الدفع عند الاستلام",
      paymentMethodNameEn: "Cash on delivery",
      deliveryMethodCode: "standard_city",
      deliveryMethodNameAr: "توصيل داخل المدينة",
      deliveryMethodNameEn: "Standard city delivery",
      recipientName: "Support a",
      recipientPhone: "+963911111111",
      cityCode: "damascus",
      area: "Mazzeh",
      street: "Test Street",
      subtotalSyp: "100000.00",
      deliveryFeeSyp: "15000.00",
      discountSyp: "0.00",
      totalSyp: "115000.00",
    })
    .returning({ id: orders.id });
  createdOrderIds.push(order.id);
});

after(async () => {
  if (createdMessageRefs.length > 0) {
    await db
      .delete(supportMessages)
      .where(inArray(supportMessages.reference, createdMessageRefs));
  }
  if (createdOrderIds.length > 0) {
    await db.delete(orders).where(inArray(orders.id, createdOrderIds));
  }
  await db.delete(supportContactSettings).where(eq(supportContactSettings.id, "default"));
  if (originalSettings) {
    await db.insert(supportContactSettings).values(originalSettings);
  }
  if (createdUserIds.length > 0) {
    await db.delete(users).where(inArray(users.id, createdUserIds));
  }
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

test("unconfigured contact channels return disabled with no fake values and only admins can configure them", async () => {
  const pub = await request("/support/contact-channels");
  assert.equal(pub.status, 200);
  assert.equal(pub.data.channels.whatsapp.enabled, false);
  assert.equal(pub.data.channels.whatsapp.contact, null);
  assert.equal(pub.data.channels.email.enabled, false);
  assert.equal(pub.data.channels.email.contact, null);
  assert.equal(pub.data.channels.phone.enabled, false);
  assert.equal(pub.data.channels.phone.contact, null);

  assert.equal((await request("/admin/support/contact-channels")).status, 401);
  assert.equal(
    (await request("/admin/support/contact-channels", { token: customerA.token })).status,
    403,
  );

  // Reject enabling a channel without a valid contact
  const invalidEnable = await request("/admin/support/contact-channels", {
    method: "PUT",
    token: adminUser.token,
    body: {
      whatsapp: { enabled: true, contact: null, description: null },
      email: { enabled: false, contact: null, description: null },
      phone: { enabled: false, contact: null, description: null },
      resendFromEmail: null,
    },
  });
  assert.equal(invalidEnable.status, 400);

  // Reject phone number without country code
  const invalidPhone = await request("/admin/support/contact-channels", {
    method: "PUT",
    token: adminUser.token,
    body: {
      whatsapp: { enabled: true, contact: "0912345678", description: null },
      email: { enabled: false, contact: null, description: null },
      phone: { enabled: false, contact: null, description: null },
      resendFromEmail: null,
    },
  });
  assert.equal(invalidPhone.status, 400);

  // Admin can configure channels; disabled channels remain hidden in public response
  const configured = await request("/admin/support/contact-channels", {
    method: "PUT",
    token: adminUser.token,
    body: {
      whatsapp: {
        enabled: true,
        contact: "+963911223344",
        description: "Test WhatsApp support",
      },
      email: {
        enabled: false,
        contact: "disabled-inbox@example.test",
        description: "Hidden while disabled",
      },
      phone: {
        enabled: true,
        contact: "+963112233445",
        description: "Test phone line",
      },
      resendFromEmail: null,
    },
  });
  assert.equal(configured.status, 200);

  const pubAfter = await request("/support/contact-channels");
  assert.equal(pubAfter.status, 200);
  assert.equal(pubAfter.data.channels.whatsapp.enabled, true);
  assert.equal(pubAfter.data.channels.whatsapp.contact, "+963911223344");
  assert.equal(pubAfter.data.channels.email.enabled, false);
  assert.equal(pubAfter.data.channels.email.contact, null);
  assert.equal(pubAfter.data.channels.phone.enabled, true);
  assert.equal(pubAfter.data.channels.phone.contact, "+963112233445");

  // Reset to unconfigured so subsequent tests observe default unconfigured email state
  await db.delete(supportContactSettings).where(eq(supportContactSettings.id, "default"));
});

test("supports guest and authenticated submissions, validation, order ownership, idempotency, and duplicate protection", async () => {
  const ip = nextIp();

  // Reject invalid email
  const badEmail = await request("/support/messages", {
    method: "POST",
    ip,
    body: {
      fullName: "Guest User",
      email: "not-an-email",
      inquiryType: "general",
      orderReference: null,
      subject: "Question about honey",
      message: "This is a detailed guest message with more than twenty characters.",
      idempotencyKey: `guest-bad-email-${runId}`,
    },
  });
  assert.equal(badEmail.status, 400);

  // Reject empty/short required fields
  const shortMsg = await request("/support/messages", {
    method: "POST",
    ip,
    body: {
      fullName: " ",
      email: `guest-${runId}@example.test`,
      inquiryType: "general",
      orderReference: null,
      subject: "Hi",
      message: "Too short",
      idempotencyKey: `guest-short-${runId}`,
    },
  });
  assert.equal(shortMsg.status, 400);

  // Reject sensitive payment card numbers inside message
  const cardMsg = await request("/support/messages", {
    method: "POST",
    ip,
    body: {
      fullName: "Guest User",
      email: `guest-card-${runId}@example.test`,
      inquiryType: "payment_issue",
      orderReference: null,
      subject: "Payment card question",
      message: "My card number is 4532 1234 5678 9012 please check why it failed.",
      idempotencyKey: `guest-card-${runId}`,
    },
  });
  assert.equal(cardMsg.status, 400);
  assert.equal(cardMsg.data.code, "SENSITIVE_DATA_REJECTED");

  // Reject invalid order reference format
  const badOrderFormat = await request("/support/messages", {
    method: "POST",
    ip,
    body: {
      fullName: "Guest User",
      email: `guest-order-${runId}@example.test`,
      inquiryType: "order_issue",
      orderReference: "INVALID-123",
      subject: "Order reference check",
      message: "Checking invalid order reference rejection on the server side.",
      idempotencyKey: `guest-bad-order-${runId}`,
    },
  });
  assert.equal(badOrderFormat.status, 400);
  assert.equal(badOrderFormat.data.code, "INVALID_ORDER_REFERENCE");

  // Reject another user's order reference (authenticated B cannot reference A's order)
  const otherUserOrder = await request("/support/messages", {
    method: "POST",
    token: customerB.token,
    ip,
    body: {
      fullName: "Customer B",
      email: customerB.email,
      inquiryType: "order_issue",
      orderReference: customerAOrderRef,
      subject: "Unauthorized order inquiry",
      message: "Attempting to attach an order reference owned by another user.",
      idempotencyKey: `auth-other-order-${runId}`,
    },
  });
  assert.equal(otherUserOrder.status, 400);
  assert.equal(otherUserOrder.data.code, "INVALID_ORDER_REFERENCE");

  // Reject guest referencing an order with a mismatched email
  const guestOtherOrder = await request("/support/messages", {
    method: "POST",
    ip,
    body: {
      fullName: "Random Guest",
      email: `mismatch-${runId}@example.test`,
      inquiryType: "order_issue",
      orderReference: customerAOrderRef,
      subject: "Guest mismatched order",
      message: "Guest attempting to reference an order owned by another email.",
      idempotencyKey: `guest-mismatch-order-${runId}`,
    },
  });
  assert.equal(guestOtherOrder.status, 400);
  assert.equal(guestOtherOrder.data.code, "INVALID_ORDER_REFERENCE");

  // Valid guest submission
  const guestKey = `guest-valid-key-${runId}`;
  const guestPayload = {
    fullName: "Layla Guest",
    email: `guest-valid-${runId}@example.test`,
    inquiryType: "general",
    orderReference: null,
    subject: "Storage instructions for Sidr honey",
    message: "How should I store mountain Sidr honey during summer months in Damascus?",
    idempotencyKey: guestKey,
  };
  const guestRes = await request("/support/messages", {
    method: "POST",
    ip: nextIp(),
    body: guestPayload,
  });
  assert.equal(guestRes.status, 201);
  assert.match(guestRes.data.reference, /^SUP-\d{4}-[A-F0-9]{6}$/);
  assert.equal(guestRes.data.duplicate, false);
  assert.equal(guestRes.data.emailNotification, "not_configured");
  createdMessageRefs.push(guestRes.data.reference);

  // Verify saved in PostgreSQL
  const [guestRow] = await db
    .select()
    .from(supportMessages)
    .where(eq(supportMessages.reference, guestRes.data.reference));
  assert.ok(guestRow);
  assert.equal(guestRow.userId, null);
  assert.equal(guestRow.status, "new");
  assert.equal(guestRow.email, `guest-valid-${runId}@example.test`);

  // Idempotent retry returns 200 with same reference and duplicate: true
  const guestRetry = await request("/support/messages", {
    method: "POST",
    ip: nextIp(),
    body: guestPayload,
  });
  assert.equal(guestRetry.status, 200);
  assert.equal(guestRetry.data.reference, guestRes.data.reference);
  assert.equal(guestRetry.data.duplicate, true);

  // Same idempotency key with different payload -> 409
  const keyConflict = await request("/support/messages", {
    method: "POST",
    ip: nextIp(),
    body: { ...guestPayload, subject: "Different subject entirely" },
  });
  assert.equal(keyConflict.status, 409);
  assert.equal(keyConflict.data.code, "IDEMPOTENCY_CONFLICT");

  // Different idempotency key with identical content within duplicate window -> 409
  const duplicateContent = await request("/support/messages", {
    method: "POST",
    ip: nextIp(),
    body: { ...guestPayload, idempotencyKey: `guest-dup-content-${runId}` },
  });
  assert.equal(duplicateContent.status, 409);
  assert.equal(duplicateContent.data.code, "DUPLICATE_SUPPORT_MESSAGE");

  // Valid authenticated submission with owned order reference (including leading #)
  const authRes = await request("/support/messages", {
    method: "POST",
    token: customerA.token,
    ip: nextIp(),
    body: {
      fullName: "Customer A",
      email: customerA.email,
      inquiryType: "delivery_issue",
      orderReference: `#${customerAOrderRef}`,
      subject: "Delivery timing question",
      message: "Please confirm when the delivery agent will arrive for my recorded order.",
      idempotencyKey: `auth-valid-key-${runId}`,
    },
  });
  assert.equal(authRes.status, 201);
  assert.match(authRes.data.reference, /^SUP-\d{4}-[A-F0-9]{6}$/);
  createdMessageRefs.push(authRes.data.reference);

  const [authRow] = await db
    .select()
    .from(supportMessages)
    .where(eq(supportMessages.reference, authRes.data.reference));
  assert.ok(authRow);
  assert.equal(authRow.userId, customerA.userId);
  assert.equal(authRow.orderReference, customerAOrderRef);
});

test("enforces rate limiting on rapid support submissions", async () => {
  const sharedIp = nextIp();
  const sharedEmail = `ratelimit-${runId}@example.test`;

  for (let i = 0; i < 5; i++) {
    const res = await request("/support/messages", {
      method: "POST",
      ip: sharedIp,
      body: {
        fullName: "Rate Limit Tester",
        email: sharedEmail,
        inquiryType: "other",
        orderReference: null,
        subject: `Rate limit subject ${i}`,
        message: `Unique support message number ${i} to verify server rate limiting works.`,
        idempotencyKey: `rl-key-${runId}-${i}-00000`,
      },
    });
    assert.equal(res.status, 201);
    createdMessageRefs.push(res.data.reference);
  }

  const blocked = await request("/support/messages", {
    method: "POST",
    ip: sharedIp,
    body: {
      fullName: "Rate Limit Tester",
      email: sharedEmail,
      inquiryType: "other",
      orderReference: null,
      subject: "Rate limit subject 6",
      message: "Sixth rapid message from the same email should be rate-limited.",
      idempotencyKey: `rl-key-${runId}-6-00000`,
    },
  });
  assert.equal(blocked.status, 429);
  assert.equal(blocked.data.code, "RATE_LIMITED");
});

test("admin endpoints support listing, search, filtering, status changes, and replies while blocking non-admins", async () => {
  // Non-admin cannot access admin support endpoints
  assert.equal(
    (await request("/admin/support/messages", { token: customerA.token })).status,
    403,
  );

  // Admin filters by orderReference via search
  const searchRes = await request(
    `/admin/support/messages?search=${encodeURIComponent(customerAOrderRef)}&inquiryType=delivery_issue`,
    { token: adminUser.token },
  );
  assert.equal(searchRes.status, 200);
  assert.equal(searchRes.data.total, 1);
  const target = searchRes.data.messages[0];
  assert.equal(target.orderReference, customerAOrderRef);
  assert.equal(target.status, "new");

  // Admin opens detail
  const detailRes = await request(`/admin/support/messages/${target.id}`, {
    token: adminUser.token,
  });
  assert.equal(detailRes.status, 200);
  assert.equal(detailRes.data.message.id, target.id);
  assert.match(detailRes.data.message.message, /delivery agent/);
  assert.deepEqual(detailRes.data.replies, []);

  // Admin updates status to in_review
  const statusRes = await request(`/admin/support/messages/${target.id}`, {
    method: "PATCH",
    token: adminUser.token,
    body: { status: "in_review" },
  });
  assert.equal(statusRes.status, 200);
  assert.equal(statusRes.data.message.status, "in_review");

  // Admin adds reply -> status becomes answered, staff details recorded
  const replyRes = await request(`/admin/support/messages/${target.id}/replies`, {
    method: "POST",
    token: adminUser.token,
    body: { message: "We reviewed your order and contacted the delivery coordinator." },
  });
  assert.equal(replyRes.status, 201);
  assert.equal(replyRes.data.message.status, "answered");
  assert.equal(replyRes.data.replies.length, 1);
  assert.equal(replyRes.data.replies[0].staffUserId, adminUser.userId);
  assert.equal(replyRes.data.replies[0].staffName, "Support admin");
  assert.ok(replyRes.data.replies[0].createdAt);

  // Filter by status=answered returns it
  const answeredList = await request(
    `/admin/support/messages?status=answered&search=${encodeURIComponent(target.reference)}`,
    { token: adminUser.token },
  );
  assert.equal(answeredList.status, 200);
  assert.equal(answeredList.data.total, 1);
});
