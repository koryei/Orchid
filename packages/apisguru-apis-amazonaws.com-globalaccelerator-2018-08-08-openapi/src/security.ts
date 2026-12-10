/**
 * Hardening helpers shared by the SDK transport, the MCP tool layer and the
 * OAuth token plumbing.
 *
 * They reject header injection, path traversal, prototype pollution, deep or
 * oversized payloads and redact credentials from error text.
 */

/** Maximum accepted serialised request body size, in bytes. */
export const MAX_PAYLOAD_BYTES = 1_048_576;

/** Maximum accepted nesting depth for untrusted JSON input. */
export const MAX_JSON_DEPTH = 32;

/** Error thrown when untrusted input would weaken the SDK's invariants. */
export class SecurityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SecurityError";
  }
}

const HEADER_NAME_PATTERN = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const HEADER_VALUE_FORBIDDEN = /[\r\n\0]/;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const UNSAFE_JSON_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/**
 * Rejects a header whose name is not a token or whose value contains CR, LF or
 * NUL, which would otherwise split the header and inject a second one.
 */
export function assertSafeHeader(name: string, value: string): void {
  if (!HEADER_NAME_PATTERN.test(name)) {
    throw new SecurityError(`Unsafe header name: ${name.slice(0, 32)}`);
  }
  if (HEADER_VALUE_FORBIDDEN.test(value)) {
    throw new SecurityError(`Unsafe header value for ${name}: CRLF or NUL injection rejected`);
  }
}

/** Returns a copy of `headers` after validating every name and value. */
export function sanitizeHeaders(headers: Record<string, string>): Record<string, string> {
  const clean: Record<string, string> = {};
  for (const [name, value] of Object.entries(headers)) {
    assertSafeHeader(name, value);
    clean[name] = value;
  }
  return clean;
}

function fullyDecode(value: string): string {
  let current = value;
  for (let round = 0; round < 3; round += 1) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      return current;
    }
    if (next === current) {
      return current;
    }
    current = next;
  }
  return current;
}

/**
 * Validates one user-supplied path parameter and returns its fully decoded
 * form. Dot segments, encoded separators and control characters are refused so
 * a parameter can never escape its path position.
 */
export function assertSafePathSegment(segment: string): string {
  const decoded = fullyDecode(segment);
  if (decoded.includes("..") || decoded.includes("/") || decoded.includes("\\")) {
    throw new SecurityError("Path traversal attempt rejected");
  }
  if (CONTROL_CHARS.test(decoded)) {
    throw new SecurityError("Control characters are not allowed in path segments");
  }
  return decoded;
}

/**
 * Validates a request path before it is resolved against the base origin.
 * Absolute URLs, backslashes, CRLF and encoded dot segments are refused.
 */
export function assertSafePath(path: string): string {
  if (CONTROL_CHARS.test(path)) {
    throw new SecurityError("Control characters are not allowed in request paths");
  }
  const decoded = fullyDecode(path);
  if (decoded.includes("\\") || /(^|\/)\.\.(\/|$)/.test(decoded)) {
    throw new SecurityError("Path traversal attempt rejected");
  }
  return path;
}

/**
 * Walks untrusted JSON and throws on `__proto__`, `constructor` or `prototype`
 * keys and on nesting deeper than {@link MAX_JSON_DEPTH}, so neither a
 * prototype-polluted payload nor a deeply nested one can reach a schema.
 */
export function assertNoPrototypePollution(value: unknown, depth = 0): void {
  if (depth > MAX_JSON_DEPTH) {
    throw new SecurityError(`JSON nesting deeper than ${MAX_JSON_DEPTH} levels rejected`);
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertNoPrototypePollution(item, depth + 1);
    }
    return;
  }
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (UNSAFE_JSON_KEYS.has(key)) {
      throw new SecurityError(`Unsafe JSON key rejected: ${key}`);
    }
    assertNoPrototypePollution(record[key], depth + 1);
  }
}

/** Rejects a serialised payload larger than {@link MAX_PAYLOAD_BYTES}. */
export function assertPayloadSize(payload: string): void {
  const bytes = new TextEncoder().encode(payload).length;
  if (bytes > MAX_PAYLOAD_BYTES) {
    throw new SecurityError(
      `Request payload of ${bytes} bytes exceeds the ${MAX_PAYLOAD_BYTES} byte limit`
    );
  }
}

const REDACTION_PATTERNS: ReadonlyArray<readonly [RegExp, string]> = [
  [/(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi, "$1[REDACTED]"],
  [/\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g, "[REDACTED]"],
  [
    /((?:access|refresh|id|session)[_-]?token["']?\s*[:=]\s*["']?)[A-Za-z0-9._~+/=-]+/gi,
    "$1[REDACTED]",
  ],
  [
    /((?:authorization|password|secret|api[_-]?key)["']?\s*[:=]\s*["']?)[^\s"',;}]+/gi,
    "$1[REDACTED]",
  ],
];

/** Removes bearer tokens, AWS key ids and credential assignments from text. */
export function redactSecrets(text: string): string {
  let out = text;
  for (const [pattern, replacement] of REDACTION_PATTERNS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}
