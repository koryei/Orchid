/**
 * Hostile-input hardening primitives shared by the SDK client and the MCP
 * server: URL origin pinning, path/query/header sanitisation, bounded JSON
 * payload validation and secret redaction.
 */

/** Longest accepted path parameter, query value or header value. */
export const MAX_INPUT_LENGTH = 2048;

/** Longest accepted serialized request body, in bytes. */
export const MAX_BODY_BYTES = 1_000_000;

/** Deepest accepted JSON nesting of a request body. */
export const MAX_JSON_DEPTH = 64;

/** Property names that can poison object prototypes. */
export const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

const CRLF = /[\r\n]/;
const CONTROL = /[\u0000-\u001f\u007f]/;
const PATH_BREAKERS = /[\\\u0000-\u001f\u007f]/;
const UNSAFE_SEGMENT = /(?:\.\.|%2e|%2f|%5c|%00|\\|\/)/i;
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

/** Reject anything that could split an HTTP header. */
export function sanitizeHeaderValue(value: string): string {
  if (CRLF.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (CONTROL.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  if (value.length > MAX_INPUT_LENGTH) {
    throw new Error("Header value exceeds the maximum length");
  }
  return value;
}

/** Reject header names that are not RFC 7230 tokens. */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name: ${name.slice(0, 32)}`);
  }
  return name;
}

/** True when a path parameter embeds traversal, separators or control bytes. */
export function isUnsafeSegment(value: string): boolean {
  return UNSAFE_SEGMENT.test(value);
}

/** Encode one path parameter, refusing traversal and injection payloads. */
export function encodeSegment(value: string, label: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (value.length > MAX_INPUT_LENGTH) {
    throw new Error(`Path parameter too long: ${label}`);
  }
  if (PATH_BREAKERS.test(value)) {
    throw new Error(`Invalid characters in path parameter: ${label}`);
  }
  if (isUnsafeSegment(value)) {
    throw new Error(`Path traversal is not allowed in path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

/** Validate one query-string entry, returning `null` when it must be dropped. */
export function sanitizeQueryValue(key: string, value: string | number | boolean | null | undefined): string | null {
  if (value === undefined || value === null || value === "") {
    return null;
  }
  if (UNSAFE_KEYS.has(key)) {
    throw new Error(`Unsafe query parameter name: ${key}`);
  }
  const text = typeof value === "string" ? value : String(value);
  if (text.length > MAX_INPUT_LENGTH) {
    throw new Error(`Query parameter too long: ${key}`);
  }
  if (CRLF.test(text) || CONTROL.test(text) || text.includes("\\")) {
    throw new Error(`Invalid characters in query parameter: ${key}`);
  }
  return text;
}

/**
 * Walk a JSON value and reject prototype-poisoning keys and pathological
 * nesting before it is serialized or forwarded.
 */
export function assertSafeJson(value: unknown, depth = 0): void {
  if (depth > MAX_JSON_DEPTH) {
    throw new Error("JSON payload exceeds the maximum nesting depth");
  }
  if (Array.isArray(value)) {
    for (const entry of value) {
      assertSafeJson(entry, depth + 1);
    }
    return;
  }
  if (value !== null && typeof value === "object") {
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (UNSAFE_KEYS.has(key)) {
        throw new Error(`Unsafe JSON key: ${key}`);
      }
      assertSafeJson(entry, depth + 1);
    }
  }
}

/** True when {@link assertSafeJson} accepts the value. */
export function isSafeJson(value: unknown): boolean {
  try {
    assertSafeJson(value);
    return true;
  } catch {
    return false;
  }
}

/** Serialize a request body after validating depth, keys and total size. */
export function serializeBody(body: unknown): string {
  assertSafeJson(body);
  const text = JSON.stringify(body);
  if (text.length > MAX_BODY_BYTES) {
    throw new Error("Request body exceeds the maximum size");
  }
  return text;
}

/** True when a path stays below the configured protocol host and has no userinfo. */
export function assertPinnedOrigin(base: URL, target: URL): void {
  if (target.protocol !== "https:" && target.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${target.protocol}`);
  }
  if (target.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  if (target.username !== "" || target.password !== "") {
    throw new Error("Credentials in URL are not allowed");
  }
}

const BEARER_TOKEN = /\bBearer\s+[A-Za-z0-9._~+/=-]+/gi;
const JWT_TOKEN = /\beyJ[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{4,}\b/g;
const PAIR_SECRET = /\b(access[_-]?token|refresh[_-]?token|id[_-]?token|token|secret|password|api[_-]?key)\b\s*[=:]\s*["']?[A-Za-z0-9._~+/=-]{4,}["']?/gi;
const LONG_OPAQUE = /\b[A-Za-z0-9_-]{32,}\.[A-Za-z0-9_-]{16,}\b/g;

/** Remove credentials from a message before it reaches a log or an error. */
export function redactSecrets(text: string): string {
  return text
    .replace(BEARER_TOKEN, "Bearer [REDACTED]")
    .replace(JWT_TOKEN, "[REDACTED]")
    .replace(LONG_OPAQUE, "[REDACTED]")
    .replace(PAIR_SECRET, "$1=[REDACTED]");
}

/** Recursively redact secrets from an arbitrary error payload. */
export function redactValue(value: unknown, depth = 0): unknown {
  if (depth > 8) {
    return "[TRUNCATED]";
  }
  if (typeof value === "string") {
    return redactSecrets(value);
  }
  if (Array.isArray(value)) {
    return value.map((entry) => redactValue(entry, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      out[key] = UNSAFE_KEYS.has(key) ? "[REDACTED]" : redactValue(entry, depth + 1);
    }
    return out;
  }
  return value;
}

/** Redact an error message while preserving the concrete error instance. */
export function sanitizeThrown(error: unknown): unknown {
  if (error instanceof Error) {
    const safe = redactSecrets(error.message);
    if (safe === error.message) {
      return error;
    }
    const clone = new Error(safe);
    clone.name = error.name;
    return clone;
  }
  return error;
}
