/**
 * Shared hardening primitives: secret redaction, header validation and
 * prototype-pollution guards used by both the SDK client and the MCP server.
 */

/** Object keys that must never appear in untrusted JSON, query or header input. */
export const FORBIDDEN_KEYS: ReadonlySet<string> = new Set<string>([
  "__proto__",
  "constructor",
  "prototype",
]);

/** Maximum JSON nesting depth accepted from untrusted input. */
export const MAX_JSON_DEPTH = 64;

/** Control characters (including CR/LF) that must never reach a header or URL. */
export const CONTROL_CHARACTER = /[\u0000-\u001f\u007f]/;

const HEADER_NAME_PATTERN = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const BEARER_PATTERN = /(bearer\s+)[A-Za-z0-9._~+/=-]{4,}/gi;

/**
 * Reject prototype-polluting keys and excessive nesting in a JSON-like value.
 * Run before any payload is serialized or merged into a request.
 */
export function assertSafeJson(value: unknown, depth = 0): void {
  if (depth > MAX_JSON_DEPTH) {
    throw new Error("JSON payload nesting is too deep");
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertSafeJson(item, depth + 1);
    }
    return;
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (FORBIDDEN_KEYS.has(key)) {
      throw new Error(`Prototype pollution attempt detected: ${key}`);
    }
    assertSafeJson(record[key], depth + 1);
  }
}

/** Validate an HTTP header name against the RFC 7230 token grammar. */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME_PATTERN.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Reject CR/LF (and other control characters) in an HTTP header value. */
export function sanitizeHeaderValue(value: string): string {
  if (CONTROL_CHARACTER.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Strip bearer credentials and a known secret from a message before it escapes. */
export function redactSecrets(message: string, secret?: string): string {
  let redacted = message.replace(BEARER_PATTERN, "$1[REDACTED]");
  if (secret !== undefined && secret.length >= 4) {
    redacted = redacted.split(secret).join("[REDACTED]");
  }
  return redacted;
}
