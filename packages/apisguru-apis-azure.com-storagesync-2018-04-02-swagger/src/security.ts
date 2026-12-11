/**
 * Hostile-input hardening shared by the SDK client and the MCP server:
 * SSRF origin checks, path-traversal rejection, prototype-pollution-safe JSON,
 * CRLF/header-injection rejection, payload size/depth limits and token redaction.
 */

/** Longest accepted value for a single path parameter or MCP string field. */
export const MAX_PARAM_LENGTH = 256;
/** Deepest accepted JSON payload nesting. */
export const MAX_JSON_DEPTH = 8;
/** Largest accepted JSON payload, in characters, once serialized. */
export const MAX_JSON_LENGTH = 65_536;
/** Longest accepted single JSON string value. */
export const MAX_JSON_STRING_LENGTH = 8_192;

const CONTROL_CHARS = /[\u0000-\u0008\u000a-\u001f\u007f]/;
const TRAVERSAL = /\.\.|%2e|%2f|%5c|%00/i;
const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Reject CR/LF (and other control characters) that would split an HTTP header. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

/** Reject header names that are not plain RFC 7230 tokens. */
export function sanitizeHeaderName(name: string): string {
  if (!/^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/.test(name)) {
    throw new Error(`Invalid header name: ${name.slice(0, 32)}`);
  }
  return name;
}

/** Validate a path parameter against traversal, control characters and length. */
export function assertSafePathParam(name: string, value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Missing path parameter: ${name}`);
  }
  if (value.length > MAX_PARAM_LENGTH) {
    throw new Error(`Path parameter too long: ${name}`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Invalid control character in path parameter: ${name}`);
  }
  if (value.includes("\\") || TRAVERSAL.test(value)) {
    throw new Error(`Path traversal blocked in path parameter: ${name}`);
  }
  return value;
}

/** Validate a query-string value against header-style injection. */
export function assertSafeQueryValue(key: string, value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Invalid control character in query parameter: ${key}`);
  }
  if (value.length > MAX_JSON_LENGTH) {
    throw new Error(`Query parameter too long: ${key}`);
  }
  return value;
}

/**
 * Validate and normalize an API base URL: http(s) only, no embedded
 * credentials, no query/fragment, and a normalizable origin.
 */
export function assertSafeBaseUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.username.length > 0 || url.password.length > 0) {
    throw new Error("Base URL must not contain credentials");
  }
  if (url.search.length > 0 || url.hash.length > 0) {
    throw new Error("Base URL must not contain a query string or fragment");
  }
  return url;
}

/**
 * Deep-copy a JSON value while dropping prototype-polluting keys and enforcing
 * depth, size and string-length limits (ReDoS / oversized payload defence).
 */
export function sanitizeJsonValue(value: unknown, depth = 0): unknown {
  if (depth > MAX_JSON_DEPTH) {
    throw new Error("JSON payload nesting too deep");
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeJsonValue(item, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const source = value as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(source)) {
      if (DANGEROUS_KEYS.has(key)) continue;
      out[key] = sanitizeJsonValue(source[key], depth + 1);
    }
    return out;
  }
  if (typeof value === "string") {
    if (value.length > MAX_JSON_STRING_LENGTH) {
      throw new Error("JSON payload string too large");
    }
    return value;
  }
  return value;
}

/** Sanitize a JSON body and enforce the serialized payload size limit. */
export function sanitizeJsonBody(body: Record<string, unknown>): Record<string, unknown> {
  const clean = sanitizeJsonValue(body) as Record<string, unknown>;
  if (JSON.stringify(clean).length > MAX_JSON_LENGTH) {
    throw new Error("JSON payload too large");
  }
  return clean;
}

/** Replace any occurrence of a secret (the bearer token) with a stable marker. */
export function redactToken(message: string, token?: string): string {
  if (token === undefined || token.length === 0) {
    return message;
  }
  return message.split(token).join("[REDACTED]");
}
