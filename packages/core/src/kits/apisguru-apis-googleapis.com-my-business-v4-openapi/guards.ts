/**
 * Hostile-input guards for the Google My Business SDK: origin locking, header
 * and path sanitising, prototype-pollution scanning and secret redaction.
 */

/** Keys that can rewrite an object prototype when merged or spread. */
export const FORBIDDEN_KEYS: ReadonlySet<string> = new Set<string>(["__proto__", "constructor", "prototype"]);

/** Default maximum accepted JSON nesting depth. */
export const DEFAULT_MAX_JSON_DEPTH = 64;

/** Token-shaped substrings that must never reach an error message or log. */
const SECRET_PATTERNS: readonly { pattern: RegExp; replacement: string }[] = [
  { pattern: /\bBearer\s+[A-Za-z0-9._~+/=-]{4,}/gi, replacement: "Bearer [REDACTED]" },
  { pattern: /\bya29\.[A-Za-z0-9._-]+/g, replacement: "[REDACTED]" },
  { pattern: /\baccess[_-]?token["'\s:=]+[A-Za-z0-9._~+/=-]{4,}/gi, replacement: "access_token=[REDACTED]" },
  { pattern: /\brefresh[_-]?token["'\s:=]+[A-Za-z0-9._~+/=-]{4,}/gi, replacement: "refresh_token=[REDACTED]" },
  { pattern: /\bapi[_-]?key["'\s:=]+[A-Za-z0-9._~+/=-]{4,}/gi, replacement: "api_key=[REDACTED]" },
];

/**
 * Strip credential material from arbitrary text before it is surfaced in an
 * error message, an MCP tool result, or a log line.
 */
export function redactSecrets(text: string): string {
  let out = text;
  for (const rule of SECRET_PATTERNS) {
    out = out.replace(rule.pattern, rule.replacement);
  }
  return out;
}

/**
 * Reject header values that could smuggle a second header or response
 * (`\r`, `\n`, NUL and other control characters).
 */
export function sanitizeHeaderValue(value: string, name = "header"): string {
  if (/[\r\n\0]/.test(value) || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value)) {
    throw new Error(`Invalid control character in ${name} value`);
  }
  return value;
}

/** Reject header names that are not RFC 7230 tokens. */
export function sanitizeHeaderName(name: string): string {
  if (!/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(name)) {
    throw new Error(`Invalid header name: ${redactSecrets(name).slice(0, 64)}`);
  }
  return name;
}

/**
 * Reject path parameters that try to escape their segment: `..`, `.`, encoded
 * dots or slashes (`%2e`, `%2f`, `%5c`), backslashes, CRLF and NUL.
 */
export function sanitizePathSegment(value: string): string {
  if (/[\r\n\0]/.test(value)) {
    throw new Error("Invalid path parameter: control character");
  }
  if (/[\\]/.test(value)) {
    throw new Error("Invalid path parameter: backslash");
  }
  if (value.includes("..") || value === ".") {
    throw new Error("Invalid path parameter: traversal");
  }
  if (/%2e|%2f|%5c|%00|%0d|%0a/i.test(value)) {
    throw new Error("Invalid path parameter: encoded traversal");
  }
  return value;
}

/**
 * Validate that a base URL is an absolute http(s) origin with no embedded
 * credentials, query string or fragment, so a caller cannot smuggle an
 * origin override into it.
 */
export function assertSafeBaseUrl(baseUrl: string): URL {
  let url: URL;
  try {
    url = new URL(baseUrl);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.username.length > 0 || url.password.length > 0) {
    throw new Error("Base URL must not embed credentials");
  }
  if (url.search.length > 0 || url.hash.length > 0) {
    throw new Error("Base URL must not carry a query or fragment");
  }
  return url;
}

/**
 * Reject operation paths that are not plain root-relative paths: absolute
 * URLs, protocol-relative paths, backslashes, traversal and encoded
 * separators are all origin-override vectors.
 */
export function assertSafePath(path: string): string {
  if (/^[a-z][a-z0-9+.-]*:/i.test(path) || path.startsWith("//") || path.includes("\\")) {
    throw new Error("Path must be root-relative (origin override blocked)");
  }
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.includes("..") || /%2e|%2f|%5c/i.test(relative)) {
    throw new Error("Path must not contain traversal sequences");
  }
  return relative;
}

function assertNoForbiddenKey(value: unknown, depth: number, maxDepth: number): void {
  if (depth > maxDepth) {
    throw new Error(`JSON payload exceeds maximum nesting depth of ${maxDepth}`);
  }
  if (Array.isArray(value)) {
    for (const entry of value) {
      assertNoForbiddenKey(entry, depth + 1, maxDepth);
    }
    return;
  }
  if (value !== null && typeof value === "object") {
    for (const key of Object.keys(value as Record<string, unknown>)) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error(`Forbidden key in payload: ${key}`);
      }
      assertNoForbiddenKey((value as Record<string, unknown>)[key], depth + 1, maxDepth);
    }
  }
}

/**
 * Deep-scan a value for prototype-pollution keys and excessive nesting before
 * it is serialized or merged into a query string.
 */
export function assertSafePayload(value: unknown, maxDepth = DEFAULT_MAX_JSON_DEPTH): void {
  assertNoForbiddenKey(value, 0, maxDepth);
}
