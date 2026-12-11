/**
 * Hardening helpers shared by the SDK client and the MCP tool layer.
 *
 * Every helper fails closed with a short, static message so that attacker
 * controlled input (path ids, header values, query values, JSON bodies) can
 * never be reflected back into an error message, a log line or a header.
 */

/** Maximum accepted length for a single path segment. */
export const MAX_SEGMENT_LENGTH = 256;

/** Maximum accepted length for a query parameter value. */
export const MAX_QUERY_LENGTH = 2048;

/** Maximum accepted length for a header value. */
export const MAX_HEADER_LENGTH = 4096;

/** Maximum accepted length for a JSON request body. */
export const MAX_BODY_LENGTH = 1_048_576;

/** Maximum accepted nesting depth for a JSON request body. */
export const MAX_BODY_DEPTH = 32;

const KEY_NAME_LIMIT = 128;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const CRLF = /[\r\n]/;
const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Header names are RFC 7230 tokens; anything else is rejected. */
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;

/**
 * Reject CR/LF/NUL and other control characters in a header value or name.
 * The message never echoes the offending value.
 */
export function assertHeaderSafe(value: string, label = "header value"): string {
  if (value.length > MAX_HEADER_LENGTH) {
    throw new Error(`Rejected ${label}: exceeds length limit`);
  }
  if (CRLF.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Rejected ${label}: control character`);
  }
  return value;
}

/** Validate a header name against the RFC token grammar. */
export function assertHeaderName(name: string): string {
  if (name.length > KEY_NAME_LIMIT) {
    throw new Error("Rejected header name: exceeds length limit");
  }
  if (!HEADER_NAME.test(name)) {
    throw new Error("Rejected header name: invalid token characters");
  }
  return name;
}

/**
 * Validate one path segment.
 *
 * Rejects empty, dot segments, separators, backslashes, percent-encoded
 * traversal (`%2e%2e`, `%2f`, `%5c`) and control characters before encoding.
 */
export function pathSegment(value: string): string {
  if (value.length === 0 || value === "." || value === "..") {
    throw new Error("Invalid path segment");
  }
  if (value.length > MAX_SEGMENT_LENGTH) {
    throw new Error("Invalid path segment: exceeds length limit");
  }
  if (/[/\\?#]/.test(value) || CONTROL_CHARS.test(value)) {
    throw new Error("Invalid path segment: forbidden character");
  }
  let decoded = value;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    throw new Error("Invalid path segment: malformed percent-encoding");
  }
  if (/[/\\?#\u0000-\u001f\u007f]/.test(decoded)) {
    throw new Error("Invalid path segment: encoded separator");
  }
  if (decoded.replace(/\./g, "").length === 0) {
    throw new Error("Invalid path segment: traversal blocked");
  }
  return encodeURIComponent(value);
}

/** Validate and stringify a query parameter value. */
export function queryValue(value: string | number | boolean): string {
  const text = String(value);
  if (text.length > MAX_QUERY_LENGTH) {
    throw new Error("Rejected query value: exceeds length limit");
  }
  if (CONTROL_CHARS.test(text)) {
    throw new Error("Rejected query value: control characters");
  }
  return text;
}

/** Recursively reject prototype-polluting keys, excessive depth and size. */
export function assertSafeJson(value: unknown, depth = 0): void {
  if (depth > MAX_BODY_DEPTH) {
    throw new Error("Rejected request body: nesting too deep");
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertSafeJson(item, depth + 1);
    }
    return;
  }
  const proto = Object.getPrototypeOf(value) as unknown;
  if (proto !== Object.prototype && proto !== null) {
    throw new Error("Rejected request body: non-plain object");
  }
  for (const key of Object.keys(value)) {
    if (DANGEROUS_KEYS.has(key)) {
      throw new Error("Rejected request body: prototype pollution key");
    }
    if (key.length > KEY_NAME_LIMIT || CONTROL_CHARS.test(key)) {
      throw new Error("Rejected request body: invalid key");
    }
    assertSafeJson((value as Record<string, unknown>)[key], depth + 1);
  }
}

/** Serialise a JSON body after safety checks, enforcing a byte budget. */
export function serializeBody(body: unknown): string {
  assertSafeJson(body);
  const text = JSON.stringify(body) ?? "null";
  if (text.length > MAX_BODY_LENGTH) {
    throw new Error("Rejected request body: exceeds size limit");
  }
  return text;
}

/** True when a key would pollute an object prototype if assigned. */
export function isDangerousKey(key: string): boolean {
  return DANGEROUS_KEYS.has(key);
}
