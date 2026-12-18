import { Router, type IRouter, type Response } from "express";
import {
  CancelOrderResponse,
  CancelOrderParams,
  ConfirmOrderPaymentResponse,
  CreateDeliveryAddressBody,
  CreateDeliveryAddressResponse,
  CreateOrderBody,
  CreateOrderResponse,
  DeleteDeliveryAddressParams,
  GetAdminDeliveryPricingResponse,
  GetAdminPendingPaymentsResponse,
  GetCheckoutSummaryQueryParams,
  GetCheckoutSummaryResponse,
  GetDeliveryAddressesResponse,
  GetOrderParams,
  GetOrderResponse,
  PreviewAdminDeliveryPricingBody,
  PreviewAdminDeliveryPricingResponse,
  UpdateAdminDeliveryPricingBody,
  UpdateAdminDeliveryPricingResponse,
  UpdateDeliveryAddressBody,
  UpdateDeliveryAddressParams,
  UpdateDeliveryAddressResponse,
} from "@workspace/api-zod";
import { authenticate, type AuthContext } from "../middlewares/authenticate";
import { validatedBody, validateBody } from "../middlewares/validate-body";
import { getCurrentUser } from "../services/auth-service";
import {
  cancelOrder,
  confirmOrderPayment,
  CheckoutActionError,
  createDeliveryAddress,
  createOrder,
  deleteDeliveryAddress,
  getCheckoutSummary,
  getOrder,
  getAdminPendingPayments,
  listDeliveryAddresses,
  updateDeliveryAddress,
} from "../services/checkout-service";
import {
  DeliveryPricingError,
  getAdminDeliveryPricing,
  previewAdminDeliveryPricing,
  updateAdminDeliveryPricing,
} from "../services/delivery-pricing-service";

const router: IRouter = Router();

function authUserId(res: { locals: Record<string, unknown> }): string {
  return (res.locals.auth as AuthContext).userId;
}

function sendCheckoutError(res: Response, error: unknown) {
  if (error instanceof DeliveryPricingError) {
    res.status(error.status).json({
      code: error.code,
      message: error.message,
      field: null,
    });
    return;
  }
  if (!(error instanceof CheckoutActionError)) throw error;
  res.status(error.status).json({
    code: error.code,
    message: error.message,
    field: null,
  });
}

router.get("/admin/delivery-pricing", authenticate, async (_req, res) => {
  try {
    const result = await getAdminDeliveryPricing(authUserId(res));
    res.json(GetAdminDeliveryPricingResponse.parse(result));
  } catch (error) {
    sendCheckoutError(res, error);
  }
});

router.put(
  "/admin/delivery-pricing",
  authenticate,
  validateBody(UpdateAdminDeliveryPricingBody),
  async (_req, res) => {
    try {
      const result = await updateAdminDeliveryPricing(
        authUserId(res),
        validatedBody(res),
      );
      res.json(UpdateAdminDeliveryPricingResponse.parse(result));
    } catch (error) {
      sendCheckoutError(res, error);
    }
  },
);

router.post(
  "/admin/delivery-pricing/preview",
  authenticate,
  validateBody(PreviewAdminDeliveryPricingBody),
  async (_req, res) => {
    try {
      const result = await previewAdminDeliveryPricing(
        authUserId(res),
        validatedBody(res),
      );
      res.json(PreviewAdminDeliveryPricingResponse.parse(result));
    } catch (error) {
      sendCheckoutError(res, error);
    }
  },
);

router.get("/admin/payments/pending", authenticate, async (_req, res) => {
  try {
    const result = await getAdminPendingPayments(authUserId(res));
    res.json(GetAdminPendingPaymentsResponse.parse(result));
  } catch (error) {
    sendCheckoutError(res, error);
  }
});

router.post("/admin/orders/:orderId/confirm-payment", authenticate, async (req, res) => {
  const parsed = GetOrderParams.safeParse(req.params);
  if (!parsed.success) {
    res.status(400).json({
      code: "VALIDATION_ERROR",
      message: parsed.error.issues[0]?.message ?? "Invalid order ID.",
      field: "orderId",
    });
    return;
  }
  try {
    const result = await confirmOrderPayment(
      authUserId(res),
      parsed.data.orderId,
    );
    res.json(ConfirmOrderPaymentResponse.parse(result));
  } catch (error) {
    sendCheckoutError(res, error);
  }
});

