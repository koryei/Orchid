/**
 * Input-hardening primitives shared by the SDK client and the MCP server.
 *
 * Every value that can reach a URL, a header or a parsed payload passes one of
 * these guards first, so hostile input is refused (or neutralised) before any
 * request leaves the process. Each function is pure and tiny, which keeps the
 * shipped bundle small.
 */

/** Longest accepted path parameter, in characters. */
export const MAX_PATH_LENGTH = 1024;
/** Longest accepted header value, in characters. */
export const MAX_HEADER_LENGTH = 8192;
/** Longest accepted free-form string payload, in characters. */
export const MAX_TEXT_LENGTH = 1_000_000;
/** Deepest accepted payload nesting. */
export const MAX_DEPTH = 32;
/** Most keys accepted on a single object. */
export const MAX_KEYS = 1000;

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+\-.^_`|~]+$/;
const DOT_SEGMENT = /(?:^|[\\/])\.\.(?:[\\/]|$)|%2e%2e/i;
const ENCODED_SEPARATOR = /%2f|%5c/i;
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Rejects control characters (CR, LF, NUL) and oversized values. */
export function assertSafeText(label: string, value: string, maxLength: number): string {
  if (value.length > maxLength) {
    throw new Error(`${label} exceeds ${maxLength} characters`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`${label} contains control characters`);
  }
  return value;
}

/** Rejects prototype-polluting keys. */
export function assertSafeKey(key: string): string {
  if (FORBIDDEN_KEYS.has(key)) {
    throw new Error(`Refusing prototype-polluting key: ${key}`);
  }
  return key;
}

/**
 * Validates a path parameter: bounded length, no control characters and no
 * traversal segment (`..`, `%2e%2e`, encoded slash or backslash).
 */
export function assertSafePathValue(name: string, value: string): string {
  assertSafeText(`Path parameter ${name}`, value, MAX_PATH_LENGTH);
  if (DOT_SEGMENT.test(value) || ENCODED_SEPARATOR.test(value)) {
    throw new Error(`Refusing unsafe path parameter: ${name}`);
  }
  return value;
}

/** Validates a header name against the RFC 7230 token grammar. */
export function assertSafeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Refusing invalid header name: ${name.slice(0, 40)}`);
  }
  return name;
}

/** Validates a header value: no CR/LF/NUL (header injection) and bounded. */
export function assertSafeHeaderValue(name: string, value: string): string {
  assertSafeText(`Header ${name}`, value, MAX_HEADER_LENGTH);
  return value;
}

/**
 * Validates a base URL: only http/https, no embedded credentials (which would
 * let a crafted base URL talk to a foreign origin) and a real origin.
 */
export function assertSafeBaseUrl(raw: string): string {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Refusing invalid base URL");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Refusing unsupported base URL protocol: ${url.protocol}`);
  }
  if (url.username.length > 0 || url.password.length > 0) {
    throw new Error("Refusing base URL with embedded credentials");
  }
  return raw;
}

/** Rejects `..` segments and encoded dot-segments in an assembled request path. */
export function assertSafePath(path: string): string {
  if (DOT_SEGMENT.test(path)) {
    throw new Error("Refusing path traversal in request path");
  }
  return path;
}

/**
 * Walks a payload and rejects prototype-polluting keys, excessive nesting,
 * excessive key counts and oversized strings (denial-of-service guard).
 */
export function assertSafePayload(value: unknown, depth = 0): void {
  if (depth > MAX_DEPTH) {
    throw new Error(`Refusing payload nested deeper than ${MAX_DEPTH} levels`);
  }
  if (value === null || value === undefined) {
    return;
  }
  if (typeof value === "string") {
    if (value.length > MAX_TEXT_LENGTH) {
      throw new Error(`Refusing payload string longer than ${MAX_TEXT_LENGTH} characters`);
    }
    return;
  }
  if (typeof value !== "object") {
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertSafePayload(item, depth + 1);
    }
    return;
  }
  const entries = Object.entries(value as Record<string, unknown>);
  if (entries.length > MAX_KEYS) {
    throw new Error(`Refusing payload object with more than ${MAX_KEYS} keys`);
  }
  for (const [key, item] of entries) {
    assertSafeKey(key);
    assertSafePayload(item, depth + 1);
  }
}

/** Replaces every occurrence of each secret with a fixed marker. */
export function redactSecrets(text: string, secrets: readonly string[]): string {
  let out = text;
  for (const secret of secrets) {
    if (secret.length > 0) {
      out = out.split(secret).join("[redacted]");
    }
  }
  return out;
}

/**
 * Returns an error whose message can be logged safely.
 *
 * The original error is returned untouched when it carries no secret, so
 * callers keep error types; otherwise a redacted clone with the same name is
 * returned (never the original message or stack).
 */
export function redactError(error: unknown, secrets: readonly string[]): unknown {
  if (secrets.length === 0 || !(error instanceof Error)) {
    return error;
  }
  const safe = redactSecrets(error.message, secrets);
  if (safe === error.message) {
    return error;
  }
  const clone = new Error(safe);
  clone.name = error.name;
  return clone;
}
