import type { RequestHandler } from "express";
import { authenticateSession } from "../services/auth-service";

export type AuthContext = {
  sessionId: string;
  userId: string;
};

export const authenticate: RequestHandler = async (req, res, next) => {
  const authorization = req.get("authorization") ?? "";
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
