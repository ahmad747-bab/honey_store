import { Router, type IRouter, type Response } from "express";
import {
  AssignOrderDeliveryBody,
  AssignOrderDeliveryParams,
  AssignOrderDeliveryResponse,
  GetDeliveryAgentOrderDetailsParams,
  GetDeliveryAgentOrderDetailsResponse,
  EndDeliveryTrackingParams,
  EndDeliveryTrackingResponse,
  GetDeliveryHistoryQueryParams,
  GetDeliveryHistoryResponse,
  GetOrderTrackingParams,
  GetOrderTrackingResponse,
  ListDeliveryAssignmentsResponse,
  StartDeliveryTrackingParams,
  StartDeliveryTrackingResponse,
  UpdateDeliveryAssignmentStatusBody,
  UpdateDeliveryAssignmentStatusParams,
  UpdateDeliveryAssignmentStatusResponse,
  UpdateDeliveryLocationBody,
  UpdateDeliveryLocationParams,
  UpdateDeliveryLocationResponse,
} from "@workspace/api-zod";
import {
  broadcastOrderLocationUpdate,
  broadcastOrderStatusUpdate,
} from "../lib/tracking-realtime";
import { authenticate, type AuthContext } from "../middlewares/authenticate";
import { validateBody, validatedBody } from "../middlewares/validate-body";
import {
  assignOrderDelivery,
  endDeliveryTracking,
  getDeliveryAgentOrderDetails,
  getOrderTrackingSnapshot,
  listDeliveryAgentHistory,
  listDeliveryAgentAssignments,
  recordDeliveryLocation,
  startDeliveryTracking,
  TrackingActionError,
  updateDeliveryAssignmentStatus,
} from "../services/tracking-service";

const router: IRouter = Router();

function authUserId(res: { locals: Record<string, unknown> }): string {
  return (res.locals.auth as AuthContext).userId;
}

function sendTrackingError(res: Response, error: unknown) {
  if (!(error instanceof TrackingActionError)) throw error;
  res.status(error.status).json({
    code: error.code,
    message: error.message,
    field: error.field,
  });
}

router.get("/orders/:orderId/tracking", authenticate, async (req, res) => {
  const parsed = GetOrderTrackingParams.safeParse(req.params);
  if (!parsed.success) {
    res.status(400).json({
      code: "VALIDATION_ERROR",
      message: parsed.error.issues[0]?.message ?? "Invalid order ID.",
      field: "orderId",
    });
    return;
  }
  try {
    const snapshot = await getOrderTrackingSnapshot(
      authUserId(res),
      parsed.data.orderId,
    );
    res.json(GetOrderTrackingResponse.parse(snapshot));
  } catch (error) {
    sendTrackingError(res, error);
  }
});

router.get("/delivery/assignments", authenticate, async (_req, res) => {
  try {
    const assignments = await listDeliveryAgentAssignments(authUserId(res));
    res.json(ListDeliveryAssignmentsResponse.parse({ assignments }));
  } catch (error) {
    sendTrackingError(res, error);
  }
});

router.get("/delivery/history", authenticate, async (req, res) => {
  const parsed = GetDeliveryHistoryQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({
      code: "VALIDATION_ERROR",
      message: parsed.error.issues[0]?.message ?? "Invalid delivery history filters.",
      field: "query",
    });
    return;
  }

  try {
    const history = await listDeliveryAgentHistory(authUserId(res), parsed.data);
    res.json(GetDeliveryHistoryResponse.parse(history));
  } catch (error) {
    sendTrackingError(res, error);
  }
});

router.get("/delivery/orders/:orderId", authenticate, async (req, res) => {
  const parsed = GetDeliveryAgentOrderDetailsParams.safeParse(req.params);
  if (!parsed.success) {
    res.status(400).json({
      code: "VALIDATION_ERROR",
      message: parsed.error.issues[0]?.message ?? "Invalid order ID.",
      field: "orderId",
    });
    return;
  }

  try {
    const details = await getDeliveryAgentOrderDetails(
      authUserId(res),
      parsed.data.orderId,
    );
    res.json(GetDeliveryAgentOrderDetailsResponse.parse(details));
  } catch (error) {
    sendTrackingError(res, error);
  }
});

