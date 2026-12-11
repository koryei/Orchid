/**
 * Hostile-input hardening shared by the SDK client and the MCP server.
 *
 * Every guard here is pure Web Standards / ECMAScript and dependency free, so
 * it stays in the zero-dependency bundle.
 */

/** Maximum accepted length of a single string value. */
export const MAX_STRING_LENGTH = 262_144;

/** Maximum accepted nesting depth of a request body. */
export const MAX_DEPTH = 24;

/** Maximum accepted length of a single header value. */
export const MAX_HEADER_LENGTH = 8_192;

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const CRLF = /[\r\n]/;
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const TRAVERSAL = /(^|[\\/])\.\.?([\\/]|$)|%2e|%2f|%5c/i;

const DANGEROUS_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/**
 * Validate header names and values against request-splitting attacks.
 *
 * Rejects CRLF, other control characters, non-token names and oversized values.
 */
export function sanitizeHeaders(input: Readonly<Record<string, string>>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(input)) {
    if (!HEADER_NAME.test(key)) {
      throw new Error(`Invalid header name: ${key.slice(0, 64)}`);
    }
    if (CRLF.test(value)) {
      throw new Error("Invalid CRLF sequence in header value");
    }
    if (CONTROL_CHARS.test(value)) {
      throw new Error(`Invalid control character in header "${key}"`);
    }
    if (value.length > MAX_HEADER_LENGTH) {
      throw new Error(`Header "${key}" exceeds ${MAX_HEADER_LENGTH} characters`);
    }
    out[key] = value;
  }
  return out;
}

/**
 * Validate a request path against traversal and origin-override injection.
 *
 * Rejects control characters, backslashes (normalised to `/` by URL parsers and
 * therefore able to swap the authority) and `..`/`%2e`/`%2f`/`%5c` sequences.
 */
export function assertSafePath(path: string, label = "path"): void {
  if (CONTROL_CHARS.test(path)) {
    throw new Error(`${label} contains control characters`);
  }
  if (path.includes("\\")) {
    throw new Error(`${label} contains a backslash`);
  }
  if (TRAVERSAL.test(path)) {
    throw new Error(`${label} contains a path traversal sequence`);
  }
}

/** Validate a query-string value against header/CRLF injection and oversizing. */
export function assertSafeQueryValue(key: string, value: string): void {
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Query parameter "${key}" contains control characters`);
  }
  if (value.length > MAX_STRING_LENGTH) {
    throw new Error(`Query parameter "${key}" exceeds ${MAX_STRING_LENGTH} characters`);
  }
}

/** True when `value` is within the payload depth, size and key limits. */
export function withinPayloadLimits(value: unknown): boolean {
  try {
    inspectPayload(value);
    return true;
  } catch {
    return false;
  }
}

/**
 * Walk a request payload and reject prototype-pollution keys, control
 * characters in keys, circular references, oversized strings and deep nesting.
 */
export function inspectPayload(
  value: unknown,
  depth = 0,
  seen: Set<unknown> = new Set<unknown>()
): void {
  if (depth > MAX_DEPTH) {
    throw new Error(`Payload nesting exceeds ${MAX_DEPTH} levels`);
  }
  if (typeof value === "string") {
    if (value.length > MAX_STRING_LENGTH) {
      throw new Error(`Payload string exceeds ${MAX_STRING_LENGTH} characters`);
    }
    return;
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  if (seen.has(value)) {
    throw new Error("Payload contains a circular reference");
  }
  seen.add(value);
  if (Array.isArray(value)) {
    for (const item of value) {
      inspectPayload(item, depth + 1, seen);
    }
  } else {
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      if (DANGEROUS_KEYS.has(key)) {
        throw new Error(`Payload contains a forbidden key: ${key}`);
      }
      if (CONTROL_CHARS.test(key)) {
        throw new Error("Payload contains a control character in a key");
      }
      inspectPayload(item, depth + 1, seen);
    }
  }
  seen.delete(value);
}

const SECRET_PATTERNS: readonly RegExp[] = [
  /\b(?:Bearer|Basic)\s+[A-Za-z0-9._~+/=-]+/gi,
  /\bAKIA[0-9A-Z]{16}\b/g,
  /\b(?:authorization|x-amz-security-token|sessiontoken|tokenvalue|password|secret)["'\s:=]+[^\s"',;}]+/gi,
];

/** Remove credential-looking substrings from text that may reach a log. */
export function redactSecrets(text: string): string {
  let out = text;
  for (const pattern of SECRET_PATTERNS) {
    out = out.replace(pattern, "[REDACTED]");
  }
  return out;
}

/**
 * Return an error whose message is safe to surface, redacting any credential
 * material a transport layer may have embedded in it.
 */
export function redactError(error: unknown): Error {
  if (error instanceof Error) {
    const redacted = redactSecrets(error.message);
    return redacted === error.message ? error : new Error(redacted);
  }
  return new Error(redactSecrets(String(error)));
}
