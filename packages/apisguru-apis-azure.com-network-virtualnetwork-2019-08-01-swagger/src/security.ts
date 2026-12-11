/**
 * Hardening primitives shared by the SDK client and the MCP server.
 *
 * Every helper either returns a neutralised value or throws an error whose
 * message never echoes the offending secret.
 */

/** Property names that could rewrite an object prototype. */
const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Maximum accepted nesting depth of a JSON payload. */
export const MAX_NESTING_DEPTH = 12;

/** Maximum accepted length of a single path parameter. */
export const MAX_PATH_SEGMENT_LENGTH = 256;

/** Maximum accepted length of a single header or query value. */
export const MAX_VALUE_LENGTH = 4096;

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const TRAVERSAL = /\.\./;
const ENCODED_TRAVERSAL = /%2e|%2f|%5c/i;
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const BEARER = /Bearer\s+[^\s]+/gi;

/** Reject property names that can pollute a prototype chain. */
export function assertSafeKey(key: string): void {
  if (UNSAFE_KEYS.has(key)) {
    throw new Error(`Rejected unsafe property name: ${key}`);
  }
}

/**
 * Validate and percent-encode one path parameter.
 *
 * Traversal (`..`, `%2e`, `%2f`, `%5c`), separators and control characters are
 * refused before they can escape the endpoint path.
 */
export function assertSafePathSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (value.length > MAX_PATH_SEGMENT_LENGTH) {
    throw new Error(`Path parameter too long: ${label}`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Control character in path parameter: ${label}`);
  }
  if (TRAVERSAL.test(value) || ENCODED_TRAVERSAL.test(value)) {
    throw new Error(`Path traversal sequence in path parameter: ${label}`);
  }
  if (value.includes("/") || value.includes("\\")) {
    throw new Error(`Path separator in path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

/** Refuse request paths that could be re-interpreted as another origin. */
export function assertSafePath(path: string): void {
  if (CONTROL_CHARS.test(path)) {
    throw new Error("Control character in request path");
  }
  if (path.includes("\\")) {
    throw new Error("Backslash in request path");
  }
  if (path.startsWith("//")) {
    throw new Error("Protocol-relative request path rejected");
  }
  if (/(^|\/)\.\.(\/|$)/.test(path)) {
    throw new Error("Path traversal in request path");
  }
  if (ENCODED_TRAVERSAL.test(path)) {
    throw new Error("Encoded path traversal in request path");
  }
}

/** Refuse header names outside the RFC 7230 token grammar. */
export function assertSafeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name rejected");
  }
  return name;
}

/** Refuse CRLF / control characters and oversized header values. */
export function assertSafeHeaderValue(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (value.length > MAX_VALUE_LENGTH) {
    throw new Error("Header value too long");
  }
  return value;
}

/** Validate a query-string key and value pair. */
export function assertSafeQueryEntry(key: string, value: string): void {
  assertSafeKey(key);
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Control character in query parameter: ${key}`);
  }
  if (value.length > MAX_VALUE_LENGTH) {
    throw new Error(`Query parameter too long: ${key}`);
  }
}

/** Depth of a value, following arrays and objects, stopping early at `limit`. */
export function measureDepth(value: unknown, limit: number = MAX_NESTING_DEPTH): number {
  let deepest = 0;
  const stack: Array<{ node: unknown; depth: number }> = [{ node: value, depth: 0 }];
  const seen = new Set<object>();
  while (stack.length > 0) {
    const current = stack.pop();
    if (current === undefined) {
      break;
    }
    if (current.depth > deepest) {
      deepest = current.depth;
    }
    if (deepest > limit) {
      return deepest;
    }
    const node = current.node;
    if (node !== null && typeof node === "object") {
      if (seen.has(node)) {
        continue;
      }
      seen.add(node);
      const children: readonly unknown[] = Array.isArray(node)
        ? node
        : Object.values(node as Record<string, unknown>);
      for (const child of children) {
        stack.push({ node: child, depth: current.depth + 1 });
      }
    }
  }
  return deepest;
}

/** Throw when a payload nests deeper than the accepted limit. */
export function assertSafeJson(value: unknown, limit: number = MAX_NESTING_DEPTH): void {
  if (measureDepth(value, limit) > limit) {
    throw new Error("Payload nesting too deep");
  }
}

/**
 * Copy a JSON value while rejecting prototype-polluting keys and excessive
 * nesting. Arrays, primitives and plain values are preserved.
 */
export function sanitizeJson(value: unknown, depth: number = 0): unknown {
  if (depth > MAX_NESTING_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizeJson(entry, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      assertSafeKey(key);
      out[key] = sanitizeJson(entry, depth + 1);
    }
    return out;
  }
  return value;
}

/** Remove known secrets and bearer credentials from a message. */
export function redactSecrets(message: string, secrets: readonly string[] = []): string {
  let out = message;
  for (const secret of secrets) {
    if (secret.length >= 4) {
      out = out.split(secret).join("[redacted]");
    }
  }
  return out.replace(BEARER, "Bearer [redacted]");
}
