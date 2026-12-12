/**
 * Input hardening shared by the SDK and its MCP server: prototype-pollution
 * guards, header/path/query validation, JSON payload sanitizing and secret
 * redaction.
 */

/** Maximum accepted length of a single path or query parameter. */
const MAX_PARAM = 2048;
/** Maximum accepted JSON nesting depth. */
const MAX_DEPTH = 32;
/** Maximum accepted serialized request body length. */
const MAX_BODY = 262_144;
/** Maximum accepted header value length. */
const MAX_HEADER = 8_192;

const FORBIDDEN: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const CONTROL = /[\u0000-\u001f\u007f]/;
const SEPARATOR = /[/\\]/;

/** Reject a key that would reach an object prototype. */
export function assertSafeKey(key: string): void {
  if (FORBIDDEN.has(key)) {
    throw new Error(`Prototype pollution key rejected: ${key}`);
  }
}

/** Reject header names that are not RFC 7230 tokens. */
export function headerName(name: string): void {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name: ${name.slice(0, 32)}`);
  }
}

/** Reject CRLF/NUL and oversized header values. */
export function headerValue(value: string): string {
  if (CONTROL.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (value.length > MAX_HEADER) {
    throw new Error("Header value too long");
  }
  return value;
}

/** Reject control characters in a request path. */
export function assertPath(path: string): void {
  if (CONTROL.test(path)) {
    throw new Error("Control character rejected in request path");
  }
}

/** Percent-decode at most three times so double/triple encoding cannot hide a separator. */
function decodeDeep(value: string): string {
  let current = value;
  for (let pass = 0; pass < 3; pass += 1) {
    let decoded: string;
    try {
      decoded = decodeURIComponent(current);
    } catch {
      return current;
    }
    if (decoded === current) {
      return current;
    }
    current = decoded;
  }
  return current;
}

/**
 * Validate one path parameter: bounded length, no `.`/`..` traversal (raw or
 * repeatedly encoded), no path separators and no control characters.
 */
export function assertPathSegment(key: string, value: string): void {
  if (value.length > MAX_PARAM) {
    throw new Error(`Path parameter too long: ${key}`);
  }
  for (const candidate of [value, decodeDeep(value)]) {
    if (candidate === "." || candidate.includes("..")) {
      throw new Error("Path traversal segment rejected");
    }
    if (SEPARATOR.test(candidate)) {
      throw new Error(`Path separator rejected in parameter: ${key}`);
    }
    if (CONTROL.test(candidate)) {
      throw new Error(`Control character rejected in parameter: ${key}`);
    }
  }
}

/** Validate one query key/value pair before it reaches the URL. */
export function assertQueryParam(key: string, text: string): void {
  assertSafeKey(key);
  if (CONTROL.test(key)) {
    throw new Error("Control character rejected in query key");
  }
  if (text.length > MAX_PARAM) {
    throw new Error(`Query parameter too long: ${key}`);
  }
  if (CONTROL.test(text)) {
    throw new Error(`Control character rejected in query parameter: ${key}`);
  }
}

/** Deep-copy a JSON value, rejecting prototype keys and pathological nesting. */
export function sanitizePayload(value: unknown, depth: number): unknown {
  if (depth > MAX_DEPTH) {
    throw new Error("Request payload nesting too deep");
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizePayload(entry, depth + 1));
  }
  const out: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    assertSafeKey(key);
    out[key] = sanitizePayload(entry, depth + 1);
  }
  return out;
}

/** Serialize a sanitized request body, enforcing the maximum body size. */
export function serializePayload(body: unknown): string {
  const text = JSON.stringify(sanitizePayload(body, 0));
  if (text === undefined) {
    throw new Error("Request payload is not serializable");
  }
  if (text.length > MAX_BODY) {
    throw new Error("Request payload too large");
  }
  return text;
}

/** Replace every known secret of at least four characters with a marker. */
export function redact(message: string, secrets: readonly string[]): string {
  let out = message;
  for (const secret of secrets) {
    if (secret.length >= 4) {
      out = out.split(secret).join("[REDACTED]");
    }
  }
  return out;
}
