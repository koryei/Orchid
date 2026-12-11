/**
 * Defensive primitives shared by the SDK client, the MCP server and the OAuth
 * refresh transport.
 *
 * Each helper neutralises one hostile input class: origin override (SSRF),
 * path traversal, prototype pollution, CRLF/header injection, oversized or
 * deeply nested payloads, and credential leakage into error messages.
 */

/** Control characters, including CR and LF. */
const CONTROL = /[\u0000-\u001f\u007f]/;

/** Percent-encoded dot, slash, backslash or NUL. */
const ENCODED_TRAVERSAL = /%2e|%2f|%5c|%00/i;

/** Percent-encoded dot or NUL, which can never appear in a legitimate path. */
const ENCODED_DOT = /%2e|%00/i;

/** Property names that can rewrite an object's prototype chain. */
const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "prototype", "constructor"]);

/** Maximum accepted length of a single header value. */
export const MAX_HEADER_LENGTH = 8_192;

/** Maximum accepted length of a single path parameter or schema string. */
export const MAX_STRING_LENGTH = 4_096;

/** Maximum accepted nesting depth of a JSON request body. */
export const MAX_JSON_DEPTH = 12;

/** Maximum accepted number of elements in one JSON array. */
export const MAX_ARRAY_LENGTH = 1_024;

/** True when `key` could pollute a prototype if copied onto an object. */
export function isUnsafeKey(key: string): boolean {
  return UNSAFE_KEYS.has(key);
}

/** Reject CR/LF and other control characters in a header value. */
export function assertHeaderValue(value: string, name = "header"): string {
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in ${name} value`);
  }
  if (CONTROL.test(value)) {
    throw new Error(`Invalid control character in ${name} value`);
  }
  if (value.length > MAX_HEADER_LENGTH) {
    throw new Error(`${name} value exceeds ${MAX_HEADER_LENGTH} characters`);
  }
  return value;
}

/**
 * Validate one path parameter before it is URL-encoded.
 *
 * Dot segments, encoded traversal sequences and control characters are
 * refused; slashes stay allowed because they are encoded to `%2F` and can
 * therefore never create a new path segment.
 */
export function sanitizePathParam(name: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${name}`);
  }
  if (value.length > MAX_STRING_LENGTH) {
    throw new Error(`Path parameter too long: ${name}`);
  }
  if (CONTROL.test(value)) {
    throw new Error(`Invalid control character in path parameter: ${name}`);
  }
  if (ENCODED_TRAVERSAL.test(value)) {
    throw new Error(`Encoded path traversal blocked in path parameter: ${name}`);
  }
  for (const segment of value.split(/[\\/]/)) {
    if (segment === "." || segment === "..") {
      throw new Error(`Path traversal blocked in path parameter: ${name}`);
    }
  }
  if (/^\.+$/.test(value)) {
    throw new Error(`Path traversal blocked in path parameter: ${name}`);
  }
  return value;
}

/** Reject dot segments, backslashes, encoded dots and control characters in an endpoint path. */
export function assertSafePath(path: string): string {
  if (!path.startsWith("/")) {
    throw new Error("Endpoint path must be absolute");
  }
  if (path.includes("\\") || CONTROL.test(path)) {
    throw new Error("Unsafe character in endpoint path");
  }
  if (ENCODED_DOT.test(path)) {
    throw new Error("Encoded path traversal blocked in endpoint path");
  }
  for (const segment of path.split("/")) {
    if (segment === "." || segment === "..") {
      throw new Error("Path traversal blocked in endpoint path");
    }
  }
  return path;
}

/** Own enumerable entries of a record, minus prototype-polluting keys. */
export function safeEntries(record: Record<string, unknown>): [string, unknown][] {
  const entries: [string, unknown][] = [];
  for (const key of Object.keys(record)) {
    if (!isUnsafeKey(key)) {
      entries.push([key, record[key]]);
    }
  }
  return entries;
}

/**
 * Copy a JSON value while dropping prototype-polluting keys and rejecting
 * oversized payloads or pathological nesting.
 */
export function sanitizeJson(value: unknown, depth = 0): unknown {
  if (depth > MAX_JSON_DEPTH) {
    throw new Error("JSON payload nesting exceeds the allowed depth");
  }
  if (typeof value === "string") {
    return value.length > MAX_STRING_LENGTH * 64 ? value.slice(0, MAX_STRING_LENGTH * 64) : value;
  }
  if (Array.isArray(value)) {
    if (value.length > MAX_ARRAY_LENGTH) {
      throw new Error("JSON array exceeds the allowed length");
    }
    return value.map((entry) => sanitizeJson(entry, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const copy: Record<string, unknown> = Object.create(null);
    for (const [key, entry] of safeEntries(value as Record<string, unknown>)) {
      copy[key] = sanitizeJson(entry, depth + 1);
    }
    return copy;
  }
  return value;
}

/** Strip bearer tokens and `token=` style parameters from a message. */
export function redactSecrets(message: string): string {
  return message
    .replace(/Bearer\s+[^\s,;]+/gi, "Bearer [redacted]")
    .replace(/\b(access|refresh|auth)?_?token=[^\s&,;]+/gi, "token=[redacted]")
    .replace(/\b(sk|pk)-[A-Za-z0-9_-]{8,}/g, "[redacted]");
}

/** Redact one exact secret (raw and URL-encoded) from a message. */
export function redact(message: string, secret: string | undefined): string {
  let out = redactSecrets(message);
  if (secret !== undefined && secret !== "") {
    out = out.split(secret).join("[redacted]");
    const encoded = encodeURIComponent(secret);
    if (encoded !== secret) {
      out = out.split(encoded).join("[redacted]");
    }
  }
  return out;
}
