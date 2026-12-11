import type { Server as HttpServer } from "node:http";
import { Server as SocketIOServer, type Socket } from "socket.io";
import {
  GetOrderTrackingParams,
  UpdateDeliveryLocationBody,
  UpdateDeliveryLocationParams,
  type DeliveryLocationSnapshot,
} from "@workspace/api-zod";
import { authenticateSession } from "../services/auth-service";
import {
  getOrderTrackingSnapshot,
  recordDeliveryLocation,
  TrackingActionError,
} from "../services/tracking-service";
import { logger } from "./logger";
import {
  notificationUserRoom,
  setNotificationSocketServer,
} from "./notification-realtime";

type SocketAuth = {
  sessionId: string;
  userId: string;
};

let activeIo: SocketIOServer | null = null;

function orderRoom(orderId: string): string {
  return `order:${orderId}`;
}

function toWireLocation(location: DeliveryLocationSnapshot) {
  return {
    deliveryAssignmentId: location.deliveryAssignmentId,
    latitude: location.latitude,
    longitude: location.longitude,
    accuracy: location.accuracy,
    recordedAt:
      location.recordedAt instanceof Date
        ? location.recordedAt.toISOString()
        : String(location.recordedAt),
    isStale: location.isStale,
  };
}

function extractToken(socket: Socket): string | null {
  const fromAuth =
    typeof socket.handshake.auth?.token === "string"
      ? socket.handshake.auth.token.trim()
      : "";
  if (fromAuth && /^[A-Za-z0-9_-]{32,}$/i.test(fromAuth)) {
    return fromAuth;
  }
  const header =
    typeof socket.handshake.headers.authorization === "string"
      ? socket.handshake.headers.authorization
      : "";
  const match = /^Bearer\s+([A-Za-z0-9_-]{32,})$/i.exec(header);
  return match?.[1] ?? null;
}

export function attachTrackingSocketServer(httpServer: HttpServer): SocketIOServer {
  const io = new SocketIOServer(httpServer, {
    path: "/api/socket.io",
    cors: {
      origin: true,
      credentials: true,
    },
    transports: ["websocket", "polling"],
  });

  io.use(async (socket, next) => {
    const token = extractToken(socket);
    if (!token) {
      next(new Error("UNAUTHENTICATED"));
      return;
    }
    try {
      const auth = await authenticateSession(token);
      socket.data.auth = auth;
      next();
    } catch {
      next(new Error("UNAUTHENTICATED"));
    }
  });

  io.on("connection", (socket) => {
    const auth = socket.data.auth as SocketAuth;
    void socket.join(notificationUserRoom(auth.userId));

    socket.on(
      "tracking:subscribe",
      async (
        payload: { orderId?: unknown } | undefined,
        ack?: (res: Record<string, unknown>) => void,
      ) => {
        const parsedId = GetOrderTrackingParams.safeParse({
          orderId: payload?.orderId,
        });
        if (!parsedId.success) {
          ack?.({ ok: false, code: "VALIDATION_ERROR", message: "Invalid order ID." });
          return;
        }
        try {
          const snapshot = await getOrderTrackingSnapshot(
            auth.userId,
            parsedId.data.orderId,
          );
          await socket.join(orderRoom(parsedId.data.orderId));
          socket.emit("tracking:snapshot", snapshot);
          ack?.({ ok: true, snapshot });
        } catch (error) {
          if (error instanceof TrackingActionError) {
            ack?.({ ok: false, code: error.code, message: error.message });
            return;
          }
          logger.error({ err: error }, "Failed to subscribe socket to order tracking");
          ack?.({ ok: false, code: "INTERNAL_ERROR", message: "Could not subscribe to order." });
        }
      },
    );

    socket.on("tracking:unsubscribe", async (payload: { orderId?: unknown } | undefined) => {
      const parsedId = GetOrderTrackingParams.safeParse({
        orderId: payload?.orderId,
      });
      if (parsedId.success) {
        await socket.leave(orderRoom(parsedId.data.orderId));
      }
    });

    socket.on(
      "delivery:location",
      async (
        payload: Record<string, unknown> | undefined,
        ack?: (res: Record<string, unknown>) => void,
      ) => {
        const parsedParams = UpdateDeliveryLocationParams.safeParse({
          assignmentId: payload?.deliveryAssignmentId,
        });
        const parsedBody = UpdateDeliveryLocationBody.safeParse({
          latitude: payload?.latitude,
          longitude: payload?.longitude,
          accuracy: payload?.accuracy,
          recordedAt: payload?.recordedAt,
        });
        if (!parsedParams.success || !parsedBody.success) {
          ack?.({
            ok: false,
            code: "VALIDATION_ERROR",
            message: "Invalid location payload.",
          });
          return;
        }
        try {
          const { orderId, location } = await recordDeliveryLocation(
            auth.userId,
            parsedParams.data.assignmentId,
            parsedBody.data,
          );
          const wire = toWireLocation(location);
          broadcastOrderLocationUpdate(orderId, location);
          ack?.({ ok: true, location: wire });
        } catch (error) {
          if (error instanceof TrackingActionError) {
            ack?.({ ok: false, code: error.code, message: error.message });
            return;
          }
          logger.error({ err: error }, "Failed to record socket delivery location");
          ack?.({ ok: false, code: "INTERNAL_ERROR", message: "Could not record location." });
        }
      },
    );
  });

  activeIo = io;
  setNotificationSocketServer(io);
  return io;
}

export function broadcastOrderLocationUpdate(
  orderId: string,
  location: DeliveryLocationSnapshot,
): void {
  activeIo?.to(orderRoom(orderId)).emit("tracking:location", {
    orderId,
    location: toWireLocation(location),
  });
}

export function broadcastOrderStatusUpdate(
  orderId: string,
  update: {
    orderStatus?: string;
    assignmentStatus?: string;
    trackingActive: boolean;
    updatedAt: Date | string;
  },
): void {
  activeIo?.to(orderRoom(orderId)).emit("tracking:status", {
    orderId,
    ...update,
    updatedAt:
      update.updatedAt instanceof Date
        ? update.updatedAt.toISOString()
        : update.updatedAt,
  });
}
