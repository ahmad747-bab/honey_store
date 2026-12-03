import type { ErrorRequestHandler } from "express";
import { AuthError } from "../lib/auth/errors";

export const errorHandler: ErrorRequestHandler = (
  error: unknown,
  req,
  res,
  _next,
) => {
  if (res.headersSent) return;
  if (error instanceof AuthError) {
    res.status(error.status).json({
      code: error.code,
      message: error.message,
      field: error.field,
    });
    return;
  }
  if (
    error instanceof SyntaxError &&
    typeof error === "object" &&
    "status" in error &&
    error.status === 400
  ) {
    res.status(400).json({
      code: "INVALID_JSON",
      message: "Request body must contain valid JSON.",
      field: null,
    });
    return;
  }

  req.log?.error(
    {
      errorName: error instanceof Error ? error.name : "UnknownError",
      errorMessage:
        error instanceof Error ? error.message : "Non-error value thrown.",
    },
    "Unhandled API request error",
  );
  res.status(500).json({
    code: "INTERNAL_ERROR",
    message: "An unexpected error occurred.",
    field: null,
  });
};
