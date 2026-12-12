/**
 * Request guards shared by the OpenChannel SDK client and its MCP server:
 * header, credential and path-segment validation plus credential redaction.
 */
import { ApiError, ValidationError } from "./errors";

/** Keys that would pollute `Object.prototype` when copied into a URL. */
export const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Control characters rejected in headers, credentials and path segments. */
export const CONTROL_CHARS_RE = /[\u0000-\u001f\u007f]/;

const HEADER_NAME_RE = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const SCHEME_RE = /^[a-z][a-z0-9+.-]*:/i;

/** Throw a {@link ValidationError} when `bad` is true. */
export function guard(bad: boolean, message: string): void {
  if (bad) {
    throw new ValidationError(message);
  }
}

/** Remove credentials, basic-auth and bearer tokens from any message. */
export function redact(text: string): string {
  return text
    .replace(/(https?:\/\/)[^\s/@]+@/gi, "$1[REDACTED]@")
    .replace(/\b(Basic|Bearer)\s+[A-Za-z0-9+/=._~-]+/gi, "$1 [REDACTED]");
}

/** Validate a header name. */
export function headerName(value: string): string {
  guard(!HEADER_NAME_RE.test(value), "Invalid header name");
  return value;
}

/** Validate a header value (no CRLF injection). */
export function headerValue(value: string): string {
  guard(/[\r\n\u0000]/.test(value), "Invalid CRLF sequence in header value");
  return value;
}

/** Validate a basic-auth credential. */
export function credential(value: string, label: string): string {
  guard(CONTROL_CHARS_RE.test(value), `Invalid control character in ${label}`);
  return value;
}

/** Validate a bearer token. */
export function bearer(token: string): string {
  guard(token.length === 0 || CONTROL_CHARS_RE.test(token) || /\s/.test(token), "Invalid bearer token");
  return token;
}

/** Reject traversal, encoded separators and control characters in a path segment. */
export function safeSegment(key: string, value: string): void {
  let decoded = value;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    decoded = value;
  }
  const trimmed = decoded.trim();
  guard(CONTROL_CHARS_RE.test(decoded), `Control characters in path parameter: ${key}`);
  guard(decoded.includes("\\"), `Backslash in path parameter: ${key}`);
  guard(SCHEME_RE.test(trimmed) || trimmed.startsWith("//"), `Absolute URL in path parameter (SSRF blocked): ${key}`);
  guard(decoded.split("/").some((part) => part === ".." || part === "."), `Path traversal in path parameter: ${key}`);
}

/** Substitute `{name}` placeholders with validated, encoded path parameters. */
export function fillPath(template: string, params: Record<string, string | number>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    guard(value === undefined || String(value).length === 0, `Missing path parameter: ${key}`);
    const raw = String(value);
    safeSegment(key, raw);
    return encodeURIComponent(raw);
  });
}

/** Decode a response body, rejecting malformed JSON only on successful replies. */
export function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}
