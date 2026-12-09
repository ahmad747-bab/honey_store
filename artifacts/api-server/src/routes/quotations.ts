import { Router, type IRouter, type Response } from "express";
import {
  AcceptQuotationParams,
  AcceptQuotationResponse,
  CreateQuotationRequestBody,
  CreateQuotationRequestResponse,
  GetMyQuotationRequestParams,
  GetMyQuotationRequestResponse,
  GetQuotationDetailsParams,
  GetQuotationDetailsResponse,
  GetQuotationHistoryParams,
  GetQuotationHistoryResponse,
  ListAdminQuotationRequestsQueryParams,
  ListAdminQuotationRequestsResponse,
  ListMyQuotationRequestsResponse,
  ListMyQuotationsResponse,
  PrepareAdminQuotationBody,
  PrepareAdminQuotationParams,
  PrepareAdminQuotationResponse,
  RejectQuotationBody,
  RejectQuotationParams,
  RejectQuotationResponse,
  RequestQuotationModificationBody,
  RequestQuotationModificationParams,
  RequestQuotationModificationResponse,
  type PrepareQuotationPayload,
  type QuotationRequestStatus,
  type RejectQuotationPayload,
  type RequestQuotationModificationPayload,
  type SubmitQuotationPayload,
} from "@workspace/api-zod";
import { authenticate, type AuthContext } from "../middlewares/authenticate";
import { validatedBody, validateBody } from "../middlewares/validate-body";
import { getCurrentUser } from "../services/auth-service";
import {
  acceptUserQuotation,
  createUserQuotationRequest,
  getQuotationDetailsForUser,
  getQuotationHistoryForUser,
  getUserQuotationRequest,
  listAdminQuotationRequests,
  listUserQuotationRequests,
  listUserQuotations,
  prepareAdminQuotation,
  QuotationActionError,
  rejectUserQuotation,
  requestUserQuotationModification,
} from "../services/quotation-service";

const router: IRouter = Router();

function authUserId(res: Response) {
  return (res.locals.auth as AuthContext).userId;
}

function sendQuotationError(res: Response, error: unknown) {
  if (error instanceof QuotationActionError) {
    res.status(error.status).json({
      code: error.code,
      message: error.message,
      field: error.field,
    });
    return;
  }
  throw error;
}

router.get("/quotation-requests", authenticate, async (_req, res) => {
  try {
    const { user } = await getCurrentUser(authUserId(res));
    const result = {
      quotationRequests: await listUserQuotationRequests(user),
    };
    res.json(ListMyQuotationRequestsResponse.parse(result));
  } catch (error) {
    sendQuotationError(res, error);
  }
});

router.post(
  "/quotation-requests",
  authenticate,
  validateBody(CreateQuotationRequestBody.strict()),
  async (_req, res) => {
    try {
      const { user } = await getCurrentUser(authUserId(res));
      const quotationRequest = await createUserQuotationRequest(
        user,
        validatedBody<SubmitQuotationPayload>(res),
      );
      res
        .status(201)
        .json(CreateQuotationRequestResponse.parse({ quotationRequest }));
    } catch (error) {
      sendQuotationError(res, error);
    }
  },
);

router.get("/quotation-requests/:id", authenticate, async (req, res) => {
  const params = GetMyQuotationRequestParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({
      code: "INVALID_QUOTATION_REQUEST_ID",
      message: "A valid quotation request ID is required.",
      field: "id",
    });
    return;
  }
  try {
    const { user } = await getCurrentUser(authUserId(res));
    const quotationRequest = await getUserQuotationRequest(user, params.data.id);
    res.json(GetMyQuotationRequestResponse.parse({ quotationRequest }));
  } catch (error) {
    sendQuotationError(res, error);
  }
});

router.get("/admin/quotation-requests", authenticate, async (req, res) => {
  const parsed = ListAdminQuotationRequestsQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({
      code: "INVALID_QUOTATION_STATUS",
      message: "The requested quotation status is invalid.",
      field: "status",
    });
    return;
  }
  try {
    const { user } = await getCurrentUser(authUserId(res));
    const quotationRequests = await listAdminQuotationRequests(
      user,
      parsed.data.status as QuotationRequestStatus | undefined,
    );
    res.json(
      ListAdminQuotationRequestsResponse.parse({ quotationRequests }),
    );
  } catch (error) {
    sendQuotationError(res, error);
  }
});

