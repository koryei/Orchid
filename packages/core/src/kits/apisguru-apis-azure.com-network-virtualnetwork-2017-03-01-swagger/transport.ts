/**
 * Hostile-input hardening and the retrying transport for the Azure Network
 * Management SDK: origin pinning, path traversal, prototype pollution, CRLF
 * injection, payload bounds, secret redaction and single-flight token refresh.
 */
import type { FetchLike, QueryValue } from "./types";

/** Error thrown for non-2xx responses or malformed payloads. */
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

/** Error thrown when untrusted input would escape its origin, path or header context. */
export class SecurityError extends Error {
  readonly vector: string;

  constructor(vector: string, message: string) {
    super(`[${vector}] ${message}`);
    this.name = "SecurityError";
    this.vector = vector;
  }
}

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const ALLOWED_PROTOCOLS = new Set<string>(["https:", "http:"]);
const DEFAULT_MAX_JSON_DEPTH = 64;
const DEFAULT_MAX_JSON_BYTES = 1_048_576;
const SECRET_PATTERN =
  /(?<=Bearer\s)[A-Za-z0-9._~+/=-]{4,}|\beyJ[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{4,}|\b(?:access|refresh|id)_token\b\s*[:=]\s*"?[^"\s,&}]+/gi;
const REDACTED = "[REDACTED]";

/** Strip bearer tokens, JWT-shaped strings and token assignments from any text. */
export function redactSecrets(text: string): string {
  return text.replace(SECRET_PATTERN, REDACTED);
}

/** Reject CRLF or NUL in a header name or value. */
export function sanitizeHeader(value: string, label: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new SecurityError("header-injection", `Invalid CRLF sequence in ${label}`);
  }
  return value;
}

/** Reject CRLF or NUL in a header value. */
export function sanitizeHeaderValue(value: string): string {
  return sanitizeHeader(value, "header value");
}

/** Reject control characters, foreign schemes and embedded credentials in a base URL. */
export function validateOrigin(value: string): string {
  if (/[\s\\\u0000-\u001f]/.test(value)) {
    throw new SecurityError("ssrf", "Rejected control characters in URL");
  }
  const parsed = new URL(value);
  if (!ALLOWED_PROTOCOLS.has(parsed.protocol)) {
    throw new SecurityError("ssrf", `Unsupported protocol: ${parsed.protocol}`);
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new SecurityError("ssrf", "Rejected credentials embedded in URL");
  }
  return value;
}

/** Lower-case a host and strip its port and IPv6 brackets. */
export function normalizeHost(host: string): string {
  const lower = host.trim().toLowerCase().replace(/\.+$/, "");
  if (lower.startsWith("[")) {
    const end = lower.indexOf("]");
    if (end > 0) {
      return lower.slice(1, end);
    }
  }
  return lower.replace(/:\d+$/, "");
}

function isLoopbackHost(host: string): boolean {
  if (host === "localhost" || host.endsWith(".localhost") || host === "::1" || host === "0:0:0:0:0:0:0:1") {
    return true;
  }
  if (/^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host)) {
    return true;
  }
  const mapped = /^::ffff:(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})$/.exec(host);
  return mapped !== null && isLoopbackHost(mapped[1] ?? "");
}

/** True for loopback, link-local, private and cloud-metadata style hosts. */
export function isPrivateHost(host: string): boolean {
  if (isLoopbackHost(host) || host === "0.0.0.0" || host === "::" || host === "metadata.google.internal") {
    return true;
  }
  if (/^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host) || /^192\.168\./.test(host)) {
    return true;
  }
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(host)) {
    return true;
  }
  return /^169\.254\./.test(host) || /^fe80:/.test(host) || /^f[cd][0-9a-f]{2}:/.test(host);
}

/**
 * Path or query segments that would traverse out of their parent collection,
 * whether plain (`..`), percent-encoded (`%2e%2e`) or double-encoded
 * (`%252e%252e`), or that would split a segment (`/`, `\`, `?`, `#`).
 */
