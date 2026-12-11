/**
 * Untrusted-input hardening helpers shared by the SDK client and the MCP
 * server: path, query, header, JSON and payload validation.
 */

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const MAX_PAYLOAD_BYTES = 1_000_000;
const MAX_JSON_DEPTH = 32;
const UNSAFE_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);
const ALLOWED_PROTOCOLS = new Set<string>(["https:", "http:"]);
const ENCODED_SEPARATOR = /%(?:2e|2f|5c)/i;

/** True when the text contains a NUL, CR, LF or other control character. */
export function hasControlChars(value: string): boolean {
  return CONTROL_CHARS.test(value);
}

/** True for keys that could pollute an object prototype. */
export function isUnsafeKey(key: string): boolean {
  return UNSAFE_KEYS.has(key);
}

/** Reject CR/LF and other control characters before a value reaches a header. */
export function sanitizeHeaderValue(value: string): string {
  if (hasControlChars(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Reject CR/LF and other control characters before a value reaches a query string. */
export function sanitizeQueryValue(value: string): string {
  if (hasControlChars(value)) {
    throw new Error("Invalid CRLF sequence in query parameter");
  }
  return value;
}

/** Validate a base URL: known protocol, no credentials, no control characters. */
export function assertBaseUrl(baseUrl: string): string {
  if (baseUrl === "" || hasControlChars(baseUrl)) {
    throw new Error("Invalid base URL");
  }
  let parsed: URL;
  try {
    parsed = new URL(baseUrl);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (!ALLOWED_PROTOCOLS.has(parsed.protocol)) {
    throw new Error(`Unsupported protocol: ${parsed.protocol}`);
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new Error("Invalid base URL");
  }
  return parsed.origin + parsed.pathname.replace(/\/+$/, "");
}

/** True when the URL uses an allowed protocol (no `javascript:`, `data:`, `file:`). */
export function isAllowedProtocol(url: URL): boolean {
  return ALLOWED_PROTOCOLS.has(url.protocol);
}

/** Path parameters may never carry traversal sequences or pre-encoded separators. */
export function sanitizePathValue(name: string, value: string): string {
  if (hasControlChars(value)) {
    throw new Error(`Invalid path parameter: ${name}`);
  }
  const decoded = safeDecode(value);
  const hostile =
    value.includes("..") ||
    decoded.includes("..") ||
    decoded.includes("\\") ||
    decoded.startsWith("/") ||
    ENCODED_SEPARATOR.test(value);
  if (hostile) {
    throw new Error(`Invalid path parameter: ${name}`);
  }
  return value;
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** Recursively verify a JSON value is bounded and free of prototype pollution keys. */
export function assertSafeJson(value: unknown, depth = 0): void {
  if (depth > MAX_JSON_DEPTH) {
    throw new Error("JSON payload nesting too deep");
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  for (const key of Object.getOwnPropertyNames(value)) {
    if (isUnsafeKey(key)) {
      throw new Error("Unsafe JSON key rejected");
    }
    assertSafeJson((value as Record<string, unknown>)[key], depth + 1);
  }
}

/** Serialize a request body after sanitising it; rejects hostile or oversized input. */
export function serializeBody(body: unknown): string {
  assertSafeJson(body);
  const text = JSON.stringify(body);
  if (text === undefined) {
    throw new Error("Request body is not serialisable");
  }
  if (text.length > MAX_PAYLOAD_BYTES) {
    throw new Error("Request payload too large");
  }
  return text;
}

/** Reject oversized response bodies before parsing them. */
export function assertPayloadSize(text: string): void {
  if (text.length > MAX_PAYLOAD_BYTES) {
    throw new Error("Response payload too large");
  }
}

/** Maximum accepted request/response payload in bytes. */
export const PAYLOAD_LIMIT = MAX_PAYLOAD_BYTES;