router.get("/quotations", authenticate, async (_req, res) => {
  try {
    const { user } = await getCurrentUser(authUserId(res));
    const quotations = await listUserQuotations(user);
    res.json(ListMyQuotationsResponse.parse({ quotations }));
  } catch (error) {
    sendQuotationError(res, error);
  }
});

router.get("/quotations/:id", authenticate, async (req, res) => {
  const params = GetQuotationDetailsParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({
      code: "INVALID_QUOTATION_ID",
      message: "A valid quotation ID is required.",
      field: "id",
    });
    return;
  }
  try {
    const { user } = await getCurrentUser(authUserId(res));
    const quotation = await getQuotationDetailsForUser(user, params.data.id);
    res.json(GetQuotationDetailsResponse.parse({ quotation }));
  } catch (error) {
    sendQuotationError(res, error);
  }
});

router.get("/quotations/:id/history", authenticate, async (req, res) => {
  const params = GetQuotationHistoryParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({
      code: "INVALID_QUOTATION_ID",
      message: "A valid quotation ID is required.",
      field: "id",
    });
    return;
  }
  try {
    const { user } = await getCurrentUser(authUserId(res));
    const history = await getQuotationHistoryForUser(user, params.data.id);
    res.json(GetQuotationHistoryResponse.parse(history));
  } catch (error) {
    sendQuotationError(res, error);
  }
});

router.post("/quotations/:id/accept", authenticate, async (req, res) => {
  const params = AcceptQuotationParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({
      code: "INVALID_QUOTATION_ID",
      message: "A valid quotation ID is required.",
      field: "id",
    });
    return;
  }
  try {
    const { user } = await getCurrentUser(authUserId(res));
    const quotation = await acceptUserQuotation(user, params.data.id);
    res.json(AcceptQuotationResponse.parse({ quotation }));
  } catch (error) {
    sendQuotationError(res, error);
  }
});

router.post(
  "/quotations/:id/request-modification",
  authenticate,
  validateBody(RequestQuotationModificationBody.strict()),
  async (req, res) => {
    const params = RequestQuotationModificationParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({
        code: "INVALID_QUOTATION_ID",
        message: "A valid quotation ID is required.",
        field: "id",
      });
      return;
    }
    try {
      const { user } = await getCurrentUser(authUserId(res));
      const quotation = await requestUserQuotationModification(
        user,
        params.data.id,
        validatedBody<RequestQuotationModificationPayload>(res),
      );
      res.json(RequestQuotationModificationResponse.parse({ quotation }));
    } catch (error) {
      sendQuotationError(res, error);
    }
  },
);

router.post(
  "/quotations/:id/reject",
  authenticate,
  validateBody(RejectQuotationBody.strict().optional().default({})),
  async (req, res) => {
    const params = RejectQuotationParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({
        code: "INVALID_QUOTATION_ID",
        message: "A valid quotation ID is required.",
        field: "id",
      });
      return;
    }
    try {
      const { user } = await getCurrentUser(authUserId(res));
      const quotation = await rejectUserQuotation(
        user,
        params.data.id,
        validatedBody<RejectQuotationPayload>(res),
      );
      res.json(RejectQuotationResponse.parse({ quotation }));
    } catch (error) {
      sendQuotationError(res, error);
    }
  },
);

router.post(
  "/admin/quotations/:id/prepare",
  authenticate,
  validateBody(PrepareAdminQuotationBody.strict()),
  async (req, res) => {
    const params = PrepareAdminQuotationParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({
        code: "INVALID_QUOTATION_ID",
        message: "A valid quotation ID is required.",
        field: "id",
      });
      return;
    }
    try {
      const { user } = await getCurrentUser(authUserId(res));
      const quotation = await prepareAdminQuotation(
        user,
        params.data.id,
        validatedBody<PrepareQuotationPayload>(res),
      );
      res.json(PrepareAdminQuotationResponse.parse({ quotation }));
    } catch (error) {
      sendQuotationError(res, error);
    }
  },
);

export default router;
