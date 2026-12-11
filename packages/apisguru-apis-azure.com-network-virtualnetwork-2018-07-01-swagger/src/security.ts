/**
 * Hardening helpers shared by the SDK client and its MCP server.
 *
 * Every helper is pure and zero-dependency: it rejects hostile input instead of
 * silently rewriting it, so callers can surface a clear error to the user.
 */

/** Largest request body accepted by the client, in bytes. */
export const MAX_BODY_BYTES = 1_048_576;

/** Largest nesting depth accepted in a JSON request body. */
export const MAX_BODY_DEPTH = 32;

/** Largest URL accepted by the client. */
export const MAX_URL_LENGTH = 8_192;

/** Largest accepted path or query parameter value. */
export const MAX_PARAM_LENGTH = 2_048;

const DANGEROUS_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

const QUERY_KEY = /^[$A-Za-z0-9_.-]+$/;

/** Reject CR/LF and other control characters in an outbound header value. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

/** Trim a bearer token and drop a duplicated `Bearer ` prefix. */
export function normalizeToken(token: string): string {
  const trimmed = sanitizeHeaderValue(token).trim();
  return trimmed.replace(/^Bearer\s+/i, "");
}

/** Remove every occurrence of a secret from a message before it is logged. */
export function redactSecret(message: string, secret: string | undefined): string {
  if (secret === undefined || secret.length === 0) {
    return message;
  }
  return message.split(secret).join("[REDACTED]");
}

/**
 * Reject traversal segments (`..`, `%2e%2e`, encoded slashes), control
 * characters, backslashes, protocol-relative paths and oversized paths.
 */
export function assertSafePath(path: string): void {
  if (path.length > MAX_URL_LENGTH) {
    throw new Error("Request path exceeds maximum length");
  }
  if (CONTROL_CHARS.test(path)) {
    throw new Error("Control character rejected in request path");
  }
  if (path.startsWith("//")) {
    throw new Error("Protocol-relative path rejected");
  }
  if (path.includes("\\")) {
    throw new Error("Backslash rejected in request path");
  }
  let decoded = path;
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
  if (CONTROL_CHARS.test(decoded)) {
    throw new Error("Encoded control character rejected in request path");
  }
  if (decoded.includes("\\")) {
    throw new Error("Encoded backslash rejected in request path");
  }
  for (const segment of decoded.split("/")) {
    if (segment === ".." || segment === ".") {
      throw new Error("Path traversal segment rejected");
    }
  }
}

/** Reject unsafe or prototype-polluting query parameter names. */
export function assertSafeQueryKey(key: string): void {
  if (!QUERY_KEY.test(key) || DANGEROUS_KEYS.has(key)) {
    throw new Error("Unsafe query parameter name rejected");
  }
}

/** Reject control characters and oversized query parameter values. */
export function assertSafeQueryValue(key: string, value: string): void {
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Control character rejected in query parameter: ${key}`);
  }
  if (value.length > MAX_PARAM_LENGTH) {
    throw new Error(`Query parameter too long: ${key}`);
  }
}

/**
 * Walk a JSON-like value and reject `__proto__`, `constructor` and `prototype`
 * keys as well as pathologically deep nesting.
 */
export function assertNoPrototypePollution(value: unknown, depth = 0): void {
  if (depth > MAX_BODY_DEPTH) {
    throw new Error("Payload nesting too deep");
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
    if (DANGEROUS_KEYS.has(key)) {
      throw new Error(`Unsafe object key rejected: ${key}`);
    }
    assertNoPrototypePollution(record[key], depth + 1);
  }
}

/** Validate and serialize a request body, enforcing depth and size limits. */
export function serializeBody(body: unknown): string {
  assertNoPrototypePollution(body);
  const text = JSON.stringify(body);
  if (text === undefined) {
    throw new Error("Request body is not serializable");
  }
  if (text.length > MAX_BODY_BYTES) {
    throw new Error("Request body exceeds maximum size");
  }
  return text;
}
