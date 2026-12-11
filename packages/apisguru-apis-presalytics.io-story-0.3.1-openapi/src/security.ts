/**
 * Defensive helpers shared by the SDK and the MCP server.
 *
 * They neutralise the classic injection classes: host/origin override,
 * path traversal, prototype pollution, CRLF header injection, unbounded or
 * deeply nested payloads, and secret leakage into error messages.
 */

/** Keys that mutate object prototypes when merged into plain objects. */
export const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Maximum nesting depth accepted for JSON request payloads. */
export const MAX_JSON_DEPTH = 32;

/** Maximum serialized size of a request payload (characters). */
export const MAX_PAYLOAD_LENGTH = 8_000_000;

const HEADER_NAME_PATTERN = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/;

/**
 * Remove every known secret (and any bearer credential) from a message.
 * Used before an error message or response body is surfaced to a caller.
 */
export function redactSecrets(text: string, secrets: readonly (string | undefined)[]): string {
  let out = text;
  for (const secret of secrets) {
    if (secret !== undefined && secret.length >= 4) {
      out = out.split(secret).join("[redacted]");
    }
  }
  return out.replace(/Bearer\s+[^\s"',]+/gi, "Bearer [redacted]");
}

/**
 * Reject base URLs that would silently redirect requests to another origin:
 * embedded credentials (`https://api.example@evil.test`), query strings,
 * fragments, control characters and traversal markers are all refused.
 */
export function assertSafeBaseUrl(baseUrl: string): string {
  if (CONTROL_CHARACTERS.test(baseUrl) || baseUrl.includes("..")) {
    throw new Error("Invalid base URL");
  }
  let url: URL;
  try {
    url = new URL(baseUrl);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (url.username !== "" || url.password !== "") {
    throw new Error("Invalid base URL: credentials are not allowed");
  }
  if (url.search !== "" || url.hash !== "") {
    throw new Error("Invalid base URL");
  }
  return baseUrl;
}

/** Validate a header name so it cannot smuggle a second header. */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME_PATTERN.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Reject header values containing CRLF or NUL (response splitting). */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Reject a key that would pollute `Object.prototype` when merged. */
export function assertSafeKey(key: string): void {
  if (UNSAFE_KEYS.has(key)) {
    throw new Error(`Unsafe object key rejected: ${key}`);
  }
}

/**
 * Walk a JSON value, rejecting prototype-polluting keys and payloads nested
 * deeper than {@link MAX_JSON_DEPTH}. The depth bound keeps the walk itself
 * stack-safe for hostile, very deep input.
 */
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
    for (const [key, child] of Object.entries(value)) {
      assertSafeKey(key);
      assertSafeJson(child, depth + 1);
    }
  }
}

/** Reject oversized serialized payloads before they reach the network. */
export function assertPayloadSize(serialized: string): void {
  if (serialized.length > MAX_PAYLOAD_LENGTH) {
    throw new Error("Request payload too large");
  }
}

/**
 * Encode one path segment, rejecting traversal markers (`..`, encoded dots
 * and slashes, separators) and control characters. The rejected value is
 * never echoed back so a secret can never leak through the message.
 */
export function safePathSegment(value: string): string {
  if (
    value.length === 0 ||
    value === "." ||
    value === ".." ||
    value.includes("..") ||
    /[/\\?#%]/.test(value) ||
    CONTROL_CHARACTERS.test(value)
  ) {
    throw new Error("Invalid path parameter");
  }
  return encodeURIComponent(value);
}
