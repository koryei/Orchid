/** Hostile-input guards shared by the Face SDK client. */
import type { QueryInit } from "./types.js";

/** Deepest JSON container nesting accepted from callers. */
export const MAX_DEPTH = 64;
/** Largest serialized request body accepted, in bytes. */
export const MAX_REQUEST_BYTES = 2 * 1024 * 1024;
/** Largest response body accepted, in bytes. */
export const MAX_RESPONSE_BYTES = 8 * 1024 * 1024;

const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const SENSITIVE_KEY = /(authorization|api[-_]?key|subscription[-_]?key|token|secret|password|cookie|credential)/i;
const SECRET_PATTERNS: ReadonlyArray<RegExp> = [
  /(authorization\s*[:=]\s*)(?:bearer\s+)?[\w.\-+/=]{4,}/gi,
  /([?&](?:key|token|sig|signature|code|secret|access_token)=)[^&#\s]+/gi,
  /(bearer\s+)[\w.\-+/=]{4,}/gi,
];
const REDACTED = "[REDACTED]";

function assertSafeKey(key: string): void {
  if (FORBIDDEN_KEYS.has(key)) {
    throw new Error(`Unsafe object key rejected: ${key}`);
  }
}

/** Defines an own enumerable property after rejecting pollution keys. */
export function safeAssign(target: Record<string, unknown>, key: string, value: unknown): void {
  assertSafeKey(key);
  Object.defineProperty(target, key, { value, enumerable: true, writable: true, configurable: true });
}

/**
 * Normalizes arbitrary input into a prototype-free structure, rejecting
 * `__proto__` / `constructor` / `prototype` keys and bounding depth.
 */
export function sanitizeValue(value: unknown, depth = 0): unknown {
  if (depth > MAX_DEPTH) {
    throw new Error(`Payload exceeds maximum nesting depth of ${MAX_DEPTH}`);
  }
  if (value === null) return null;
  if (Array.isArray(value)) {
    const out: unknown[] = [];
    for (const item of value) out.push(sanitizeValue(item, depth + 1));
    return out;
  }
  if (typeof value === "object") {
    const out: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      safeAssign(out, key, sanitizeValue(item, depth + 1));
    }
    return out;
  }
  if (typeof value === "function" || typeof value === "symbol" || typeof value === "bigint") {
    throw new Error(`Unsupported payload value of type ${typeof value}`);
  }
  return value;
}

/** JSON serialization with pollution, depth and size guards. */
export function safeStringify(value: unknown, maxBytes = MAX_REQUEST_BYTES): string {
  const serialized = JSON.stringify(sanitizeValue(value));
  if (serialized === undefined) {
    throw new Error("Payload is not serializable");
  }
  if (new TextEncoder().encode(serialized).length > maxBytes) {
    throw new Error(`Payload exceeds maximum size of ${maxBytes} bytes`);
  }
  return serialized;
}

/** Replaces credential-looking substrings so secrets never reach logs or errors. */
export function redactSecrets(text: string, secrets: ReadonlyArray<string> = []): string {
  let out = text;
  for (const secret of secrets) {
    if (!secret || secret.length < 3) continue;
    out = out.split(secret).join(REDACTED);
  }
  for (const pattern of SECRET_PATTERNS) {
    out = out.replace(pattern, (_match: string, prefix: string) => `${prefix}${REDACTED}`);
  }
  return out;
}

/** Redacts sensitive object fields recursively (used before attaching bodies to errors). */
export function redactObject(value: unknown, depth = 0): unknown {
  if (depth > MAX_DEPTH) return REDACTED;
  if (Array.isArray(value)) return value.map((item) => redactObject(item, depth + 1));
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      safeAssign(out, key, SENSITIVE_KEY.test(key) ? REDACTED : redactObject(item, depth + 1));
    }
    return out;
  }
  if (typeof value === "string") return redactSecrets(value);
  return value;
}

/**
 * Validates a hostname: blocks IP literals (including decimal/octal/hex IPv4
 * and IPv6 forms), embedded credentials, and traversal/control characters.
 */
export function assertSafeHost(hostname: string): void {
  const host = hostname.toLowerCase().replace(/\.$/, "");
  if (!host) {
    throw new Error("Host must not be empty");
  }
  if (host.includes("@") || /[\s/\\?#%]/.test(host) || /[\u0000-\u001f\u007f]/.test(host)) {
    throw new Error(`Rejected unsafe host: ${hostname}`);
  }
  if (host.startsWith("[") || host.includes(":")) {
    throw new Error("IP literal hosts are not allowed");
  }
  if (/^(?:\d{1,3}\.){3}\d{1,3}$/.test(host) || /^\d+$/.test(host) || /^0x[0-9a-f]+$/.test(host)) {
    throw new Error("IP literal hosts are not allowed");
  }
}

/** Encodes one path parameter, rejecting traversal and control characters. */
export function encodeSegment(value: string): string {
  if (typeof value !== "string" || !value.length) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\u0000-\u001f\u007f]/.test(value) || /[\\/]/.test(value)) {
    throw new Error("Path parameter contains a forbidden character");
  }
  const decoded = ((): string => {
    try {
      return decodeURIComponent(value);
    } catch {
      return value;
    }
  })();
  for (const candidate of [value, decoded]) {
    const normalized = candidate.replace(/\\/g, "/").toLowerCase();
    if (
      normalized.includes("..") ||
      normalized.includes("/") ||
      normalized.includes("%2e") ||
      normalized.includes("%2f") ||
      normalized.includes("%5c")
    ) {
      throw new Error("Path traversal attempt rejected");
    }
  }
  return encodeURIComponent(value);
}

function assertQueryValue(key: string, value: string): void {
  assertSafeKey(key);
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error(`Invalid control character in query parameter: ${key}`);
  }
  if (value.length > 8192) {
    throw new Error(`Query parameter too long: ${key}`);
  }
}

/** Builds an origin-locked URL for one request. */
export function buildUrl(baseUrl: string, path: string, query: QueryInit = {}): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  if (base.username || base.password) {
    throw new Error("Credentials in base URL are not allowed");
  }
  assertSafeHost(base.hostname);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  if (rel.includes("..") || /%2e|%2f|%5c/i.test(rel) || /[\u0000-\u001f\u007f]/.test(rel)) {
    throw new Error("Path traversal attempt rejected");
  }
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin || url.hostname !== base.hostname) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  if (!url.pathname.startsWith(`${basePath}/`)) {
    throw new Error("URL path escapes the configured base path (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    if (Array.isArray(value)) {
      if (!value.length) continue;
      const joined = value.map((item) => String(item)).join(",");
      assertQueryValue(key, joined);
      url.searchParams.set(key, joined);
      continue;
    }
    const text = String(value);
    assertQueryValue(key, text);
    url.searchParams.set(key, text);
  }
  return url.toString();
}

const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;

/** Validates a header name and rejects CRLF/NUL injection in its value. */
export function sanitizeHeaderValue(name: string, value: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Parses `Retry-After` as delta-seconds (fractional allowed) or an HTTP-date,
 * clamping the result to `[0, maxMs]`. Returns 0 when absent or unparseable.
 */
export function parseRetryAfter(header: string | null, maxMs: number): number {
  if (!header) return 0;
  const trimmed = header.trim();
  if (!trimmed) return 0;
  const seconds = Number(trimmed);
  if (Number.isFinite(seconds)) {
    return Math.min(Math.max(seconds, 0) * 1000, maxMs);
  }
  const date = Date.parse(trimmed);
  if (Number.isNaN(date)) return 0;
  return Math.min(Math.max(date - Date.now(), 0), maxMs);
}
