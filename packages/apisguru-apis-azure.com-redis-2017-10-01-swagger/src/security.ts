/**
 * Shared anti-abuse helpers for the Azure Redis SDK and MCP server.
 *
 * Everything here is defensive: header sanitising (CRLF injection), path
 * segment encoding (traversal), payload inspection (prototype pollution,
 * oversized or deeply nested denial-of-service inputs) and secret redaction
 * (token leakage in error messages).
 */

/** Longest accepted path parameter value. */
export const MAX_PATH_PARAM_LENGTH = 512;

/** Deepest accepted MCP input / request body. */
export const MAX_INPUT_DEPTH = 12;

/** Largest accepted number of values in an MCP input / request body. */
export const MAX_INPUT_NODES = 5_000;

/** Longest accepted string inside an MCP input. */
export const MAX_INPUT_STRING = 4_096;

const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const CRLF_OR_NUL = /[\r\n\u0000]/;
const CONTROL_CHAR = /[\u0000-\u001f\u007f]/;

/** Object keys that can mutate a prototype when assigned or merged. */
export const FORBIDDEN_KEYS: readonly string[] = ["__proto__", "constructor", "prototype"];

/** True when `key` is a prototype-polluting key. */
export function isForbiddenKey(key: string): boolean {
  return FORBIDDEN_KEYS.includes(key);
}

/** Validate an HTTP header name (RFC 7230 token) before it reaches `Headers`. */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Reject CRLF / NUL sequences that would split a header. */
export function sanitizeHeaderValue(value: string): string {
  if (CRLF_OR_NUL.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Remove known secrets from a message before it is thrown or logged. */
export function redactSecrets(text: string, secrets: readonly (string | undefined)[]): string {
  let out = text;
  for (const secret of secrets) {
    if (typeof secret === "string" && secret.length >= 4) {
      out = out.split(secret).join("[REDACTED]");
    }
  }
  return out;
}

/**
 * Encode one path parameter, refusing traversal and control characters.
 *
 * `..` survives `encodeURIComponent`, and the URL parser collapses it, so a
 * raw `..` (or a double-encoded `%2e%2e`) would escape the intended resource.
 */
export function encodePathSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (value.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error(`Path parameter too long: ${label}`);
  }
  if (CONTROL_CHAR.test(value)) {
    throw new Error(`Invalid control character in path parameter: ${label}`);
  }
  const decoded = value
    .replace(/%2e/gi, ".")
    .replace(/%2f/gi, "/")
    .replace(/%5c/gi, "\\");
  if (/(^|[\\/])\.\.?([\\/]|$)/.test(decoded)) {
    throw new Error(`Path traversal blocked in path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

/** Throw when a JSON payload contains prototype keys or nests too deeply. */
export function assertSafePayload(value: unknown, depth = 0): void {
  if (depth > MAX_INPUT_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertSafePayload(item, depth + 1);
    }
    return;
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (isForbiddenKey(key)) {
      throw new Error(`Forbidden key in payload: ${key}`);
    }
    assertSafePayload(record[key], depth + 1);
  }
}

/**
 * Inspect untrusted MCP input before Zod sees it.
 *
 * Returns a human readable problem, or `null` when the input is acceptable.
 * Bounded and iterative so hostile payloads (cycles, 1 MB strings, 10k deep
 * objects) are rejected in constant stack space instead of blowing up.
 */
export function inspectInput(value: unknown): string | null {
  const stack: { readonly value: unknown; readonly depth: number }[] = [{ value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > MAX_INPUT_NODES) {
      return "Input is too large";
    }
    if (entry.depth > MAX_INPUT_DEPTH) {
      return "Input is nested too deeply";
    }
    const current = entry.value;
    if (typeof current === "string") {
      if (current.length > MAX_INPUT_STRING) {
        return "Input string is too long";
      }
      continue;
    }
    if (current === null || typeof current !== "object") {
      continue;
    }
    const record = current as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      if (isForbiddenKey(key)) {
        return `Forbidden key: ${key}`;
      }
      stack.push({ value: record[key], depth: entry.depth + 1 });
    }
  }
  return null;
}

/** Zod refinement predicate: no prototype-polluting keys on a record. */
export function hasNoForbiddenKeys(value: Record<string, unknown>): boolean {
  return Object.keys(value).every((key) => !isForbiddenKey(key));
}
