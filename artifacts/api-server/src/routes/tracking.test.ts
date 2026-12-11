import assert from "node:assert/strict";
import { randomBytes, randomInt, randomUUID } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import { eq, inArray } from "drizzle-orm";
import { io as ioClient, type Socket } from "socket.io-client";
import {
  authSessions,
  accountNotifications,
  db,
  deliveryAssignments,
  deliveryLocations,
  orders,
  orderItems,
  users,
} from "@workspace/db";
import app from "../app";
import { attachTrackingSocketServer } from "../lib/tracking-realtime";
import {
  createOpaqueToken,
  hashPassword,
  hashSecret,
} from "../lib/auth/crypto";

const runId = randomBytes(6).toString("hex");
const httpServer = createServer(app);
const ioServer = attachTrackingSocketServer(httpServer);

let baseOrigin = "";
let apiUrl = "";

const createdUserIds: string[] = [];
const createdOrderIds: string[] = [];
const openSockets: Socket[] = [];

let customerAId = "";
let customerAToken = "";
let customerBId = "";
let customerBToken = "";
let agentAId = "";
let agentAToken = "";
let agentBId = "";
let agentBToken = "";
let adminId = "";
let adminToken = "";

async function createTestUser(
  role: "customer" | "delivery_agent" | "admin",
  suffix: string,
) {
  const passwordHash = await hashPassword("Tracking-Test-123!");
  const phone = `+9639${randomInt(10_000_000, 99_999_999)}`;
  const [user] = await db
    .insert(users)
    .values({
      fullName: `Tracking ${role} ${suffix}`,
      email: `hf-track-${runId}-${suffix}@example.test`,
      phone,
      passwordHash,
      accountType: role,
      status: "active",
      emailVerified: true,
      phoneVerified: true,
    })
    .returning();

  createdUserIds.push(user.id);
  const accessToken = createOpaqueToken();
  await db.insert(authSessions).values({
    userId: user.id,
    tokenHash: hashSecret(accessToken),
    expiresAt: new Date(Date.now() + 60 * 60 * 1000),
  });
  return { id: user.id, token: accessToken };
}

async function createTestOrder(userId: string) {
  const [order] = await db
    .insert(orders)
    .values({
      reference: `HF-TRK-${randomInt(100000, 999999)}`,
      userId,
      addressSnapshotId: randomUUID(),
      idempotencyKey: `trk-${runId}-${randomUUID()}`,
      status: "pending_confirmation",
      paymentStatus: "unpaid",
      paymentMethodCode: "cash_on_delivery",
      paymentMethodNameAr: "الدفع عند الاستلام",
      paymentMethodNameEn: "Cash on delivery",
      deliveryMethodCode: "standard_city",
      deliveryMethodNameAr: "توصيل قياسي",
      deliveryMethodNameEn: "Standard city delivery",
      recipientName: "Test Recipient",
      recipientPhone: "+963944111222",
      cityCode: "damascus",
      area: "Mazzeh",
      street: "Main St",
      subtotalSyp: "100000.00",
      deliveryFeeSyp: "10000.00",
      discountSyp: "0.00",
      totalSyp: "110000.00",
      currencyCode: "SYP",
    })
    .returning();
  createdOrderIds.push(order.id);
  return order;
}

