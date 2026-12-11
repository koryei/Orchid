/**
 * Request hardening shared by the SDK client and the MCP server.
 *
 * Every helper is defensive and linear-time: no untrusted input is echoed back
 * in an error message (so credentials can never leak), and no regular
 * expression used here can backtrack catastrophically.
 */

/** Maximum characters accepted in a single response body. */
export const MAX_BODY_CHARS = 1_000_000;
/** Maximum characters accepted in one query parameter value. */
export const MAX_QUERY_VALUE_CHARS = 2_048;
/** Maximum characters accepted in one header value. */
export const MAX_HEADER_CHARS = 8_192;
/** Maximum nesting depth accepted in JSON payloads. */
export const MAX_JSON_DEPTH = 32;
/** Maximum characters accepted in one path parameter. */
export const MAX_PATH_PARAM_CHARS = 2_048;

const CONTROL = /[\u0000-\u001f\u007f]/;
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;
const ENCODED_TRAVERSAL = /%2e|%2f|%5c/i;
const BEARER = /(bearer\s+)\S+/gi;
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** True when `name` is a prototype-polluting key. */
export function isForbiddenKey(name: string): boolean {
  return FORBIDDEN_KEYS.has(name);
}

/** Reject records carrying `__proto__` / `constructor` / `prototype` keys. */
export function assertSafeRecord(kind: string, record: Readonly<Record<string, unknown>>): void {
  for (const key of Object.keys(record)) {
    if (FORBIDDEN_KEYS.has(key)) {
      throw new Error(`Prototype pollution blocked in ${kind}: ${key}`);
    }
  }
}

/** Validate a header name (RFC 7230 token) without echoing it. */
export function assertHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Validate a header value: no control characters, bounded length. */
export function assertHeaderValue(value: string): string {
  if (CONTROL.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (value.length > MAX_HEADER_CHARS) {
    throw new Error("Header value too long");
  }
  return value;
}

/** Validate a query parameter name. */
export function assertQueryKey(name: string): string {
  if (FORBIDDEN_KEYS.has(name)) {
    throw new Error(`Prototype pollution blocked in query parameter: ${name}`);
  }
  if (name.length === 0 || name.length > 64 || CONTROL.test(name)) {
    throw new Error("Invalid query parameter name");
  }
  return name;
}

/** Validate a query parameter value. */
export function assertQueryValue(value: string): string {
  if (CONTROL.test(value)) {
    throw new Error("Invalid control character in query parameter");
  }
  if (value.length > MAX_QUERY_VALUE_CHARS) {
    throw new Error("Query parameter value too long");
  }
  return value;
}

/**
 * Validate one path parameter before it is substituted into a template.
 *
 * Blocks dot-segments, encoded slashes / dots, backslashes and control
 * characters so a parameter can never escape its segment.
 */
export function assertSafePathSegment(name: string, text: string): string {
  if (text.length > MAX_PATH_PARAM_CHARS) {
    throw new Error(`Path parameter too long: ${name}`);
  }
  if (CONTROL.test(text)) {
    throw new Error(`Invalid control character in path parameter: ${name}`);
  }
  if (text.includes("\\")) {
    throw new Error(`Backslash blocked in path parameter: ${name}`);
  }
  if (ENCODED_TRAVERSAL.test(text)) {
    throw new Error(`Encoded traversal blocked in path parameter: ${name}`);
  }
  if (text.includes("..")) {
    throw new Error(`Path traversal blocked in path parameter: ${name}`);
  }
  return text;
}

/**
 * Validate the final request path.
 *
 * Blocks absolute URLs, protocol-relative paths, fragments, query overrides,
 * backslashes and control characters (SSRF / request-splitting defence).
 */
export function assertSafePath(path: string): string {
  if (path.length === 0) {
    throw new Error("Empty request path");
  }
  if (CONTROL.test(path)) {
    throw new Error("Invalid control character in request path");
  }
  if (path.includes("://")) {
    throw new Error("Absolute URL blocked in request path (SSRF)");
  }
  if (path.startsWith("//")) {
    throw new Error("Protocol-relative path blocked (SSRF)");
  }
  if (path.includes("\\")) {
    throw new Error("Backslash blocked in request path");
  }
  if (path.includes("?") || path.includes("#")) {
    throw new Error("Query or fragment blocked in request path");
  }
  return path;
}

/** Bound the size of a response body before it is parsed. */
export function assertBodySize(text: string): string {
  if (text.length > MAX_BODY_CHARS) {
    throw new Error("Response body too large");
  }
  return text;
}

/**
 * Recursively copy a JSON value while dropping prototype-polluting keys and
 * refusing pathological nesting depth.
 */
export function sanitizeJson(value: unknown, depth: number = 0): unknown {
  if (depth > MAX_JSON_DEPTH) {
    throw new Error("JSON payload nested too deeply");
  }
  if (Array.isArray(value)) {
    return value.map((entry: unknown) => sanitizeJson(entry, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const copy: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (FORBIDDEN_KEYS.has(key)) {
        continue;
      }
      copy[key] = sanitizeJson(entry, depth + 1);
    }
    return copy;
  }
  return value;
}

/** Remove a known secret (and bearer credentials) from any message. */
export function redact(text: string, secret?: string): string {
  let output = text.replace(BEARER, "$1[REDACTED]");
  if (secret !== undefined && secret.length > 0) {
    output = output.split(secret).join("[REDACTED]");
  }
  return output;
}

/** Redact every string of an already-sanitized JSON value. */
export function redactJson(value: unknown, secret?: string): unknown {
  if (typeof value === "string") {
    return redact(value, secret);
  }
  if (Array.isArray(value)) {
    return value.map((entry: unknown) => redactJson(entry, secret));
  }
  if (value !== null && typeof value === "object") {
    const copy: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      copy[key] = redactJson(entry, secret);
    }
    return copy;
  }
  return value;
}
