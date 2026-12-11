/**
 * Hardening primitives shared by the SDK transport and the MCP server.
 *
 * Each helper refuses one hostile input class instead of silently coercing it:
 * origin-override/SSRF base URLs, traversal path segments, CRLF header and
 * query injection, prototype-polluting payload keys, unbounded nesting and
 * secrets echoed back inside error messages.
 */

/** Longest accepted path parameter, in characters. */
export const MAX_PATH_PARAM_LENGTH = 512;
/** Longest accepted header value, in characters. */
export const MAX_HEADER_VALUE_LENGTH = 8_192;
/** Deepest accepted JSON payload, in levels. */
export const MAX_PAYLOAD_DEPTH = 20;
/** Largest accepted JSON collection (object keys or array items). */
export const MAX_COLLECTION_LENGTH = 10_000;

const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const QUERY_KEY = /^[A-Za-z0-9_.-]+$/;

/** True when `key` would reach a prototype slot when merged into an object. */
export function isUnsafeKey(key: string): boolean {
  return UNSAFE_KEYS.has(key);
}

/**
 * Validate a base URL and return its pinned origin.
 *
 * Rejects non-HTTP schemes, embedded credentials (`https://trusted@evil`),
 * backslash/whitespace authority tricks and host-less URLs, so a caller can
 * never redirect requests to a different host through the base URL.
 */
export function assertSafeBaseUrl(baseUrl: string): string {
  let url: URL;
  try {
    url = new URL(baseUrl);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.username !== "" || url.password !== "") {
    throw new Error("Base URL must not embed credentials");
  }
  if (url.hostname.length === 0) {
    throw new Error("Base URL must include a host");
  }
  const authorityAndPath = baseUrl.replace(/^[A-Za-z][A-Za-z0-9+.-]*:\/\//, "");
  if (/[@\\\s]/.test(authorityAndPath)) {
    throw new Error("Base URL contains an ambiguous authority");
  }
  return url.origin;
}

/** Validate and set one query parameter, refusing control characters and unsafe keys. */
export function setQueryParam(url: URL, key: string, value: string): void {
  if (UNSAFE_KEYS.has(key)) {
    throw new Error(`Unsafe query parameter rejected: ${key}`);
  }
  if (!QUERY_KEY.test(key)) {
    throw new Error(`Invalid query parameter name: ${key}`);
  }
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in query value");
  }
  url.searchParams.set(key, value);
}

/** Encode one path parameter, refusing traversal and separator smuggling. */
export function encodePathSegment(key: string, value: string): string {
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  if (value.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error(`Path parameter too long: ${key}`);
  }
  if (/[/\\]/.test(value) || value.includes("..") || /%2e|%2f|%5c/i.test(value)) {
    throw new Error("Path traversal segment rejected");
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

/** Validate a header name against the RFC 7230 token grammar. */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Validate a header value, refusing CRLF injection, NUL and oversized values. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (value.includes("\u0000")) {
    throw new Error("Invalid control character in header value");
  }
  if (value.length > MAX_HEADER_VALUE_LENGTH) {
    throw new Error("Header value too long");
  }
  return value;
}

/**
 * Walk a JSON-like value and refuse prototype-polluting keys, oversized
 * collections and pathological nesting before it is serialized or merged.
 */
export function assertSafePayload(value: unknown, depth = 0): unknown {
  if (depth > MAX_PAYLOAD_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (Array.isArray(value)) {
    if (value.length > MAX_COLLECTION_LENGTH) {
      throw new Error("Payload collection too large");
    }
    for (const item of value) {
      assertSafePayload(item, depth + 1);
    }
    return value;
  }
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>);
    if (entries.length > MAX_COLLECTION_LENGTH) {
      throw new Error("Payload collection too large");
    }
    for (const [key, item] of entries) {
      if (UNSAFE_KEYS.has(key)) {
        throw new Error(`Unsafe payload key rejected: ${key}`);
      }
      assertSafePayload(item, depth + 1);
    }
  }
  return value;
}

/** True when a JSON-like value stays inside the depth, size and key bounds. */
export function isBoundedJson(value: unknown, depth = 0): boolean {
  if (depth > MAX_PAYLOAD_DEPTH) {
    return false;
  }
  if (Array.isArray(value)) {
    return value.length <= MAX_COLLECTION_LENGTH && value.every((item) => isBoundedJson(item, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>);
    return (
      entries.length <= MAX_COLLECTION_LENGTH &&
      entries.every(
        ([key, item]) =>
          key.length <= 128 && !UNSAFE_KEYS.has(key) && isBoundedJson(item, depth + 1)
      )
    );
  }
  if (typeof value === "string") {
    return value.length <= MAX_HEADER_VALUE_LENGTH;
  }
  return true;
}

/** Remove every occurrence of a secret from a message before it is surfaced. */
export function redactSecret(message: string, secret: string | undefined): string {
  if (secret === undefined || secret.length === 0) {
    return message;
  }
  return message.split(secret).join("[redacted]");
}
