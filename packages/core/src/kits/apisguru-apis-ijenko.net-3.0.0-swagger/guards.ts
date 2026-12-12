/**
 * Hardening helpers shared by the IoE² SDK and MCP server: header and path
 * sanitization, prototype-pollution-safe payloads and `Retry-After` parsing.
 */

/** Largest JSON request body the client will serialize (1 MiB). */
export const MAX_BODY_CHARS = 1_048_576;

/** Deepest JSON request body the client will serialize. */
export const MAX_BODY_DEPTH = 64;

/** Keys that could pollute an object prototype. */
const DANGEROUS_KEYS = ["__proto__", "constructor", "prototype"];

/** True when a JSON key could pollute an object prototype. */
export function isDangerousKey(key: string): boolean {
  return DANGEROUS_KEYS.includes(key);
}

/**
 * Reject CR/LF (and NUL) in a header value so a caller-controlled token or
 * header can never inject extra header lines.
 */
export function headerValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Interpolate one path parameter: values are fully percent-encoded, so
 * `../`, `%2e%2e`, encoded slashes and CRLF can never escape the segment.
 * Dot segments, control characters and NUL bytes are rejected outright
 * because a URL parser would collapse them after decoding.
 */
export function pathValue(key: string, value: string): string {
  const encoded = encodeURIComponent(value);
  if (encoded === "." || encoded === ".." || encoded.includes("%00") || /[\u0000-\u001f\u007f]/.test(value)) {
    throw new Error(`Unsafe path parameter: ${key}`);
  }
  return encoded;
}

/**
 * Deep-copy a JSON value while dropping `__proto__`, `constructor` and
 * `prototype` keys, so no caller or server payload can reach an object
 * prototype. Throws when the value is deeper than `MAX_BODY_DEPTH`.
 */
export function sanitizePayload(value: unknown, depth: number = 0): unknown {
  if (depth > MAX_BODY_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizePayload(entry, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const source = value as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(source)) {
      if (isDangerousKey(key)) {
        continue;
      }
      out[key] = sanitizePayload(source[key], depth + 1);
    }
    return out;
  }
  return value;
}

/** Serialize a request body: sanitized, size-limited, prototype-safe JSON. */
export function serializeBody(body: unknown): string {
  const text = JSON.stringify(sanitizePayload(body));
  if (text.length > MAX_BODY_CHARS) {
    throw new Error("Request body too large");
  }
  return text;
}

/**
 * Parse a `Retry-After` header value (delta-seconds or HTTP-date) into
 * milliseconds. Returns `null` when the header is absent or unparsable.
 */
export function parseRetryAfter(raw: string | null, now: number = Date.now()): number | null {
  const trimmed = raw?.trim() ?? "";
  if (trimmed.length === 0) {
    return null;
  }
  if (/^-?\d+(?:\.\d+)?$/.test(trimmed)) {
    const seconds = Number(trimmed);
    return seconds >= 0 ? Math.round(seconds * 1000) : null;
  }
  const at = Date.parse(trimmed);
  return Number.isNaN(at) ? null : Math.max(0, at - now);
}

/** Promise-based delay used between retry attempts. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
