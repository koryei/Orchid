/**
 * Table-driven request engine for the IP Messaging SDK.
 *
 * One generic dispatch loop serves every operation: it expands `{slot}` path
 * parameters with traversal checks, appends query parameters and form bodies,
 * attaches basic auth, enforces a timeout, and retries throttling and
 * transient failures with a bounded `Retry-After` backoff.
 */
import { isAbortError, jsonDepth, parseRetryAfter, sanitizeHeaderName, sanitizeHeaderValue } from "./guards";

/** Maximum accepted response body size in bytes (default 4 MiB). */
export const MAX_RESPONSE_BYTES = 4 * 1024 * 1024;

/** Maximum accepted JSON nesting depth in a response body (default 32). */
export const MAX_RESPONSE_DEPTH = 32;

/** A single value accepted in a query string or form body. */
export type ParamValue = string | number | boolean | readonly string[] | undefined | null;

/** Path parameter values. */
export type PathParams = Record<string, string | number | boolean>;

/** Query or form values. */
export type QueryValues = Record<string, ParamValue> | object;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Credentials for HTTP basic auth. */
export type AuthToken = string | (() => string | Promise<string>);

/** Per-call overrides. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly headers?: Record<string, string>;
  readonly timeoutMs?: number;
  readonly query?: QueryValues;
  readonly form?: QueryValues;
  readonly pathParams?: PathParams;
}

/** Configuration of one dispatch loop. */
export interface EngineConfig {
  readonly baseUrl: string;
  readonly headers: Record<string, string>;
  readonly timeoutMs: number;
  readonly maxRetries: number;
  readonly baseDelayMs: number;
  readonly maxDelayMs: number;
  readonly maxResponseBytes: number;
  readonly fetch: FetchLike;
  readonly authHeader?: () => Promise<string | undefined>;
}

/** One dispatchable operation. */
export interface DispatchTarget {
  readonly method: string;
  readonly path: string;
  /** Operation id, kept for callers holding a manifest entry. */
  readonly operationId?: string;
}

/** Error thrown for non-2xx responses and malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

/** Error raised when a response body exceeds the configured size limit. */
export class PayloadTooLargeError extends Error {
  constructor(limit: number) {
    super(`Response body exceeds the ${limit} byte limit`);
    this.name = "PayloadTooLargeError";
  }
}

const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const ALLOWED_METHODS: ReadonlySet<string> = new Set(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"]);
const PRINTABLE = /[^\x20-\x7e]/g;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Encode a path parameter, rejecting traversal, control characters and empty values. */
export function encodePathSegment(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (/[\u0000-\u001f\u007f]/.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw.replace(PRINTABLE, "?")}`);
  }
  let decoded = raw;
  for (let i = 0; i < 3; i += 1) {
    let next = decoded;
    try {
      next = decodeURIComponent(decoded);
    } catch {
      break;
    }
    if (next === decoded) break;
    decoded = next;
  }
  const unsafe = /[/\\@]/.test(decoded) || decoded.includes("..") || /%2f|%5c|%2e/i.test(raw);
  if (unsafe) {
    throw new Error(`Unsafe path parameter: ${raw.replace(PRINTABLE, "?")}`);
  }
  return encodeURIComponent(raw);
}

/** Append query/form values, skipping prototype-polluting keys and nullish values. */
export function appendParams(target: URLSearchParams, values: object | undefined): void {
  if (!values) return;
  for (const [key, value] of Object.entries(values) as [string, ParamValue][]) {
    if (key === "__proto__" || key === "prototype" || key === "constructor") continue;
    if (value === undefined || value === null) continue;
    if (Array.isArray(value)) {
      for (const item of value) target.append(key, String(item));
    } else {
      target.append(key, String(value));
    }
  }
}

/** Build a same-origin URL for one operation, blocking SSRF and traversal. */
export function buildEndpointUrl(baseUrl: string, target: DispatchTarget, options: RequestOptions): string {
  const method = target.method.toUpperCase();
  if (!ALLOWED_METHODS.has(method)) {
    throw new Error(`Unsupported HTTP method: ${method}`);
  }
  const origin = new URL(baseUrl);
  if (origin.protocol !== "https:" && origin.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${origin.protocol}`);
  }
  if (origin.username || origin.password) {
    throw new Error("Credentials in the base URL are not allowed");
  }
  const resolved = target.path.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
    const value = options.pathParams?.[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodePathSegment(value);
  });
  if (!resolved.startsWith("/")) {
    throw new Error("Endpoint path must be absolute");
  }
  const url = new URL(`${baseUrl}${resolved}`);
  if (url.origin !== origin.origin || url.protocol !== origin.protocol) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  appendParams(url.searchParams, options.query);
  return url.toString();
}

