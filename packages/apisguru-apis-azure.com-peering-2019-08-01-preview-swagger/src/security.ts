/**
 * Hostile-input hardening primitives shared by the SDK client and the MCP server.
 *
 * Every value that crosses the trust boundary (path parameters, query strings,
 * JSON bodies, header names and values, MCP tool input) is length-limited,
 * depth-limited and stripped of prototype-polluting keys before it is used.
 */

/** Maximum length of any single untrusted string. */
export const MAX_STRING_LENGTH = 256;
/** Maximum nesting depth of an untrusted JSON value. */
export const MAX_DEPTH = 8;
/** Maximum number of entries in an untrusted array or object. */
export const MAX_ENTRIES = 256;
/** Maximum serialized size of an untrusted payload, in characters. */
export const MAX_PAYLOAD_LENGTH = 262_144;

const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;
const CONTROL_CHARS = /[\r\n\u0000]/;
const BEARER_TOKEN = /\bBearer\s+[^\s,;"']+/gi;
const LONG_SECRET = /\b[A-Za-z0-9_\-.]{32,}\b/g;
const REDACTED = "[REDACTED]";

/** True for keys that can rewrite an object prototype. */
export function isForbiddenKey(key: string): boolean {
  return FORBIDDEN_KEYS.has(key);
}

/** Reject a string longer than `max`. */
export function assertLength(value: string, label: string, max: number = MAX_STRING_LENGTH): string {
  if (value.length > max) {
    throw new Error(`${label} exceeds ${max} characters`);
  }
  return value;
}

/** Validate an HTTP header name. */
export function assertHeaderName(name: string): string {
  if (name.length === 0 || name.length > 128 || !HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name: ${name.slice(0, 32)}`);
  }
  return name;
}

/** Validate an HTTP header value (CRLF and NUL are rejected). */
export function headerValue(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return assertLength(value, "Header value", 8192);
}

/** Copy an untrusted JSON value, dropping prototype-polluting keys. */
export function sanitizeJson(value: unknown, depth: number = 0): unknown {
  if (depth > MAX_DEPTH) {
    throw new Error("Payload nesting exceeds the maximum depth");
  }
  if (value === null || typeof value !== "object") {
    return typeof value === "string"
      ? assertLength(value, "Payload string", MAX_PAYLOAD_LENGTH)
      : value;
  }
  if (Array.isArray(value)) {
    const items: unknown[] = value;
    if (items.length > MAX_ENTRIES) {
      throw new Error("Payload array is too large");
    }
    const mapped: unknown[] = [];
    for (const item of items) {
      mapped.push(sanitizeJson(item, depth + 1));
    }
    return mapped;
  }
  const entries = Object.entries(value as Record<string, unknown>);
  if (entries.length > MAX_ENTRIES) {
    throw new Error("Payload object is too large");
  }
  const output: Record<string, unknown> = {};
  for (const [key, item] of entries) {
    if (isForbiddenKey(key)) {
      continue;
    }
    assertLength(key, "Payload key", 128);
    output[key] = sanitizeJson(item, depth + 1);
  }
  return output;
}

/** Sanitize and serialize a JSON request body. */
export function encodePayload(body: unknown): string | undefined {
  if (body === undefined) {
    return undefined;
  }
  const text = JSON.stringify(sanitizeJson(body));
  if (text === undefined) {
    return undefined;
  }
  if (text.length > MAX_PAYLOAD_LENGTH) {
    throw new Error("Payload is too large");
  }
  return text;
}

/** Validate and sanitize an MCP tool input before schema parsing. */
export function guardInput(input: unknown): unknown {
  let text: string | undefined;
  try {
    text = JSON.stringify(input ?? null);
  } catch {
    throw new Error("Input payload is not serialisable");
  }
  if (text !== undefined && text.length > MAX_PAYLOAD_LENGTH) {
    throw new Error("Input payload is too large");
  }
  return sanitizeJson(input);
}

/** Remove an exact secret from a message. */
export function redactSecret(text: string, secret: string | undefined): string {
  if (secret === undefined || secret.length === 0) {
    return text;
  }
  return text.split(secret).join(REDACTED);
}

/** Mask bearer credentials and long token-shaped strings in free text. */
export function scrubSecrets(text: string): string {
  return text.replace(BEARER_TOKEN, `Bearer ${REDACTED}`).replace(LONG_SECRET, REDACTED);
}
