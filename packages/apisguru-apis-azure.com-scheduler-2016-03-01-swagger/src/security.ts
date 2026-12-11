/**
 * Hostile-input hardening primitives shared by the Scheduler SDK client, the
 * semantic MCP server and their red-team regression suites.
 *
 * Every helper is fail-closed: hostile input is neutralised or rejected with a
 * generic error that never echoes the offending value (so secrets can never
 * leak through an error message or a log line).
 */

/** Maximum accepted length of one path parameter. */
export const MAX_PATH_SEGMENT_LENGTH = 512;

/** Maximum accepted length of one header value. */
export const MAX_HEADER_VALUE_LENGTH = 8_192;

/** Maximum number of headers accepted on one request. */
export const MAX_HEADERS = 64;

/** Maximum accepted length of a JSON body / MCP tool payload, in bytes. */
export const MAX_PAYLOAD_BYTES = 1_048_576;

/** Maximum accepted nesting depth of a JSON body / MCP tool payload. */
export const MAX_PAYLOAD_DEPTH = 64;

/** Maximum number of query parameters accepted on one request. */
export const MAX_QUERY_PARAMS = 32;

/** Maximum accepted length of one query parameter value. */
export const MAX_QUERY_VALUE_LENGTH = 2_048;

/** Key names that could rewrite an object's prototype. */
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Header names that callers may never set directly. */
const RESERVED_HEADERS: ReadonlySet<string> = new Set(["authorization", "host", "content-length", "connection"]);

/** RFC 7230 token characters, the only characters a header name may contain. */
const HEADER_NAME_PATTERN = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;

/**
 * Percent-decodes a value until it stops changing, so double-encoded payloads
 * (`%252e%252e`) are inspected in their fully decoded form. Malformed escapes
 * stop the loop instead of throwing.
 */
function decodeFully(value: string): string {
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
 * Rejects path parameter values that could escape their segment: dot
 * segments, encoded dot segments, slashes (raw, encoded or backslashes),
 * query/fragment delimiters, NUL bytes and control characters.
 *
 * @returns the original value when it is safe.
 */
export function assertSafePathSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Missing path parameter");
  }
  if (value.length > MAX_PATH_SEGMENT_LENGTH) {
    throw new Error("Path parameter too long");
  }
  if (/[\u0000-\u001f\u007f]/.test(value)) {
    throw new Error("Control character rejected in path parameter");
  }
  const decoded = decodeFully(value);
  if (/[\u0000-\u001f\u007f]/.test(decoded)) {
    throw new Error("Control character rejected in path parameter");
  }
  if (decoded.includes("/") || decoded.includes("\\")) {
    throw new Error("Path traversal segment rejected");
  }
  if (decoded.includes("?") || decoded.includes("#")) {
    throw new Error("Path traversal segment rejected");
  }
  for (const part of decoded.split(/[\\/]/)) {
    if (part === "." || part === ".." || part === "..." || part === "%2e") {
      throw new Error("Path traversal segment rejected");
    }
  }
  if (decoded.trim() !== decoded || decoded === "." || decoded === "..") {
    throw new Error("Path traversal segment rejected");
  }
  return value;
}

/**
 * Rejects header values containing CR, LF or NUL, which could otherwise split
 * one header into two. The rejected value is never echoed back.
 */
export function sanitizeHeaderValue(value: string): string {
  if (value.length > MAX_HEADER_VALUE_LENGTH) {
    throw new Error("Header value too long");
  }
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Validates a header name and returns its lower-cased form. Reserved names
 * (notably `authorization` and `host`) are refused so a caller cannot smuggle
 * credentials or reroute the request.
 */
export function assertSafeHeaderName(name: string): string {
  if (!HEADER_NAME_PATTERN.test(name)) {
    throw new Error("Invalid header name");
  }
  const lower = name.toLowerCase();
  if (RESERVED_HEADERS.has(lower)) {
    throw new Error("Reserved header name rejected");
  }
  return lower;
}

/**
 * Refuses keys that could pollute a prototype when merged into an object.
 */
export function assertSafeKey(key: string): string {
  if (FORBIDDEN_KEYS.has(key)) {
    throw new Error("Prototype pollution key rejected");
  }
  return key;
}

/**
 * Copies a record into a null-prototype object, refusing `__proto__`,
 * `constructor` and `prototype` keys at any depth.
 */
export function safeMerge(
  target: Record<string, string>,
  source: Readonly<Record<string, string>>
): Record<string, string> {
  const out: Record<string, string> = Object.assign(Object.create(null), target) as Record<string, string>;
  for (const [key, value] of Object.entries(source)) {
    assertSafeKey(key);
    out[key] = value;
  }
  return out;
}

/**
 * Measures the byte length of a string without depending on Node internals.
 */
export function byteLength(value: string): number {
  return new TextEncoder().encode(value).length;
}

/**
 * Depth-first walk used for payload inspection. Cycles (already possible once
 * a payload comes from `JSON.parse`) are skipped by tracking seen objects.
 */
function inspect(value: unknown, depth: number, seen: Set<object>, onKey: (key: string) => void): void {
  if (depth > MAX_PAYLOAD_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  if (seen.has(value)) {
    return;
  }
  seen.add(value);
  if (Array.isArray(value)) {
    for (const item of value) {
      inspect(item, depth + 1, seen, onKey);
    }
    return;
  }
  for (const [key, item] of Object.entries(value)) {
    onKey(key);
    inspect(item, depth + 1, seen, onKey);
  }
}

/**
 * Validates a JSON payload before it is serialised onto the wire: it must be
 * within the size budget, within the depth budget, acyclic and free of
 * prototype-pollution keys.
 */
export function assertSafePayload(value: unknown): void {
  const seen = new Set<object>();
  inspect(value, 0, seen, assertSafeKey);
  const text = JSON.stringify(value);
  if (text !== undefined && byteLength(text) > MAX_PAYLOAD_BYTES) {
    throw new Error("Payload too large");
  }
}

/**
 * Validates query parameters: bounded count, bounded key/value length and no
 * control characters (which would allow request-line injection).
 */
export function assertSafeQuery(query: Readonly<Record<string, string>>): void {
  const entries = Object.entries(query);
  if (entries.length > MAX_QUERY_PARAMS) {
    throw new Error("Too many query parameters");
  }
  for (const [key, value] of entries) {
    assertSafeKey(key);
    if (/[\u0000-\u001f\u007f]/.test(key) || /[\u0000-\u001f\u007f]/.test(value)) {
      throw new Error("Control character rejected in query parameter");
    }
    if (value.length > MAX_QUERY_VALUE_LENGTH) {
      throw new Error("Query parameter too long");
    }
  }
}

/**
 * Redacts anything that looks like a bearer token, Basic credential, JWT,
 * SAS signature or `client_secret` assignment from free-form text.
 */
export function redactSecrets(text: string): string {
  return text
    .replace(/\bBearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [REDACTED]")
    .replace(/\bBasic\s+[A-Za-z0-9+/=]+/gi, "Basic [REDACTED]")
    .replace(/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, "[REDACTED]")
    .replace(/(sig=)[A-Za-z0-9%+/=]+/gi, "$1[REDACTED]")
    .replace(/((?:secret|token|password|sasKey|key)\s*[=:]\s*)("[^"]*"|'[^']*'|[^\s,;]+)/gi, "$1[REDACTED]");
}

/**
 * Returns true when `message` contains `secret` verbatim (used by regression
 * suites to prove that credentials never reach an error message).
 */
export function containsSecret(message: string, secret: string): boolean {
  if (secret.length === 0) {
    return false;
  }
  return message.includes(secret);
}
