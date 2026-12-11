import { and, asc, desc, eq } from "drizzle-orm";
import {
  db,
  deliveryAssignments,
  deliveryLocations,
  orders,
  orderItems,
  users,
} from "@workspace/db";
import type {
  DeliveryAgentAssignmentItem,
  DeliveryAgentOrderDetails,
  DeliveryLocationSnapshot,
  OrderTrackingSnapshot,
} from "@workspace/api-zod";

export const STALE_LOCATION_MS = 120_000;
const MAX_FUTURE_SKEW_MS = 60_000;
const MAX_PAST_AGE_MS = 24 * 60 * 60 * 1000;

const CITY_LABELS: Record<string, { ar: string; en: string }> = {
  damascus: { ar: "دمشق", en: "Damascus" },
  aleppo: { ar: "حلب", en: "Aleppo" },
  idlib: { ar: "إدلب", en: "Idlib" },
  daraa: { ar: "درعا", en: "Daraa" },
  homs: { ar: "حمص", en: "Homs" },
  hama: { ar: "حماة", en: "Hama" },
  latakia: { ar: "اللاذقية", en: "Latakia" },
  tartus: { ar: "طرطوس", en: "Tartus" },
  deir_ez_zor: { ar: "دير الزور", en: "Deir ez-Zor" },
  raqqa: { ar: "الرقة", en: "Raqqa" },
  hasakah: { ar: "الحسكة", en: "Al-Hasakah" },
  quneitra: { ar: "القنيطرة", en: "Quneitra" },
  as_suwayda: { ar: "السويداء", en: "As-Suwayda" },
  rif_dimashq: { ar: "ريف دمشق", en: "Rif Dimashq" },
};

function cityLabel(code: string) {
  return CITY_LABELS[code] ?? { ar: code, en: code };
}

export class TrackingActionError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
    message: string,
    readonly field: string | null = null,
  ) {
    super(message);
    this.name = "TrackingActionError";
  }
}

export function computeIsStale(recordedAt: Date, now = new Date()): boolean {
  return now.getTime() - recordedAt.getTime() > STALE_LOCATION_MS;
}

function serializeLocation(
  row: typeof deliveryLocations.$inferSelect,
  now = new Date(),
): DeliveryLocationSnapshot {
  return {
    deliveryAssignmentId: row.deliveryAssignmentId,
    latitude: row.latitude,
    longitude: row.longitude,
    accuracy: row.accuracy ?? null,
    recordedAt: row.recordedAt,
    isStale: computeIsStale(row.recordedAt, now),
  };
}

function serializeDestination(
  lat: number | null,
  lng: number | null,
): { latitude: number; longitude: number } | null {
  if (typeof lat === "number" && typeof lng === "number") {
    return { latitude: lat, longitude: lng };
  }
  return null;
}

