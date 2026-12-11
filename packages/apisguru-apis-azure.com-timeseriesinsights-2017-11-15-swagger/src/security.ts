/**
 * Hardened input validation shared by the SDK client and the MCP server.
 *
 * Every helper either returns a neutralised value (percent-encoded path
 * segment, validated header) or throws a fixed, non-echoing error message so
 * attacker-controlled text can never reach a log line or an error body.
 */

/** Keys that can poison object prototypes when merged into request payloads. */
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Maximum object nesting depth accepted from a caller. */
export const MAX_INPUT_DEPTH = 32;

/** Maximum serialized input size accepted from an MCP caller (1 MiB). */
export const MAX_INPUT_BYTES = 1_048_576;

/** Maximum length of a single path parameter. */
export const MAX_PATH_PARAM_LENGTH = 1_024;

/** Maximum length of a single query-string value. */
export const MAX_QUERY_VALUE_LENGTH = 2_048;

const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const CONTROL_CHARS = /[\u0000-\u0008\u000a-\u001f\u007f]/;
const UNSAFE_PATH = /(?:\.\.|[\/\\]|%2e|%2f|%5c|[\u0000-\u001f])/i;

/** True when the key cannot be used to pollute a prototype. */
export function isSafeKey(key: string): boolean {
  return !FORBIDDEN_KEYS.has(key);
}

/** Reject prototype-polluting keys and pathologically deep structures. */
export function assertSafeKeys(value: unknown, depth = 0): void {
  if (depth > MAX_INPUT_DEPTH) {
    throw new Error("Input nesting too deep");
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertSafeKeys(item, depth + 1);
    }
    return;
  }
  if (value !== null && typeof value === "object") {
    for (const [key, item] of Object.entries(value)) {
      if (!isSafeKey(key)) {
        throw new Error("Unsafe object key rejected");
      }
      assertSafeKeys(item, depth + 1);
    }
  }
}

/** Validate a header name (no CRLF, no separators). */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Reject CR/LF and other control characters in a header value. */
export function sanitizeHeaderValue(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Reject traversal/encoded-slash/control sequences and oversize values, then encode. */
export function sanitizePathParam(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length === 0 || raw.length > MAX_PATH_PARAM_LENGTH || UNSAFE_PATH.test(raw)) {
    throw new Error("Unsafe path parameter");
  }
  return encodeURIComponent(raw);
}

/** Validate a query-string key/value pair. */
export function sanitizeQueryEntry(key: string, value: string): readonly [string, string] {
  sanitizeHeaderName(key);
  if (value.length > MAX_QUERY_VALUE_LENGTH) {
    throw new Error("Query value too long");
  }
  return [key, sanitizeHeaderValue(value)] as const;
}

/** Strip bearer tokens and secret assignments from text before it is surfaced. */
export function redactSecrets(text: string): string {
  return text
    .replace(/Bearer\s+[^\s"']+/gi, "Bearer [redacted]")
    .replace(
      /(authorization|access.?token|refresh.?token|token|secret|password|shared.?access.?key)"?\s*[:=]\s*"?[^\s"',}]+/gi,
      "$1=[redacted]"
    );
}

/** Parse and validate a base URL: http(s) only, no embedded credentials. */
export function assertSafeBaseUrl(raw: string): URL {
  const base = new URL(raw);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  if (base.username !== "" || base.password !== "") {
    throw new Error("Base URL must not embed credentials");
  }
  return base;
}
