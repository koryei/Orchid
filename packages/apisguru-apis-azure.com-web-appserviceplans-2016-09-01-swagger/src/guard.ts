/**
 * Security guards shared by the zero-dependency SDK client and the semantic
 * MCP server.
 *
 * Every helper is pure: it either returns a sanitised value or throws a
 * descriptive error, so hostile input can never reach `fetch`, `Headers` or a
 * downstream `JSON.parse` consumer unsanitised.
 */

/** Maximum length accepted for a single URL path parameter. */
export const MAX_PATH_SEGMENT_LENGTH = 256;
/** Maximum length accepted for a single header name or value. */
export const MAX_HEADER_VALUE_LENGTH = 8_192;
/** Maximum length accepted for a single query-string value. */
export const MAX_QUERY_VALUE_LENGTH = 4_096;
/** Maximum accepted JSON payload size in characters. */
export const MAX_JSON_LENGTH = 1_048_576;
/** Maximum accepted JSON nesting depth. */
export const MAX_JSON_DEPTH = 32;
/** Maximum accepted number of JSON nodes in a single payload. */
export const MAX_JSON_NODES = 50_000;

const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/;
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const PROTOTYPE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const SECRET_KEY = /authorization|token|secret|password|api[-_]?key|sendkeyvalue|credential/i;
const BEARER = /Bearer\s+[A-Za-z0-9._~+/=-]{8,}/g;

/** Decode a percent-encoded value twice so double encoding cannot hide a payload. */
export function decodeRepeatedly(value: string): string {
  let current = value;
  for (let pass = 0; pass < 2; pass += 1) {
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

/**
 * Validate and encode one URL path parameter.
 *
 * Rejects empty, oversized, control-character and path-traversal values
 * (`../`, `%2e%2e`, encoded slashes and backslashes) before encoding.
 */
export function pathSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (value.length > MAX_PATH_SEGMENT_LENGTH) {
    throw new Error(`Path parameter too long: ${label}`);
  }
  if (CONTROL_CHARACTERS.test(value)) {
    throw new Error(`Invalid control character in path parameter: ${label}`);
  }
  const decoded = decodeRepeatedly(value);
  if (decoded.includes("/") || decoded.includes("\\") || decoded === "." || decoded === "..") {
    throw new Error(`Path traversal blocked in path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

/** Validate a header name (token characters only). */
export function headerName(value: string): string {
  if (value.length === 0 || value.length > MAX_HEADER_VALUE_LENGTH || !HEADER_NAME.test(value)) {
    throw new Error(`Invalid header name: ${value.slice(0, 32)}`);
  }
  return value;
}

/** Validate a header value: no CRLF / NUL injection, bounded length. */
export function headerValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (CONTROL_CHARACTERS.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  if (value.length > MAX_HEADER_VALUE_LENGTH) {
    throw new Error("Header value too long");
  }
  return value;
}

/** Validate a query-string value: no control characters, bounded length. */
export function queryValue(key: string, value: string): string {
  if (CONTROL_CHARACTERS.test(value)) {
    throw new Error(`Invalid control character in query parameter: ${key}`);
  }
  if (value.length > MAX_QUERY_VALUE_LENGTH) {
    throw new Error(`Query parameter too long: ${key}`);
  }
  return value;
}

/**
 * Normalise and validate the API root.
 *
 * Rejects non-HTTP(S) protocols and embedded credentials so a hostile base URL
 * cannot redirect requests to an attacker-controlled origin.
 */
export function normalizeBaseUrl(baseUrl: string): string {
  let parsed: URL;
  try {
    parsed = new URL(baseUrl);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${parsed.protocol}`);
  }
  if (parsed.username.length > 0 || parsed.password.length > 0) {
    throw new Error("Base URL must not embed credentials");
  }
  const path = parsed.pathname === "/" ? "" : parsed.pathname.replace(/\/+$/, "");
  return `${parsed.origin}${path}`;
}

interface WalkBudget {
  nodes: number;
}

function walk(value: unknown, depth: number, budget: WalkBudget, label: string): void {
  budget.nodes -= 1;
  if (budget.nodes < 0) {
    throw new Error(`${label} exceeds the maximum number of JSON nodes`);
  }
  if (depth > MAX_JSON_DEPTH) {
    throw new Error(`${label} exceeds the maximum JSON nesting depth`);
  }
  if (typeof value === "string") {
    if (value.length > MAX_JSON_LENGTH) {
      throw new Error(`${label} contains an oversized string`);
    }
    return;
  }
  if (Array.isArray(value)) {
    for (const entry of value) {
      walk(entry, depth + 1, budget, label);
    }
    return;
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    if (PROTOTYPE_KEYS.has(key)) {
      throw new Error(`${label} contains a forbidden key: ${key}`);
    }
    walk(entry, depth + 1, budget, label);
  }
}

/**
 * Reject prototype-pollution keys, deep nesting, oversized strings and
 * node-count bombs in an untrusted JSON-like value.
 */
export function assertSafeJson(value: unknown, label = "payload"): void {
  walk(value, 0, { nodes: MAX_JSON_NODES }, label);
}

/** Remove a known secret and any `Bearer …` credential from free text. */
export function redactText(text: string, secret?: string): string {
  let out = text;
  if (secret !== undefined && secret.length >= 4) {
    out = out.split(secret).join("[redacted]");
  }
  return out.replace(BEARER, "Bearer [redacted]");
}

/** Deep-redact credential-bearing keys and secret substrings from a value. */
export function redactSecrets(value: unknown, secret?: string, depth = 0): unknown {
  if (depth > MAX_JSON_DEPTH) {
    return "[truncated]";
  }
  if (typeof value === "string") {
    return redactText(value, secret);
  }
  if (Array.isArray(value)) {
    return value.map((entry) => redactSecrets(entry, secret, depth + 1));
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  const out: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    const redacted = SECRET_KEY.test(key) ? "[redacted]" : redactSecrets(entry, secret, depth + 1);
    Object.defineProperty(out, key, { value: redacted, enumerable: true, configurable: true, writable: true });
  }
  return out;
}
