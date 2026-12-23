export type CustomFetchOptions = RequestInit & {
  responseType?: "json" | "text" | "blob" | "auto";
};

export type ErrorType<T = unknown> = ApiError<T>;

export type BodyType<T> = T;

export type AuthTokenGetter = () => Promise<string | null> | string | null;

/** Headers added to every request, e.g. the name of this phone. */
export type RequestHeadersGetter = () => Promise<Record<string, string>>;

const NO_BODY_STATUS = new Set([204, 205, 304]);
const DEFAULT_JSON_ACCEPT = "application/json, application/problem+json";

// ---------------------------------------------------------------------------
// Module-level configuration
// ---------------------------------------------------------------------------

let _baseUrl: string | null = null;
let _authTokenGetter: AuthTokenGetter | null = null;
let _requestHeadersGetter: RequestHeadersGetter | null = null;
let _fetchDiagnosticsEnabled = false;

/**
 * Set a base URL that is prepended to every relative request URL
 * (i.e. paths that start with `/`).
 *
 * Useful for Expo bundles that need to call a remote API server.
 * Pass `null` to clear the base URL.
 */
export function setBaseUrl(url: string | null): void {
  _baseUrl = url ? url.replace(/\/+$/, "") : null;
}

/**
 * Register a getter that supplies a bearer auth token.  Before every fetch
 * the getter is invoked; when it returns a non-null string, an
 * `Authorization: Bearer <token>` header is attached to the request.
 *
 * Useful for Expo bundles making token-gated API calls.
 * Pass `null` to clear the getter.
 *
 * NOTE: This function should never be used in web applications where session
 * token cookies are automatically associated with API calls by the browser.
 */
export function setAuthTokenGetter(getter: AuthTokenGetter | null): void {
  _authTokenGetter = getter;
}

export function setRequestHeadersGetter(getter: RequestHeadersGetter | null): void {
  _requestHeadersGetter = getter;
}

export function setFetchDiagnosticsEnabled(enabled: boolean): void {
  _fetchDiagnosticsEnabled = enabled;
}

function isRequest(input: RequestInfo | URL): input is Request {
  return typeof Request !== "undefined" && input instanceof Request;
}

function resolveMethod(input: RequestInfo | URL, explicitMethod?: string): string {
  if (explicitMethod) return explicitMethod.toUpperCase();
  if (isRequest(input)) return input.method.toUpperCase();
  return "GET";
}

// Use loose check for URL — some runtimes (e.g. React Native) polyfill URL
// differently, so `instanceof URL` can fail.
function isUrl(input: RequestInfo | URL): input is URL {
  return typeof URL !== "undefined" && input instanceof URL;
}

function applyBaseUrl(input: RequestInfo | URL): RequestInfo | URL {
  if (!_baseUrl) return input;
  const url = resolveUrl(input);
  // Only prepend to relative paths (starting with /)
  if (!url.startsWith("/")) return input;

  const absolute = `${_baseUrl}${url}`;
  if (typeof input === "string") return absolute;
  if (isUrl(input)) return new URL(absolute);
  return new Request(absolute, input as Request);
}

function resolveUrl(input: RequestInfo | URL): string {
  if (typeof input === "string") return input;
  if (isUrl(input)) return input.toString();
  return input.url;
}

function mergeHeaders(...sources: Array<HeadersInit | undefined>): Headers {
  const headers = new Headers();

  for (const source of sources) {
    if (!source) continue;
    new Headers(source).forEach((value, key) => {
      headers.set(key, value);
    });
  }

  return headers;
}

function getMediaType(headers: Headers): string | null {
  const value = headers.get("content-type");
  return value ? value.split(";", 1)[0].trim().toLowerCase() : null;
}

function isJsonMediaType(mediaType: string | null): boolean {
  return mediaType === "application/json" || Boolean(mediaType?.endsWith("+json"));
}

