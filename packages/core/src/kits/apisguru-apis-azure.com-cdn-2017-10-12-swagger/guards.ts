/**
 * Input hardening shared by the CDN SDK and its MCP server: header, path,
 * query and JSON sanitizers plus bearer-token redaction.
 */

/** Maximum accepted length of a single path parameter. */
const MAX_SEGMENT_LENGTH = 256;
/** Maximum accepted length of a single header value. */
const MAX_HEADER_LENGTH = 4096;
/** Maximum accepted JSON nesting depth. */
const MAX_JSON_DEPTH = 32;

const DANGEROUS_KEYS: readonly string[] = ["__proto__", "constructor", "prototype"];
const HEADER_NAME_PATTERN = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const QUERY_NAME_PATTERN = /^[A-Za-z0-9_.\[\]-]+$/;
const CONTROL_CHARACTER_PATTERN = /[\u0000-\u001f\u007f]/;
const BEARER_PATTERN = /(bearer\s+)[A-Za-z0-9._~+/=-]+/gi;

/**
 * Reject CRLF/NUL and oversized values so callers can never inject extra
 * headers or request lines through a header value.
 */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (value.length > MAX_HEADER_LENGTH) {
    throw new Error("Header value exceeds the maximum accepted length");
  }
  return value;
}

/** Reject header names that are not RFC 7230 tokens. */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME_PATTERN.test(name)) {
    throw new Error(`Invalid header name: ${name.slice(0, 32)}`);
  }
  return name;
}

/**
 * Validate and percent-encode one path parameter.
 *
 * Blocks `.`/`..` traversal, encoded traversal (`%2e%2e`), encoded slashes
 * (`%2f`, `%5c`), raw slashes/backslashes and control characters.
 */
export function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (value.length > MAX_SEGMENT_LENGTH) {
    throw new Error(`Path parameter exceeds the maximum accepted length: ${label}`);
  }
  if (CONTROL_CHARACTER_PATTERN.test(value)) {
    throw new Error(`Control character in path parameter: ${label}`);
  }
  const lowered = value.toLowerCase();
  if (
    lowered.includes("..") ||
    lowered.includes("%2e") ||
    lowered.includes("%2f") ||
    lowered.includes("%5c") ||
    value.includes("/") ||
    value.includes("\\")
  ) {
    throw new Error(`Path traversal blocked in path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

/** Reject prototype-polluting or malformed query parameter names. */
export function sanitizeQueryKey(key: string): string {
  if (!QUERY_NAME_PATTERN.test(key) || DANGEROUS_KEYS.includes(key)) {
    throw new Error(`Invalid query parameter name: ${key.slice(0, 32)}`);
  }
  return key;
}

/** Reject control characters in query parameter values. */
export function sanitizeQueryValue(value: string): string {
  if (CONTROL_CHARACTER_PATTERN.test(value)) {
    throw new Error("Control character in query parameter value");
  }
  if (value.length > MAX_HEADER_LENGTH) {
    throw new Error("Query parameter value exceeds the maximum accepted length");
  }
  return value;
}

/**
 * Deep-copy a JSON value while dropping `__proto__`, `constructor` and
 * `prototype` keys and refusing pathologically nested payloads.
 */
export function sanitizeJson(value: unknown, depth = 0): unknown {
  if (depth > MAX_JSON_DEPTH) {
    throw new Error("JSON payload nesting too deep");
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeJson(item, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const source = value as Record<string, unknown>;
    const target: Record<string, unknown> = {};
    for (const key of Object.keys(source)) {
      if (!DANGEROUS_KEYS.includes(key)) {
        target[key] = sanitizeJson(source[key], depth + 1);
      }
    }
    return target;
  }
  return value;
}

/** Replace bearer credentials and any known token with a redaction marker. */
export function redactSecrets(text: string, knownToken?: string): string {
  const output = text.replace(BEARER_PATTERN, "$1[redacted]");
  return knownToken !== undefined && knownToken.length >= 4
    ? output.split(knownToken).join("[redacted]")
    : output;
}
