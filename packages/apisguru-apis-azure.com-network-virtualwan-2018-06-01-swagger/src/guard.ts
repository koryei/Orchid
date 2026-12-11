/**
 * Request hardening helpers shared by the SDK client and the MCP server.
 *
 * Keeps header/CRLF injection, path traversal, origin (SSRF) checks,
 * prototype-pollution scrubbing, payload budget limits, secret redaction and
 * the retry policy in one auditable place.
 */

/** Path parameters accepted by the templated routes. */
export type PathValue = string | number | boolean;

/** HTTP status codes that are safe to retry. */
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/** Control characters that enable header/CRLF injection. */
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** CRLF sequences specifically. */
const CRLF = /[\r\n]/;

/** RFC 7230 token characters allowed in a header name. */
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;

/** Keys that can mutate a prototype when merged into an object. */
const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/**
 * Characters that would let a path parameter rewrite the request target:
 * traversal markers (raw and percent-encoded), separators, authority/userinfo
 * delimiters and query/fragment openers.
 */
const UNSAFE_PATH = /(?:\.\.|\/|\\|%2e|%2f|%5c|%00|@|:|\?|#)/i;

/** Maximum accepted JSON payload size in characters. */
export const MAX_PAYLOAD_BYTES = 1_048_576;

/** Maximum accepted JSON nesting depth. */
export const MAX_PAYLOAD_DEPTH = 32;

/** Maximum accepted number of entries in a tags/record object. */
export const MAX_RECORD_ENTRIES = 32;

/** Maximum accepted length of a single record/tag value. */
export const MAX_RECORD_VALUE_LENGTH = 512;

/** True when `key` cannot pollute an object prototype. */
export function isSafeKey(key: string): boolean {
  return !DANGEROUS_KEYS.has(key);
}

/** Throws when `key` is a prototype-pollution vector. */
export function assertSafeKey(key: string): void {
  if (!isSafeKey(key)) {
    throw new Error(`Unsafe object key: ${key}`);
  }
}

/** Validates an HTTP header name (rejects CRLF/space injection). */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name: ${name}`);
  }
  return name;
}

/** Rejects CRLF/control characters in a header value (header injection). */
export function sanitizeHeaderValue(value: string): string {
  if (CRLF.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

/**
 * Rejects traversal segments (raw, encoded or double encoded) and
 * URL-encodes a path parameter.
 */
export function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  let decoded: string;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  if (
    raw.length === 0 ||
    raw === "." ||
    decoded === "." ||
    UNSAFE_PATH.test(raw) ||
    UNSAFE_PATH.test(decoded) ||
    CONTROL_CHARS.test(raw)
  ) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/** Validates a query-string parameter name. */
export function sanitizeQueryKey(key: string): string {
  assertSafeKey(key);
  if (CONTROL_CHARS.test(key)) {
    throw new Error(`Invalid query parameter name: ${key}`);
  }
  return key;
}

/**
 * Walks a JSON-like value, reporting every object key it encounters.
 *
 * Uses an explicit stack so hostile, deeply nested documents can neither
 * overflow the call stack nor spin the runtime.
 */
export function collectJsonKeys(value: unknown): string[] {
  const keys: string[] = [];
  const stack: unknown[] = [value];
  let visited = 0;
  while (stack.length > 0) {
    visited += 1;
    if (visited > 100_000) {
      throw new Error("JSON payload exceeds maximum node count");
    }
    const node = stack.pop();
    if (Array.isArray(node)) {
      for (const item of node) {
        stack.push(item);
      }
    } else if (node !== null && typeof node === "object") {
      for (const [key, item] of Object.entries(node)) {
        keys.push(key);
        stack.push(item);
      }
    }
  }
  return keys;
}

/** Throws when any nested key is a prototype-pollution vector. */
export function assertNoPollutionKeys(value: unknown): void {
  for (const key of collectJsonKeys(value)) {
    assertSafeKey(key);
  }
}

/** Measured, non-recursive nesting depth check. */
export function assertPayloadDepth(value: unknown, max: number = MAX_PAYLOAD_DEPTH): unknown {
  const stack: [unknown, number][] = [[value, 0]];
  let visited = 0;
  while (stack.length > 0) {
    visited += 1;
    if (visited > 100_000) {
      throw new Error("JSON payload exceeds maximum node count");
    }
    const entry = stack.pop();
    if (!entry) {
      break;
    }
    const [node, depth] = entry;
    if (depth > max) {
      throw new Error("JSON payload exceeds maximum nesting depth");
    }
    if (Array.isArray(node)) {
      for (const item of node) {
        stack.push([item, depth + 1]);
      }
    } else if (node !== null && typeof node === "object") {
      for (const item of Object.values(node)) {
        stack.push([item, depth + 1]);
      }
    }
  }
  return value;
}

/**
 * Deep-copies a JSON-like value while rejecting prototype-pollution keys and
 * enforcing a maximum nesting depth.
 */
export function sanitizeJsonValue(value: unknown, depth = 0): unknown {
  if (depth > MAX_PAYLOAD_DEPTH) {
    throw new Error("JSON payload exceeds maximum nesting depth");
  }
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizeJsonValue(entry, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) {
      throw new Error("Unsafe object prototype in JSON payload");
    }
    const copy: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      assertSafeKey(key);
      copy[key] = sanitizeJsonValue(entry, depth + 1);
    }
    return copy;
  }
  return value;
}

/** Throws when the serialized form of `value` exceeds the payload budget. */
export function assertPayloadSize(value: unknown): unknown {
  const serialized = JSON.stringify(value);
  if (typeof serialized === "string" && serialized.length > MAX_PAYLOAD_BYTES) {
    throw new Error("Payload exceeds maximum size");
  }
  return value;
}

/** Masks bearer tokens and secret-bearing JSON fields in log/error text. */
export function redactSecrets(text: string): string {
  return text
    .replace(/(bearer\s+)[A-Za-z0-9._~+/=-]+/gi, "$1[REDACTED]")
    .replace(/("(?:sharedKey|siteKey|outputBlobSasUrl)"\s*:\s*")[^"]*"/gi, '$1[REDACTED]"');
}

/** True when a failed response may be retried. */
export function isRetryableStatus(status: number): boolean {
  return RETRYABLE_STATUS.has(status);
}

/** Resolves the delay before the next attempt, honouring `Retry-After`. */
export function retryDelayMs(retryAfterHeader: string | null, baseDelayMs: number, attempt: number): number {
  const retryAfter = Number(retryAfterHeader ?? "0");
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    return Math.min(retryAfter * 1000, 2_000);
  }
  return baseDelayMs * (attempt + 1);
}

/** Asserts that a resolved URL stays on the origin of the configured base URL. */
export function assertSameOrigin(candidate: URL, base: URL): void {
  if (candidate.origin !== base.origin || candidate.protocol !== base.protocol) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
}

/** Validates a caller supplied base URL (SSRF surface). */
export function assertSafeBaseUrl(base: URL): void {
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  if (base.username.length > 0 || base.password.length > 0) {
    throw new Error("Base URL must not embed credentials");
  }
  if (base.search.length > 0 || base.hash.length > 0) {
    throw new Error("Base URL must not contain a query string or fragment");
  }
}
