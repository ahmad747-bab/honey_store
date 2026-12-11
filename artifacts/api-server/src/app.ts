import express, { type Express } from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import router from "./routes";
import { logger } from "./lib/logger";
import { errorHandler } from "./middlewares/error-handler";

const app: Express = express();
app.set("trust proxy", 1);

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);

app.use((req, res, next) => {
  if (req.method !== "OPTIONS" || req.path !== "/api/auth/register") {
    next();
    return;
  }

  const rawOrigin = req.get("origin");
  let origin: string | null = null;
  if (rawOrigin) {
    try {
      origin = new URL(rawOrigin).origin;
    } catch {
      origin = "[invalid origin]";
    }
  }

  const requestedMethod =
    req.get("access-control-request-method")?.trim().toUpperCase().slice(0, 16) ??
    null;
  const requestedHeaders = (req.get("access-control-request-headers") ?? "")
    .split(",")
    .map((header) => header.trim().toLowerCase())
    .filter((header) => /^[a-z0-9-]{1,64}$/.test(header))
    .slice(0, 24);
  const startedAt = Date.now();

  res.once("finish", () => {
    const allowOriginHeader = res.getHeader("Access-Control-Allow-Origin");
    const allowedOrigin =
      typeof allowOriginHeader === "string" ? allowOriginHeader.slice(0, 300) : null;
    const allowedMethodsHeader = res.getHeader("Access-Control-Allow-Methods");
    const allowedHeadersHeader = res.getHeader("Access-Control-Allow-Headers");
    const parseHeaderNames = (value: unknown): string[] =>
      String(value ?? "")
        .split(",")
        .map((header) => header.trim().toLowerCase())
        .filter((header) => /^[a-z0-9-]{1,64}$/.test(header))
        .slice(0, 24);

    logger.info(
      {
        requestId: req.id ?? null,
        origin,
        requestedMethod,
        requestedHeaders,
        allowedOrigin,
        allowedMethods: parseHeaderNames(allowedMethodsHeader),
        allowedHeaders: parseHeaderNames(allowedHeadersHeader),
        originAllowed:
          allowedOrigin === "*" ||
          (origin !== null && allowedOrigin === origin),
        statusCode: res.statusCode,
        durationMs: Date.now() - startedAt,
      },
      "HoneyFlow registration CORS preflight",
    );
  });

  next();
});

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/api", router);
app.use(errorHandler);

export default app;
