/**
 * Hardening layer for the Network Security SDK.
 *
 * Every untrusted value (path parameters, query keys, JSON bodies, header
 * values) is validated here before it can reach the network, so SSRF, path
 * traversal, prototype pollution, CRLF injection, payload amplification and
 * credential leakage are rejected at the boundary.
 */

/** Any JSON value. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Any JSON object. */
export type JsonObject = { [key: string]: JsonValue };

/** Hard limits that keep hostile payloads from exhausting memory or the stack. */
const MAX_PATH_PARAM_LENGTH = 1_024;
const MAX_QUERY_VALUE_LENGTH = 4_096;
const MAX_HEADER_VALUE_LENGTH = 8_192;
const MAX_BODY_LENGTH = 8_192;
export const MAX_RESPONSE_BYTES = 1_048_576;
const MAX_JSON_DEPTH = 24;
const MAX_JSON_NODES = 5_000;

/** Keys that would mutate an object prototype when assigned. */
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_|~-]+$/;
const QUERY_NAME = /^[A-Za-z0-9_.$\[\]-]+$/;

/** Promise-based delay used between retry attempts. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Strip anything that looks like a credential from a message before it escapes. */
export function redactSecrets(text: string): string {
  return text
    .replace(/(bearer\s+)[A-Za-z0-9._~+/=-]+/gi, "$1[REDACTED]")
    .replace(/\bya29\.[A-Za-z0-9._-]+/g, "[REDACTED]")
    .replace(/([?&](?:key|access_token|id_token|token|api_key|apikey|secret)=)[^&\s"']+/gi, "$1[REDACTED]");
}

/**
 * Parse a `Retry-After` header into milliseconds.
 *
 * Accepts both forms allowed by RFC 9110: delta-seconds and an HTTP-date.
 * Anything unparsable or negative yields `0` so the caller falls back to its
 * own exponential backoff instead of waiting forever.
 */
export function parseRetryAfter(value: string | null, now: number = Date.now()): number {
  if (!value) {
    return 0;
  }
  const trimmed = value.trim();
  if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
    return Math.ceil(Number(trimmed) * 1_000);
  }
  const date = Date.parse(trimmed);
  if (Number.isNaN(date)) {
    return 0;
  }
  return Math.max(date - now, 0);
}

/** Reject CRLF (and NUL) so a value cannot terminate a header or a status line. */
export function guardHeaderValue(value: string): string {
  if (/[\r\n\0]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (value.length > MAX_HEADER_VALUE_LENGTH) {
    throw new Error("Header value exceeds the maximum accepted length");
  }
  return value;
}

/** Reject header names outside the RFC 9110 token grammar. */
export function assertHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name: ${name.slice(0, 64)}`);
  }
  return name;
}

/** Every decoding of a value, so `%2e%2e` and `%252e%252e` cannot slip past a filter. */
function decodedVariants(value: string): string[] {
  const variants: string[] = [value];
  let current = value;
  for (let round = 0; round < 3; round += 1) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      break;
    }
    if (next === current) break;
    variants.push(next);
    current = next;
  }
  return variants;
}

/** Reject traversal, encoded separators and absolute URLs in a path parameter. */
function assertSafePathValue(value: string, key: string): void {
  if (value.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error(`Path parameter too long: ${key}`);
  }
  for (const variant of decodedVariants(value)) {
    const unsafe =
      /[\r\n\0\\?#]/.test(variant) ||
      /%2f|%5c|%00/i.test(variant) ||
      variant.startsWith("//") ||
      /^[a-z][a-z0-9+.-]*:/i.test(variant) ||
      variant.split("/").some((segment) => segment === ".." || segment === ".");
    if (unsafe) {
      throw new Error(`Unsafe path parameter: ${key}`);
    }
  }
}

/** Reject prototype-polluting or malformed query parameter names. */
export function assertSafeQueryKey(key: string): void {
  if (FORBIDDEN_KEYS.has(key) || !QUERY_NAME.test(key)) {
    throw new Error(`Unsafe query parameter name: ${key.slice(0, 64)}`);
  }
}

/** Reject CRLF and oversized query values. */
export function assertSafeQueryValue(value: string): void {
  if (/[\r\n\0]/.test(value)) {
    throw new Error("Invalid CRLF sequence in query value");
  }
  if (value.length > MAX_QUERY_VALUE_LENGTH) {
    throw new Error("Query value exceeds the maximum accepted length");
  }
}

/** Expand a `{name}` path template, validating every substituted value. */
export function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (!value) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    assertSafePathValue(value, key);
    return value;
  });
}

interface SanitizeState {
  nodes: number;
}

/**
 * Deep-copy an outgoing payload into null-prototype containers while enforcing
 * depth, node and string budgets. Prototype-polluting keys are rejected instead
 * of assigned, so `__proto__` in a body can never reach an object prototype.
 */
export function sanitizeJson(value: unknown, depth = 0, state: SanitizeState = { nodes: 0 }): JsonValue {
  state.nodes += 1;
  if (state.nodes > MAX_JSON_NODES) {
    throw new Error("Payload exceeds the maximum accepted size");
  }
  if (depth > MAX_JSON_DEPTH) {
    throw new Error("Payload nesting exceeds the maximum accepted depth");
  }
  if (value === null || typeof value === "boolean") {
    return value;
  }
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === "string") {
    if (value.length > MAX_BODY_LENGTH) {
      throw new Error("Payload string exceeds the maximum accepted length");
    }
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizeJson(entry, depth + 1, state));
  }
  if (typeof value === "object") {
    const out = Object.create(null) as JsonObject;
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error(`Unsafe object key rejected: ${key}`);
      }
      out[key] = sanitizeJson(entry, depth + 1, state);
    }
    return out;
  }
  throw new Error("Unsupported JSON value in payload");
}

/** Read a response body, rejecting payloads above the accepted size. */
export async function readLimited(response: Response): Promise<string> {
  const text = await response.text();
  if (text.length > MAX_RESPONSE_BYTES) {
    throw new Error("Response body exceeds the maximum accepted size");
  }
  return text;
}
