/**
 * Hardening primitives shared by the SDK client and the MCP server.
 *
 * Every helper here is deterministic and dependency free so it can be used
 * from both the browser-safe SDK bundle and the Node MCP server.
 */

/** Maximum accepted length of a single path or query parameter value. */
export const MAX_PARAM_LENGTH = 2048;

/** Maximum accepted nesting depth of a JSON request payload. */
export const MAX_JSON_DEPTH = 32;

/** Maximum accepted serialized size (in characters) of a JSON request payload. */
export const MAX_JSON_BYTES = 1_048_576;

/** Object keys that can mutate a prototype chain when merged blindly. */
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "prototype", "constructor"]);

/** Error raised when hostile input is refused before it reaches the network. */
export class SecurityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SecurityError";
  }
}

/** True when `value` contains a control character or a CRLF sequence. */
function hasControlChars(value: string): boolean {
  return /[\r\n\0]/.test(value);
}

/**
 * Reject CRLF / NUL sequences (header splitting) and oversized header values.
 */
export function sanitizeHeaderValue(value: string): string {
  if (hasControlChars(value)) {
    throw new SecurityError("Invalid CRLF sequence in header value");
  }
  if (value.length > MAX_PARAM_LENGTH) {
    throw new SecurityError("Header value too long");
  }
  return value;
}

/**
 * Percent-encode a path parameter, refusing traversal and control characters.
 *
 * Encoded traversal input such as `%2e%2e%2f` stays a single encoded segment
 * because the `%` itself is encoded (`%252e...`), so it can never escape the
 * route it was substituted into.
 */
export function encodePathParam(value: string): string {
  if (hasControlChars(value) || value.includes("..") || value.includes("\\")) {
    throw new SecurityError(`Unsafe path parameter: ${value}`);
  }
  if (value.length > MAX_PARAM_LENGTH) {
    throw new SecurityError("Path parameter too long");
  }
  return encodeURIComponent(value);
}

/** Reject query keys that could pollute a prototype when merged. */
export function assertSafeQueryKey(key: string): string {
  if (FORBIDDEN_KEYS.has(key)) {
    throw new SecurityError(`Forbidden query parameter: ${key}`);
  }
  if (key.length > MAX_PARAM_LENGTH) {
    throw new SecurityError("Query parameter name too long");
  }
  return key;
}

/** Reject query values containing CRLF, NUL, or excessive length. */
export function assertSafeQueryValue(value: string): string {
  if (hasControlChars(value)) {
    throw new SecurityError("Invalid CRLF sequence in query value");
  }
  if (value.length > MAX_PARAM_LENGTH) {
    throw new SecurityError("Query parameter value too long");
  }
  return value;
}

/**
 * Validate an API root before a URL is built from it.
 *
 * Blocks unparseable roots, embedded credentials (`https://evil.test@host`),
 * and whitespace/control characters that could smuggle a second origin. The
 * protocol itself is checked when the request URL is assembled.
 */
export function assertSafeBaseUrl(raw: string): string {
  if (raw.length === 0) {
    throw new SecurityError("Base URL must not be empty");
  }
  if (/[\s\u0000-\u001f\u007f]/.test(raw)) {
    throw new SecurityError("Invalid characters in base URL");
  }
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new SecurityError("Invalid base URL");
  }
  if (parsed.username.length > 0 || parsed.password.length > 0) {
    throw new SecurityError("Base URL must not contain credentials");
  }
  return raw;
}

/**
 * Walk a JSON value rejecting prototype-polluting keys, excessive nesting,
 * cycles, and oversized strings.
 */
export function assertSafeJsonValue(value: unknown, depth = 0, seen: Set<object> = new Set()): void {
  if (depth > MAX_JSON_DEPTH) {
    throw new SecurityError("JSON payload exceeds maximum nesting depth");
  }
  if (value === null) {
    return;
  }
  const kind = typeof value;
  if (kind === "string") {
    if ((value as string).length > MAX_JSON_BYTES) {
      throw new SecurityError("JSON string value too large");
    }
    return;
  }
  if (kind !== "object") {
    return;
  }
  const holder = value as object;
  if (seen.has(holder)) {
    throw new SecurityError("Cyclic JSON payload rejected");
  }
  seen.add(holder);
  if (Array.isArray(holder)) {
    if (holder.length > MAX_JSON_BYTES) {
      throw new SecurityError("JSON array too large");
    }
    for (const item of holder) {
      assertSafeJsonValue(item, depth + 1, seen);
    }
  } else {
    const record = holder as Record<string, unknown>;
    for (const key of Object.getOwnPropertyNames(record)) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new SecurityError(`Forbidden JSON key: ${key}`);
      }
      assertSafeJsonValue(record[key], depth + 1, seen);
    }
  }
  seen.delete(holder);
}

/** True when `value` is a plain JSON object accepted as a request body. */
export function isSafeJsonBody(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }
  try {
    assertSafeJsonValue(value);
    return JSON.stringify(value).length <= MAX_JSON_BYTES;
  } catch {
    return false;
  }
}

/** Patterns that commonly carry bearer tokens, signatures, or raw secrets. */
const SECRET_PATTERNS: readonly RegExp[] = [
  /(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi,
  /(AWS4-HMAC-SHA256\s+)[^,\s]+/gi,
  /(token[=:]\s*)[A-Za-z0-9._~+/=-]+/gi,
  /\b[A-Za-z0-9._~+/=-]{20,}\b/g,
];

/**
 * Strip credential-looking substrings from text that may reach a log or an
 * MCP tool result, so tokens never leak through error messages.
 */
export function redactSecrets(text: string): string {
  let out = text;
  for (const pattern of SECRET_PATTERNS) {
    out = out.replace(pattern, (match: string, prefix: string | undefined) =>
      typeof prefix === "string" && prefix.length > 0 ? `${prefix}[redacted]` : "[redacted]"
    );
  }
  return out;
}
