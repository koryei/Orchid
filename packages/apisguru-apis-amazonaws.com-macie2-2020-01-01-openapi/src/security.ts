/**
 * Hardening primitives shared by the zero-dependency SDK client and the
 * semantic MCP server.
 *
 * Every value that leaves the process (request paths, query strings, headers,
 * JSON bodies) or enters an error message passes through one of these
 * functions, so the exploit classes below are neutralised once, in one place:
 *
 * - SSRF / origin override: {@link assertSafeBaseUrl}
 * - path traversal: {@link encodePathSegment}
 * - prototype pollution: {@link sanitizeJson}
 * - CRLF / header injection: {@link sanitizeHeader}
 * - resource exhaustion (ReDoS-adjacent payloads, deep nesting): depth, length
 *   and byte budgets enforced by {@link sanitizeJson} and {@link isSafeJsonValue}
 * - token leakage: {@link redactSecrets}
 */

/** Object keys that can rewrite a prototype when a payload is merged. */
const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "prototype", "constructor"]);

/** Maximum nesting depth accepted for a JSON request body. */
export const MAX_JSON_DEPTH = 32;
/** Maximum serialised size of a JSON request body (1 MiB). */
export const MAX_BODY_BYTES = 1_048_576;
/** Maximum length of a single path or query parameter. */
export const MAX_PARAM_LENGTH = 2_048;
/** Maximum length of a single header value. */
export const MAX_HEADER_VALUE_LENGTH = 8_192;

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const ENCODER = new TextEncoder();

/** Byte length of a UTF-8 string. */
export function byteLength(text: string): number {
  return ENCODER.encode(text).length;
}

/**
 * Parse and validate a base URL.
 *
 * Rejects non-HTTP schemes, embedded credentials (`user@host` overrides), and
 * query or fragment components that could smuggle a second origin.
 */
export function assertSafeBaseUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.username.length > 0 || url.password.length > 0) {
    throw new Error("Base URL must not embed credentials");
  }
  if (url.search.length > 0 || url.hash.length > 0) {
    throw new Error("Base URL must not contain a query or fragment");
  }
  if (url.hostname.length === 0) {
    throw new Error("Base URL must include a host");
  }
  return url;
}

/**
 * Encode one path parameter, refusing traversal and separator payloads.
 *
 * The value is percent-decoded up to three times before the check so that
 * `..%2f`, `%2e%2e%2f` and double-encoded variants are all caught.
 */
export function encodePathSegment(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.length > MAX_PARAM_LENGTH) {
    throw new Error("Path parameter too long");
  }
  if (CONTROL_CHARS.test(raw)) {
    throw new Error("Unsafe path parameter");
  }
  let decoded = raw;
  for (let round = 0; round < 3; round += 1) {
    if (
      decoded.includes("..") ||
      decoded.includes("/") ||
      decoded.includes("\\") ||
      decoded.includes("\u0000")
    ) {
      throw new Error("Unsafe path parameter");
    }
    let next: string;
    try {
      next = decodeURIComponent(decoded);
    } catch {
      break;
    }
    if (next === decoded) {
      break;
    }
    decoded = next;
  }
  return encodeURIComponent(raw);
}

/** Validate a header name/value pair, refusing CRLF, NUL and oversized values. */
export function sanitizeHeader(name: string, value: string): readonly [string, string] {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (value.includes("\u0000")) {
    throw new Error("Invalid NUL byte in header value");
  }
  if (value.length > MAX_HEADER_VALUE_LENGTH) {
    throw new Error("Header value too long");
  }
  return [name, value];
}

/** Validate one query-string key/value, refusing control characters. */
export function sanitizeQueryEntry(key: string, value: string): readonly [string, string] {
  if (UNSAFE_KEYS.has(key)) {
    throw new Error(`Unsafe query parameter: ${key}`);
  }
  if (CONTROL_CHARS.test(key) || CONTROL_CHARS.test(value)) {
    throw new Error("Unsafe control character in query parameter");
  }
  if (key.length > MAX_PARAM_LENGTH || value.length > MAX_PARAM_LENGTH) {
    throw new Error("Query parameter too long");
  }
  return [key, value];
}