function isTextMediaType(mediaType: string | null): boolean {
  return Boolean(
    mediaType &&
      (mediaType.startsWith("text/") ||
        mediaType === "application/xml" ||
        mediaType === "text/xml" ||
        mediaType.endsWith("+xml") ||
        mediaType === "application/x-www-form-urlencoded"),
  );
}

// Use strict equality: in browsers, `response.body` is `null` when the
// response genuinely has no content.  In React Native, `response.body` is
// always `undefined` because the ReadableStream API is not implemented —
// even when the response carries a full payload readable via `.text()` or
// `.json()`.  Loose equality (`== null`) matches both `null` and `undefined`,
// which causes every React Native response to be treated as empty.
function hasNoBody(response: Response, method: string): boolean {
  if (method === "HEAD") return true;
  if (NO_BODY_STATUS.has(response.status)) return true;
  if (response.headers.get("content-length") === "0") return true;
  if (response.body === null) return true;
  return false;
}

function stripBom(text: string): string {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

function looksLikeJson(text: string): boolean {
  const trimmed = text.trimStart();
  return trimmed.startsWith("{") || trimmed.startsWith("[");
}

function getStringField(value: unknown, key: string): string | undefined {
  if (!value || typeof value !== "object") return undefined;

  const candidate = (value as Record<string, unknown>)[key];
  if (typeof candidate !== "string") return undefined;

  const trimmed = candidate.trim();
  return trimmed === "" ? undefined : trimmed;
}

function truncate(text: string, maxLength = 300): string {
  return text.length > maxLength ? `${text.slice(0, maxLength - 1)}…` : text;
}

function buildErrorMessage(response: Response, data: unknown): string {
  const prefix = `HTTP ${response.status} ${response.statusText}`;

  if (typeof data === "string") {
    const text = data.trim();
    return text ? `${prefix}: ${truncate(text)}` : prefix;
  }

  const title = getStringField(data, "title");
  const detail = getStringField(data, "detail");
  const message =
    getStringField(data, "message") ??
    getStringField(data, "error_description") ??
    getStringField(data, "error");

  if (title && detail) return `${prefix}: ${title} — ${detail}`;
  if (detail) return `${prefix}: ${detail}`;
  if (message) return `${prefix}: ${message}`;
  if (title) return `${prefix}: ${title}`;

  return prefix;
}

export class ApiError<T = unknown> extends Error {
  readonly name = "ApiError";
  readonly status: number;
  readonly statusText: string;
  readonly data: T | null;
  readonly headers: Headers;
  readonly response: Response;
  readonly method: string;
  readonly url: string;

  constructor(
    response: Response,
    data: T | null,
    requestInfo: { method: string; url: string },
  ) {
    super(buildErrorMessage(response, data));
    Object.setPrototypeOf(this, new.target.prototype);

    this.status = response.status;
    this.statusText = response.statusText;
    this.data = data;
    this.headers = response.headers;
    this.response = response;
    this.method = requestInfo.method;
    this.url = response.url || requestInfo.url;
  }
}

export class ResponseParseError extends Error {
  readonly name = "ResponseParseError";
  readonly status: number;
  readonly statusText: string;
  readonly headers: Headers;
  readonly response: Response;
  readonly method: string;
  readonly url: string;
  readonly rawBody: string;
  readonly cause: unknown;

  constructor(
    response: Response,
    rawBody: string,
    cause: unknown,
    requestInfo: { method: string; url: string },
  ) {
    super(
      `Failed to parse response from ${requestInfo.method} ${response.url || requestInfo.url} ` +
        `(${response.status} ${response.statusText}) as JSON`,
    );
    Object.setPrototypeOf(this, new.target.prototype);

    this.status = response.status;
    this.statusText = response.statusText;
    this.headers = response.headers;
    this.response = response;
    this.method = requestInfo.method;
    this.url = response.url || requestInfo.url;
    this.rawBody = rawBody;
    this.cause = cause;
  }
}

async function parseJsonBody(
  response: Response,
  requestInfo: { method: string; url: string },
): Promise<unknown> {
  const raw = await response.text();
  const normalized = stripBom(raw);

  if (normalized.trim() === "") {
    return null;
  }

  try {
    return JSON.parse(normalized);
  } catch (cause) {
    throw new ResponseParseError(response, raw, cause, requestInfo);
  }
}

async function parseErrorBody(response: Response, method: string): Promise<unknown> {
  if (hasNoBody(response, method)) {
    return null;
  }

  const mediaType = getMediaType(response.headers);

  // Fall back to text when blob() is unavailable (e.g. some React Native builds).
  if (mediaType && !isJsonMediaType(mediaType) && !isTextMediaType(mediaType)) {
    return typeof response.blob === "function" ? response.blob() : response.text();
  }

  const raw = await response.text();
  const normalized = stripBom(raw);
  const trimmed = normalized.trim();

  if (trimmed === "") {
    return null;
  }

  if (isJsonMediaType(mediaType) || looksLikeJson(normalized)) {
    try {
      return JSON.parse(normalized);
    } catch {
      return raw;
    }
  }

  return raw;
}

function inferResponseType(response: Response): "json" | "text" | "blob" {
  const mediaType = getMediaType(response.headers);

  if (isJsonMediaType(mediaType)) return "json";
  if (isTextMediaType(mediaType) || mediaType == null) return "text";
  return "blob";
}

async function parseSuccessBody(
  response: Response,
  responseType: "json" | "text" | "blob" | "auto",
  requestInfo: { method: string; url: string },
): Promise<unknown> {
  if (hasNoBody(response, requestInfo.method)) {
    return null;
  }

  const effectiveType =
    responseType === "auto" ? inferResponseType(response) : responseType;

  switch (effectiveType) {
    case "json":
      return parseJsonBody(response, requestInfo);

    case "text": {
      const text = await response.text();
      return text === "" ? null : text;
    }

    case "blob":
      if (typeof response.blob !== "function") {
        throw new TypeError(
          "Blob responses are not supported in this runtime. " +
            "Use responseType \"json\" or \"text\" instead.",
        );
      }
      return response.blob();
  }
}

function getSafeRequestTarget(url: string): { origin: string | null; path: string } {
  try {
    const isAbsolute = /^https?:\/\//i.test(url);
    const parsed = new URL(url, "https://relative.invalid");
    return {
      origin: isAbsolute ? parsed.origin : null,
      path: parsed.pathname,
    };
  } catch {
    return { origin: null, path: "[unresolved]" };
  }
}

function redactDiagnosticText(value: string): string {
  const withoutUrls = value.replace(/https?:\/\/[^\s"'<>]+/gi, (rawUrl) => {
    try {
      const parsed = new URL(rawUrl);
      return `${parsed.origin}${parsed.pathname}`;
    } catch {
      return "[URL]";
    }
  });

  return withoutUrls
    .replace(/\bBearer\s+[^\s'"]+/gi, "Bearer [REDACTED]")
    .replace(
      /\b(password|passwd|otp|token|secret|authorization)\b\s*[:=]\s*("[^"]*"|'[^']*'|[^\s,;]+)/gi,
      "$1=[REDACTED]",
    )
    .slice(0, 1200);
}

function getSafeErrorDetails(error: unknown): {
  errorName: string;
  errorMessage: string;
  errorStack: string | null;
  status: number | null;
  code: string | null;
} {
  if (!error || typeof error !== "object") {
    return {
      errorName: "NonErrorThrown",
      errorMessage: "[non-Error value]",
      errorStack: null,
      status: null,
      code: null,
    };
  }

  const value = error as {
    name?: unknown;
    message?: unknown;
    stack?: unknown;
    status?: unknown;
    data?: unknown;
  };
  const data =
    value.data && typeof value.data === "object"
      ? (value.data as Record<string, unknown>)
      : undefined;
  const code =
    typeof data?.code === "string" && /^[A-Z0-9_]{1,80}$/.test(data.code)
      ? data.code
      : null;

  return {
    errorName:
      typeof value.name === "string" ? value.name.slice(0, 100) : "UnknownError",
    errorMessage:
      typeof value.message === "string"
        ? redactDiagnosticText(value.message)
        : "[message unavailable]",
    errorStack:
      typeof value.stack === "string"
        ? redactDiagnosticText(value.stack)
        : null,
    status: typeof value.status === "number" ? value.status : null,
    code,
  };
}

export async function customFetch<T = unknown>(
  input: RequestInfo | URL,
  options: CustomFetchOptions = {},
): Promise<T> {
  const timestamp = new Date().toISOString();
  const startedAt = Date.now();
  let method = resolveMethod(input, options.method);
  let requestUrl = resolveUrl(input);
  let target = getSafeRequestTarget(requestUrl);
  let isRegistrationRequest =
    method === "POST" && target.path === "/api/auth/register";
  let fetchStarted = false;
  let signalAborted = options.signal?.aborted ?? false;

  try {
    input = applyBaseUrl(input);
    const { responseType = "auto", headers: headersInit, ...init } = options;

    method = resolveMethod(input, init.method);
    requestUrl = resolveUrl(input);
    target = getSafeRequestTarget(requestUrl);
    isRegistrationRequest =
      method === "POST" && target.path === "/api/auth/register";
    signalAborted = init.signal?.aborted ?? false;

    if (init.body != null && (method === "GET" || method === "HEAD")) {
      throw new TypeError(`customFetch: ${method} requests cannot have a body.`);
    }

    const headers = mergeHeaders(
      isRequest(input) ? input.headers : undefined,
      headersInit,
    );
    // Skips the ngrok warning page, which would come back instead of JSON.
    headers.set("ngrok-skip-browser-warning", "1");
    for (const [name, value] of Object.entries((await _requestHeadersGetter?.()) ?? {})) {
      if (!headers.has(name)) headers.set(name, value);
    }

    if (
      typeof init.body === "string" &&
      !headers.has("content-type") &&
      looksLikeJson(init.body)
    ) {
      headers.set("content-type", "application/json");
    }

    if (responseType === "json" && !headers.has("accept")) {
      headers.set("accept", DEFAULT_JSON_ACCEPT);
    }

    // Attach bearer token when an auth getter is configured and no
    // Authorization header has been explicitly provided.
    if (_authTokenGetter && !headers.has("authorization")) {
      const token = await _authTokenGetter();
      if (token) {
        headers.set("authorization", `Bearer ${token}`);
      }
    }

    const requestInfo = { method, url: requestUrl };
    fetchStarted = true;
    const response = await fetch(input, { ...init, method, headers });

    if (!response.ok) {
      const errorData = await parseErrorBody(response, method);
      throw new ApiError(response, errorData, requestInfo);
    }

    const result = (await parseSuccessBody(
      response,
      responseType,
      requestInfo,
    )) as T;

    if (isRegistrationRequest && _fetchDiagnosticsEnabled) {
      console.info("[HoneyFlow] Registration fetch completed", {
        timestamp,
        durationMs: Date.now() - startedAt,
        method,
        apiOrigin: target.origin,
        path: target.path,
        fetchStarted,
        signalPresent: Boolean(init.signal),
        signalAborted,
        status: response.status,
      });
    }

    return result;
  } catch (error) {
    if (isRegistrationRequest && _fetchDiagnosticsEnabled) {
      const details = getSafeErrorDetails(error);
      console.error("[HoneyFlow] Registration fetch failed", {
        timestamp,
        durationMs: Date.now() - startedAt,
        method,
        apiOrigin: target.origin,
        path: target.path,
        fetchStarted,
        signalPresent: Boolean(options.signal),
        signalAborted,
        ...details,
      });
    }
    throw error;
  }
}
