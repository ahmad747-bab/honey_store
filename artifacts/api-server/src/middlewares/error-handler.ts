import type { ErrorRequestHandler } from "express";
import { AuthError } from "../lib/auth/errors";

function getPostgresSqlState(error: unknown): string | null {
  const visited = new Set<unknown>();
  let current = error;

  for (let depth = 0; depth < 5; depth += 1) {
    if (!current || typeof current !== "object" || visited.has(current)) {
      return null;
    }
    visited.add(current);

    const candidate = current as {
      code?: unknown;
      cause?: unknown;
      severity?: unknown;
      routine?: unknown;
      constraint?: unknown;
      schema?: unknown;
    };
    const hasPostgresErrorMetadata =
      typeof candidate.severity === "string" ||
      typeof candidate.routine === "string" ||
      typeof candidate.constraint === "string" ||
      typeof candidate.schema === "string";
    if (
      hasPostgresErrorMetadata &&
      typeof candidate.code === "string" &&
      /^[0-9A-Z]{5}$/.test(candidate.code)
    ) {
      return candidate.code;
    }
    current = candidate.cause;
  }

  return null;
}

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

  const sqlState = getPostgresSqlState(error);
  if (sqlState) {
    req.log?.error(
      {
        errorName: "DatabaseError",
        sqlState,
        method: req.method,
        path: req.path,
      },
      "Database request failed",
    );
    res.status(500).json({
      code: "DATABASE_ERROR",
      message: "A database operation failed.",
      field: null,
    });
    return;
  }

  req.log?.error(
    {
      errorName: error instanceof Error ? error.name : "UnknownError",
      method: req.method,
      path: req.path,
    },
    "Unhandled API request error",
  );
  res.status(500).json({
    code: "INTERNAL_ERROR",
    message: "An unexpected error occurred.",
    field: null,
  });
};