/** True when a key can rewrite a prototype if the payload is merged. */
export function isUnsafeKey(key: string): boolean {
  return UNSAFE_KEYS.has(key);
}

/**
 * Deep-copy a JSON value while dropping prototype-polluting keys and
 * enforcing the depth, key-length and value budgets.
 */
export function sanitizeJson(value: unknown, depth = 0): unknown {
  if (depth > MAX_JSON_DEPTH) {
    throw new Error("JSON payload nesting too deep");
  }
  if (value === null || typeof value === "string" || typeof value === "boolean") {
    if (typeof value === "string" && value.length > MAX_BODY_BYTES) {
      throw new Error("JSON string value too long");
    }
    return value;
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new Error("Non-finite number in JSON payload");
    }
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((entry) => (entry === undefined ? null : sanitizeJson(entry, depth + 1)));
  }
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (UNSAFE_KEYS.has(key) || entry === undefined) {
        continue;
      }
      if (key.length > MAX_PARAM_LENGTH) {
        throw new Error("JSON key too long");
      }
      out[key] = sanitizeJson(entry, depth + 1);
    }
    return out;
  }
  throw new Error("Unsupported JSON value");
}

/** Serialise a request body after sanitising it and enforcing the byte budget. */
export function serializeJsonBody(value: unknown): string {
  const text = JSON.stringify(sanitizeJson(value));
  if (text === undefined) {
    throw new Error("JSON payload is not serialisable");
  }
  if (byteLength(text) > MAX_BODY_BYTES) {
    throw new Error("JSON payload too large");
  }
  return text;
}

/** Non-throwing predicate used by the MCP Zod schemas. */
export function isSafeJsonValue(value: unknown): boolean {
  try {
    const text = JSON.stringify(sanitizeJson(value));
    return text !== undefined && byteLength(text) <= MAX_BODY_BYTES;
  } catch {
    return false;
  }
}

/** Non-throwing predicate for a single path/query string parameter. */
export function isSafeParam(value: string): boolean {
  if (value.length === 0 || value.length > MAX_PARAM_LENGTH) {
    return false;
  }
  if (CONTROL_CHARS.test(value)) {
    return false;
  }
  let decoded = value;
  for (let round = 0; round < 3; round += 1) {
    if (decoded.includes("..")) {
      return false;
    }
    let next: string;
    try {
      next = decodeURIComponent(decoded);
    } catch {
      return true;
    }
    if (next === decoded) {
      return true;
    }
    decoded = next;
  }
  return !decoded.includes("..");
}

const SECRET_PATTERNS: readonly RegExp[] = [
  /\b(bearer)\s+[A-Za-z0-9._~+/=-]{4,}/gi,
  /\b(authorization|proxy-authorization|access[-_]?token|refresh[-_]?token|id[-_]?token|token|secret|password|api[-_]?key|credential)s?\b\s*[:=]\s*"?[^\s",;]{4,}"?/gi,
  /\b(x-amz-security-token|x-api-key)\b\s*[:=]\s*"?[^\s",;]{4,}"?/gi,
];

/**
 * Remove credentials from a message before it is thrown or logged.
 *
 * Error text never carries an auth token, so this is the last line of defence
 * for messages that originate from a server response or a fetch failure.
 */
export function redactSecrets(text: string): string {
  let out = text;
  for (const pattern of SECRET_PATTERNS) {
    out = out.replace(pattern, (_match, label: string) => `${label} [redacted]`);
  }
  return out;
}

/** True when any object key anywhere in the value can rewrite a prototype. */
export function containsUnsafeKey(value: unknown, depth = 0): boolean {
  if (depth > MAX_JSON_DEPTH || value === null || typeof value !== "object") {
    return false;
  }
  if (Array.isArray(value)) {
    return value.some((entry) => containsUnsafeKey(entry, depth + 1));
  }
  const record = value as Record<string, unknown>;
  const ownKeys = Reflect.ownKeys(record);
  for (const key of ownKeys) {
    if (typeof key === "string" && UNSAFE_KEYS.has(key)) {
      return true;
    }
    if (containsUnsafeKey(record[String(key)], depth + 1)) {
      return true;
    }
  }
  return false;
}
