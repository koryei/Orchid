/**
 * Hardening primitives shared by the SDK client, the MCP server and the
 * hostile red-team regression suite.
 *
 * Every helper either returns a neutralised value or throws a
 * {@link SecurityError}. None of them ever echoes a credential into an error
 * message.
 */

/** Maximum nesting depth accepted in a JSON payload. */
export const MAX_PAYLOAD_DEPTH = 24;
/** Maximum length accepted for a single string value. */
export const MAX_STRING_LENGTH = 8192;
/** Maximum number of entries accepted in a single object or array. */
export const MAX_PAYLOAD_ENTRIES = 256;

const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const MAX_DECODE_PASSES = 3;

/** Raised when hostile input is refused. */
export class SecurityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SecurityError";
  }
}

/** True for keys that could rewrite an object prototype. */
export function isForbiddenKey(key: string): boolean {
  return FORBIDDEN_KEYS.has(key);
}

/** Validate an HTTP header name (RFC 7230 token). */
export function assertSafeHeaderName(name: string): string {
  if (name.length === 0 || name.length > 128 || !HEADER_NAME.test(name)) {
    throw new SecurityError("Invalid header name");
  }
  return name;
}

/** Validate an HTTP header value, refusing CRLF and NUL injection. */
export function assertSafeHeaderValue(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new SecurityError("Invalid CRLF sequence in header value");
  }
  if (value.length > MAX_STRING_LENGTH) {
    throw new SecurityError("Header value too long");
  }
  return value;
}

/** Replace every occurrence of a known secret with a fixed marker. */
export function redactSecrets(text: string, secrets: readonly (string | undefined)[]): string {
  let out = text;
  for (const secret of secrets) {
    if (secret === undefined || secret.length < 4) continue;
    out = out.split(secret).join("[redacted]");
  }
  return out;
}

/** Parse an API origin, refusing non-HTTP schemes and embedded credentials. */
export function assertSafeOrigin(raw: string): URL {
  const origin = new URL(raw);
  if (origin.protocol !== "https:" && origin.protocol !== "http:") {
    throw new SecurityError(`Unsupported protocol: ${origin.protocol}`);
  }
  if (origin.username.length > 0 || origin.password.length > 0) {
    throw new SecurityError("Credentials in base URL are not allowed");
  }
  return origin;
}

/** Decode a path parameter once, refusing malformed percent-encoding. */
export function decodePathSegment(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    throw new SecurityError("Malformed percent-encoding in path parameter");
  }
}

/**
 * Fully decode a value so encoded traversal cannot slip through a second
 * decoding pass performed by an upstream server.
 */
function fullyDecode(raw: string): string {
  let current = raw;
  for (let pass = 0; pass < MAX_DECODE_PASSES; pass += 1) {
    const next = decodePathSegment(current);
    if (next === current) return next;
    current = next;
  }
  return current;
}

/**
 * Validate and encode one path parameter.
 *
 * The value is decoded repeatedly first, so `%2e%2e%2f`, `%2F`, `%252e` and
 * other double-encoded traversal payloads are refused like a literal `../`.
 * The rejected value is never echoed back in the error message.
 */
export function assertSafePathSegment(value: string | number | boolean): string {
  const raw = String(value);
  const decoded = fullyDecode(raw);
  if (
    decoded.includes("/") ||
    decoded.includes("\\") ||
    decoded.includes("..") ||
    decoded.includes(":") ||
    decoded.includes("@")
  ) {
    throw new SecurityError("Unsafe path parameter");
  }
  if (CONTROL_CHARS.test(decoded)) {
    throw new SecurityError("Control characters in path parameter");
  }
  return encodeURIComponent(raw);
}

function checkBounds(value: unknown, depth: number): void {
  if (depth > MAX_PAYLOAD_DEPTH) {
    throw new SecurityError("Payload nesting too deep");
  }
  if (typeof value === "string") {
    if (value.length > MAX_STRING_LENGTH) {
      throw new SecurityError("Payload string too long");
    }
    return;
  }
  if (value === null || typeof value !== "object") return;
  if (Array.isArray(value)) {
    if (value.length > MAX_PAYLOAD_ENTRIES) {
      throw new SecurityError("Payload array too long");
    }
    for (const item of value) checkBounds(item, depth + 1);
    return;
  }
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record);
  if (keys.length > MAX_PAYLOAD_ENTRIES) {
    throw new SecurityError("Payload object has too many keys");
  }
  for (const key of keys) {
    if (isForbiddenKey(key)) {
      throw new SecurityError(`Forbidden payload key: ${key}`);
    }
    checkBounds(record[key], depth + 1);
  }
}

/**
 * Walk a payload and refuse prototype-polluting keys, excessive nesting,
 * oversized strings and unbounded collections.
 */
export function assertBoundedPayload(value: unknown, depth = 0): void {
  checkBounds(value, depth);
}

function sanitize(value: unknown, depth: number): unknown {
  if (depth > MAX_PAYLOAD_DEPTH) {
    throw new SecurityError("Payload nesting too deep");
  }
  if (Array.isArray(value)) {
    if (value.length > MAX_PAYLOAD_ENTRIES) {
      throw new SecurityError("Payload array too long");
    }
    return value.map((item) => sanitize(item, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      if (isForbiddenKey(key)) continue;
      out[key] = sanitize(item, depth + 1);
    }
    return out;
  }
  return value;
}

/**
 * Copy a payload into a plain object, dropping prototype-polluting keys and
 * refusing hostile nesting. The returned object always has `Object.prototype`.
 */
export function safeRecord(value: unknown): Record<string, unknown> {
  const result = sanitize(value, 0);
  if (result === null || typeof result !== "object" || Array.isArray(result)) return {};
  return result as Record<string, unknown>;
}
