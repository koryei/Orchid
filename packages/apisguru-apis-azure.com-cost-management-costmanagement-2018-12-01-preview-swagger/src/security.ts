/**
 * Hardening helpers shared by the SDK client and the semantic MCP server.
 *
 * Every helper here is pure and dependency free so it can be bundled into the
 * zero-dependency SDK: header sanitising (CRLF injection), path segment
 * encoding (path traversal), base URL validation (SSRF / origin override),
 * JSON body sanitising (prototype pollution), bounded input walking (ReDoS and
 * deep nesting denial of service) and secret redaction (token leakage).
 */

/** Maximum length accepted for a single string input. */
export const MAX_STRING_LENGTH = 8_192;

/** Maximum object/array nesting accepted for an input payload. */
export const MAX_INPUT_DEPTH = 32;

/** Maximum number of nodes accepted for an input payload. */
export const MAX_INPUT_NODES = 10_000;

/** Maximum number of entries accepted in a single array input. */
export const MAX_ARRAY_LENGTH = 100;

const HEADER_NAME_PATTERN = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const CONTROL_CHARACTER_PATTERN = /[\u0000-\u001f\u007f]/;
const DOT_SEGMENT_PATTERN = /^\.{1,2}$/;
const ENCODED_DOT_PATTERN = /%(?:25)*2e/gi;
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const BEARER_PATTERN = /Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi;
const REDACTED = "[REDACTED]";

/** Whether a key is a prototype-pollution vector. */
export function isForbiddenKey(key: string): boolean {
  return FORBIDDEN_KEYS.has(key);
}

/** Whether a value is `.`, `..` or an encoded spelling of one of them. */
export function isDotSegment(value: string): boolean {
  const decoded = value.replace(ENCODED_DOT_PATTERN, ".");
  return DOT_SEGMENT_PATTERN.test(decoded);
}

/** Reject header names that are not RFC 7230 tokens. */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME_PATTERN.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Reject header values containing CR/LF or other control characters. */
export function sanitizeHeaderValue(value: string): string {
  if (CONTROL_CHARACTER_PATTERN.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Percent-encode one path parameter, refusing dot segments (`.` / `..` and
 * their percent-encoded spellings), control characters and backslashes so a
 * value can never escape its path position.
 */
export function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (value.length > MAX_STRING_LENGTH) {
    throw new Error(`Path parameter is too long: ${label}`);
  }
  if (isDotSegment(value)) {
    throw new Error(`Path traversal is not allowed in path parameter: ${label}`);
  }
  if (CONTROL_CHARACTER_PATTERN.test(value) || value.includes("\\")) {
    throw new Error(`Invalid character in path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

/**
 * Parse and validate a base URL: it must be absolute, must not embed
 * credentials (which would be forwarded to the origin) and must not carry a
 * query or fragment (which would let a caller override request parameters).
 */
export function parseBaseUrl(baseUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(baseUrl);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new Error("Base URL must not contain credentials");
  }
  if (parsed.search !== "" || parsed.hash !== "") {
    throw new Error("Base URL must not contain a query or fragment");
  }
  return parsed;
}

/** Reject base URLs carrying credentials, a query or a fragment. */
export function assertBaseUrlShape(baseUrl: string): void {
  parseBaseUrl(baseUrl);
}

/** Normalise a request path and reject origin-override / injection tricks. */
export function normalizeRequestPath(path: string): string {
  if (CONTROL_CHARACTER_PATTERN.test(path)) {
    throw new Error("Invalid control character in request path");
  }
  if (path.includes("\\")) {
    throw new Error("Invalid backslash in request path");
  }
  if (path.startsWith("//")) {
    throw new Error("Protocol-relative request path is not allowed");
  }
  return path.startsWith("/") ? path : `/${path}`;
}

/** Count the segments of a path, used to detect dot-segment collapsing. */
export function pathSegmentCount(path: string): number {
  return path.split("/").length;
}

/**
 * Deep-copy a JSON value while dropping prototype-pollution keys and
 * refusing payloads that are too deep.
 */
export function sanitizeJson(value: unknown, depth = 0): unknown {
  if (depth > MAX_INPUT_DEPTH) {
    throw new Error("Input exceeds the maximum nesting depth");
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizeJson(entry, depth + 1));
  }
  const source = value as Record<string, unknown>;
  const target: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(source)) {
    if (isForbiddenKey(key)) {
      continue;
    }
    target[key] = sanitizeJson(entry, depth + 1);
  }
  return target;
}

/**
 * Walk an untrusted payload once, enforcing depth, node count, array length
 * and string length limits, and rejecting prototype-pollution keys.
 */
export function assertInputLimits(input: unknown): void {
  let nodes = 0;
  const walk = (value: unknown, depth: number): void => {
    nodes += 1;
    if (nodes > MAX_INPUT_NODES) {
      throw new Error("Input exceeds the maximum size");
    }
    if (depth > MAX_INPUT_DEPTH) {
      throw new Error("Input exceeds the maximum nesting depth");
    }
    if (typeof value === "string") {
      if (value.length > MAX_STRING_LENGTH) {
        throw new Error("Input string exceeds the maximum length");
      }
      return;
    }
    if (Array.isArray(value)) {
      if (value.length > MAX_ARRAY_LENGTH) {
        throw new Error("Input array exceeds the maximum length");
      }
      for (const entry of value) {
        walk(entry, depth + 1);
      }
      return;
    }
    if (value !== null && typeof value === "object") {
      for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
        if (isForbiddenKey(key)) {
          throw new Error(`Forbidden key in input: ${key}`);
        }
        walk(entry, depth + 1);
      }
    }
  };
  walk(input, 0);
}

/** Remove secrets and bearer credentials from a message before surfacing it. */
export function redact(message: string, secrets: readonly string[] = []): string {
  let result = message.replace(/[\r\n]+/g, " ");
  for (const secret of secrets) {
    if (secret.length > 0) {
      result = result.split(secret).join(REDACTED);
    }
  }
  return result.replace(BEARER_PATTERN, `Bearer ${REDACTED}`);
}
