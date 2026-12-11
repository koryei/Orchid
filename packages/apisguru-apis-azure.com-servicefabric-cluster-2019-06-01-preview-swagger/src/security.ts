/**
 * Hardening helpers shared by the SDK client and the MCP server.
 *
 * They pin the request origin, reject path traversal and CRLF injection,
 * refuse prototype-polluting or pathologically nested JSON, bound every
 * string that can reach a URL or a schema, and redact secrets from errors.
 */

/** Maximum accepted length of a single path parameter. */
export const MAX_PATH_PARAM_LENGTH = 256;

/** Maximum accepted length of the `api-version` query parameter. */
export const MAX_API_VERSION_LENGTH = 64;

/** Maximum accepted nesting depth of a JSON payload. */
export const MAX_JSON_DEPTH = 32;

const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const TRAVERSAL = /(?:^|[\\/])\.\.?(?:[\\/]|$)|%2e|%2f|%5c|%00/i;
const CONTROL = /[\u0000-\u001f\u007f]/;
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;

/** Parse a base URL and refuse credentials, empty hosts and odd protocols. */
export function assertSafeBaseUrl(raw: string): URL {
  const url = new URL(raw);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.username !== "" || url.password !== "") {
    throw new Error("Base URL must not embed credentials");
  }
  if (url.hostname === "") {
    throw new Error("Base URL must include a host");
  }
  return url;
}

/** Validate one interpolated path parameter. */
export function assertSafePathParam(name: string, value: string): string {
  if (value.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error(`Path parameter too long: ${name}`);
  }
  if (CONTROL.test(value)) {
    throw new Error(`Control characters in path parameter: ${name}`);
  }
  if (TRAVERSAL.test(value)) {
    throw new Error(`Path traversal rejected in path parameter: ${name}`);
  }
  return value;
}

/** Non-throwing variant used by the Zod schemas. */
export function isSafePathParam(value: string): boolean {
  try {
    assertSafePathParam("value", value);
    return true;
  } catch {
    return false;
  }
}

/** Reject protocol-relative paths and raw dot segments in an endpoint path. */
export function assertSafeEndpointPath(path: string): string {
  if (!path.startsWith("/")) {
    throw new Error("Endpoint path must be absolute");
  }
  if (path.startsWith("//")) {
    throw new Error("Protocol-relative path rejected");
  }
  if (/(?:^|\/)\.\.?(?:\/|$)/.test(path)) {
    throw new Error("Path traversal rejected in endpoint path");
  }
  return path;
}

/** Validate a query parameter value before it reaches the URL. */
export function assertSafeQueryValue(name: string, value: string): string {
  if (CONTROL.test(value)) {
    throw new Error(`Control characters in query parameter: ${name}`);
  }
  if (name === "api-version" && value.length > MAX_API_VERSION_LENGTH) {
    throw new Error(`Query parameter too long: ${name}`);
  }
  return value;
}

/** Validate a header name and value against CRLF and control characters. */
export function assertSafeHeader(name: string, value: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name: ${name}`);
  }
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence");
  }
  if (CONTROL.test(value)) {
    throw new Error(`Control character in header value: ${name}`);
  }
  return value;
}

/** Walk a JSON value refusing prototype-polluting keys and deep nesting. */
export function assertSafeJson(value: unknown, depth = 0): void {
  if (depth > MAX_JSON_DEPTH) {
    throw new Error("JSON payload nesting too deep");
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertSafeJson(item, depth + 1);
    }
    return;
  }
  if (value !== null && typeof value === "object") {
    const record = value as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error(`Forbidden JSON key: ${key}`);
      }
      assertSafeJson(record[key], depth + 1);
    }
  }
}

/** Non-throwing JSON guard used by the Zod schemas. */
export function isSafeJson(value: unknown): boolean {
  try {
    assertSafeJson(value);
    return true;
  } catch {
    return false;
  }
}

/** Replace every known secret occurrence in a message. */
export function redact(text: string, secrets: readonly (string | undefined)[]): string {
  let out = text;
  for (const secret of secrets) {
    if (secret !== undefined && secret.length >= 4) {
      out = out.split(secret).join("[redacted]");
    }
  }
  return out;
}
