import { Router, type IRouter, type RequestHandler } from "express";
import {
  GetAdminSupportContactChannelsResponse,
  GetAdminSupportMessageParams,
  GetAdminSupportMessageResponse,
  GetSupportContactChannelsResponse,
  ListAdminSupportMessagesQueryParams,
  ListAdminSupportMessagesResponse,
  ReplyToAdminSupportMessageBody,
  ReplyToAdminSupportMessageParams,
  ReplyToAdminSupportMessageResponse,
  SubmitSupportMessageBody,
  SubmitSupportMessageResponse,
  UpdateAdminSupportContactChannelsBody,
  UpdateAdminSupportContactChannelsResponse,
  UpdateAdminSupportMessageStatusBody,
  UpdateAdminSupportMessageStatusParams,
  UpdateAdminSupportMessageStatusResponse,
  type AdminSupportReplyRequest,
  type SubmitSupportMessageRequest,
  type UpdateSupportContactChannelsRequest,
  type UpdateSupportMessageStatusRequest,
} from "@workspace/api-zod";
import { AuthError } from "../lib/auth/errors";
import { authenticate, type AuthContext } from "../middlewares/authenticate";
import { validateBody, validatedBody } from "../middlewares/validate-body";
import { authenticateSession } from "../services/auth-service";
import {
  getAdminSupportContactChannels,
  getAdminSupportMessage,
  getPublicSupportContactChannels,
  listAdminSupportMessages,
  replyToAdminSupportMessage,
  submitSupportMessage,
  updateAdminSupportContactChannels,
  updateAdminSupportMessageStatus,
} from "../services/support-service";

const router: IRouter = Router();

const optionalAuthenticate: RequestHandler = async (req, res, next) => {
  const authorization = req.get("authorization");
  if (!authorization) {
    next();
    return;
  }
  const match = /^Bearer\s+([A-Za-z0-9_-]{32,})$/i.exec(authorization);
  if (!match?.[1]) {
    res.status(401).json({
      code: "UNAUTHENTICATED",
      message: "Sign in to continue.",
      field: null,
    });
    return;
  }
  try {
    res.locals.auth = await authenticateSession(match[1]);
    next();
  } catch (error) {
    next(error);
  }
};

router.get("/support/contact-channels", async (_req, res) => {
  const result = await getPublicSupportContactChannels();
  res.json(GetSupportContactChannelsResponse.parse(result));
});

router.post(
  "/support/messages",
  optionalAuthenticate,
  validateBody(SubmitSupportMessageBody.strict()),
  async (req, res) => {
    const auth = res.locals.auth as AuthContext | undefined;
    const result = await submitSupportMessage(
      validatedBody<SubmitSupportMessageRequest>(res),
      {
        userId: auth?.userId ?? null,
        ip: req.ip || "unknown",
      },
    );
    res.status(result.status).json(SubmitSupportMessageResponse.parse(result.body));
  },
);

router.get("/admin/support/contact-channels", authenticate, async (_req, res) => {
  const { userId } = res.locals.auth as AuthContext;
  const result = await getAdminSupportContactChannels(userId);
  res.json(GetAdminSupportContactChannelsResponse.parse(result));
});

router.put(
  "/admin/support/contact-channels",
  authenticate,
  validateBody(UpdateAdminSupportContactChannelsBody.strict()),
  async (_req, res) => {
    const { userId } = res.locals.auth as AuthContext;
    const result = await updateAdminSupportContactChannels(
      userId,
      validatedBody<UpdateSupportContactChannelsRequest>(res),
    );
    res.json(UpdateAdminSupportContactChannelsResponse.parse(result));
  },
);

router.get("/admin/support/messages", authenticate, async (req, res) => {
  const { userId } = res.locals.auth as AuthContext;
  const parsed = ListAdminSupportMessagesQueryParams.safeParse(req.query);
  if (!parsed.success) {
    throw new AuthError(400, "VALIDATION_ERROR", "Invalid support message filters.");
  }
  const result = await listAdminSupportMessages(userId, parsed.data);
  res.json(ListAdminSupportMessagesResponse.parse(result));
});

router.get("/admin/support/messages/:messageId", authenticate, async (req, res) => {
  const { userId } = res.locals.auth as AuthContext;
  const parsed = GetAdminSupportMessageParams.safeParse(req.params);
  if (!parsed.success) {
    throw new AuthError(400, "INVALID_MESSAGE_ID", "Invalid support message ID.");
  }
  const result = await getAdminSupportMessage(userId, parsed.data.messageId);
  res.json(GetAdminSupportMessageResponse.parse(result));
});

router.patch(
  "/admin/support/messages/:messageId",
  authenticate,
  validateBody(UpdateAdminSupportMessageStatusBody.strict()),
  async (req, res) => {
    const { userId } = res.locals.auth as AuthContext;
    const parsed = UpdateAdminSupportMessageStatusParams.safeParse(req.params);
    if (!parsed.success) {
      throw new AuthError(400, "INVALID_MESSAGE_ID", "Invalid support message ID.");
    }
    const result = await updateAdminSupportMessageStatus(
      userId,
      parsed.data.messageId,
      validatedBody<UpdateSupportMessageStatusRequest>(res).status,
    );
    res.json(UpdateAdminSupportMessageStatusResponse.parse(result));
  },
);

router.post(
  "/admin/support/messages/:messageId/replies",
  authenticate,
  validateBody(ReplyToAdminSupportMessageBody.strict()),
  async (req, res) => {
    const { userId } = res.locals.auth as AuthContext;
    const parsed = ReplyToAdminSupportMessageParams.safeParse(req.params);
    if (!parsed.success) {
      throw new AuthError(400, "INVALID_MESSAGE_ID", "Invalid support message ID.");
    }
    const result = await replyToAdminSupportMessage(
      userId,
      parsed.data.messageId,
      validatedBody<AdminSupportReplyRequest>(res),
    );
    res.status(201).json(ReplyToAdminSupportMessageResponse.parse(result));
  },
);

export default router;
