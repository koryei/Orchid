/**
 * Hostile-input hardening helpers: origin pinning (SSRF), path-segment
 * validation (traversal), CRLF header validation, prototype-pollution safe
 * copying and bounded JSON parsing (denial of service).
 */

const PROTOCOL = /^(?:https?|ftp|file|ws|wss|data|javascript|gopher|dict|ldap):/i;
const HOSTILE_DOTS = /(?:%2e|\.){2}/i;
const SLASHES = /[\\/\r\n\u0000]/;
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;
const MAX_PARAM = 512;
const MAX_KEYS = 512;
const MAX_DEPTH = 8;
const MAX_ARRAY = 1000;
const MAX_STRING = 64 * 1024;
const POISON_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Loose query-string bag shared by every operation. */
export interface QueryParams {
  [param: string]: QueryValue;
}

/** True for non-null, non-array objects. */
export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Copy a bag into a null-prototype record, dropping prototype-pollution keys. */
export function safeRecord<T>(source: Record<string, T>): Record<string, T> {
  const out: Record<string, T> = Object.create(null);
  for (const key of Object.keys(source)) {
    if (POISON_KEYS.has(key)) {
      continue;
    }
    out[key] = source[key] as T;
  }
  return out;
}

/** Prototype-pollution safe deep copy of JSON-like input with hard size bounds. */
export function sanitizeJson(value: unknown, depth = 0): unknown {
  if (depth > MAX_DEPTH) {
    throw new Error("Payload too deeply nested");
  }
  if (value === null || typeof value === "boolean") {
    return value;
  }
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === "string") {
    return value.length > MAX_STRING ? value.slice(0, MAX_STRING) : value;
  }
  if (Array.isArray(value)) {
    if (value.length > MAX_ARRAY) {
      throw new Error("Payload array too large");
    }
    return value.map((entry) => sanitizeJson(entry, depth + 1));
  }
  if (isPlainObject(value)) {
    const keys = Object.keys(value);
    if (keys.length > MAX_KEYS) {
      throw new Error("Payload object has too many keys");
    }
    const out: Record<string, unknown> = Object.create(null);
    for (const key of keys) {
      if (POISON_KEYS.has(key)) {
        continue;
      }
      out[key] = sanitizeJson(value[key], depth + 1);
    }
    return out;
  }
  return null;
}

/** Reject absolute or scheme-relative paths (origin override / SSRF). */
export function assertRelativePath(path: string): void {
  const trimmed = path.trim();
  if (trimmed.length === 0) {
    throw new Error("Empty request path");
  }
  if (PROTOCOL.test(trimmed) || trimmed.startsWith("//") || trimmed.startsWith("\\\\")) {
    throw new Error("Absolute or cross-origin request path blocked (SSRF)");
  }
  if (trimmed.split("/").some((segment) => segment.trim() === "..")) {
    throw new Error("Path traversal segment blocked");
  }
}

function isHostileSegment(value: string): boolean {
  return value === "." || value === ".." || SLASHES.test(value) || HOSTILE_DOTS.test(value);
}

/**
 * Validate one path parameter value against traversal and injection vectors,
 * probing up to three levels of percent-encoding.
 */
export function assertSafePathParam(name: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${name}`);
  }
  if (value.length > MAX_PARAM) {
    throw new Error(`Path parameter too long: ${name}`);
  }
  let probe = value;
  for (let level = 0; level < 3; level += 1) {
    if (isHostileSegment(probe)) {
      throw new Error(`Invalid path parameter: ${name}`);
    }
    let decoded: string;
    try {
      decoded = decodeURIComponent(probe);
    } catch {
      break;
    }
    if (decoded === probe) {
      break;
    }
    probe = decoded;
  }
  return value;
}

/** Reject CRLF / NUL / control characters in a header value. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Reject CRLF injection and non-token characters in a header name. */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return name;
}

/** Build a `URL` pinned to the configured origin. */
export function pinnedUrl(base: string, path: string): URL {
  const normalized = base.endsWith("/") ? base.slice(0, -1) : base;
  const relative = path.startsWith("/") ? path : `/${path}`;
  const origin = new URL(normalized).origin;
  const url = new URL(`${normalized}${relative}`);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.origin !== origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  return url;
}
