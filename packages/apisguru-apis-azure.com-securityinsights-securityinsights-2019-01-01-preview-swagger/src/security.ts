/**
 * Shared zero-dependency hardening primitives for the Security Insights SDK:
 * URL/header sanitisation, path-segment encoding, prototype-pollution guards,
 * retry/backoff math and credential redaction.
 */

/** Maximum length accepted for a single path parameter. */
export const maxParamLength = 512;
/** Maximum length accepted for a single query parameter value. */
export const maxQueryValueLength = 2048;
/** Maximum object nesting accepted for JSON payloads. */
export const maxPayloadDepth = 32;
/** Upper bound applied to any computed retry delay. */
export const maxRetryDelayMs = 30_000;
/** Keys that would enable prototype pollution if copied. */
export const forbiddenKeys: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
/** RFC 7230 header-name token characters. */
export const headerName = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
/** Allowed query parameter names. */
export const queryKeyPattern = /^[A-Za-z0-9_$.\-[\]]+$/;
/** Control characters, including CR and LF. */
export const controlChars = /[\u0000-\u001f\u007f]/;
/** Field names whose values may hold credentials. */
export const sensitiveKey = /(?:authorization|cookie|token|secret|password|credential|api[-_]?key)/i;
/** Placeholder written instead of a secret. */
export const redacted = "[REDACTED]";
/** HTTP statuses worth retrying. */
export const retryableStatus: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Validate a header value, rejecting CRLF and other control characters. */
export function sanitizeHeaderValue(value: string): string {
  if (controlChars.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Validate a header name against RFC 7230 token characters. */
export function sanitizeHeaderName(name: string): string {
  if (!headerName.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Reject credentials, query strings and non-HTTP protocols in a base URL. */
export function normalizeBaseUrl(baseUrl: string): URL {
  const parsed = new URL(baseUrl);
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${parsed.protocol}`);
  }
  if (parsed.username.length > 0 || parsed.password.length > 0) {
    throw new Error("Base URL must not contain credentials");
  }
  if (parsed.search.length > 0 || parsed.hash.length > 0) {
    throw new Error("Base URL must not contain a query or fragment");
  }
  return parsed;
}

/** Decode up to three layers of percent-encoding to expose disguised traversal. */
function decodeRepeatedly(raw: string): string {
  let current = raw;
  for (let round = 0; round < 3; round += 1) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      return current;
    }
    if (next === current) {
      return current;
    }
    current = next;
  }
  return current;
}

/**
 * Encode one path parameter, rejecting traversal (raw or percent-encoded),
 * path separators, control characters and oversized values.
 */
export function safeSegment(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length === 0 || raw.length > maxParamLength) {
    throw new Error("Invalid path parameter length");
  }
  if (controlChars.test(raw)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  const decoded = decodeRepeatedly(raw);
  if (
    decoded === "." ||
    decoded === ".." ||
    decoded.includes("..") ||
    decoded.includes("/") ||
    decoded.includes("\\")
  ) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/** Validate one query parameter value. */
export function safeQueryValue(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length > maxQueryValueLength || controlChars.test(raw)) {
    throw new Error("Unsafe query parameter value");
  }
  return raw;
}

/**
 * Deep-copy a JSON payload while rejecting prototype-polluting keys and
 * pathological nesting.
 */
export function sanitizeJson(value: unknown, depth = 0): unknown {
  if (depth > maxPayloadDepth) {
    throw new Error("Payload nesting too deep");
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeJson(item, depth + 1));
  }
  const source = value as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(source)) {
    if (forbiddenKeys.has(key)) {
      throw new Error(`Unsafe object key: ${key}`);
    }
    out[key] = sanitizeJson(source[key], depth + 1);
  }
  return out;
}

/** Mask credential-looking substrings inside free-form text. */
export function redactText(value: string): string {
  return value
    .replace(/Bearer\s+\S+/gi, "Bearer [REDACTED]")
    .replace(/([?&](?:token|access_token|refresh_token|sig|key|code)=)[^&\s]+/gi, "$1[REDACTED]")
    .replace(/\b(?:eyJ[A-Za-z0-9_-]{8,}|sk-[A-Za-z0-9_-]{8,})\b/g, "[REDACTED]");
}

/** Mask credential-looking fields so they never reach logs or error messages. */
export function redactSecrets(value: unknown, depth = 0): unknown {
  if (depth > maxPayloadDepth) {
    return "[TRUNCATED]";
  }
  if (typeof value === "string") {
    return redactText(value);
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactSecrets(item, depth + 1));
  }
  const source = value as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(source)) {
    if (forbiddenKeys.has(key)) {
      continue;
    }
    out[key] = sensitiveKey.test(key) ? redacted : redactSecrets(source[key], depth + 1);
  }
  return out;
}

/**
 * Compute the delay before the next retry attempt.
 *
 * Honours `Retry-After` in both RFC 7231 forms (delta-seconds and HTTP-date),
 * falls back to capped exponential backoff when the header is absent, zero,
 * negative or unparseable, and never exceeds {@link maxRetryDelayMs}.
 */
export function retryAfterMs(
  headerValue: string | null,
  attempt: number,
  baseDelayMs: number,
  now: number = Date.now()
): number {
  const exponent = Math.max(0, attempt - 1);
  const fallback = Math.min(baseDelayMs * 2 ** exponent, maxRetryDelayMs);
  if (headerValue === null) {
    return fallback;
  }
  const trimmed = headerValue.trim();
  if (/^\d+$/.test(trimmed)) {
    const seconds = Number(trimmed);
    return seconds > 0 ? Math.min(seconds * 1000, maxRetryDelayMs) : fallback;
  }
  const when = Date.parse(trimmed);
  if (Number.isNaN(when)) {
    return fallback;
  }
  const delta = when - now;
  return delta > 0 ? Math.min(delta, maxRetryDelayMs) : fallback;
}

/**
 * True for failures worth retrying: aborted/timeout signals, undici network
 * errors (`TypeError`) and broken response streams. Validation errors thrown by
 * this SDK are plain `Error` instances and are therefore never retried.
 */
export function isTransientError(error: unknown): boolean {
  if (error instanceof TypeError) {
    return true;
  }
  if (error instanceof Error) {
    return error.name === "AbortError" || error.name === "TimeoutError";
  }
  return false;
}

/** Promise-based delay used by retry backoff. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
