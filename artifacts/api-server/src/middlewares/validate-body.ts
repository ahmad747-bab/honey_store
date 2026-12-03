import type { RequestHandler } from "express";

type ValidationIssue = {
  path: PropertyKey[];
  message: string;
};

type ValidationSchema = {
  safeParse: (
    value: unknown,
  ) =>
    | { success: true; data: unknown }
    | { success: false; error: { issues: ValidationIssue[] } };
};

export function validateBody(schema: ValidationSchema): RequestHandler {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const issue = result.error.issues[0];
      res.status(400).json({
        code: "VALIDATION_ERROR",
        message: issue?.message ?? "Request validation failed.",
        field: issue?.path.map(String).join(".") || null,
      });
      return;
    }
    res.locals.validatedBody = result.data;
    next();
  };
}

export function validatedBody<T>(res: {
  locals: Record<string, unknown>;
}): T {
  return res.locals.validatedBody as T;
}