function hasTraversalSegment(segment: string): boolean {
  let value = segment;
  for (let i = 0; i < 3; i += 1) {
    const decoded = value.replace(/%25/gi, "%");
    if (decoded === value) {
      break;
    }
    value = decoded;
  }
  const normalized = value.replace(/%2e/gi, ".").replace(/%2f|%5c|%3f|%23/gi, "/").toLowerCase();
  if (normalized.includes("..") || normalized.includes("/") || normalized.includes("\\")) {
    return true;
  }
  return normalized.includes("?") || normalized.includes("#");
}

/** Reject control characters, absolute URLs, backslashes and traversal in a request path. */
export function validatePath(rawPath: string): string {
  if (/[\u0000-\u001f\u007f]/.test(rawPath)) {
    throw new SecurityError("crlf-injection", "Rejected control characters in request path");
  }
  if (/^[a-z][a-z0-9+.-]*:/i.test(rawPath) || rawPath.startsWith("//")) {
    throw new SecurityError("ssrf", "Rejected absolute URL as request path");
  }
  if (rawPath.includes("\\") || rawPath.includes("://")) {
    throw new SecurityError("path-traversal", "Rejected backslashes or scheme in request path");
  }
  for (const segment of rawPath.split(/[/?#]/)) {
    if (hasTraversalSegment(segment)) {
      throw new SecurityError("path-traversal", "Rejected path traversal sequence in request path");
    }
  }
  return rawPath;
}

/** Encode one path parameter, refusing empty, control-character or traversal values. */
export function sanitizePathSegment(value: string, name: string): string {
  if (value.length === 0) {
    throw new SecurityError("path-traversal", `Missing required path parameter: ${name}`);
  }
  if (/[\u0000-\u001f\u007f]/.test(value)) {
    throw new SecurityError("crlf-injection", `Rejected control characters in path parameter: ${name}`);
  }
  if (hasTraversalSegment(value)) {
    throw new SecurityError("path-traversal", `Rejected path traversal sequence in path parameter: ${name}`);
  }
  return encodeURIComponent(value);
}

/** Serialise a query value, refusing CRLF smuggled into it. */
export function sanitizeQueryValue(value: QueryValue, name: string): string | null {
  if (value === undefined || value === null || value === "") {
    return null;
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  if (/[\r\n\u0000]/.test(value)) {
    throw new SecurityError("crlf-injection", `Rejected control characters in query parameter: ${name}`);
  }
  return value;
}

/** Keys that can rewrite an object prototype when merged. */
export function isForbiddenKey(key: string): boolean {
  return key === "__proto__" || key === "constructor" || key === "prototype";
}

/** Deep-copy JSON while rejecting prototype-polluting keys and unbounded depth. */
export function sanitizeJson(value: unknown, depth = 0, maxDepth = DEFAULT_MAX_JSON_DEPTH): unknown {
  if (depth > maxDepth) {
    throw new SecurityError("payload-dos", `JSON payload exceeds the maximum nesting depth of ${maxDepth}`);
  }
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizeJson(entry, depth + 1, maxDepth));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      if (isForbiddenKey(key)) {
        throw new SecurityError("prototype-pollution", `Rejected dangerous JSON key: ${key}`);
      }
      out[key] = sanitizeJson(entry, depth + 1, maxDepth);
    }
    return out;
  }
  return value;
}

/** Reject deeply nested JSON before it reaches any Zod schema (denial of service). */
export function assertSafeJsonDepth(value: unknown, maxDepth = DEFAULT_MAX_JSON_DEPTH): void {
  sanitizeJson(value, 0, maxDepth);
}

/** Reject oversized JSON payloads before parsing (denial of service). */
export function assertPayloadSize(payload: string, maxBytes = DEFAULT_MAX_JSON_BYTES): void {
  if (payload.length > maxBytes) {
    throw new SecurityError("payload-dos", `Payload of ${payload.length} bytes exceeds the ${maxBytes} byte limit`);
  }
}

