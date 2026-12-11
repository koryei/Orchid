/**
 * Hardening primitives shared by the SDK client and the semantic MCP server.
 * Every helper refuses hostile input instead of echoing it back.
 */

/** Keys that can mutate a prototype when merged into an object. */
export const FORBIDDEN_KEYS: readonly string[] = ["__proto__", "constructor", "prototype"];

/** Longest accepted path parameter, in characters. */
export const MAX_PATH_PARAM = 512;

/** Longest accepted query parameter value, in characters. */
export const MAX_QUERY_VALUE = 2048;

/** Longest accepted request body, in characters. */
export const MAX_PAYLOAD_CHARS = 5 * 1024 * 1024;

/** Deepest accepted JSON nesting. */
export const MAX_JSON_DEPTH = 32;

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const TOKEN_CHARS = /^[A-Za-z0-9\-._~+/=]+$/;
const BEARER = /Bearer\s+\S+/g;
const OPAQUE_CREDENTIAL = /[A-Za-z0-9._~+/=-]{20,}/g;

/** True when the text contains a control character (CR, LF, NUL and alike). */
export function hasControlChars(text: string): boolean {
  return CONTROL_CHARS.test(text);
}

/** Percent-decode repeatedly so `%252e%252e` cannot hide `..`. */
export function decodeRepeated(value: string, rounds = 3): string {
  let current = value;
  for (let index = 0; index < rounds; index += 1) {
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

/** Validate and encode one path parameter. */
export function safeSegment(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.length > MAX_PATH_PARAM) {
    throw new Error("Path parameter too long");
  }
  const decoded = decodeRepeated(raw);
  const unsafe =
    decoded.includes("..") ||
    decoded.includes("/") ||
    decoded.includes("\\") ||
    decoded === "." ||
    hasControlChars(decoded) ||
    hasControlChars(raw);
  if (unsafe) {
    throw new Error("Unsafe path parameter");
  }
  return encodeURIComponent(raw);
}

/** Validate one header pair against CRLF injection. */
export function assertHeader(name: string, value: string): void {
  if (!HEADER_NAME.test(name) || FORBIDDEN_KEYS.includes(name)) {
    throw new Error("Invalid header name");
  }
  if (hasControlChars(value)) {
    throw new Error(`Invalid header value for ${name}`);
  }
}

/** Validate an access token before it is placed in an Authorization header. */
export function safeToken(value: string): string {
  if (value.length === 0 || value.length > 8192 || !TOKEN_CHARS.test(value)) {
    throw new Error("Invalid access token");
  }
  return value;
}

/**
 * Remove secrets and control characters from any message that may surface.
 * Besides the exact secret, any long opaque credential-like run is masked so a
 * token refreshed by a concurrent request cannot leak through a stale error.
 */
export function redact(message: string, secret?: string): string {
  let out = message;
  if (secret !== undefined && secret.length >= 4) {
    out = out.split(secret).join("[redacted]");
  }
  return out
    .replace(BEARER, "Bearer [redacted]")
    .replace(OPAQUE_CREDENTIAL, "[redacted]")
    .replace(/[\r\n]+/g, " ");
}

/** Reject prototype-polluting keys and unbounded nesting in any JSON value. */
export function assertSafeJson(value: unknown, depth = 0): void {
  if (depth > MAX_JSON_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertSafeJson(item, depth + 1);
    }
    return;
  }
  if (typeof value === "object" && value !== null) {
    for (const key of Object.keys(value)) {
      if (FORBIDDEN_KEYS.includes(key)) {
        throw new Error("Prototype pollution key rejected");
      }
      assertSafeJson((value as Record<string, unknown>)[key], depth + 1);
    }
  }
}

/** Reject oversized serialized payloads. */
export function assertPayloadSize(payload: string): void {
  if (payload.length > MAX_PAYLOAD_CHARS) {
    throw new Error("Payload too large");
  }
}
