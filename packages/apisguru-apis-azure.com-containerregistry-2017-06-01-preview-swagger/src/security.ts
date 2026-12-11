/**
 * Defensive helpers shared by the SDK client and the MCP server.
 *
 * Everything here is pure, allocation-light and Web-Standard only so the
 * minified client bundle stays far below the gzip budget.
 */

/** Header names accepted by RFC 7230 `token`. */
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

/** Control characters that enable header splitting or NUL truncation. */
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** Percent-encoded dots and separators used for double-encoded traversal. */
const ENCODED_TRAVERSAL = /%(?:2e|2f|5c)/i;

/** A path segment that smuggles a scheme or an authority. */
const EMBEDDED_AUTHORITY = /:\/\/|^\/\//;

/** Object keys that can rewrite a prototype chain. */
const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Maximum container nesting accepted from untrusted input. */
export const MAX_NESTING_DEPTH = 32;

/** Maximum nesting accepted by MCP tool inputs (stricter than JSON itself). */
export const MAX_INPUT_DEPTH = 16;

/** Maximum serialized size of an MCP tool input, in UTF-16 code units. */
export const MAX_INPUT_BYTES = 65_536;

/** True when `key` would rewrite a prototype when assigned. */
export function isUnsafeKey(key: string): boolean {
  return UNSAFE_KEYS.has(key);
}

/**
 * Encode one URL path parameter, refusing values that could escape their
 * segment (`..`, backslashes, control characters or double-encoded dots and
 * slashes such as `%2e%2e%2f`).
 */
export function safePathSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (CONTROL_CHARS.test(value) || value.includes("..") || ENCODED_TRAVERSAL.test(value)) {
    throw new Error(`Unsafe path parameter rejected: ${label}`);
  }
  return encodeURIComponent(value);
}

/** Reject header values that could split the message into extra headers. */
export function safeHeaderValue(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Validate a header name/value pair before it reaches `Headers.set`. */
export function safeHeaderPair(name: string, value: string): readonly [string, string] {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return [name, safeHeaderValue(value)];
}

/** Validate a query-string key/value pair before it reaches `URLSearchParams`. */
export function safeQuery(key: string, value: string): readonly [string, string] {
  if (isUnsafeKey(key) || CONTROL_CHARS.test(key) || CONTROL_CHARS.test(value)) {
    throw new Error("Unsafe query parameter rejected");
  }
  return [key, value];
}

/**
 * Ensure the resolved URL keeps the origin of the configured base URL, uses
 * plain HTTP(S), carries no embedded credentials and does not smuggle an
 * authority or scheme into the path (`//evil.test`, `/https://evil.test`).
 */
export function assertSameOrigin(base: URL, url: URL): void {
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (base.username.length > 0 || base.password.length > 0) {
    throw new Error("Base URL must not embed credentials");
  }
  if (url.origin !== base.origin || EMBEDDED_AUTHORITY.test(url.pathname)) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
}

/** Deepest container nesting of `value`, bounded by {@link MAX_NESTING_DEPTH}. */
export function nestingDepth(value: unknown, depth = 0): number {
  if (depth > MAX_NESTING_DEPTH) {
    return depth;
  }
  if (Array.isArray(value)) {
    return value.reduce<number>((max, item) => Math.max(max, nestingDepth(item, depth + 1)), depth);
  }
  if (value !== null && typeof value === "object") {
    const record = value as Record<string, unknown>;
    return Object.values(record).reduce<number>((max, item) => Math.max(max, nestingDepth(item, depth + 1)), depth);
  }
  return depth;
}

/**
 * Reject oversized or pathologically nested payloads before a schema parser
 * touches them (denial-of-service guard for the MCP server).
 */
export function assertBoundedInput(input: unknown): void {
  if (nestingDepth(input) > MAX_INPUT_DEPTH) {
    throw new Error("Input nesting too deep");
  }
  const serialized = JSON.stringify(input);
  if ((serialized ?? "").length > MAX_INPUT_BYTES) {
    throw new Error("Input payload too large");
  }
}

/**
 * Deep copy of a JSON-like value with prototype-rewriting keys dropped, so a
 * request body can never pollute `Object.prototype`.
 */
export function sanitizeJson(value: unknown, depth = 0): unknown {
  if (depth > MAX_NESTING_DEPTH) {
    throw new Error("Input nesting too deep");
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeJson(item, depth + 1));
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  const record = value as Record<string, unknown>;
  const clean: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(record)) {
    if (isUnsafeKey(key)) {
      continue;
    }
    clean[key] = sanitizeJson(item, depth + 1);
  }
  return clean;
}

/** Remove every known secret from `message` before it reaches a caller or log. */
export function redactSecrets(message: string, secrets: readonly (string | undefined)[]): string {
  let out = message;
  for (const secret of secrets) {
    if (secret !== undefined && secret.length >= 4) {
      out = out.split(secret).join("[REDACTED]");
    }
  }
  return out;
}