async function requireActiveRole(
  userId: string,
  expectedRole: "delivery_agent" | "admin",
) {
  const [user] = await db
    .select({
      id: users.id,
      fullName: users.fullName,
      phone: users.phone,
      accountType: users.accountType,
      status: users.status,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (!user) {
    throw new TrackingActionError("UNAUTHENTICATED", 401, "Sign in to continue.");
  }
  if (user.accountType !== expectedRole || user.status !== "active") {
    throw new TrackingActionError(
      "FORBIDDEN",
      403,
      expectedRole === "delivery_agent"
        ? "Only active delivery agents can perform this action."
        : "Only active administrators can perform this action.",
    );
  }
  return user;
}

async function buildAgentAssignmentItem(
  assignment: typeof deliveryAssignments.$inferSelect,
): Promise<DeliveryAgentAssignmentItem> {
  const [order] = await db
    .select({
      id: orders.id,
      reference: orders.reference,
      status: orders.status,
      recipientName: orders.recipientName,
      recipientPhone: orders.recipientPhone,
      cityCode: orders.cityCode,
      area: orders.area,
      street: orders.street,
    })
    .from(orders)
    .where(eq(orders.id, assignment.orderId))
    .limit(1);

  if (!order) {
    throw new TrackingActionError("ORDER_NOT_FOUND", 404, "Order not found.");
  }

  const [location] = await db
    .select()
    .from(deliveryLocations)
    .where(eq(deliveryLocations.deliveryAssignmentId, assignment.id))
    .limit(1);

  const city = cityLabel(order.cityCode);
  return {
    id: assignment.id,
    assignedAt: assignment.createdAt,
    orderId: order.id,
    orderReference: order.reference,
    orderStatus: order.status,
    status: assignment.status,
    trackingActive: assignment.trackingActive,
    trackingStartedAt: assignment.trackingStartedAt ?? null,
    trackingEndedAt: assignment.trackingEndedAt ?? null,
    recipientName: order.recipientName,
    recipientPhone: order.recipientPhone,
    cityAr: city.ar,
    cityEn: city.en,
    area: order.area,
    street: order.street,
    destination: serializeDestination(
      assignment.destinationLatitude,
      assignment.destinationLongitude,
    ),
    latestLocation: location ? serializeLocation(location) : null,
    updatedAt: assignment.updatedAt,
  };
}

export async function getOrderTrackingSnapshot(
  customerId: string,
  orderId: string,
): Promise<OrderTrackingSnapshot> {
  const [order] = await db
    .select()
    .from(orders)
    .where(and(eq(orders.id, orderId), eq(orders.userId, customerId)))
    .limit(1);

  if (!order) {
    throw new TrackingActionError("ORDER_NOT_FOUND", 404, "Order not found.");
  }

  const [assignment] = await db
    .select()
    .from(deliveryAssignments)
    .where(eq(deliveryAssignments.orderId, order.id))
    .limit(1);

  const now = new Date();
  let assignmentPayload: OrderTrackingSnapshot["assignment"] = null;
  let latestLocation: DeliveryLocationSnapshot | null = null;

  if (assignment) {
    const [agent] = await db
      .select({
        fullName: users.fullName,
        phone: users.phone,
      })
      .from(users)
      .where(eq(users.id, assignment.deliveryAgentId))
      .limit(1);

    const isActiveAssignment =
      order.status !== "cancelled" &&
      assignment.status !== "cancelled" &&
      assignment.status !== "delivered";

    assignmentPayload = {
      id: assignment.id,
      status: assignment.status,
      trackingActive: isActiveAssignment && assignment.trackingActive,
      trackingStartedAt: assignment.trackingStartedAt ?? null,
      trackingEndedAt: assignment.trackingEndedAt ?? null,
      agentName: agent?.fullName ?? "",
      agentPhone: isActiveAssignment ? (agent?.phone ?? null) : null,
      destination: serializeDestination(
        assignment.destinationLatitude,
        assignment.destinationLongitude,
      ),
      updatedAt: assignment.updatedAt,
    };

    if (isActiveAssignment || assignment.status === "delivered") {
      const [location] = await db
        .select()
        .from(deliveryLocations)
        .where(eq(deliveryLocations.deliveryAssignmentId, assignment.id))
        .limit(1);
      if (location) {
        latestLocation = serializeLocation(location, now);
      }
    }
  }

  return {
    orderId: order.id,
    orderReference: order.reference,
    orderStatus: order.status,
    paymentStatus: order.paymentStatus,
    deliveryMethodNameAr: order.deliveryMethodNameAr,
    deliveryMethodNameEn: order.deliveryMethodNameEn,
    deliveryEstimatedMinDays: order.deliveryEstimatedMinDays ?? null,
    deliveryEstimatedMaxDays: order.deliveryEstimatedMaxDays ?? null,
    assignment: assignmentPayload,
    latestLocation,
    realtimeChannel: `order:${order.id}`,
    etaAvailable: false,
    etaMinutes: null,
    serverTime: now,
  };
}

export async function listDeliveryAgentAssignments(
  agentId: string,
): Promise<DeliveryAgentAssignmentItem[]> {
  await requireActiveRole(agentId, "delivery_agent");

  const rows = await db
    .select()
    .from(deliveryAssignments)
    .where(eq(deliveryAssignments.deliveryAgentId, agentId))
    .orderBy(desc(deliveryAssignments.updatedAt));

  return Promise.all(rows.map((row) => buildAgentAssignmentItem(row)));
}

export async function getDeliveryAgentOrderDetails(
  agentId: string,
  orderId: string,
): Promise<DeliveryAgentOrderDetails> {
  await requireActiveRole(agentId, "delivery_agent");

  const [assignment] = await db
    .select()
    .from(deliveryAssignments)
    .where(
      and(
        eq(deliveryAssignments.orderId, orderId),
        eq(deliveryAssignments.deliveryAgentId, agentId),
      ),
    )
    .limit(1);

  if (!assignment) {
    throw new TrackingActionError(
      "ASSIGNMENT_NOT_FOUND",
      404,
      "Order is not assigned to this delivery agent.",
    );
  }

  const [order] = await db
    .select({
      id: orders.id,
      reference: orders.reference,
      status: orders.status,
      recipientName: orders.recipientName,
      recipientPhone: orders.recipientPhone,
      cityCode: orders.cityCode,
      area: orders.area,
      street: orders.street,
      buildingApartment: orders.buildingApartment,
      addressDetails: orders.addressDetails,
      deliveryInstructions: orders.deliveryInstructions,
    })
    .from(orders)
    .where(eq(orders.id, assignment.orderId))
    .limit(1);

  if (!order) {
    throw new TrackingActionError("ORDER_NOT_FOUND", 404, "Order not found.");
  }

  const [items, location] = await Promise.all([
    db
      .select({
        nameAr: orderItems.nameAr,
        nameEn: orderItems.nameEn,
        quantity: orderItems.quantity,
        imageRef: orderItems.imageRef,
      })
      .from(orderItems)
      .where(eq(orderItems.orderId, order.id))
      .orderBy(asc(orderItems.createdAt)),
    db
      .select()
      .from(deliveryLocations)
      .where(eq(deliveryLocations.deliveryAssignmentId, assignment.id))
      .limit(1)
      .then((rows) => rows[0]),
  ]);

  const city = cityLabel(order.cityCode);
  return {
    orderId: order.id,
    assignmentId: assignment.id,
    orderReference: order.reference,
    orderStatus: order.status,
    assignedAt: assignment.createdAt,
    status: assignment.status,
    trackingActive: assignment.trackingActive,
    trackingStartedAt: assignment.trackingStartedAt ?? null,
    trackingEndedAt: assignment.trackingEndedAt ?? null,
    destination: serializeDestination(
      assignment.destinationLatitude,
      assignment.destinationLongitude,
    ),
    latestLocation: location ? serializeLocation(location) : null,
    recipientName: order.recipientName,
    recipientPhone: order.recipientPhone,
    cityAr: city.ar,
    cityEn: city.en,
    area: order.area,
    street: order.street,
    buildingApartment: order.buildingApartment ?? null,
    addressDetails: order.addressDetails ?? null,
    deliveryInstructions: order.deliveryInstructions ?? null,
    items,
  };
}

export async function assignOrderDelivery(
  adminId: string,
  orderId: string,
  input: {
    deliveryAgentId: string;
    destinationLatitude?: number | null;
    destinationLongitude?: number | null;
  },
): Promise<DeliveryAgentAssignmentItem> {
  await requireActiveRole(adminId, "admin");

  const hasLat = typeof input.destinationLatitude === "number";
  const hasLng = typeof input.destinationLongitude === "number";
  if (hasLat !== hasLng) {
    throw new TrackingActionError(
      "VALIDATION_ERROR",
      400,
      "Both destinationLatitude and destinationLongitude must be provided together.",
      "destinationLatitude",
    );
  }

  const [order] = await db
    .select()
    .from(orders)
    .where(eq(orders.id, orderId))
    .limit(1);
  if (!order) {
    throw new TrackingActionError("ORDER_NOT_FOUND", 404, "Order not found.");
  }
  if (order.status === "cancelled" || order.status === "fulfilled") {
    throw new TrackingActionError(
      "ORDER_NOT_ASSIGNABLE",
      409,
      "Cancelled or fulfilled orders cannot be assigned for delivery.",
    );
  }

  const [agent] = await db
    .select({
      id: users.id,
      accountType: users.accountType,
      status: users.status,
    })
    .from(users)
    .where(eq(users.id, input.deliveryAgentId))
    .limit(1);

  if (!agent || agent.accountType !== "delivery_agent" || agent.status !== "active") {
    throw new TrackingActionError(
      "DELIVERY_AGENT_NOT_FOUND",
      404,
      "Active delivery agent not found.",
      "deliveryAgentId",
    );
  }

  const [assignment] = await db
    .insert(deliveryAssignments)
    .values({
      orderId: order.id,
      deliveryAgentId: agent.id,
      assignedBy: adminId,
      status: "assigned",
      trackingActive: false,
      destinationLatitude: hasLat ? input.destinationLatitude! : null,
      destinationLongitude: hasLng ? input.destinationLongitude! : null,
    })
    .onConflictDoUpdate({
      target: deliveryAssignments.orderId,
      set: {
        deliveryAgentId: agent.id,
        assignedBy: adminId,
        status: "assigned",
        trackingActive: false,
        trackingStartedAt: null,
        trackingEndedAt: null,
        destinationLatitude: hasLat ? input.destinationLatitude! : null,
        destinationLongitude: hasLng ? input.destinationLongitude! : null,
        updatedAt: new Date(),
      },
    })
    .returning();

  return buildAgentAssignmentItem(assignment);
}

export async function startDeliveryTracking(
  agentId: string,
  assignmentId: string,
): Promise<{ orderId: string; assignment: DeliveryAgentAssignmentItem }> {
  await requireActiveRole(agentId, "delivery_agent");

  const [assignment] = await db
    .select()
    .from(deliveryAssignments)
    .where(eq(deliveryAssignments.id, assignmentId))
    .limit(1);

  if (!assignment) {
    throw new TrackingActionError("ASSIGNMENT_NOT_FOUND", 404, "Delivery assignment not found.");
  }
  if (assignment.deliveryAgentId !== agentId) {
    throw new TrackingActionError(
      "FORBIDDEN",
      403,
      "You are not assigned to this delivery.",
    );
  }

  const [order] = await db
    .select({ id: orders.id, status: orders.status })
    .from(orders)
    .where(eq(orders.id, assignment.orderId))
    .limit(1);

  if (
    !order ||
    order.status === "cancelled" ||
    order.status === "fulfilled" ||
    assignment.status === "cancelled" ||
    assignment.status === "delivered"
  ) {
    throw new TrackingActionError(
      "DELIVERY_NOT_ACTIVE",
      409,
      "Location sharing can only be started for an active delivery.",
    );
  }

  const now = new Date();
  const [updated] = await db
    .update(deliveryAssignments)
    .set({
      trackingActive: true,
      trackingStartedAt: assignment.trackingStartedAt ?? now,
      trackingEndedAt: null,
      updatedAt: now,
    })
    .where(eq(deliveryAssignments.id, assignment.id))
    .returning();

  return {
    orderId: order.id,
    assignment: await buildAgentAssignmentItem(updated),
  };
}

export async function recordDeliveryLocation(
  agentId: string,
  assignmentId: string,
  input: {
    latitude: number;
    longitude: number;
    accuracy?: number | null;
    recordedAt: string | Date;
  },
): Promise<{ orderId: string; location: DeliveryLocationSnapshot }> {
  await requireActiveRole(agentId, "delivery_agent");

  if (
    !Number.isFinite(input.latitude) ||
    input.latitude < -90 ||
    input.latitude > 90
  ) {
    throw new TrackingActionError(
      "VALIDATION_ERROR",
      400,
      "Latitude must be between -90 and 90.",
      "latitude",
    );
  }
  if (
    !Number.isFinite(input.longitude) ||
    input.longitude < -180 ||
    input.longitude > 180
  ) {
    throw new TrackingActionError(
      "VALIDATION_ERROR",
      400,
      "Longitude must be between -180 and 180.",
      "longitude",
    );
  }
  if (
    input.accuracy !== undefined &&
    input.accuracy !== null &&
    (!Number.isFinite(input.accuracy) || input.accuracy < 0)
  ) {
    throw new TrackingActionError(
      "VALIDATION_ERROR",
      400,
      "Accuracy must be a non-negative number.",
      "accuracy",
    );
  }

  const recordedAt = new Date(input.recordedAt);
  const now = new Date();
  if (!Number.isFinite(recordedAt.getTime())) {
    throw new TrackingActionError(
      "VALIDATION_ERROR",
      400,
      "recordedAt must be a valid ISO-8601 timestamp.",
      "recordedAt",
    );
  }
  if (recordedAt.getTime() > now.getTime() + MAX_FUTURE_SKEW_MS) {
    throw new TrackingActionError(
      "VALIDATION_ERROR",
      400,
      "recordedAt cannot be in the future.",
      "recordedAt",
    );
  }
  if (now.getTime() - recordedAt.getTime() > MAX_PAST_AGE_MS) {
    throw new TrackingActionError(
      "VALIDATION_ERROR",
      400,
      "recordedAt is too old to be accepted.",
      "recordedAt",
    );
  }

  const [assignment] = await db
    .select()
    .from(deliveryAssignments)
    .where(eq(deliveryAssignments.id, assignmentId))
    .limit(1);

  if (!assignment) {
    throw new TrackingActionError("ASSIGNMENT_NOT_FOUND", 404, "Delivery assignment not found.");
  }
  if (assignment.deliveryAgentId !== agentId) {
    throw new TrackingActionError(
      "FORBIDDEN",
      403,
      "You are not assigned to this delivery.",
    );
  }

  const [order] = await db
    .select({ id: orders.id, status: orders.status })
    .from(orders)
    .where(eq(orders.id, assignment.orderId))
    .limit(1);

  if (
    !order ||
    order.status === "cancelled" ||
    order.status === "fulfilled" ||
    assignment.status === "cancelled" ||
    assignment.status === "delivered"
  ) {
    throw new TrackingActionError(
      "DELIVERY_NOT_ACTIVE",
      409,
      "Location updates cannot be recorded after delivery completion or cancellation.",
    );
  }

  if (!assignment.trackingActive) {
    throw new TrackingActionError(
      "TRACKING_NOT_ACTIVE",
      409,
      "Start the tracking session before sending location updates.",
    );
  }

  // Upsert a single latest-location record per assignment to avoid unbounded GPS storage.
  const [saved] = await db
    .insert(deliveryLocations)
    .values({
      deliveryAssignmentId: assignment.id,
      deliveryAgentId: agentId,
      latitude: input.latitude,
      longitude: input.longitude,
      accuracy: input.accuracy ?? null,
      recordedAt,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: deliveryLocations.deliveryAssignmentId,
      set: {
        deliveryAgentId: agentId,
        latitude: input.latitude,
        longitude: input.longitude,
        accuracy: input.accuracy ?? null,
        recordedAt,
        updatedAt: now,
      },
    })
    .returning();

  return {
    orderId: order.id,
    location: serializeLocation(saved, now),
  };
}

export async function endDeliveryTracking(
  agentId: string,
  assignmentId: string,
): Promise<{ orderId: string; assignment: DeliveryAgentAssignmentItem }> {
  await requireActiveRole(agentId, "delivery_agent");

  const [assignment] = await db
    .select()
    .from(deliveryAssignments)
    .where(eq(deliveryAssignments.id, assignmentId))
    .limit(1);

  if (!assignment) {
    throw new TrackingActionError("ASSIGNMENT_NOT_FOUND", 404, "Delivery assignment not found.");
  }
  if (assignment.deliveryAgentId !== agentId) {
    throw new TrackingActionError(
      "FORBIDDEN",
      403,
      "You are not assigned to this delivery.",
    );
  }

  const now = new Date();
  const [updated] = await db
    .update(deliveryAssignments)
    .set({
      trackingActive: false,
      trackingEndedAt: now,
      updatedAt: now,
    })
    .where(eq(deliveryAssignments.id, assignment.id))
    .returning();

  return {
    orderId: updated.orderId,
    assignment: await buildAgentAssignmentItem(updated),
  };
}

const ALLOWED_STAGE_ORDER: Record<string, number> = {
  assigned: 0,
  preparing: 1,
  out_for_delivery: 2,
  arrived: 3,
  delivered: 4,
};

export async function updateDeliveryAssignmentStatus(
  agentId: string,
  assignmentId: string,
  nextStatus: "preparing" | "out_for_delivery" | "arrived" | "delivered",
): Promise<{ orderId: string; assignment: DeliveryAgentAssignmentItem }> {
  await requireActiveRole(agentId, "delivery_agent");

  const updated = await db.transaction(async (tx) => {
    const [assignment] = await tx
      .select()
      .from(deliveryAssignments)
      .where(eq(deliveryAssignments.id, assignmentId))
      .for("update");

    if (!assignment) {
      throw new TrackingActionError("ASSIGNMENT_NOT_FOUND", 404, "Delivery assignment not found.");
    }
    if (assignment.deliveryAgentId !== agentId) {
      throw new TrackingActionError(
        "FORBIDDEN",
        403,
        "You are not assigned to this delivery.",
      );
    }

    const [order] = await tx
      .select({ id: orders.id, status: orders.status })
      .from(orders)
      .where(eq(orders.id, assignment.orderId))
      .for("update");

    if (!order || order.status === "cancelled" || assignment.status === "cancelled") {
      throw new TrackingActionError(
        "ORDER_CANCELLED",
        409,
        "Cancelled orders cannot change delivery status.",
      );
    }
    if (assignment.status === "delivered" || order.status === "fulfilled") {
      throw new TrackingActionError(
        "DELIVERY_ALREADY_COMPLETED",
        409,
        "Delivered orders cannot change delivery status.",
      );
    }

    const currentRank = ALLOWED_STAGE_ORDER[assignment.status] ?? 0;
    const nextRank = ALLOWED_STAGE_ORDER[nextStatus] ?? 0;
    if (nextRank !== currentRank + 1) {
      throw new TrackingActionError(
        "INVALID_STATUS_TRANSITION",
        409,
        "Delivery stage must advance by exactly one step.",
      );
    }

    const now = new Date();
    const isCompleted = nextStatus === "delivered";

    const [saved] = await tx
      .update(deliveryAssignments)
      .set({
        status: nextStatus,
        trackingActive: isCompleted ? false : assignment.trackingActive,
        trackingEndedAt: isCompleted ? now : assignment.trackingEndedAt,
        updatedAt: now,
      })
      .where(eq(deliveryAssignments.id, assignment.id))
      .returning();

    if (isCompleted) {
      await tx
        .update(orders)
        .set({
          status: "fulfilled",
          updatedAt: now,
        })
        .where(eq(orders.id, order.id));
    }

    return saved;
  });

  return {
    orderId: updated.orderId,
    assignment: await buildAgentAssignmentItem(updated),
  };
}

export async function stopTrackingForCancelledOrder(orderId: string): Promise<void> {
  const now = new Date();
  await db
    .update(deliveryAssignments)
    .set({
      status: "cancelled",
      trackingActive: false,
      trackingEndedAt: now,
      updatedAt: now,
    })
    .where(eq(deliveryAssignments.orderId, orderId));
}
