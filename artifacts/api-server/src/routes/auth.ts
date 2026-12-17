import { Router, type IRouter, type Request, type RequestHandler } from "express";
import {
  ChangePasswordBody,
  ChangePasswordResponse,
  CompletePasswordResetBody,
  CompletePasswordResetResponse,
  GetCurrentUserResponse,
  LoginUserBody,
  LoginUserResponse,
  LogoutUserResponse,
  RegisterUserBody,
  RegisterUserResponse,
  RequestPasswordResetBody,
  RequestPasswordResetResponse,
  ResendVerificationBody,
  ResendVerificationResponse,
  VerifyCodeBody,
  VerifyCodeResponse,
} from "@workspace/api-zod";
import type {
  LoginRequest,
  PasswordRecoveryRequest,
  PasswordChangeRequest,
  PasswordResetRequest,
  RegistrationRequest,
  ResendVerificationRequest,
  VerifyCodeRequest,
} from "@workspace/api-zod";
import { authenticate, type AuthContext } from "../middlewares/authenticate";
import { validatedBody, validateBody } from "../middlewares/validate-body";
import { normalizeEmail } from "../lib/auth/identity";
import {
  completePasswordReset,
  changePassword,
  getCurrentUser,
  loginUser,
  registerUser,
  requestPasswordReset,
  resendVerification,
  revokeSession,
  verifyCode,
  type RequestMetadata,
} from "../services/auth-service";

const router: IRouter = Router();

const normalizeRegistrationEmail: RequestHandler = (req, _res, next) => {
  const body = req.body;
  if (
    body &&
    typeof body === "object" &&
    typeof body.email === "string"
  ) {
    body.email = normalizeEmail(body.email);
  }
  next();
};

function requestMetadata(req: Request): RequestMetadata {
  return {
    ip: req.ip ?? req.socket.remoteAddress ?? "unknown",
    userAgent: req.get("user-agent") ?? undefined,
  };
}

router.post(
  "/auth/register",
  normalizeRegistrationEmail,
  validateBody(RegisterUserBody),
  async (req, res) => {
    const result = await registerUser(
      validatedBody<RegistrationRequest>(res),
      requestMetadata(req),
    );
    res.status(201).json(RegisterUserResponse.parse(result));
  },
);

router.post(
  "/auth/login",
  validateBody(LoginUserBody),
  async (req, res) => {
    const result = await loginUser(
      validatedBody<LoginRequest>(res),
      requestMetadata(req),
    );
    res.json(LoginUserResponse.parse(result));
  },
);

router.get("/auth/me", authenticate, async (_req, res) => {
  const auth = res.locals.auth as AuthContext;
  const result = await getCurrentUser(auth.userId);
  res.json(GetCurrentUserResponse.parse(result));
});

router.post("/auth/logout", authenticate, async (_req, res) => {
  const auth = res.locals.auth as AuthContext;
  await revokeSession(auth.sessionId);
  const response = LogoutUserResponse.parse(undefined);
  res.status(204).json(response);
});

router.post(
  "/auth/password/change",
  authenticate,
  validateBody(ChangePasswordBody),
  async (_req, res) => {
    const { userId, sessionId } = res.locals.auth as AuthContext;
    const result = await changePassword(
      userId,
      sessionId,
      validatedBody<PasswordChangeRequest>(res),
    );
    res.json(ChangePasswordResponse.parse(result));
  },
);

router.post(
  "/auth/verification/resend",
  validateBody(ResendVerificationBody),
  async (req, res) => {
    const result = await resendVerification(
      validatedBody<ResendVerificationRequest>(res),
      requestMetadata(req),
    );
    res.status(202).json(ResendVerificationResponse.parse(result));
  },
);

router.post(
  "/auth/verification/verify",
  validateBody(VerifyCodeBody),
  async (req, res) => {
    const result = await verifyCode(
      validatedBody<VerifyCodeRequest>(res),
      requestMetadata(req),
    );
    res.json(VerifyCodeResponse.parse(result));
  },
);

router.post(
  "/auth/password-reset/request",
  validateBody(RequestPasswordResetBody),
  async (req, res) => {
    const result = await requestPasswordReset(
      validatedBody<PasswordRecoveryRequest>(res),
      requestMetadata(req),
    );
    res.status(202).json(RequestPasswordResetResponse.parse(result));
  },
);

router.post(
  "/auth/password-reset/complete",
  validateBody(CompletePasswordResetBody),
  async (req, res) => {
    const result = await completePasswordReset(
      validatedBody<PasswordResetRequest>(res),
      requestMetadata(req),
    );
    res.json(CompletePasswordResetResponse.parse(result));
  },
);

export default router;
