/**
 * Hostile-input guards shared by the SDK client and the MCP schemas:
 * path-segment validation, header injection checks, prototype-pollution key
 * rejection, nesting limits and secret redaction.
 */

/** Maximum accepted length of one path parameter or identifier. */
export const MAX_PARAM = 512;

/** Maximum accepted nesting depth of a JSON request body. */
export const MAX_DEPTH = 32;

/** Keys that could rewrite an object prototype when merged. */
const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "prototype", "constructor"]);

/** One safe URL path segment: no dot-dot, no slash, no percent-encoding. */
export const PATH_SEGMENT = /^(?!\.$)(?!.*\.\.)[A-Za-z0-9._()-]+$/;

/** RFC 7230 header field name. */
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

/** Whether `key` could pollute an object prototype. */
export const unsafeKey = (key: string): boolean => UNSAFE_KEYS.has(key);

/** Validate a header name (no separators, no pollution keys). */
export function headerName(name: string): string {
  if (!HEADER_NAME.test(name) || unsafeKey(name)) throw new Error("Invalid header name");
  return name;
}

/** Validate a header value against CRLF and control-character injection. */
export function headerValue(value: string): string {
  if (/[^\t\u0020-\u007e\u0080-\u00ff]/.test(value)) throw new Error("Invalid header value");
  return value;
}

/**
 * Reject prototype-pollution keys and over-deep payloads before serialising.
 *
 * The walk is depth-limited, so a deeply nested hostile body is refused
 * instead of exhausting the call stack.
 */
export function guardJson(value: unknown, depth = 0): void {
  if (depth > MAX_DEPTH) throw new Error("Payload nesting too deep");
  if (value === null || typeof value !== "object") return;
  if (Array.isArray(value)) {
    for (const item of value as unknown[]) guardJson(item, depth + 1);
    return;
  }
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (unsafeKey(key)) throw new Error(`Unsafe object key: ${key}`);
    guardJson(record[key], depth + 1);
  }
}

/** Remove a secret from a message before it is surfaced or logged. */
export function redact(message: string, secret?: string): string {
  return secret && message.includes(secret) ? message.split(secret).join("[REDACTED]") : message;
}

/** Redact an error's message, keeping the original error when nothing leaks. */
export function redactError(error: unknown, secret?: string): unknown {
  if (!(error instanceof Error)) return error;
  const message = redact(error.message, secret);
  return message === error.message ? error : new Error(message);
}