/** Require a non-empty path parameter, naming the missing one. */
export function requireSegment(value: string | undefined, name: string): string {
  if (value === undefined || value.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  return value;
}

/** Decode a response body, rejecting malformed JSON on a successful response. */
export function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  assertPayloadSize(text);
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Single-flight OAuth token holder: every request records the token generation
 * it started with, so concurrent 401 responses share exactly one refresh and a
 * request that already used a fresh token never triggers another one.
 */
export class TokenRefresher {
  private token: string | undefined;
  private pending: Promise<string> | undefined;
  private readonly refresh: (() => Promise<string>) | undefined;
  private completed = 0;

  constructor(token?: string, refresh?: () => Promise<string>) {
    this.token = token;
    this.refresh = refresh;
  }

  /** Current token value, if any. */
  current(): string | undefined {
    return this.token;
  }

  /** Monotonic token generation, incremented after every successful refresh. */
  generation(): number {
    return this.completed;
  }

  /** Number of completed refreshes. */
  get refreshes(): number {
    return this.completed;
  }

  /** Whether a refresh handler is configured. */
  canRefresh(): boolean {
    return this.refresh !== undefined;
  }

  /** Refresh once per token generation, sharing the in-flight promise. */
  refreshOnce(): Promise<string> {
    if (this.pending) {
      return this.pending;
    }
    const refresh = this.refresh;
    if (!refresh) {
      return Promise.reject(new SecurityError("auth-race", "No token refresh handler is configured"));
    }
    this.pending = refresh()
      .then((next) => {
        this.token = next;
        this.completed += 1;
        return next;
      })
      .finally(() => {
        this.pending = undefined;
      });
    return this.pending;
  }
}

/** Everything one attempt loop needs to issue a request. */
export interface AttemptConfig {
  method: string;
  url: URL;
  headers: Headers;
  payload: string | undefined;
  signal: AbortSignal;
  timeoutMs: number;
  maxRetries: number;
  baseDelayMs: number;
  fetchFn: FetchLike;
  auth: TokenRefresher;
  path: string;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Bounded backoff honouring a `Retry-After` header. */
export function retryDelay(response: Response, attempt: number, baseDelayMs: number): number {
  const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    return Math.min(retryAfter * 1000, 2_000);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Issue a request with a per-attempt timeout, caller abort forwarding, one
 * shared token refresh on 401 and bounded backoff for retryable statuses and
 * network failures.
 */
export async function fetchWithRetry(config: AttemptConfig): Promise<Response> {
  let lastError: unknown = null;
  for (let attempt = 0; attempt <= config.maxRetries; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), config.timeoutMs);
    const forwardAbort = (): void => controller.abort();
    config.signal.addEventListener("abort", forwardAbort, { once: true });
    const generation = config.auth.generation();
    try {
      const token = config.auth.current();
      if (token !== undefined) {
        config.headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
      }
      const response = await config.fetchFn(config.url, {
        method: config.method,
        headers: config.headers,
        body: config.payload,
        signal: controller.signal,
      });
      if (response.status === 401 && config.auth.canRefresh() && generation === config.auth.generation()) {
        await config.auth.refreshOnce();
        continue;
      }
      if (RETRYABLE_STATUS.has(response.status) && attempt < config.maxRetries) {
        await sleep(retryDelay(response, attempt, config.baseDelayMs));
        continue;
      }
      return response;
    } catch (error) {
      lastError = error;
      if (attempt < config.maxRetries) {
        await sleep(config.baseDelayMs * (attempt + 1));
        continue;
      }
      throw error;
    } finally {
      clearTimeout(timer);
      config.signal.removeEventListener("abort", forwardAbort);
    }
  }
  if (lastError instanceof Error) {
    throw lastError;
  }
  throw new Error(`Request failed: ${config.method} ${config.path}`);
}
