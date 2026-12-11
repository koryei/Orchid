/**
 * Hardening primitives shared by the SDK client and the MCP server.
 *
 * Every helper refuses hostile input instead of repairing it silently, and no
 * helper ever echoes a secret (API key, bearer token) into an error message.
 */

/** Keys that can mutate an object prototype when merged or parsed. */
const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Longest accepted path parameter value. */
export const MAX_PATH_SEGMENT = 256;
/** Maximum nesting depth accepted for JSON payloads. */
export const MAX_JSON_DEPTH = 6;
/** Maximum number of entries accepted in one JSON array or object. */
export const MAX_JSON_ITEMS = 256;
/** Maximum length accepted for one JSON string. */
export const MAX_JSON_STRING = 4096;

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

/** True when the key could pollute a prototype or smuggle a control character. */
export function isUnsafeKey(key: string): boolean {
  return UNSAFE_KEYS.has(key) || CONTROL_CHARS.test(key);
}

/** Refuse prototype-polluting or control-character object keys. */
export function assertSafeKey(key: string, where: string): string {
  if (UNSAFE_KEYS.has(key)) {
    throw new Error(`Unsafe ${where} key rejected: ${key}`);
  }
  if (CONTROL_CHARS.test(key)) {
    throw new Error(`Control character in ${where} key`);
  }
  return key;
}

/**
 * True when a value would be read as a dot segment (`..`, `%2e%2e`, `.`, and
 * their slash-encoded forms), which a URL parser would normalise away.
 */
export function isTraversalSegment(value: string): boolean {
  const decoded = value
    .replace(/%2e/gi, ".")
    .replace(/%2f/gi, "/")
    .replace(/%5c/gi, "\\");
  return decoded.split(/[\\/]+/).some((segment) => segment === "." || segment === "..");
}

/** Validate one path parameter value before it is interpolated. */
export function assertSafePathValue(name: string, value: string | number): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error(`Empty path parameter: ${name}`);
  }
  if (raw.length > MAX_PATH_SEGMENT) {
    throw new Error(`Path parameter too long: ${name}`);
  }
  if (CONTROL_CHARS.test(raw)) {
    throw new Error(`Control character in path parameter: ${name}`);
  }
  if (isTraversalSegment(raw)) {
    throw new Error(`Path traversal rejected for parameter: ${name}`);
  }
  return raw;
}

/** Validate and percent-encode one path parameter value. */
export function encodePathValue(name: string, value: string | number): string {
  return encodeURIComponent(assertSafePathValue(name, value));
}

/** Parse a base URL, refusing non-HTTP schemes, credentials and traversal. */
export function assertSafeBaseUrl(base: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(base);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${parsed.protocol}`);
  }
  if (parsed.username.length > 0 || parsed.password.length > 0) {
    throw new Error("Base URL credentials are rejected");
  }
  if (isTraversalSegment(parsed.pathname)) {
    throw new Error("Base URL path traversal rejected");
  }
  return parsed;
}

/** Validate a header name before it reaches `Headers.set`. */
export function assertSafeHeaderName(name: string): string {
  assertSafeKey(name, "header");
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Refuse CRLF (and NUL) in any header value so headers cannot be injected. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Deep-copy a JSON payload while dropping prototype-polluting keys and
 * enforcing depth, size and string limits (a bounded, non-recursive-explosive
 * walk that throws as soon as a limit is crossed).
 */
export function sanitizeJsonValue(value: unknown, depth = 0): unknown {
  if (depth > MAX_JSON_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (typeof value === "string") {
    if (value.length > MAX_JSON_STRING) {
      throw new Error("Payload string too long");
    }
    return value;
  }
  if (Array.isArray(value)) {
    if (value.length > MAX_JSON_ITEMS) {
      throw new Error("Payload array too large");
    }
    return value.map((item) => sanitizeJsonValue(item, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>);
    if (entries.length > MAX_JSON_ITEMS) {
      throw new Error("Payload object too large");
    }
    const clean: Record<string, unknown> = {};
    for (const [key, entry] of entries) {
      if (UNSAFE_KEYS.has(key)) {
        continue;
      }
      clean[key] = sanitizeJsonValue(entry, depth + 1);
    }
    return clean;
  }
  return value;
}
