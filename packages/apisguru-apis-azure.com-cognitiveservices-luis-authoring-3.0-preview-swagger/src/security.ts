/**
 * Defence-in-depth guards shared by the SDK and the MCP server.
 *
 * Each guard neutralises one hostile input class:
 * SSRF / origin override, path traversal, prototype pollution, CRLF header
 * injection, oversized or deeply nested payloads, and secret leakage.
 */

/** Object keys that can rewrite a prototype when merged or spread. */
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Maximum nesting depth accepted in a JSON request body. */
export const MAX_BODY_DEPTH = 8;
/** Maximum length accepted for one string value. */
export const MAX_STRING_LENGTH = 1_000_000;
/** Maximum number of entries accepted in one JSON array. */
export const MAX_ARRAY_LENGTH = 100_000;
/** Maximum length accepted for one path parameter. */
export const MAX_PATH_PARAM_LENGTH = 512;
/** Maximum length accepted for one query-string value. */
export const MAX_QUERY_VALUE_LENGTH = 4_096;

const HEADER_NAME_PATTERN = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const CONTROL_CHARACTER_PATTERN = /[\u0000-\u001f\u007f]/;
const ENCODED_SEPARATOR_PATTERN = /%2e|%2f|%5c|%00/i;

/** True when `key` would pollute an object prototype. */
export function isForbiddenKey(key: string): boolean {
  return FORBIDDEN_KEYS.has(key);
}

/** Reject prototype-polluting or control-character key names. */
export function assertSafeKey(key: string, context: string): void {
  if (isForbiddenKey(key) || CONTROL_CHARACTER_PATTERN.test(key)) {
    throw new Error(`Unsafe ${context} key rejected`);
  }
}

/**
 * Reject path parameter values that could escape their segment:
 * raw or encoded separators, dot segments, control characters and
 * over-long values.
 */
export function assertSafePathParam(name: string, value: string): void {
  if (value.length === 0 || value.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error(`Invalid path parameter: ${name}`);
  }
  if (CONTROL_CHARACTER_PATTERN.test(value)) {
    throw new Error(`Invalid path parameter: ${name}`);
  }
  if (value.includes("/") || value.includes("\\") || value.includes("..")) {
    throw new Error(`Invalid path parameter: ${name}`);
  }
  if (ENCODED_SEPARATOR_PATTERN.test(value)) {
    throw new Error(`Invalid path parameter: ${name}`);
  }
}

/** Validate a header name and value (CRLF / NUL injection). */
export function assertSafeHeader(name: string, value: string): void {
  if (!HEADER_NAME_PATTERN.test(name) || isForbiddenKey(name.toLowerCase())) {
    throw new Error("Invalid header name");
  }
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
}

/** Validate a query-string key and value. */
export function assertSafeQuery(key: string, value: string): void {
  assertSafeKey(key, "query");
  if (value.length > MAX_QUERY_VALUE_LENGTH || CONTROL_CHARACTER_PATTERN.test(value)) {
    throw new Error(`Invalid query parameter: ${key}`);
  }
}

/**
 * Validate a base URL: it must parse, carry no embedded credentials and
 * no fragment, so a hostile value cannot override the request origin.
 */
export function assertSafeBaseUrl(baseUrl: string): URL {
  if (baseUrl.length === 0 || /[\r\n\u0000\s]/.test(baseUrl)) {
    throw new Error("Invalid base URL");
  }
  let parsed: URL;
  try {
    parsed = new URL(baseUrl);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new Error("Base URL must not embed credentials");
  }
  if (parsed.hash !== "") {
    throw new Error("Base URL must not contain a fragment");
  }
  return parsed;
}

function walkBody(value: unknown, depth: number, seen: Set<object>): void {
  if (depth > MAX_BODY_DEPTH) {
    throw new Error("Request body exceeds the maximum nesting depth");
  }
  if (typeof value === "string") {
    if (value.length > MAX_STRING_LENGTH) {
      throw new Error("Request body string exceeds the maximum length");
    }
    return;
  }
  if (value === null || typeof value === "number" || typeof value === "boolean") {
    return;
  }
  if (typeof value !== "object") {
    throw new Error("Unsupported request body value");
  }
  if (seen.has(value)) {
    throw new Error("Request body contains a circular reference");
  }
  seen.add(value);
  if (Array.isArray(value)) {
    if (value.length > MAX_ARRAY_LENGTH) {
      throw new Error("Request body array exceeds the maximum length");
    }
    for (const item of value) {
      walkBody(item, depth + 1, seen);
    }
  } else {
    for (const [key, item] of Object.entries(value)) {
      assertSafeKey(key, "body");
      walkBody(item, depth + 1, seen);
    }
  }
  seen.delete(value);
}

/** Reject polluted keys, unsupported values, excessive depth or size. */
export function assertSafeBody(value: unknown): void {
  walkBody(value, 0, new Set<object>());
}

/** Replace every occurrence of a secret in a message with a marker. */
export function redactSecret(text: string, secret: string | undefined): string {
  if (secret === undefined || secret.length === 0) {
    return text;
  }
  return text.split(secret).join("[REDACTED]");
}

/** Return a redacted copy of an error message, keeping the error class. */
export function redactError(error: unknown, secret: string | undefined): unknown {
  if (!(error instanceof Error) || secret === undefined || secret.length === 0) {
    return error;
  }
  if (!error.message.includes(secret)) {
    return error;
  }
  const message = redactSecret(error.message, secret);
  if (error instanceof TypeError) {
    return new TypeError(message);
  }
  return new Error(message);
}
