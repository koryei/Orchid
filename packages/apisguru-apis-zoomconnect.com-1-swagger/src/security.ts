/**
 * Hostile-input guards shared by the SDK client and the MCP server.
 *
 * Every guard is linear in the size of its input: no backtracking regular
 * expressions, bounded recursion, and hard caps on depth, node count and
 * string length so a hostile caller cannot exhaust the stack or the heap.
 */

/** Maximum nesting depth accepted in a JSON payload. */
export const MAX_PAYLOAD_DEPTH = 8;
/** Maximum number of nodes accepted in a JSON payload. */
export const MAX_PAYLOAD_NODES = 50_000;
/** Maximum length of a single string value inside a JSON payload. */
export const MAX_PAYLOAD_STRING = 65_536;
/** Maximum length of one path parameter. */
export const MAX_PATH_PARAM = 256;
/** Maximum length of one header value. */
export const MAX_HEADER_VALUE = 1_024;
/** Maximum length of a header name. */
export const MAX_HEADER_NAME = 128;
/** Maximum length of one query-string value. */
export const MAX_QUERY_VALUE = 2_048;

const FORBIDDEN_KEYS = new Set(["__proto__", "prototype", "constructor"]);
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const CONTROL_CHARS = /[\r\n\0]/;
const SECRET_ASSIGNMENT = /((?:token|authorization|api[-_]?key|password|secret)["']?\s*[:=]\s*["']?)([^\s"',;]{4,})/gi;

/** Raised when input would escape the SDK's origin, path or header sandbox. */
export class SecurityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SecurityError";
  }
}

/** True for keys that would pollute an object prototype. */
export function isForbiddenKey(key: string): boolean {
  return FORBIDDEN_KEYS.has(key);
}

/**
 * Validate a header name/value pair before it reaches `Headers`.
 * Rejects CRLF sequences (header splitting), NUL bytes, invalid names and
 * oversized values.
 */
export function assertSafeHeader(name: string, value: string): string {
  if (name.length === 0 || name.length > MAX_HEADER_NAME || !HEADER_NAME.test(name)) {
    throw new SecurityError(`Invalid header name: ${name.slice(0, 32)}`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new SecurityError("Invalid CRLF sequence in header value");
  }
  if (value.length > MAX_HEADER_VALUE) {
    throw new SecurityError(`Header value too long: ${name}`);
  }
  return value;
}

/** Validate a query-string value (no CRLF, no NUL, bounded length). */
export function assertSafeQuery(name: string, value: string): string {
  if (isForbiddenKey(name)) {
    throw new SecurityError(`Forbidden query parameter: ${name}`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new SecurityError(`Invalid control character in query parameter: ${name}`);
  }
  if (value.length > MAX_QUERY_VALUE) {
    throw new SecurityError(`Query parameter too long: ${name}`);
  }
  return value;
}

/**
 * Validate one path parameter. The value is decoded (up to three rounds, to
 * catch double and triple encoding) and rejected when it hides a parent
 * directory reference, a backslash, a control character or an oversized
 * segment.
 */
export function assertSafePathParam(name: string, value: string | number): string {
  const text = String(value);
  if (text.length === 0) {
    throw new SecurityError(`Empty path parameter: ${name}`);
  }
  if (text.length > MAX_PATH_PARAM) {
    throw new SecurityError(`Path parameter too long: ${name}`);
  }
  let decoded = text;
  for (let round = 0; round < 3; round += 1) {
    let next: string;
    try {
      next = decodeURIComponent(decoded);
    } catch {
      break;
    }
    if (next === decoded) {
      break;
    }
    decoded = next;
  }
  if (decoded.includes("..") || decoded.includes("\\") || CONTROL_CHARS.test(decoded)) {
    throw new SecurityError(`Unsafe path parameter: ${name}`);
  }
  return text;
}

/**
 * Walk a JSON-like value and reject prototype-polluting keys, cyclic
 * references, excessive depth, excessive node count and oversized strings.
 */
export function assertSafePayload(value: unknown, label = "payload"): void {
  const seen = new Set<object>();
  let nodes = 0;
  const walk = (node: unknown, depth: number): void => {
    nodes += 1;
    if (nodes > MAX_PAYLOAD_NODES) {
      throw new SecurityError(`${label} exceeds ${MAX_PAYLOAD_NODES} nodes`);
    }
    if (depth > MAX_PAYLOAD_DEPTH) {
      throw new SecurityError(`${label} exceeds maximum depth ${MAX_PAYLOAD_DEPTH}`);
    }
    if (typeof node === "string") {
      if (node.length > MAX_PAYLOAD_STRING) {
        throw new SecurityError(`${label} string exceeds ${MAX_PAYLOAD_STRING} characters`);
      }
      return;
    }
    if (node === null || typeof node !== "object") {
      return;
    }
    if (seen.has(node)) {
      throw new SecurityError(`${label} contains a cyclic reference`);
    }
    seen.add(node);
    if (Array.isArray(node)) {
      for (const item of node) {
        walk(item, depth + 1);
      }
    } else if (!(node instanceof FormData) && !(node instanceof Blob)) {
      const record = node as Record<string, unknown>;
      for (const key of Object.keys(record)) {
        if (FORBIDDEN_KEYS.has(key)) {
          throw new SecurityError(`${label} contains a forbidden key: ${key}`);
        }
        walk(record[key], depth + 1);
      }
    }
    seen.delete(node);
  };
  walk(value, 0);
}

/** Replace every known secret (longer than three characters) with a marker. */
export function redactSecrets(message: string, secrets: readonly string[]): string {
  let out = message;
  for (const secret of secrets) {
    if (secret.length < 4) {
      continue;
    }
    out = out.split(secret).join("[REDACTED]");
  }
  return out;
}

/** Redact `token=...`-style assignments that may carry credentials. */
export function redactPatterns(message: string): string {
  return message.replace(SECRET_ASSIGNMENT, (_match: string, prefix: string) => `${prefix}[REDACTED]`);
}

/** Collapse newlines, redact credentials and cap the length of an error message. */
export function sanitizeMessage(message: string, secrets: readonly string[] = []): string {
  const single = message.replace(/[\r\n]+/g, " ");
  return redactSecrets(redactPatterns(single), secrets).slice(0, 500);
}
