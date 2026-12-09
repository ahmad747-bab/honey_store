import { Router, type IRouter, type Response } from "express";
import {
  CreateQuotationRequestBody,
  CreateQuotationRequestResponse,
  GetMyQuotationRequestParams,
  GetMyQuotationRequestResponse,
  ListAdminQuotationRequestsQueryParams,
  ListAdminQuotationRequestsResponse,
  ListMyQuotationRequestsResponse,
  type QuotationRequestStatus,
  type SubmitQuotationPayload,
} from "@workspace/api-zod";
import { authenticate, type AuthContext } from "../middlewares/authenticate";
import { validatedBody, validateBody } from "../middlewares/validate-body";
import { AuthError } from "../lib/auth/errors";
import { getCurrentUser } from "../services/auth-service";
import {
  createUserQuotationRequest,
  getUserQuotationRequest,
  listAdminQuotationRequests,
  listUserQuotationRequests,
  QuotationActionError,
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

export default router;
