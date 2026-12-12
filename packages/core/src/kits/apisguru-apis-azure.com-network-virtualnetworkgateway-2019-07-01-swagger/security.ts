/**
 * Hostile-input guards of the Azure Virtual Network Gateway SDK.
 *
 * Every value that reaches a URL, a header or a JSON body passes through one of
 * these helpers: traversal markers, CRLF, prototype-pollution keys, oversize
 * payloads and credential leakage are rejected before a request is dispatched.
 */

/** Error thrown for non-2xx responses or malformed payloads. Never carries credentials. */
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

/** Raised for hostile input (SSRF, traversal, CRLF, pollution, oversize) and bad configuration. */
export class UnsafeInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnsafeInputError";
  }
}

const FORBIDDEN_HEADERS = ["host", "content-length", "connection", "transfer-encoding"];
const BAD_KEYS = ["__proto__", "constructor", "prototype"];
const TRAVERSAL = /\.\.|%2e|%2f|%5c|\\/i;
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]{1,64}$/;
const SECRET =
  /(bearer\s+[\w.~+/=-]+|(?:authorizationKey|sharedKey|radiusServerSecret|sasUrl|value|token|secret|password|access_token|sig)["']?\s*[:=]\s*["']?[^"',}&\s]{3,})/gi;
const CONTROL = /[\u0000-\u001f\u007f\u2028\u2029]/;

/** Maximum accepted JSON request body size. */
export const MAX_BODY_BYTES = 1_048_576;

/** Maximum accepted response body size. */
export const MAX_RESPONSE_BYTES = 8_388_608;

/** Largest delay a hostile header can ever request. */
export const MAX_TIMER_MS = 2_147_483_647;

/** Throws an {@link UnsafeInputError}; typed `never` so guards narrow control flow. */
export function fail(message: string): never {
  throw new UnsafeInputError(message);
}

/** HTTP(S) is the only scheme this SDK will ever speak. */
export function isHttp(url: URL): boolean {
  return url.protocol === "https:" || url.protocol === "http:";
}

/** Rejects control characters (CRLF, NUL, separators) in any URL or header part. */
export function noControl(value: string, what: string): void {
  if (CONTROL.test(value)) fail(`CTRL in ${what}`);
}

/**
 * Encode one URL path segment. Traversal markers (`../`, `%2e%2e`, `%2f`, `%5c`,
 * backslashes) and control characters are rejected before encoding, and the
 * encoded result is re-checked for dot segments, so a segment can never escape
 * the endpoint template.
 */
export function encodeSegment(value: string | number | boolean, what = "path parameter"): string {
  const raw = String(value);
  if (raw.length === 0 || raw.length > 256) fail(`Bad ${what}`);
  noControl(raw, what);
  if (TRAVERSAL.test(raw)) fail(`Unsafe path parameter: ${what}`);
  const encoded = encodeURIComponent(raw);
  if (encoded.includes("..")) fail(`Unsafe path parameter: ${what}`);
  return encoded;
}

/** Validate and normalize one request header name. */
export function headerName(name: string): string {
  if (!HEADER_NAME.test(name) || FORBIDDEN_HEADERS.includes(name.toLowerCase())) fail("Bad header name");
  return name;
}

/** Validate one request header value (no CRLF, bounded length). */
export function headerValue(value: string): string {
  noControl(value, "header value");
  if (value.length > 4096) fail("Long header value");
  return value;
}

/** Reject `__proto__`/`constructor`/`prototype` keys at any depth, and deeply nested payloads. */
export function noPollution(value: unknown, depth = 0): void {
  if (depth > 32) fail("Too deep");
  if (value === null || typeof value !== "object") return;
  if (Array.isArray(value)) {
    for (const item of value) noPollution(item, depth + 1);
    return;
  }
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (BAD_KEYS.includes(key)) fail("Polluted payload");
    noPollution(record[key], depth + 1);
  }
}

/** Redact credentials so they can never leak through error messages or logs. */
export function redactSecrets(text: string): string {
  return text.replace(SECRET, (_match, group: string) => {
    if (/^bearer\s/i.test(group)) {
      return "Bearer [REDACTED]";
    }
    const separator = group.search(/[:=]/);
    if (separator <= 0) {
      return "[REDACTED]";
    }
    return `${group.slice(0, separator).replace(/["']$/, "")}=[REDACTED]`;
  });
}

/** Clamp a delay so a hostile header can never park a request forever. */
export function clampDelay(ms: number, ceiling: number): number {
  if (!Number.isFinite(ms) || ms <= 0) return 0;
  return Math.min(Math.round(ms), ceiling, MAX_TIMER_MS);
}

/**
 * Parse `Retry-After` in both RFC 7231 forms: delta-seconds (`"7"`) and the
 * HTTP-date form (`"Wed, 21 Oct 2015 07:28:00 GMT"`). Invalid hints yield 0 so
 * the client falls back to exponential backoff instead of stalling.
 */
export function retryAfterMs(header: string | null, now = Date.now()): number {
  if (header === null) return 0;
  const trimmed = header.trim();
  if (trimmed.length === 0) return 0;
  if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
    const seconds = Number(trimmed);
    return Number.isFinite(seconds) ? seconds * 1000 : 0;
  }
  const at = Date.parse(trimmed);
  if (Number.isNaN(at)) return 0;
  return Math.max(at - now, 0);
}

/** Decode a response body, rejecting malformed JSON on a successful status. */
export function parseBody(text: string, ok: boolean, isText: boolean): unknown {
  const trimmed = text.trim();
  if (trimmed.length === 0) return undefined;
  if (isText) return text;
  try {
    return JSON.parse(trimmed);
  } catch {
    if (ok) throw new ApiError("Malformed JSON response", 200, trimmed.slice(0, 512));
    return text;
  }
}

/** True when an error is an abort (caller signal or per-attempt timeout). */
export function isAbort(error: unknown): boolean {
  if (typeof error !== "object" || error === null || !("name" in error)) return false;
  const name = (error as { name?: unknown }).name;
  return name === "AbortError" || name === "TimeoutError";
}

/** Normalize any thrown value into a redacted `Error`, preserving its name. */
export function toError(error: unknown): Error {
  if (error instanceof Error) {
    const message = redactSecrets(error.message);
    if (message === error.message) return error;
    const clone = new Error(message);
    clone.name = error.name;
    return clone;
  }
  return new Error("Unknown request failure");
}

/** Promise-based delay between retry attempts. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