router.post(
  "/delivery/assignments/:assignmentId/tracking/start",
  authenticate,
  async (req, res) => {
    const parsed = StartDeliveryTrackingParams.safeParse(req.params);
    if (!parsed.success) {
      res.status(400).json({
        code: "VALIDATION_ERROR",
        message: parsed.error.issues[0]?.message ?? "Invalid assignment ID.",
        field: "assignmentId",
      });
      return;
    }
    try {
      const { orderId, assignment } = await startDeliveryTracking(
        authUserId(res),
        parsed.data.assignmentId,
      );
      broadcastOrderStatusUpdate(orderId, {
        orderStatus: assignment.orderStatus,
        assignmentStatus: assignment.status,
        trackingActive: assignment.trackingActive,
        updatedAt: assignment.updatedAt,
      });
      res.json(StartDeliveryTrackingResponse.parse(assignment));
    } catch (error) {
      sendTrackingError(res, error);
    }
  },
);

router.post(
  "/delivery/assignments/:assignmentId/location",
  authenticate,
  validateBody(UpdateDeliveryLocationBody),
  async (req, res) => {
    const parsed = UpdateDeliveryLocationParams.safeParse(req.params);
    if (!parsed.success) {
      res.status(400).json({
        code: "VALIDATION_ERROR",
        message: parsed.error.issues[0]?.message ?? "Invalid assignment ID.",
        field: "assignmentId",
      });
      return;
    }
    try {
      const { orderId, location } = await recordDeliveryLocation(
        authUserId(res),
        parsed.data.assignmentId,
        validatedBody(res),
      );
      broadcastOrderLocationUpdate(orderId, location);
      res.json(UpdateDeliveryLocationResponse.parse(location));
    } catch (error) {
      sendTrackingError(res, error);
    }
  },
);

router.post(
  "/delivery/assignments/:assignmentId/tracking/end",
  authenticate,
  async (req, res) => {
    const parsed = EndDeliveryTrackingParams.safeParse(req.params);
    if (!parsed.success) {
      res.status(400).json({
        code: "VALIDATION_ERROR",
        message: parsed.error.issues[0]?.message ?? "Invalid assignment ID.",
        field: "assignmentId",
      });
      return;
    }
    try {
      const { orderId, assignment } = await endDeliveryTracking(
        authUserId(res),
        parsed.data.assignmentId,
      );
      broadcastOrderStatusUpdate(orderId, {
        orderStatus: assignment.orderStatus,
        assignmentStatus: assignment.status,
        trackingActive: assignment.trackingActive,
        updatedAt: assignment.updatedAt,
      });
      res.json(EndDeliveryTrackingResponse.parse(assignment));
    } catch (error) {
      sendTrackingError(res, error);
    }
  },
);

router.patch(
  "/delivery/assignments/:assignmentId/status",
  authenticate,
  validateBody(UpdateDeliveryAssignmentStatusBody),
  async (req, res) => {
    const parsed = UpdateDeliveryAssignmentStatusParams.safeParse(req.params);
    if (!parsed.success) {
      res.status(400).json({
        code: "VALIDATION_ERROR",
        message: parsed.error.issues[0]?.message ?? "Invalid assignment ID.",
        field: "assignmentId",
      });
      return;
    }
    try {
      const body = validatedBody<{
        status: "preparing" | "out_for_delivery" | "arrived" | "delivered";
      }>(res);
      const { orderId, assignment } = await updateDeliveryAssignmentStatus(
        authUserId(res),
        parsed.data.assignmentId,
        body.status,
      );
      broadcastOrderStatusUpdate(orderId, {
        orderStatus: assignment.orderStatus,
        assignmentStatus: assignment.status,
        trackingActive: assignment.trackingActive,
        updatedAt: assignment.updatedAt,
      });
      res.json(UpdateDeliveryAssignmentStatusResponse.parse(assignment));
    } catch (error) {
      sendTrackingError(res, error);
    }
  },
);

router.post(
  "/admin/orders/:orderId/assign-delivery",
  authenticate,
  validateBody(AssignOrderDeliveryBody),
  async (req, res) => {
    const parsed = AssignOrderDeliveryParams.safeParse(req.params);
    if (!parsed.success) {
      res.status(400).json({
        code: "VALIDATION_ERROR",
        message: parsed.error.issues[0]?.message ?? "Invalid order ID.",
        field: "orderId",
      });
      return;
    }
    try {
      const assignment = await assignOrderDelivery(
        authUserId(res),
        parsed.data.orderId,
        validatedBody(res),
      );
      broadcastOrderStatusUpdate(assignment.orderId, {
        orderStatus: assignment.orderStatus,
        assignmentStatus: assignment.status,
        trackingActive: assignment.trackingActive,
        updatedAt: assignment.updatedAt,
      });
      res.json(AssignOrderDeliveryResponse.parse(assignment));
    } catch (error) {
      sendTrackingError(res, error);
    }
  },
);

export default router;
