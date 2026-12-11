/**
 * Hardening helpers shared by the SDK client and the MCP server: path
 * parameter validation, header sanitisation, JSON payload sanitisation and
 * secret redaction.
 */

/** Upper bound for a single path parameter. */
export const MAX_PATH_PARAM_LENGTH = 256;
/** Upper bound for a serialized request body. */
export const MAX_BODY_BYTES = 64 * 1024;
/** Upper bound for the nesting depth of a request body. */
export const MAX_BODY_DEPTH = 8;
/** Upper bound for the number of items in a single array. */
export const MAX_ARRAY_ITEMS = 1024;

const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;
const PATH_SEPARATOR = /[\\/]/;

/** True when a key would mutate an object prototype if assigned. */
export function isForbiddenKey(key: string): boolean {
  return FORBIDDEN_KEYS.has(key);
}

/** Reject CRLF and other control characters in a header value. */
export function sanitizeHeaderValue(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Reject header names outside the RFC 7230 token grammar. */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Reject prototype-polluting or malformed query parameter names. */
export function assertSafeQueryKey(key: string): void {
  if (isForbiddenKey(key)) {
    throw new Error(`Prototype pollution key rejected: ${key}`);
  }
  if (CONTROL_CHARS.test(key)) {
    throw new Error("Control character in query parameter name");
  }
}

/**
 * Decode a value repeatedly (bounded) so double-encoded traversal payloads
 * such as `%252e%252e%252f` are inspected in their fully decoded form.
 */
export function decodeFully(value: string): string {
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

/** Validate a path parameter before it is percent-encoded into the URL. */
export function assertSafePathParam(name: string, value: string): string {
  if (value.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error(`Path parameter too long: ${name}`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Control character in path parameter: ${name}`);
  }
  const decoded = decodeFully(value);
  if (CONTROL_CHARS.test(decoded)) {
    throw new Error(`Control character in path parameter: ${name}`);
  }
  if (decoded === "." || decoded === "..") {
    throw new Error("Path traversal segment rejected");
  }
  if (PATH_SEPARATOR.test(decoded)) {
    throw new Error(`Path separator in path parameter: ${name}`);
  }
  return value;
}

/**
 * Deep-copy a JSON value into null-prototype objects, rejecting prototype
 * pollution keys, excessive nesting and oversized arrays.
 */
export function sanitizeJson(value: unknown, depth = 0): unknown {
  if (depth > MAX_BODY_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (value === null || typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  if (typeof value !== "object") {
    throw new Error("Unsupported payload value");
  }
  if (Array.isArray(value)) {
    if (value.length > MAX_ARRAY_ITEMS) {
      throw new Error("Payload array too large");
    }
    return value.map((item: unknown) => sanitizeJson(item, depth + 1));
  }
  const source = value as Record<string, unknown>;
  const target: Record<string, unknown> = Object.create(null);
  for (const key of Object.keys(source)) {
    if (isForbiddenKey(key)) {
      throw new Error(`Prototype pollution key rejected: ${key}`);
    }
    target[key] = sanitizeJson(source[key], depth + 1);
  }
  return target;
}

/** Sanitize and serialize a request body, enforcing the size ceiling. */
export function serializeJsonBody(body: unknown): string {
  const text = JSON.stringify(sanitizeJson(body));
  if (text.length > MAX_BODY_BYTES) {
    throw new Error("Payload too large");
  }
  return text;
}

/** Remove bearer tokens and a known secret from a message before it escapes. */
export function redactSecrets(message: string, secret?: string): string {
  let out = message.replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [redacted]");
  if (secret !== undefined && secret.length >= 4) {
    out = out.split(secret).join("[redacted]");
  }
  return out;
}
