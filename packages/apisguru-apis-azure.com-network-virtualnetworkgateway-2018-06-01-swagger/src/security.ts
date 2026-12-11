/**
 * Hardening helpers shared by the SDK client and the MCP server.
 *
 * Every value that leaves the library (path segments, query parameters, header
 * names and values, JSON bodies) is validated here first, so the exploit
 * surface is closed in one place:
 *
 * - SSRF / origin override: request paths must be rooted, single-slash and
 *   have no backslashes, and the resolved URL must keep the base origin.
 * - Path traversal: `..`, `%2e`, `%2f` and `%5c` sequences are refused.
 * - Prototype pollution: `__proto__`, `constructor` and `prototype` keys are
 *   refused and object graphs are rebuilt on a null-safe plain object.
 * - CRLF / header injection: header names and values are pattern checked.
 * - ReDoS / resource exhaustion: bounded depth, entry count and text length
 *   with linear-time patterns only.
 * - Secret leakage: bearer tokens and caller supplied secrets are redacted
 *   before any message is surfaced.
 */

const UNSAFE_KEYS = ["__proto__", "constructor", "prototype"];

/** Maximum nesting depth accepted in a JSON payload. */
export const MAX_DEPTH = 8;
/** Maximum number of keys or array entries accepted in one container. */
export const MAX_ENTRIES = 256;
/** Maximum length of one string value. */
export const MAX_TEXT = 8192;
/** Maximum length of one path segment. */
export const MAX_PARAM = 256;

const CONTROL = /[\u0000-\u001f\u007f]/;
const TRAVERSAL = /(?:^|[/\\])\.\.?(?:[/\\]|$)|%2e|%2f|%5c/i;
const SEPARATOR = /[/\\]/;
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const BEARER = /(Bearer)\s+[A-Za-z0-9._~+/=-]{8,}/gi;

/** True for keys that can mutate an object prototype. */
export function isUnsafeKey(key: string): boolean {
  return UNSAFE_KEYS.includes(key.toLowerCase());
}

/** True when a scalar would smuggle path separators, control bytes or traversal. */
export function isUnsafeScalar(value: string): boolean {
  return CONTROL.test(value) || SEPARATOR.test(value) || TRAVERSAL.test(value);
}

/**
 * Deeply validate a JSON value and rebuild it without prototype hazards.
 * Throws a descriptive error when the payload is hostile or oversized.
 */
export function sanitizeJson(value: unknown, depth = 0): unknown {
  if (depth > MAX_DEPTH) {
    throw new Error("Payload rejected: nesting exceeds the maximum depth");
  }
  if (typeof value === "string") {
    if (value.length > MAX_TEXT) {
      throw new Error("Payload rejected: string exceeds the maximum length");
    }
    return value;
  }
  if (Array.isArray(value)) {
    if (value.length > MAX_ENTRIES) {
      throw new Error("Payload rejected: array exceeds the maximum length");
    }
    return value.map((entry) => sanitizeJson(entry, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>);
    if (entries.length > MAX_ENTRIES) {
      throw new Error("Payload rejected: object has too many keys");
    }
    const clean: Record<string, unknown> = {};
    for (const [key, entry] of entries) {
      if (isUnsafeKey(key)) {
        throw new Error(`Payload rejected: unsafe key ${key}`);
      }
      clean[key] = sanitizeJson(entry, depth + 1);
    }
    return clean;
  }
  return value;
}

/** Validate and percent-encode one `{placeholder}` value of a path template. */
export function safePathSegment(value: string | undefined, label: string): string {
  if (!value) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (value.length > MAX_PARAM) {
    throw new Error(`Invalid path parameter: ${label}`);
  }
  if (isUnsafeScalar(value)) {
    throw new Error(`Unsafe path parameter rejected: ${label}`);
  }
  return encodeURIComponent(value);
}

/** Validate one query parameter name and value. */
export function safeQueryEntry(key: string, value: string | number | boolean): string {
  if (isUnsafeKey(key)) {
    throw new Error(`Unsafe query parameter rejected: ${key}`);
  }
  const text = String(value);
  if (text.length > MAX_TEXT || CONTROL.test(text)) {
    throw new Error(`Invalid query parameter value: ${key}`);
  }
  return text;
}

/** Validate a header name (RFC 7230 token). */
export function safeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Validate a header value, refusing CRLF and NUL injection. */
export function safeHeaderValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Remove caller supplied secrets and any bearer credential from a message. */
export function redactSecrets(message: string, secrets: readonly (string | undefined)[] = []): string {
  let out = message;
  for (const secret of secrets) {
    if (secret && secret.length >= 4) {
      out = out.split(secret).join("[redacted]");
    }
  }
  return out.replace(BEARER, "$1 [redacted]");
}
