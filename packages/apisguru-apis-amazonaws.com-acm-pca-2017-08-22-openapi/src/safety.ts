/**
 * Input-hardening primitives shared by the SDK client and the MCP server.
 *
 * Every helper is fail-closed: hostile input raises an error instead of being
 * silently forwarded to the network, and no helper ever echoes a secret back
 * into an error message.
 */

/** Maximum nesting depth accepted for a JSON request payload. */
export const MAX_JSON_DEPTH = 24;
/** Maximum number of characters accepted for a serialized request body. */
export const MAX_BODY_CHARS = 8 * 1024 * 1024;
/** Maximum number of entries accepted for one JSON array or object. */
export const MAX_COLLECTION_ENTRIES = 4096;

const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const UNSAFE_PATH = /(?:^|[/\\])\.\.?(?:[/\\]|$)|%2e|%2f|%5c|%00|[\0\r\n]/i;
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const HEADER_VALUE = /^[\t\x20-\x7e\x80-\xff]*$/;
const OPERATION_ID = /^[A-Za-z][A-Za-z0-9]{0,63}$/;
const QUERY_KEY = /^[A-Za-z][A-Za-z0-9_.-]{0,63}$/;

const SECRET_PATTERNS: Array<[RegExp, string]> = [
  [/\b(AWS4-HMAC-SHA256|Bearer|Basic)\s+[A-Za-z0-9+/=._:-]+/gi, "$1 [REDACTED]"],
  [/\bAKIA[0-9A-Z]{16}\b/g, "[REDACTED]"],
  [/((?:X-Amz-Security-Token|X-Amz-Signature|access_token|token)=)[^&\s"']+/gi, "$1[REDACTED]"],
];

/** Removes credential-shaped substrings from text bound for a log or error. */
export function redactSecrets(text: string): string {
  let out = text;
  for (const [pattern, replacement] of SECRET_PATTERNS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

/** Wraps an arbitrary thrown value into an Error whose message is redacted. */
export function toSafeError(error: unknown): Error {
  if (error instanceof Error) {
    const safe = new Error(redactSecrets(error.message));
    safe.name = error.name;
    return safe;
  }
  return new Error("Request failed");
}

/**
 * Refuses paths containing dot segments, percent-encoded separators, NUL or
 * CRLF, any of which could escape the configured origin or split a header.
 */
export function assertSafePath(path: string): string {
  if (UNSAFE_PATH.test(path)) {
    throw new Error("Refusing unsafe request path");
  }
  return path;
}

/** Restricts operation identifiers to a plain alphanumeric AWS action name. */
export function assertSafeOperationId(operationId: string): string {
  if (!OPERATION_ID.test(operationId)) {
    throw new Error("Refusing unsafe operation id");
  }
  return operationId;
}

/** Rejects header names or values that could smuggle a second header. */
export function assertSafeHeader(name: string, value: string): void {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Refusing unsafe header name");
  }
  if (!HEADER_VALUE.test(value)) {
    throw new Error(`Refusing unsafe header value for ${name}`);
  }
}

/** Rejects query parameter names or values that could inject markup. */
export function assertSafeQuery(key: string, value: string): void {
  if (!QUERY_KEY.test(key)) {
    throw new Error("Refusing unsafe query parameter name");
  }
  if (!HEADER_VALUE.test(value)) {
    throw new Error("Refusing unsafe query parameter value");
  }
}

/**
 * Rebuilds a JSON value without prototype-mutating keys, bounded in depth and
 * width so a hostile payload cannot exhaust the stack or the heap.
 */
export function sanitizeJson(value: unknown, depth = 0): unknown {
  if (depth > MAX_JSON_DEPTH) {
    throw new Error("Request payload nesting too deep");
  }
  if (Array.isArray(value)) {
    if (value.length > MAX_COLLECTION_ENTRIES) {
      throw new Error("Request payload collection too large");
    }
    return value.map((item) => sanitizeJson(item, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const source = value as Record<string, unknown>;
    const entries = Object.entries(source);
    if (entries.length > MAX_COLLECTION_ENTRIES) {
      throw new Error("Request payload collection too large");
    }
    const clean: Record<string, unknown> = {};
    for (const [key, item] of entries) {
      if (DANGEROUS_KEYS.has(key)) {
        continue;
      }
      clean[key] = sanitizeJson(item, depth + 1);
    }
    return clean;
  }
  return value;
}

/** Limits applied when inspecting a JSON value inside a Zod schema. */
export interface JsonLimits {
  maxDepth?: number;
  maxEntries?: number;
  maxStringLength?: number;
}

/**
 * Inspects a JSON value without building any object, returning a short,
 * payload-free problem description or null when the value is acceptable.
 */
export function inspectJson(value: unknown, limits: JsonLimits = {}, depth = 0): string | null {
  const maxDepth = limits.maxDepth ?? MAX_JSON_DEPTH;
  const maxEntries = limits.maxEntries ?? MAX_COLLECTION_ENTRIES;
  const maxStringLength = limits.maxStringLength ?? 65536;
  if (depth > maxDepth) {
    return "Payload nesting too deep";
  }
  if (typeof value === "string") {
    return value.length > maxStringLength ? "Payload string too long" : null;
  }
  if (Array.isArray(value)) {
    if (value.length > maxEntries) {
      return "Payload collection too large";
    }
    for (const item of value) {
      const problem = inspectJson(item, limits, depth + 1);
      if (problem !== null) {
        return problem;
      }
    }
    return null;
  }
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>);
    if (entries.length > maxEntries) {
      return "Payload collection too large";
    }
    for (const [key, item] of entries) {
      if (DANGEROUS_KEYS.has(key)) {
        return "Payload contains a forbidden object key";
      }
      const problem = inspectJson(item, limits, depth + 1);
      if (problem !== null) {
        return problem;
      }
    }
  }
  return null;
}