async function apiRequest(
  path: string,
  method = "GET",
  token?: string,
  body?: unknown,
): Promise<{ status: number; json: any }> {
  const res = await fetch(`${apiUrl}${path}`, {
    method,
    headers: {
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(body !== undefined ? { "content-type": "application/json" } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const json = res.status === 204 ? null : await res.json();
  return { status: res.status, json };
}

function waitForSocketEvent<T = any>(socket: Socket, event: string): Promise<T> {
  return new Promise((resolve) => {
    socket.once(event, (payload: T) => resolve(payload));
  });
}

function connectSocket(token?: string): Socket {
  const socket = ioClient(baseOrigin, {
    path: "/api/socket.io",
    auth: token ? { token } : {},
    transports: ["websocket"],
    reconnection: false,
  });
  openSockets.push(socket);
  return socket;
}

before(async () => {
  httpServer.listen(0, "127.0.0.1");
  await once(httpServer, "listening");
  const { port } = httpServer.address() as AddressInfo;
  baseOrigin = `http://127.0.0.1:${port}`;
  apiUrl = `${baseOrigin}/api`;

  const cA = await createTestUser("customer", "custA");
  const cB = await createTestUser("customer", "custB");
  const aA = await createTestUser("delivery_agent", "agentA");
  const aB = await createTestUser("delivery_agent", "agentB");
  const adm = await createTestUser("admin", "admin");

  customerAId = cA.id;
  customerAToken = cA.token;
  customerBId = cB.id;
  customerBToken = cB.token;
  agentAId = aA.id;
  agentAToken = aA.token;
  agentBId = aB.id;
  agentBToken = aB.token;
  adminId = adm.id;
  adminToken = adm.token;
});

after(async () => {
  for (const s of openSockets) {
    s.disconnect();
  }
  await new Promise<void>((resolve) => ioServer.close(() => resolve()));
  if (createdOrderIds.length) {
    await db.delete(orders).where(inArray(orders.id, createdOrderIds));
  }
  if (createdUserIds.length) {
    await db.delete(users).where(inArray(users.id, createdUserIds));
  }
});

test("end-to-end live tracking enforces auth, ownership, validation, real-time Socket.IO, stale detection, and completion cutoff", async () => {
  const order = await createTestOrder(customerAId);
  const customerNotificationSocket = connectSocket(customerAToken);
  await waitForSocketEvent(customerNotificationSocket, "connect");

  // 1. Unauthenticated access rejected (REST & Socket.IO)
  const unauthRest = await apiRequest(`/orders/${order.id}/tracking`);
  assert.equal(unauthRest.status, 401);

  const unauthSocket = connectSocket();
  const connectErr = await waitForSocketEvent<Error>(unauthSocket, "connect_error");
  assert.match(String(connectErr.message), /UNAUTHENTICATED/);

  // 2. Customer B cannot read Customer A's tracking
  const otherCustomerRest = await apiRequest(
    `/orders/${order.id}/tracking`,
    "GET",
    customerBToken,
  );
  assert.equal(otherCustomerRest.status, 404);

  // 3. Initial snapshot before assignment has null assignment & null location
  const initialSnap = await apiRequest(
    `/orders/${order.id}/tracking`,
    "GET",
    customerAToken,
  );
  assert.equal(initialSnap.status, 200);
  assert.equal(initialSnap.json.assignment, null);
  assert.equal(initialSnap.json.latestLocation, null);
  assert.equal(initialSnap.json.etaAvailable, false);

  // 4. Non-admin cannot assign delivery
  const forbiddenAssign = await apiRequest(
    `/admin/orders/${order.id}/assign-delivery`,
    "POST",
    customerAToken,
    { deliveryAgentId: agentAId },
  );
  assert.equal(forbiddenAssign.status, 403);

  // 5. Admin assigns Agent A with real destination coordinates
  const assignmentNotificationEvent = waitForSocketEvent<void>(
    customerNotificationSocket,
    "notifications:changed",
  );
  const assigned = await apiRequest(
    `/admin/orders/${order.id}/assign-delivery`,
    "POST",
    adminToken,
    {
      deliveryAgentId: agentAId,
      destinationLatitude: 33.5138,
      destinationLongitude: 36.2765,
    },
  );
  assert.equal(assigned.status, 200);
  const assignmentId = assigned.json.id as string;
  assert.equal(assigned.json.status, "assigned");
  assert.equal(assigned.json.trackingActive, false);
  await assignmentNotificationEvent;
  const assignmentNotifications = await db
    .select()
    .from(accountNotifications)
    .where(inArray(accountNotifications.userId, [customerAId, agentAId]));
  assert.ok(assignmentNotifications.some(
    (item) => item.userId === agentAId && item.type === "delivery_assigned",
  ));
  assert.ok(assignmentNotifications.some(
    (item) => item.userId === customerAId && item.type === "delivery_agent_assigned",
  ));
  const repeatedAssign = await apiRequest(
    `/admin/orders/${order.id}/assign-delivery`,
    "POST",
    adminToken,
    { deliveryAgentId: agentAId },
  );
  assert.equal(repeatedAssign.status, 200);
  assert.equal(repeatedAssign.json.id, assignmentId);
  assert.equal(
    (await db.select().from(accountNotifications)
      .where(inArray(accountNotifications.userId, [customerAId, agentAId]))).length,
    assignmentNotifications.length,
  );

  await db.insert(orderItems).values({
    orderId: order.id,
    slug: "tracking-test-honey",
    nameAr: "عسل اختبار",
    nameEn: "Test honey",
    imageRef: null,
    unitPriceSyp: "50000.00",
    quantity: 2,
    lineTotalSyp: "100000.00",
  });

  const agentOrderDetails = await apiRequest(
    `/delivery/orders/${order.id}`,
    "GET",
    agentAToken,
  );
  assert.equal(agentOrderDetails.status, 200);
  assert.equal(agentOrderDetails.json.orderId, order.id);
  assert.equal(agentOrderDetails.json.assignmentId, assignmentId);
  assert.equal(agentOrderDetails.json.items.length, 1);
  assert.equal(agentOrderDetails.json.items[0].nameAr, "عسل اختبار");
  assert.equal(agentOrderDetails.json.items[0].quantity, 2);
  assert.equal(agentOrderDetails.json.items[0].imageRef, null);
  assert.equal("totalSyp" in agentOrderDetails.json, false);
  assert.equal("customerId" in agentOrderDetails.json, false);
  assert.equal("email" in agentOrderDetails.json, false);
  assert.equal("unitPriceSyp" in agentOrderDetails.json.items[0], false);
  assert.equal("lineTotalSyp" in agentOrderDetails.json.items[0], false);

  const otherAgentOrderDetails = await apiRequest(
    `/delivery/orders/${order.id}`,
    "GET",
    agentBToken,
  );
  assert.equal(otherAgentOrderDetails.status, 404);
  const customerOrderDetails = await apiRequest(
    `/delivery/orders/${order.id}`,
    "GET",
    customerAToken,
  );
  assert.equal(customerOrderDetails.status, 403);

  // The authenticated agent sees their own assignment and its true creation time.
  const agentAssignments = await apiRequest(
    "/delivery/assignments",
    "GET",
    agentAToken,
  );
  assert.equal(agentAssignments.status, 200);
  const listedAssignment = (agentAssignments.json.assignments as Array<Record<string, unknown>>)
    .find((item) => item.id === assignmentId);
  assert.ok(listedAssignment);
  assert.equal(listedAssignment.orderId, order.id);
  assert.ok(Number.isFinite(Date.parse(String(listedAssignment.assignedAt))));

  // Another agent cannot see this order; non-agents cannot use the dashboard API.
  const agentBOwnAssignments = await apiRequest(
    "/delivery/assignments",
    "GET",
    agentBToken,
  );
  assert.equal(agentBOwnAssignments.status, 200);
  assert.equal(
    (agentBOwnAssignments.json.assignments as Array<Record<string, unknown>>)
      .some((item) => item.orderId === order.id),
    false,
  );
  const customerAssignments = await apiRequest(
    "/delivery/assignments",
    "GET",
    customerAToken,
  );
  assert.equal(customerAssignments.status, 403);

  // 6. Agent B cannot start tracking or publish location for Agent A's assignment
  const agentBStart = await apiRequest(
    `/delivery/assignments/${assignmentId}/tracking/start`,
    "POST",
    agentBToken,
  );
  assert.equal(agentBStart.status, 403);
  const agentBStatusUpdate = await apiRequest(
    `/delivery/assignments/${assignmentId}/status`,
    "PATCH",
    agentBToken,
    { status: "preparing" },
  );
  assert.equal(agentBStatusUpdate.status, 403);

  // 7. Agent A cannot send location before starting tracking session
  const prematureLoc = await apiRequest(
    `/delivery/assignments/${assignmentId}/location`,
    "POST",
    agentAToken,
    {
      latitude: 33.51,
      longitude: 36.27,
      accuracy: 12,
      recordedAt: new Date().toISOString(),
    },
  );
  assert.equal(prematureLoc.status, 409);

  // 8. Agent A advances exactly one stage; duplicate and skipped transitions are rejected.
  const started = await apiRequest(
    `/delivery/assignments/${assignmentId}/tracking/start`,
    "POST",
    agentAToken,
  );
  assert.equal(started.status, 200);
  assert.equal(started.json.trackingActive, true);

  const preparingNotificationEvent = waitForSocketEvent<void>(
    customerNotificationSocket,
    "notifications:changed",
  );
  const stagePreparing = await apiRequest(
    `/delivery/assignments/${assignmentId}/status`,
    "PATCH",
    agentAToken,
    { status: "preparing" },
  );
  assert.equal(stagePreparing.status, 200);
  assert.equal(stagePreparing.json.status, "preparing");
  await preparingNotificationEvent;
  const preparingNotificationRows = await db
    .select()
    .from(accountNotifications)
    .where(eq(accountNotifications.userId, customerAId));
  assert.equal(
    preparingNotificationRows.filter((item) => item.type === "delivery_preparing").length,
    1,
  );

  const duplicatePreparing = await apiRequest(
    `/delivery/assignments/${assignmentId}/status`,
    "PATCH",
    agentAToken,
    { status: "preparing" },
  );
  assert.equal(duplicatePreparing.status, 409);

  const skippedArrived = await apiRequest(
    `/delivery/assignments/${assignmentId}/status`,
    "PATCH",
    agentAToken,
    { status: "arrived" },
  );
  assert.equal(skippedArrived.status, 409);

  const [persistedPreparing] = await db
    .select({ status: deliveryAssignments.status })
    .from(deliveryAssignments)
    .where(eq(deliveryAssignments.id, assignmentId));
  assert.equal(persistedPreparing.status, "preparing");

  const stageOut = await apiRequest(
    `/delivery/assignments/${assignmentId}/status`,
    "PATCH",
    agentAToken,
    { status: "out_for_delivery" },
  );
  assert.equal(stageOut.status, 200);
  assert.equal(stageOut.json.status, "out_for_delivery");

  // 9. Malformed coordinates rejected
  const badCoords = await apiRequest(
    `/delivery/assignments/${assignmentId}/location`,
    "POST",
    agentAToken,
    {
      latitude: 199.5,
      longitude: 36.27,
      accuracy: 5,
      recordedAt: new Date().toISOString(),
    },
  );
  assert.equal(badCoords.status, 400);

  // 10. Customer B cannot subscribe to Customer A's order room via Socket.IO
  const custBSocket = connectSocket(customerBToken);
  await waitForSocketEvent(custBSocket, "connect");
  const custBAck = await new Promise<Record<string, unknown>>((resolve) => {
    custBSocket.emit("tracking:subscribe", { orderId: order.id }, resolve);
  });
  assert.equal(custBAck.ok, false);
  assert.equal(custBAck.code, "ORDER_NOT_FOUND");

  // 11. Customer A subscribes via Socket.IO and receives live location published by Agent A
  const custASocket = connectSocket(customerAToken);
  await waitForSocketEvent(custASocket, "connect");
  const custAAck = await new Promise<Record<string, unknown>>((resolve) => {
    custASocket.emit("tracking:subscribe", { orderId: order.id }, resolve);
  });
  assert.equal(custAAck.ok, true);

  const liveEventPromise = waitForSocketEvent(custASocket, "tracking:location");
  const agentASocket = connectSocket(agentAToken);
  await waitForSocketEvent(agentASocket, "connect");

  const publishAck = await new Promise<Record<string, unknown>>((resolve) => {
    agentASocket.emit(
      "delivery:location",
      {
        deliveryAssignmentId: assignmentId,
        latitude: 33.5125,
        longitude: 36.2751,
        accuracy: 8.5,
        recordedAt: new Date().toISOString(),
      },
      resolve,
    );
  });
  assert.equal(publishAck.ok, true);

  const receivedEvent = await liveEventPromise;
  assert.equal(receivedEvent.orderId, order.id);
  assert.equal(receivedEvent.location.latitude, 33.5125);
  assert.equal(receivedEvent.location.longitude, 36.2751);
  assert.equal(receivedEvent.location.isStale, false);

  // 12. Agent B cannot publish via Socket.IO for Agent A's assignment
  const agentBSocket = connectSocket(agentBToken);
  await waitForSocketEvent(agentBSocket, "connect");
  const agentBAck = await new Promise<Record<string, unknown>>((resolve) => {
    agentBSocket.emit(
      "delivery:location",
      {
        deliveryAssignmentId: assignmentId,
        latitude: 33.5,
        longitude: 36.2,
        recordedAt: new Date().toISOString(),
      },
      resolve,
    );
  });
  assert.equal(agentBAck.ok, false);
  assert.equal(agentBAck.code, "FORBIDDEN");

  // 13. Stale location detection (> 2 minutes old)
  const staleTime = new Date(Date.now() - 5 * 60 * 1000);
  await db
    .update(deliveryLocations)
    .set({ recordedAt: staleTime })
    .where(eq(deliveryLocations.deliveryAssignmentId, assignmentId));

  const staleSnap = await apiRequest(
    `/orders/${order.id}/tracking`,
    "GET",
    customerAToken,
  );
  assert.equal(staleSnap.status, 200);
  assert.equal(staleSnap.json.latestLocation.isStale, true);

  // 14. Advance through arrival, then record delivery and verify PostgreSQL state.
  const stageArrived = await apiRequest(
    `/delivery/assignments/${assignmentId}/status`,
    "PATCH",
    agentAToken,
    { status: "arrived" },
  );
  assert.equal(stageArrived.status, 200);
  assert.equal(stageArrived.json.status, "arrived");

  const delivered = await apiRequest(
    `/delivery/assignments/${assignmentId}/status`,
    "PATCH",
    agentAToken,
    { status: "delivered" },
  );
  assert.equal(delivered.status, 200);
  assert.equal(delivered.json.status, "delivered");
  assert.equal(delivered.json.trackingActive, false);

  const duplicateDelivered = await apiRequest(
    `/delivery/assignments/${assignmentId}/status`,
    "PATCH",
    agentAToken,
    { status: "delivered" },
  );
  assert.equal(duplicateDelivered.status, 409);

  const [persistedAssignment] = await db
    .select({ status: deliveryAssignments.status, trackingActive: deliveryAssignments.trackingActive })
    .from(deliveryAssignments)
    .where(eq(deliveryAssignments.id, assignmentId));
  assert.equal(persistedAssignment.status, "delivered");
  assert.equal(persistedAssignment.trackingActive, false);
  const finalDeliveryNotifications = await db
    .select()
    .from(accountNotifications)
    .where(eq(accountNotifications.userId, customerAId));
  assert.equal(
    finalDeliveryNotifications.filter((item) => item.type === "delivery_delivered").length,
    1,
  );
  assert.equal(
    finalDeliveryNotifications.filter((item) => item.type === "delivery_arrived").length,
    1,
  );

  const [persistedOrder] = await db
    .select({ status: orders.status })
    .from(orders)
    .where(eq(orders.id, order.id));
  assert.equal(persistedOrder.status, "fulfilled");

  const refreshedAssignments = await apiRequest(
    "/delivery/assignments",
    "GET",
    agentAToken,
  );
  assert.equal(refreshedAssignments.status, 200);
  const refreshedAssignment = (
    refreshedAssignments.json.assignments as Array<Record<string, unknown>>
  ).find((item) => item.id === assignmentId);
  assert.ok(refreshedAssignment);
  assert.equal(refreshedAssignment.status, "delivered");
  assert.equal(refreshedAssignment.orderStatus, "fulfilled");

  const postDeliveryLoc = await apiRequest(
    `/delivery/assignments/${assignmentId}/location`,
    "POST",
    agentAToken,
    {
      latitude: 33.5138,
      longitude: 36.2765,
      recordedAt: new Date().toISOString(),
    },
  );
  assert.equal(postDeliveryLoc.status, 409);

  // Verify single latest-location record retention (not an unbounded stream)
  const storedLocations = await db
    .select()
    .from(deliveryLocations)
    .where(eq(deliveryLocations.deliveryAssignmentId, assignmentId));
  assert.equal(storedLocations.length, 1);
  assert.equal(storedLocations[0].deliveryAgentId, agentAId);

  // 15. Cancelling an assigned order cancels its assignment and stops tracking
  const order2 = await createTestOrder(customerAId);
  const assigned2 = await apiRequest(
    `/admin/orders/${order2.id}/assign-delivery`,
    "POST",
    adminToken,
    { deliveryAgentId: agentAId },
  );
  assert.equal(assigned2.status, 200);
  const assignment2Id = assigned2.json.id as string;

  await apiRequest(
    `/delivery/assignments/${assignment2Id}/tracking/start`,
    "POST",
    agentAToken,
  );

  const cancelled = await apiRequest(
    `/orders/${order2.id}/cancel`,
    "POST",
    customerAToken,
  );
  assert.equal(cancelled.status, 200);

  const [assignment2Row] = await db
    .select()
    .from(deliveryAssignments)
    .where(eq(deliveryAssignments.id, assignment2Id));
  assert.equal(assignment2Row.status, "cancelled");
  assert.equal(assignment2Row.trackingActive, false);

  const postCancelLoc = await apiRequest(
    `/delivery/assignments/${assignment2Id}/location`,
    "POST",
    agentAToken,
    {
      latitude: 33.51,
      longitude: 36.27,
      recordedAt: new Date().toISOString(),
    },
  );
  assert.equal(postCancelLoc.status, 409);
});