function extractErrorMessage(body: unknown, redact: (text: string) => string): string | undefined {
  if (body && typeof body === "object") {
    const record = body as { message?: unknown; error?: unknown; code?: unknown };
    if (typeof record.message === "string" && record.message.length > 0) {
      return redact(record.message);
    }
    if (typeof record.code === "number" && typeof record.error === "string") {
      return redact(`Twilio error ${record.code}: ${record.error}`);
    }
  }
  if (typeof body === "string" && body.length > 0) {
    return redact(body.slice(0, 512));
  }
  return undefined;
}

/**
 * Dispatch one request with authentication, timeouts, retries and defensive
 * JSON handling.
 */
export async function dispatchRequest<T>(
  cfg: EngineConfig,
  target: DispatchTarget,
  options: RequestOptions,
  redact: (text: string) => string
): Promise<T> {
  const url = buildEndpointUrl(cfg.baseUrl, target, options);
  const formParams = new URLSearchParams();
  appendParams(formParams, options.form);
  const payload = formParams.toString();
  const method = target.method.toUpperCase();
  const timeoutMs = options.timeoutMs ?? cfg.timeoutMs;

  if (options.signal?.aborted) {
    throw new DOMException("Aborted", "AbortError");
  }

  const backoff = (attempt: number, retryAfterMs?: number): number =>
    retryAfterMs !== undefined
      ? Math.min(retryAfterMs, cfg.maxDelayMs)
      : Math.min(cfg.baseDelayMs * 2 ** attempt, cfg.maxDelayMs);

  let lastError: unknown = undefined;

  for (let attempt = 0; attempt <= cfg.maxRetries; attempt += 1) {
    const headers = new Headers();
    for (const [key, value] of Object.entries(cfg.headers)) {
      headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
    }
    for (const [key, value] of Object.entries(options.headers ?? {})) {
      headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
    }
    const auth = cfg.authHeader ? await cfg.authHeader() : undefined;
    if (auth) headers.set("Authorization", sanitizeHeaderValue(auth));
    if (payload.length > 0) headers.set("Content-Type", "application/x-www-form-urlencoded");

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const onAbort = (): void => controller.abort();
    options.signal?.addEventListener("abort", onAbort, { once: true });

    try {
      const response = await cfg.fetch(url, {
        method,
        headers,
        body: payload.length > 0 ? payload : undefined,
        signal: controller.signal,
      });
      const declared = Number(response.headers.get("Content-Length") ?? "");
      if (Number.isFinite(declared) && declared > cfg.maxResponseBytes) {
        throw new PayloadTooLargeError(cfg.maxResponseBytes);
      }
      const text = await response.text();
      if (text.length > cfg.maxResponseBytes) {
        throw new PayloadTooLargeError(cfg.maxResponseBytes);
      }
      let parsed: unknown = undefined;
      let malformed = false;
      if (text.length > 0) {
        if (jsonDepth(text) > MAX_RESPONSE_DEPTH) {
          throw new Error(`Response JSON nesting exceeds ${MAX_RESPONSE_DEPTH} levels`);
        }
        try {
          parsed = JSON.parse(text);
        } catch {
          malformed = true;
          parsed = text;
        }
      }
      if (response.ok) {
        if (!malformed) return parsed as T;
        const error = new ApiError(`Malformed JSON response (${response.status})`, response.status, text.slice(0, 512));
        if (attempt < cfg.maxRetries) {
          lastError = error;
          await sleep(backoff(attempt));
          continue;
        }
        throw error;
      }
      const message = extractErrorMessage(parsed, redact) ?? `HTTP ${response.status}`;
      const error = new ApiError(message, response.status, parsed);
      if (RETRYABLE_STATUS.has(response.status) && attempt < cfg.maxRetries) {
        lastError = error;
        await sleep(backoff(attempt, parseRetryAfter(response.headers.get("Retry-After"))));
        continue;
      }
      throw error;
    } catch (error) {
      if (error instanceof ApiError) throw error;
      if (error instanceof PayloadTooLargeError) throw error;
      if (error instanceof Error && error.message.startsWith("Response JSON nesting")) throw error;
      lastError = error;
      if (options.signal?.aborted === true || isAbortError(error) || attempt >= cfg.maxRetries) throw error;
      await sleep(backoff(attempt));
    } finally {
      clearTimeout(timer);
      options.signal?.removeEventListener("abort", onAbort);
    }
  }

  throw lastError instanceof Error ? lastError : new Error("Request failed");
}
