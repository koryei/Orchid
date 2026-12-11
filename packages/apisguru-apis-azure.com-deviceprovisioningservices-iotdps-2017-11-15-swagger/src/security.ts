/**
 * Hardening primitives shared by the SDK client:
 * strict path-segment encoding, request-path guards, header/query sanitising,
 * prototype-pollution and denial-of-service guards for JSON payloads, and
 * secret redaction.
 */

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const CONTROL_CHARS_GLOBAL = /[\u0000-\u001f\u007f]/g;
const ENCODED_SEPARATOR = /%2e|%2f|%5c/i;
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]{1,128}$/;
const QUERY_KEY = /^[A-Za-z0-9_.-]{1,64}$/;
const BEARER = /(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi;
/** Traversal segments, including dot-encoded and separator-encoded forms. */
const TRAVERSAL = /(?:^|[/\\])\.\.(?:[/\\]|$)|%2e|%2f|%5c|\.\./i;
const PRIVATE_HOST = /^(?:localhost|0\.0\.0\.0|\[::1?\]|\[?fd[0-9a-f]{2}:|\[?fe80:|10\.\d+\.\d+\.\d+|127\.\d+\.\d+\.\d+|169\.254\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(?:1[6-9]|2\d|3[01])\.\d+\.\d+)$/i;
const METADATA_HOST = /(?:^|\.)(?:metadata|instance-data|metadata\.google\.internal|169\.254\.169\.254)$/i;

/** Longest accepted value for one path parameter. */
export const MAX_PATH_SEGMENT_LENGTH = 1024;
/** Longest accepted query parameter value. */
export const MAX_QUERY_VALUE_LENGTH = 2048;
/** Deepest accepted JSON payload nesting. */
export const MAX_JSON_DEPTH = 32;
/** Most keys accepted in one JSON object. */
export const MAX_JSON_KEYS = 512;
/** Most items accepted in one JSON array. */
export const MAX_JSON_ITEMS = 2048;
/** Longest accepted JSON string value. */
export const MAX_JSON_STRING_LENGTH = 100_000;

const RESERVED_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** True for keys that can pollute an object prototype. */
export function isReservedKey(key: string): boolean {
  return RESERVED_KEYS.has(key);
}

/**
 * Encode one path parameter, refusing empty values, control characters,
 * separators and traversal sequences (`..`, `%2e`, `%2f`, `%5c`).
 */
export function encodePathSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (value.length > MAX_PATH_SEGMENT_LENGTH) {
    throw new Error(`Path parameter too long: ${label}`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Control characters rejected in path parameter: ${label}`);
  }
  if (value.includes("/") || value.includes("\\") || value.includes("..")) {
    throw new Error(`Path traversal rejected in path parameter: ${label}`);
  }
  if (ENCODED_SEPARATOR.test(value)) {
    throw new Error(`Encoded path separator rejected in path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

/**
 * Guard the assembled request path: it must stay relative, must not carry
 * control characters or traversal segments, and must not smuggle an
 * authority (`//host`) or a scheme (`https:`).
 */
export function assertSafeRequestPath(path: string): void {
  if (path.length === 0 || path.length > 8192) {
    throw new Error("Invalid request path length");
  }
  if (CONTROL_CHARS.test(path)) {
    throw new Error("Control characters rejected in request path");
  }
  if (!path.startsWith("/") || path.startsWith("//")) {
    throw new Error("Request path must be a single relative path");
  }
  if (TRAVERSAL.test(path)) {
    throw new Error("Path traversal rejected in request path");
  }
  if (/^\/[^/]*:/.test(path)) {
    throw new Error("Absolute URL rejected in request path");
  }
}

/** Refuse header values carrying CRLF or other control characters. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  if (value.length > 8192) {
    throw new Error("Header value too long");
  }
  return value;
}

/** Refuse header names outside the RFC 7230 token grammar. */
export function assertSafeHeaderName(name: string): void {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  if (RESERVED_KEYS.has(name.toLowerCase())) {
    throw new Error("Unsafe header name rejected");
  }
}

/** Refuse query parameter names that are malformed or prototype-polluting. */
export function assertSafeQueryKey(key: string): void {
  if (RESERVED_KEYS.has(key) || !QUERY_KEY.test(key)) {
    throw new Error(`Unsafe query parameter name rejected: ${key.slice(0, 64)}`);
  }
}

/**
 * Refuse query parameter values carrying control characters, traversal
 * sequences or oversized data.
 */
export function assertSafeQueryValue(value: string): void {
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Control characters rejected in query parameter value");
  }
  if (value.length > MAX_QUERY_VALUE_LENGTH) {
    throw new Error("Query parameter value too long");
  }
  if (TRAVERSAL.test(value)) {
    throw new Error("Path traversal rejected in query parameter value");
  }
}

/**
 * Walk a JSON payload before serialisation, refusing prototype-polluting
 * keys, cycles, over-deep nesting and oversized collections or strings.
 */
export function assertSafeJson(value: unknown, depth = 0, seen: Set<object> = new Set()): void {
  if (value === null || typeof value !== "object") {
    if (typeof value === "string" && value.length > MAX_JSON_STRING_LENGTH) {
      throw new Error("JSON string value too long");
    }
    return;
  }
  if (depth >= MAX_JSON_DEPTH) {
    throw new Error("JSON payload nesting too deep");
  }
  const container = value as object;
  if (seen.has(container)) {
    throw new Error("Cyclic JSON payload rejected");
  }
  seen.add(container);
  if (Array.isArray(value)) {
    if (value.length > MAX_JSON_ITEMS) {
      throw new Error("JSON array too large");
    }
    for (const item of value) {
      assertSafeJson(item, depth + 1, seen);
    }
    seen.delete(container);
    return;
  }
  const record = value as unknown as Record<string, unknown>;
  const keys = Object.keys(record);
  if (keys.length > MAX_JSON_KEYS) {
    throw new Error("JSON object has too many keys");
  }
  for (const key of keys) {
    if (RESERVED_KEYS.has(key)) {
      throw new Error(`Unsafe JSON key rejected: ${key}`);
    }
    assertSafeJson(record[key], depth + 1, seen);
  }
  seen.delete(container);
}

/** Parse an API root, refusing embedded credentials, non-HTTP protocols and internal hosts. */
export function assertSafeBaseUrl(raw: string): URL {
  const url = new URL(raw);
  if (url.username.length > 0 || url.password.length > 0) {
    throw new Error("Base URL must not embed credentials (SSRF blocked)");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  const host = url.hostname.toLowerCase();
  if (host.length === 0 || METADATA_HOST.test(host)) {
    throw new Error("Cloud metadata endpoint rejected (SSRF blocked)");
  }
  if (PRIVATE_HOST.test(host)) {
    throw new Error("Private or loopback host rejected (SSRF blocked)");
  }
  return url;
}

/**
 * Validate a credential before it is stored or sent: no whitespace or control
 * characters, printable ASCII only, and a sane length.
 */
export function assertSafeCredential(token: string): string {
  if (token.length === 0) {
    throw new Error("Credential must not be empty");
  }
  if (token.length > 8192) {
    throw new Error("Credential too long");
  }
  if (!/^[\x21-\x7e]+$/.test(token)) {
    throw new Error("Invalid character in credential");
  }
  return token;
}

/** Strip known secrets, bearer credentials and control characters from text. */
export function redactSecrets(text: string, secrets: readonly (string | undefined)[] = []): string {
  let out = text;
  for (const secret of secrets) {
    if (typeof secret === "string" && secret.length >= 4) {
      out = out.split(secret).join("[redacted]");
    }
  }
  return out.replace(BEARER, "$1[redacted]").replace(CONTROL_CHARS_GLOBAL, " ");
}
