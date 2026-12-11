/**
 * Shared hardening helpers for the Cloud DNS SDK and MCP server.
 *
 * Every helper here is a pure function: it either returns a sanitised value or
 * throws an error that never echoes the rejected secret.
 */

/** Keys that can pollute `Object.prototype` when merged into plain objects. */
const DANGEROUS_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Maximum nesting depth accepted for JSON payloads and MCP tool input. */
export const MAX_JSON_DEPTH = 12;
/** Maximum number of nodes accepted for MCP tool input. */
export const MAX_NODES = 512;
/** Maximum length accepted for a single string field. */
export const MAX_STRING_LENGTH = 4096;
/** Maximum length accepted for a path parameter. */
export const MAX_PATH_LENGTH = 2048;

const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;
const QUERY_NAME = /^[A-Za-z0-9_.$[\]-]+$/;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** Narrow an unknown value to a plain JSON object. */
export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Reject keys that would pollute a prototype chain. */
export function assertSafeKey(key: string): string {
  if (DANGEROUS_KEYS.has(key)) {
    throw new Error(`Prototype pollution key rejected: ${key}`);
  }
  return key;
}

/** Deep-copy a JSON value, rejecting prototype-pollution keys and excess depth. */
export function sanitizeJson(value: unknown, depth = 0): unknown {
  if (depth > MAX_JSON_DEPTH) {
    throw new Error("JSON payload nested too deeply");
  }
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizeJson(entry, depth + 1));
  }
  if (isRecord(value)) {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      out[assertSafeKey(key)] = sanitizeJson(entry, depth + 1);
    }
    return out;
  }
  return value;
}

/** Validate an HTTP header name. */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Reject CRLF, control characters and oversized values in an HTTP header. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  if (value.length > MAX_STRING_LENGTH) {
    throw new Error("Header value too long");
  }
  return value;
}

/**
 * Encode a path parameter segment by segment.
 *
 * Rejects dot segments, percent-encoded octets (which could hide `..` or `/`
 * after a second decode), backslashes and control characters so a parameter
 * can never climb out of its collection or rewrite the request target.
 */
export function sanitizePathParam(value: string | number): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.length > MAX_PATH_LENGTH) {
    throw new Error(`Path parameter too long (length ${raw.length})`);
  }
  if (/[\\%\u0000-\u001f\u007f]/.test(raw)) {
    throw new Error(`Unsafe path parameter (length ${raw.length})`);
  }
  const encoded: string[] = [];
  for (const segment of raw.split("/")) {
    if (segment.length === 0 || /^\.+$/.test(segment)) {
      throw new Error(`Unsafe path parameter (length ${raw.length})`);
    }
    encoded.push(encodeURIComponent(segment));
  }
  return encoded.join("/");
}

/** Validate a query-string parameter name. */
export function sanitizeQueryKey(key: string): string {
  assertSafeKey(key);
  if (!QUERY_NAME.test(key)) {
    throw new Error("Invalid query parameter name");
  }
  return key;
}

/** Validate a query-string parameter value. */
export function sanitizeQueryValue(value: string | number | boolean): string {
  const text = String(value);
  if (CONTROL_CHARS.test(text)) {
    throw new Error("Invalid control character in query value");
  }
  if (text.length > MAX_STRING_LENGTH) {
    throw new Error("Query value too long");
  }
  return text;
}

/**
 * Parse and validate the API root.
 *
 * Rejects embedded credentials, backslashes, whitespace and non-HTTP schemes so
 * a caller-supplied base URL cannot smuggle a second origin into a request.
 */
export function parseBaseUrl(baseUrl: string): URL {
  if (/[@\\\s]/.test(baseUrl)) {
    throw new Error("Unsafe base URL");
  }
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  if (base.username.length > 0 || base.password.length > 0) {
    throw new Error("Base URL must not embed credentials");
  }
  if (base.hostname.length === 0) {
    throw new Error("Base URL must include a host");
  }
  return base;
}

/** Remove every known secret from a message before it is surfaced or logged. */
export function redactSecrets(message: string, secrets: readonly (string | undefined)[]): string {
  let out = message;
  for (const secret of secrets) {
    if (secret !== undefined && secret.length >= 4) {
      out = out.split(secret).join("[redacted]");
    }
  }
  return out;
}

/** Reject oversized or deeply nested MCP tool input before schema parsing. */
export function assertSafeInput(input: unknown): void {
  let nodes = 0;
  const walk = (value: unknown, depth: number): void => {
    nodes += 1;
    if (nodes > MAX_NODES) {
      throw new Error("MCP input exceeds the maximum node count");
    }
    if (depth > MAX_JSON_DEPTH) {
      throw new Error("MCP input nested too deeply");
    }
    if (typeof value === "string") {
      if (value.length > MAX_STRING_LENGTH) {
        throw new Error("MCP input string too long");
      }
      return;
    }
    if (Array.isArray(value)) {
      for (const entry of value) {
        walk(entry, depth + 1);
      }
      return;
    }
    if (isRecord(value)) {
      for (const [key, entry] of Object.entries(value)) {
        assertSafeKey(key);
        walk(entry, depth + 1);
      }
    }
  };
  walk(input, 0);
}