router.get("/addresses", authenticate, async (_req, res) => {
  const result = { addresses: await listDeliveryAddresses(authUserId(res)) };
  res.json(GetDeliveryAddressesResponse.parse(result));
});

router.post(
  "/addresses",
  authenticate,
  validateBody(CreateDeliveryAddressBody),
  async (_req, res) => {
    try {
      const address = await createDeliveryAddress(
        authUserId(res),
        validatedBody(res),
      );
      res.status(201).json(CreateDeliveryAddressResponse.parse(address));
    } catch (error) {
      sendCheckoutError(res, error);
    }
  },
);

router.patch(
  "/addresses/:addressId",
  authenticate,
  validateBody(UpdateDeliveryAddressBody),
  async (req, res) => {
    const parsed = UpdateDeliveryAddressParams.safeParse(req.params);
    if (!parsed.success) {
      res.status(400).json({
        code: "VALIDATION_ERROR",
        message: parsed.error.issues[0]?.message ?? "Invalid address ID.",
        field: "addressId",
      });
      return;
    }
    try {
      const address = await updateDeliveryAddress(
        authUserId(res),
        parsed.data.addressId,
        validatedBody(res),
      );
      res.json(UpdateDeliveryAddressResponse.parse(address));
    } catch (error) {
      sendCheckoutError(res, error);
    }
  },
);

router.delete("/addresses/:addressId", authenticate, async (req, res) => {
  const parsed = DeleteDeliveryAddressParams.safeParse(req.params);
  if (!parsed.success) {
    res.status(400).json({
      code: "VALIDATION_ERROR",
      message: parsed.error.issues[0]?.message ?? "Invalid address ID.",
      field: "addressId",
    });
    return;
  }
  try {
    await deleteDeliveryAddress(authUserId(res), parsed.data.addressId);
    res.status(204).end();
  } catch (error) {
    sendCheckoutError(res, error);
  }
});

router.get("/checkout", authenticate, async (req, res) => {
  const parsed = GetCheckoutSummaryQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({
      code: "VALIDATION_ERROR",
      message: parsed.error.issues[0]?.message ?? "Invalid checkout query.",
      field: "addressId",
    });
    return;
  }
  try {
    const { user } = await getCurrentUser(authUserId(res));
    const summary = await getCheckoutSummary(
      user.id,
      user.professionalAccess,
      user.status === "active",
      parsed.data.addressId,
    );
    res.json(GetCheckoutSummaryResponse.parse(summary));
  } catch (error) {
    sendCheckoutError(res, error);
  }
});

router.post(
  "/orders",
  authenticate,
  validateBody(CreateOrderBody.strict()),
  async (_req, res) => {
    try {
      const order = await createOrder(
        authUserId(res),
        validatedBody(res),
      );
      res.status(201).json(CreateOrderResponse.parse(order));
    } catch (error) {
      sendCheckoutError(res, error);
    }
  },
);

router.get("/orders/:orderId", authenticate, async (req, res) => {
  const parsed = GetOrderParams.safeParse(req.params);
  if (!parsed.success) {
    res.status(400).json({
      code: "VALIDATION_ERROR",
      message: parsed.error.issues[0]?.message ?? "Invalid order ID.",
      field: "orderId",
    });
    return;
  }
  try {
    const order = await getOrder(authUserId(res), parsed.data.orderId);
    res.json(GetOrderResponse.parse(order));
  } catch (error) {
    sendCheckoutError(res, error);
  }
});

router.post("/orders/:orderId/cancel", authenticate, async (req, res) => {
  const parsed = CancelOrderParams.safeParse(req.params);
  if (!parsed.success) {
    res.status(400).json({
      code: "VALIDATION_ERROR",
      message: parsed.error.issues[0]?.message ?? "Invalid order ID.",
      field: "orderId",
    });
    return;
  }
  try {
    const order = await cancelOrder(authUserId(res), parsed.data.orderId);
    res.json(CancelOrderResponse.parse(order));
  } catch (error) {
    sendCheckoutError(res, error);
  }
});

export default router;
