/**
 * Hardening guards shared by the SDK and its MCP surface: header validation,
 * path-parameter encoding, prototype-pollution-safe JSON copying and secret
 * redaction.
 */

const FORBIDDEN = new Set(["__proto__", "constructor", "prototype"]);
const UNSAFE = /[/\\\0]|\.\.|%2e|%2f|%5c/i;
const NAME_OK = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;

/** Keys that must never be copied out of untrusted JSON. */
export function isForbiddenKey(key: string): boolean {
  return FORBIDDEN.has(key);
}

/** Validate a header name and value so no second header can be smuggled in. */
export function hdr(name: string, value: string): string {
  if (!NAME_OK.test(name)) {
    throw new Error(`Invalid header name: ${name}`);
  }
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Encode one path parameter, rejecting traversal and separator payloads. */
export function encodePathParam(value: string | number): string {
  const raw = String(value);
  if (raw.length === 0 || UNSAFE.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/**
 * Deep-copy JSON input while dropping `__proto__`, `constructor` and
 * `prototype` keys, so untrusted payloads cannot pollute object prototypes.
 */
export function sanitizeJson(value: unknown, depth = 0): unknown {
  if (depth > 32) {
    throw new Error("Payload nesting too deep");
  }
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizeJson(entry, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const source = value as Record<string, unknown>;
    const copy: Record<string, unknown> = {};
    for (const key of Object.keys(source)) {
      if (!FORBIDDEN.has(key)) {
        copy[key] = sanitizeJson(source[key], depth + 1);
      }
    }
    return copy;
  }
  return value;
}

/** Remove credentials from a message before it is surfaced to callers. */
export function redactSecrets(message: string, secrets: readonly string[] = []): string {
  let result = message
    .replace(/(Bearer\s+)[^\s"',;]+/gi, "$1[redacted]")
    .replace(/((?:access_token|refresh_token|id_token|client_secret|password)=)[^&\s"']+/gi, "$1[redacted]");
  for (const secret of secrets) {
    if (secret.length > 0) {
      result = result.split(secret).join("[redacted]");
    }
  }
  return result;
}
