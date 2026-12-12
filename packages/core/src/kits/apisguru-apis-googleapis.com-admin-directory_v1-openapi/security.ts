/**
 * Hardened request-building primitives shared by the SDK client and the MCP
 * server.
 *
 * Every helper here is written for hostile input: untrusted path parameters,
 * query keys, header names/values, bearer tokens and JSON payloads. All
 * regular expressions are linear-time (no nested quantifiers) so adversarial
 * strings cannot trigger catastrophic backtracking, and all recursive walks
 * are depth-limited so deeply nested payloads cannot exhaust the stack.
 */

/** Keys that can mutate an object's prototype chain when merged naively. */
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** RFC 7230 `token` production: the only characters legal in a header name. */
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;

/** Query parameter names: letters, digits, dot, dash, underscore and brackets. */
const QUERY_KEY = /^[A-Za-z0-9_.\-[\]]+$/;

/** C0 controls plus NUL: the characters that break out of a header or path. */
const CONTROL = /[\r\n\0]/;

/** Percent-encoded slashes, backslashes, NUL and CRLF inside a path segment. */
const ENCODED_SEPARATOR = /%2f|%5c|%00|%0d|%0a/i;

/** Dot segments, in both their literal and percent-encoded spellings. */
const DOT_SEGMENTS: ReadonlySet<string> = new Set([".", "..", "%2e", "%2e%2e", ".%2e", "%2e."]);

/** Maximum path parameter length accepted before encoding. */
export const MAX_PATH_PARAM = 2048;

/** Maximum object/array nesting accepted in a request body. */
export const MAX_PAYLOAD_DEPTH = 16;

/** Maximum string length accepted for a single MCP payload value. */
export const MAX_PAYLOAD_STRING = 8192;

/** Returns true when `key` is a prototype-polluting property name. */
export function isForbiddenKey(key: string): boolean {
  return FORBIDDEN_KEYS.has(key);
}

/**
 * Validates a header name/value pair and returns the value unchanged.
 * Rejects malformed names, prototype-polluting names and CR/LF/NUL injection.
 */
export function assertSafeHeader(name: string, value: string): string {
  if (!HEADER_NAME.test(name) || isForbiddenKey(name.toLowerCase())) {
    throw new Error(`Unsafe header name: ${JSON.stringify(name)}`);
  }
  if (CONTROL.test(value)) {
    throw new Error(`Header ${name} must not contain control characters`);
  }
  return value;
}

/**
 * Validates a query parameter name. Prototype-polluting names and names that
 * cannot be represented on the wire are rejected.
 */
export function assertSafeQueryKey(key: string): void {
  if (isForbiddenKey(key) || !QUERY_KEY.test(key)) {
    throw new Error(`Unsafe query parameter name: ${JSON.stringify(key)}`);
  }
}

/**
 * Validates a raw (still encoded) path parameter without encoding it.
 * Rejects control characters, oversized values, empty segments, backslashes
 * and dot segments in their literal and percent-encoded (`%2e`, `%2f`, `%5c`)
 * forms.
 */
export function assertSafePathParam(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (raw.length > MAX_PATH_PARAM) {
    throw new Error("Path parameter is too long");
  }
  if (CONTROL.test(raw)) {
    throw new Error("Path parameter must not contain control characters");
  }
  for (const segment of raw.split("/")) {
    if (segment.length === 0) {
      throw new Error("Path parameter must not contain empty segments");
    }
    if (DOT_SEGMENTS.has(segment.toLowerCase())) {
      throw new Error(`Unsafe path parameter segment: ${JSON.stringify(segment)}`);
    }
    if (ENCODED_SEPARATOR.test(segment) || segment.includes("\\")) {
      throw new Error(`Unsafe path parameter segment: ${JSON.stringify(segment)}`);
    }
  }
  return raw;
}

/**
 * Validates a base URL string: only http(s), no embedded credentials, no
 * query or fragment (which would let a caller smuggle an origin override).
 * Returns the original string unchanged.
 */
export function assertSafeBaseUrlString(baseUrl: string): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  if (base.username.length > 0 || base.password.length > 0) {
    throw new Error("Base URL must not embed credentials");
  }
  if (base.search.length > 0 || base.hash.length > 0) {
    throw new Error("Base URL must not contain a query string or fragment");
  }
  return baseUrl;
}

/**
 * Encodes one templated path parameter segment by segment.
 *
 * Slashes are preserved (Google resource names embed them) but every segment
 * is validated first, so `../`, `%2e%2e`, `%2f`, `%5c` and CRLF vectors are
 * rejected instead of silently rewritten.
 */
export function encodePathValue(raw: string): string {
  assertSafePathParam(raw);
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

/**
 * Deep-copies a JSON payload while dropping prototype-polluting keys and
 * rejecting pathologically deep structures before serialization.
 */
export function sanitizePayload(value: unknown, depth = 0): unknown {
  if (depth > MAX_PAYLOAD_DEPTH) {
    throw new Error("Request body nesting exceeds the supported depth");
  }
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizePayload(entry, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      if (isForbiddenKey(key)) {
        continue;
      }
      out[key] = sanitizePayload(entry, depth + 1);
    }
    return out;
  }
  return value;
}

const BEARER = /\bBearer\s+[A-Za-z0-9._~+/=-]+/gi;
const SECRET_QUERY =
  /([?&](?:access_token|id_token|refresh_token|token|api_key|apikey|key|client_secret|password)=)[^&\s]*/gi;

/** Redacts bearer tokens and secret query values from anything logged. */
export function redactSecrets(text: string): string {
  return text.replace(BEARER, "Bearer [redacted]").replace(SECRET_QUERY, "$1[redacted]");
}

/**
 * Inspects an untrusted payload for denial-of-service shapes: excessive
 * nesting, oversized strings/arrays/objects and prototype-polluting keys.
 * Returns a human readable problem description, or `null` when acceptable.
 */
export function inspectPayload(value: unknown, depth = 0): string | null {
  if (depth > 8) {
    return "payload nesting is too deep";
  }
  if (typeof value === "string") {
    return value.length > MAX_PAYLOAD_STRING ? "string value is too long" : null;
  }
  if (Array.isArray(value)) {
    if (value.length > 512) {
      return "array is too long";
    }
    for (const entry of value) {
      const problem = inspectPayload(entry, depth + 1);
      if (problem !== null) {
        return problem;
      }
    }
    return null;
  }
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value);
    if (entries.length > 128) {
      return "object has too many keys";
    }
    for (const [key, entry] of entries) {
      if (isForbiddenKey(key)) {
        return `forbidden key ${JSON.stringify(key)}`;
      }
      const problem = inspectPayload(entry, depth + 1);
      if (problem !== null) {
        return problem;
      }
    }
  }
  return null;
}
