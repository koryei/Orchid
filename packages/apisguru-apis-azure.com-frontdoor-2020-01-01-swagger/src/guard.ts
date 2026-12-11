/**
 * Shared input hardening used by the SDK client and the MCP server: path and
 * header encoding, prototype-pollution screening, payload limits and secret
 * redaction. Kept dependency-free so it compiles into the tiny bundle.
 */

/** Maximum length of a single path parameter. */
export const MAX_PATH_PARAM = 256;

/** Maximum nesting depth accepted in a JSON payload. */
export const MAX_DEPTH = 24;

/** Maximum serialised size of a JSON payload, in characters. */
export const MAX_PAYLOAD_CHARS = 1_000_000;

/** Object keys that can mutate a prototype when merged into an object. */
const POLLUTED: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

const CRLF = /[\r\n]/;
const CONTROL = /[\u0000-\u001f\u007f]/;
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const RESERVED = /[/\\?#]/;
const ENCODED_TRAVERSAL = /%2e|%2f|%5c|%00/i;
const TRAVERSAL = /\.\.|[/\\?#\u0000]/;

/** True when a key would mutate a prototype if merged into an object. */
export function isPollutedKey(key: string): boolean {
  return POLLUTED.has(key);
}

/**
 * True when a path parameter is free of traversal, separators, encoded
 * escapes and control characters.
 */
export function isSafeSegment(value: string): boolean {
  if (value.length === 0 || value.length > MAX_PATH_PARAM) {
    return false;
  }
  if (CRLF.test(value) || CONTROL.test(value)) {
    return false;
  }
  if (RESERVED.test(value) || TRAVERSAL.test(value) || ENCODED_TRAVERSAL.test(value)) {
    return false;
  }
  let decoded = value;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    return true;
  }
  return !TRAVERSAL.test(decoded) && !ENCODED_TRAVERSAL.test(decoded);
}

/** Encode one path segment, rejecting anything that could escape the route. */
export function encodeSegment(value: string): string {
  if (CRLF.test(value)) {
    throw new Error("Invalid CRLF sequence");
  }
  if (CONTROL.test(value)) {
    throw new Error("Invalid control character in path parameter");
  }
  if (!isSafeSegment(value)) {
    throw new Error("Unsafe path parameter");
  }
  return encodeURIComponent(value);
}

/** Validate a header name/value pair before it reaches `Headers`. */
export function assertHeader(name: string, value: string): void {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  if (CRLF.test(value) || CONTROL.test(value)) {
    throw new Error("Invalid CRLF sequence");
  }
}

/** True when any object in `value` carries a prototype-mutating key. */
export function hasPollutedKey(value: unknown, depth = 0): boolean {
  if (depth > MAX_DEPTH || value === null || typeof value !== "object") {
    return false;
  }
  if (Array.isArray(value)) {
    return value.some((item) => hasPollutedKey(item, depth + 1));
  }
  for (const key of Object.keys(value as Record<string, unknown>)) {
    if (POLLUTED.has(key)) {
      return true;
    }
    if (hasPollutedKey((value as Record<string, unknown>)[key], depth + 1)) {
      return true;
    }
  }
  return false;
}

/** True when `value` nests deeper than `limit`. */
export function exceedsDepth(value: unknown, limit = MAX_DEPTH, depth = 0): boolean {
  if (depth > limit) {
    return true;
  }
  if (value === null || typeof value !== "object") {
    return false;
  }
  const children: readonly unknown[] = Array.isArray(value) ? value : Object.values(value as Record<string, unknown>);
  return children.some((child) => exceedsDepth(child, limit, depth + 1));
}

/** Reject payloads that are too deep, too large or prototype-polluting. */
export function assertSafePayload(value: unknown): void {
  if (value === undefined) {
    return;
  }
  if (hasPollutedKey(value)) {
    throw new Error("Prototype pollution key rejected");
  }
  if (exceedsDepth(value)) {
    throw new Error("Payload exceeds maximum nesting depth");
  }
  const text = JSON.stringify(value);
  if (text !== undefined && text.length > MAX_PAYLOAD_CHARS) {
    throw new Error("Payload exceeds maximum size");
  }
}

/** Remove a secret from a message before it is surfaced or logged. */
export function redact(message: string, secret: string | undefined): string {
  if (!secret || secret.length === 0) {
    return message;
  }
  return message.split(secret).join("[redacted]");
}
