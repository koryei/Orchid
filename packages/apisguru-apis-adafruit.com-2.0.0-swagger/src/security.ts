/**
 * Hardening helpers shared by the SDK client, the MCP server and the auth
 * layer.
 *
 * Every helper REFUSES hostile input by throwing instead of silently
 * sanitising it, so a caller can rely on the error being the signal. Error
 * messages only ever name the offending parameter or header, never echo the
 * supplied payload, because that payload may carry a credential.
 */

/** Maximum accepted length of a single path parameter value. */
export const MAX_PATH_PARAM_LENGTH = 512;

/** Maximum accepted length of a single query-string value. */
export const MAX_QUERY_VALUE_LENGTH = 2048;

/** Maximum accepted length of a single header value. */
export const MAX_HEADER_VALUE_LENGTH = 4096;

/** Maximum accepted nesting depth of an untrusted JSON structure. */
export const MAX_BODY_DEPTH = 32;

/** Maximum accepted length of a JSON request body. */
export const MAX_BODY_LENGTH = 1_000_000;

const CRLF = /[\r\n\u0000]/;
const CONTROL = /[\u0000-\u001f\u007f]/;
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;
const CREDENTIAL_LIKE = /\b(?:aio_[A-Za-z0-9]{6,}|io_[A-Za-z0-9]{6,}|[A-Za-z0-9_-]{40,})\b/g;

/**
 * Validate one path parameter value before it is percent-encoded.
 *
 * Rejects CRLF/header injection, dot-segment path traversal (raw, encoded or
 * double encoded), backslash separators, embedded percent-escapes and control
 * characters.
 */
export function assertSafePathParam(key: string, value: string): string {
  if (value.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error(`Path parameter too long: ${key}`);
  }
  if (CRLF.test(value)) {
    throw new Error(`Invalid CRLF sequence in path parameter: ${key}`);
  }
  let decoded = value;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    decoded = value;
  }
  if (decoded.includes("..") || /[%\\]/.test(decoded)) {
    throw new Error(`Path traversal rejected in path parameter: ${key}`);
  }
  if (CONTROL.test(decoded)) {
    throw new Error(`Illegal control character in path parameter: ${key}`);
  }
  return value;
}

/** Validate a header name against the RFC 7230 token production. */
export function assertSafeHeaderName(name: string): string {
  if (name.length === 0 || name.length > 256 || !HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Reject CRLF/NUL sequences and oversized values in a header value. */
export function assertSafeHeaderValue(name: string, value: string): string {
  if (value.length > MAX_HEADER_VALUE_LENGTH) {
    throw new Error(`Header value too long: ${name}`);
  }
  if (CRLF.test(value)) {
    throw new Error(`Invalid CRLF sequence in header value: ${name}`);
  }
  return value;
}

/** Validate one query-string value. */
export function assertSafeQueryValue(key: string, value: string): string {
  if (value.length > MAX_QUERY_VALUE_LENGTH) {
    throw new Error(`Query parameter too long: ${key}`);
  }
  if (CONTROL.test(value)) {
    throw new Error(`Illegal control character in query parameter: ${key}`);
  }
  return value;
}

/** Keys that must never be assigned onto a plain object. */
export function isPrototypePollutionKey(key: string): boolean {
  return key === "__proto__" || key === "constructor" || key === "prototype";
}

/** Reject any key that could poison an object prototype. */
export function assertSafeKey(key: string, where: string): string {
  if (isPrototypePollutionKey(key)) {
    throw new Error(`Prototype pollution attempt rejected in ${where}`);
  }
  return key;
}

/**
 * Recursively drop prototype-polluting keys from untrusted input.
 *
 * Returns a fresh structure; the original value is never mutated. Throws when
 * the structure is deeper than {@link MAX_BODY_DEPTH}.
 */
export function sanitizeDeep(value: unknown, depth = 0): unknown {
  if (depth > MAX_BODY_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeDeep(item, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      if (isPrototypePollutionKey(key)) {
        continue;
      }
      out[key] = sanitizeDeep(item, depth + 1);
    }
    return out;
  }
  return value;
}

/** Serialise a request body after sanitising it, enforcing the size limit. */
export function serializeBody(value: unknown): string {
  const text = JSON.stringify(sanitizeDeep(value));
  if (text !== undefined && text.length > MAX_BODY_LENGTH) {
    throw new Error("Payload too large");
  }
  return text ?? "null";
}

/** Replace known secret values and credential-shaped substrings in a message. */
export function redactSecrets(message: string, secrets: readonly (string | undefined)[]): string {
  let out = message;
  for (const secret of secrets) {
    if (secret !== undefined && secret.length >= 4) {
      out = out.split(secret).join("[redacted]");
    }
  }
  return out.replace(CREDENTIAL_LIKE, "[redacted]");
}

/** Replace credential-shaped substrings inside free text. */
export function redactText(text: string): string {
  return text.replace(CREDENTIAL_LIKE, "[redacted]");
}
