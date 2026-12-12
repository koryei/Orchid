/**
 * Trust-boundary guards of the Model Management SDK: header, path, query and
 * JSON payload validation, plus credential redaction.
 */

/** Maximum nesting depth accepted in a JSON payload. */
export const MAX_DEPTH = 32;
/** Maximum number of values accepted in a JSON payload. */
export const MAX_NODES = 20_000;
/** Maximum length of a single path segment. */
export const MAX_SEGMENT_LENGTH = 1_024;
/** Maximum number of query parameters accepted on one request. */
export const MAX_QUERY_PARAMS = 64;

const DANGEROUS_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);
const CRLF = /[\r\n\u0000]/;
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const DRIVE_LETTER = /^[A-Za-z]:[\\/]/;
const SECRET_QUERY = /([?&](?:token|access_token|sig|signature|key|keys|password|secret|code)=)[^&#\s]*/gi;
const SECRET_HEADER = /\b(bearer|basic)\s+[A-Za-z0-9._~+/=-]+/gi;

/** Thrown when an input would escape its intended origin, path or header. */
export class SecurityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SecurityError";
  }
}

/** True when a string carries a CR, LF or NUL character. */
export function hasControlChars(value: string): boolean {
  return CRLF.test(value);
}

/** Reject any string that would inject a second header line. */
export function assertHeaderSafe(value: string, label = "header value"): string {
  if (CRLF.test(value)) {
    throw new SecurityError(`Invalid CRLF sequence in ${label}`);
  }
  return value;
}

/** Validate and normalise an HTTP header name. */
export function assertHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new SecurityError("Invalid header name");
  }
  const lowered = name.toLowerCase();
  if (lowered === "host" || lowered === "content-length") {
    throw new SecurityError(`Forbidden header name: ${lowered}`);
  }
  return name;
}

/**
 * True when a path segment tries to escape its position: dot segments,
 * Windows separators, an absolute path or a drive letter. Percent-encoded
 * dot segments (`%2e%2e`) and encoded slashes (`%2f`, `%5c`) are caught too
 * because a single decode pass runs before the check.
 */
export function isUnsafeSegment(raw: string): boolean {
  if (raw.length === 0 || raw.length > MAX_SEGMENT_LENGTH) {
    return true;
  }
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    return true;
  }
  if (decoded.includes("/") || decoded.includes("\\")) {
    return true;
  }
  if (decoded.includes("..") || decoded.includes("\u0000")) {
    return true;
  }
  if (decoded.startsWith(".") || DRIVE_LETTER.test(decoded)) {
    return true;
  }
  return CRLF.test(decoded);
}

/** Encode one path parameter after refusing traversal payloads. */
export function encodeSegment(value: string | number | boolean): string {
  const raw = String(value);
  if (isUnsafeSegment(raw)) {
    throw new SecurityError("Unsafe path parameter rejected");
  }
  return encodeURIComponent(raw);
}

/** Refuse keys that could pollute `Object.prototype`. */
export function assertSafeKey(key: string): string {
  if (DANGEROUS_KEYS.has(key)) {
    throw new SecurityError("Prototype pollution attempt rejected");
  }
  return key;
}

/** Walk a parsed JSON value and reject dangerous keys and abusive shapes. */
export function assertSafeJson(value: unknown, depth = 0, budget: { nodes: number } = { nodes: 0 }): void {
  if (depth > MAX_DEPTH) {
    throw new SecurityError("JSON payload nesting too deep");
  }
  budget.nodes += 1;
  if (budget.nodes > MAX_NODES) {
    throw new SecurityError("JSON payload too large");
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertSafeJson(item, depth + 1, budget);
    }
    return;
  }
  if (value !== null && typeof value === "object") {
    const record = value as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      assertSafeKey(key);
      assertSafeJson(record[key], depth + 1, budget);
    }
  }
}

/** Strip credentials from a message before it can reach a log or an MCP client. */
export function redact(message: string): string {
  return message.replace(SECRET_QUERY, "$1[redacted]").replace(SECRET_HEADER, "$1 [redacted]");
}
