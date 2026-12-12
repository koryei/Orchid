/**
 * Hardening primitives shared by the Data Lake Analytics SDK client and its
 * semantic MCP server: origin pinning, path-traversal rejection,
 * prototype-pollution guards, CRLF/header-injection rejection, payload and
 * nesting denial-of-service limits and secret redaction for error surfaces.
 */

/** Object keys that can mutate a JavaScript prototype chain. */
export const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** RFC 7230 `token` grammar for header names. */
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

/** Bearer credentials embedded in free-form error text. */
const BEARER = /(bearer\s+)[A-Za-z0-9._~+/=-]+/gi;

/** Maximum recursion depth accepted when re-serializing JSON payloads. */
export const MAX_JSON_DEPTH = 64;

/** Maximum nesting depth accepted for MCP tool input. */
export const MAX_INPUT_DEPTH = 12;

/** Maximum total characters accepted for MCP tool input. */
export const MAX_INPUT_CHARS = 64 * 1024;

/** Reject prototype-polluting keys. */
export function assertSafeKey(key: string): void {
  if (UNSAFE_KEYS.has(key)) {
    throw new Error(`Unsafe object key rejected: ${key}`);
  }
}

/** Reject CRLF, NUL and other control characters in a header value. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Validate header names and values, returning a clean copy. */
export function sanitizeHeaders(headers: Readonly<Record<string, string>>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(headers)) {
    if (!HEADER_NAME.test(key)) {
      throw new Error(`Invalid header name: ${key}`);
    }
    out[key] = sanitizeHeaderValue(value);
  }
  return out;
}

/**
 * Deep-copy parsed JSON while dropping `__proto__`/`constructor`/`prototype`
 * keys and enforcing a maximum nesting depth.
 */
export function sanitizeJson(value: unknown, depth = 0): unknown {
  if (depth > MAX_JSON_DEPTH) {
    throw new Error("JSON payload exceeds maximum nesting depth");
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeJson(item, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      if (UNSAFE_KEYS.has(key)) continue;
      out[key] = sanitizeJson(item, depth + 1);
    }
    return out;
  }
  return value;
}

/** Encode one path template parameter, rejecting traversal and control characters. */
export function encodeSegment(key: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  if (value === "." || value === ".." || /[\u0000-\u001f\u007f/\\]/.test(value)) {
    throw new Error("Path traversal segment rejected");
  }
  return encodeURIComponent(value);
}

/** Remove bearer credentials from arbitrary text before it reaches logs or callers. */
export function redactSecrets(message: string): string {
  return message.replace(BEARER, "$1[REDACTED]");
}

/** Wrap an arbitrary thrown value in a redacted `Error` preserving its name. */
export function redactError(error: unknown): Error {
  const source = error instanceof Error ? error : new Error("Request failed");
  const safe = new Error(redactSecrets(source.message));
  safe.name = source.name;
  return safe;
}

/**
 * Iteratively bound MCP tool input: rejects prototype-polluting keys, oversized
 * payloads and pathologically deep nesting without recursing (so hostile input
 * cannot exhaust the stack). Returns a violation message or `null`.
 */
export function guardInput(input: unknown): string | null {
  let chars = 0;
  const stack: { value: unknown; depth: number }[] = [{ value: input, depth: 0 }];
  while (stack.length > 0) {
    const current = stack.pop();
    if (current === undefined) {
      break;
    }
    const { value, depth } = current;
    if (depth > MAX_INPUT_DEPTH) {
      return "MCP input exceeds maximum nesting depth";
    }
    if (typeof value === "string") {
      chars += value.length;
      if (chars > MAX_INPUT_CHARS) {
        return "MCP input payload is too large";
      }
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        stack.push({ value: item, depth: depth + 1 });
      }
      continue;
    }
    if (value !== null && typeof value === "object") {
      for (const [key, item] of Object.entries(value)) {
        if (UNSAFE_KEYS.has(key)) {
          return `Unsafe object key rejected: ${key}`;
        }
        chars += key.length;
        stack.push({ value: item, depth: depth + 1 });
      }
    }
  }
  return null;
}
