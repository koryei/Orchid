/**
 * Hostile-input hardening primitives shared by the SDK client and the MCP
 * server: origin pinning (SSRF), path-segment validation (traversal), header
 * sanitising (CRLF injection) and bounded JSON parsing (prototype pollution
 * and denial-of-service). Credential redaction and the refresh mutex live in
 * `./credentials` and are re-exported here for a single import surface.
 */
import { createRefreshMutex, redact } from "./credentials";

export { createRefreshMutex, redact };
export type { RefreshMutex } from "./credentials";

/** Maximum JSON nesting depth accepted from any untrusted source. */
export const MAX_DEPTH = 32;

/** Maximum number of characters accepted by {@link parseJsonSafe}. */
export const MAX_JSON_CHARS = 1_000_000;

/** Maximum number of keys accepted in one object or array. */
export const MAX_NODES = 20_000;

/** Maximum length of a single path parameter value. */
export const MAX_SEGMENT_CHARS = 512;

/** Origins the SDK is ever allowed to talk to. */
const TRUSTED_ORIGINS: readonly string[] = [
  "https://management.azure.com",
  "https://login.microsoftonline.com",
  "http://localhost",
  "http://127.0.0.1",
];

/** Parse one IPv4 part written as decimal, hex (`0x7f`) or octal (`0177`). */
function ipv4Part(part: string): number {
  if (/^0x[0-9a-f]{1,8}$/i.test(part)) {
    return Number.parseInt(part.slice(2), 16);
  }
  if (/^0[0-7]{1,10}$/.test(part)) {
    return Number.parseInt(part.slice(1), 8);
  }
  return /^\d{1,10}$/.test(part) ? Number(part) : Number.NaN;
}

/**
 * Canonicalise an IPv4 literal (including short forms such as `127.1`,
 * `0x7f.1` and the single-number form `2130706433`) into `a.b.c.d`.
 */
function decimalIpv4(host: string): string | null {
  const parts = host.split(".");
  if (parts.length > 4) {
    return null;
  }
  const values: number[] = [];
  for (const part of parts) {
    const value = ipv4Part(part);
    if (!Number.isSafeInteger(value) || value < 0) {
      return null;
    }
    values.push(value);
  }
  const tail = values.pop();
  if (tail === undefined) {
    return null;
  }
  let head = 0;
  for (const value of values) {
    if (value > 255) {
      return null;
    }
    head = head * 256 + value;
  }
  const remaining = 4 - values.length;
  if (tail >= 256 ** remaining) {
    return null;
  }
  const total = head * 256 ** remaining + tail;
  return [24, 16, 8, 0].map((shift) => Math.floor(total / 2 ** shift) % 256).join(".");
}

const PRIVATE_HOST =
  /^(?:localhost|127\.|0\.0\.0\.0|10\.|192\.168\.|169\.254\.|172\.(?:1[6-9]|2\d|3[01])\.|\[?::1\]?$|\[?::\]?$|\[?f[cd][0-9a-f]{2}:)/i;

/** True when the host resolves to a loopback / link-local / private range. */
export function isPrivateHost(host: string): boolean {
  const lower = host.toLowerCase().replace(/\.$/, "");
  if (PRIVATE_HOST.test(lower)) {
    return true;
  }
  const canonical = decimalIpv4(lower);
  return canonical !== null && (PRIVATE_HOST.test(canonical) || canonical === "0.0.0.0");
}

/**
 * Validate a base URL: absolute http(s), no credentials, no private target and
 * an origin pinned to {@link TRUSTED_ORIGINS} (the allow-list is what makes an
 * attacker-controlled `baseUrl` unusable for server-side request forgery).
 */
export function assertSafeBaseUrl(value: string): URL {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.username || url.password) {
    throw new Error("Base URL must not embed credentials");
  }
  if (isPrivateHost(url.hostname) || url.hostname === "[::1]") {
    throw new Error("Private network target blocked (SSRF)");
  }
  if (!TRUSTED_ORIGINS.includes(url.origin)) {
    throw new Error("Untrusted origin blocked (SSRF)");
  }
  return url;
}

/** True when an already-decoded string carries a traversal or separator. */
function hasTraversal(value: string): boolean {
  const lower = value.toLowerCase();
  return (
    value.includes("..") ||
    lower.includes("%2e") ||
    lower.includes("%2f") ||
    lower.includes("%5c") ||
    /[/\\?#%\u0000-\u001f\u007f]/.test(value)
  );
}

/** True when a raw (still encoded) path contains a dot-segment. */
export function hasDotSegment(path: string): boolean {
  for (const raw of path.split("/")) {
    let segment = raw;
    for (let pass = 0; pass < 2; pass += 1) {
      try {
        segment = decodeURIComponent(segment);
      } catch {
        return true;
      }
    }
    if (segment === "." || segment === "..") {
      return true;
    }
  }
  return false;
}

const SEGMENT = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

/** True when a path parameter value hides a traversal or separator sequence. */
export function isUnsafeSegment(value: string): boolean {
  if (value.length === 0 || value.length > MAX_SEGMENT_CHARS || hasTraversal(value)) {
    return true;
  }
  return !SEGMENT.test(value);
}

/**
 * Validate one path parameter for URL expansion. Free-form names (spaces) stay
 * allowed because they are percent-encoded, but separators, traversal
 * sequences, query/fragment delimiters and control characters are refused.
 */
export function assertSafePathValue(name: string, value: string): string {
  if (value.length === 0 || value.length > MAX_SEGMENT_CHARS || hasTraversal(value)) {
    throw new Error(`Unsafe path parameter: ${name}`);
  }
  return value;
}

/** Validate one path parameter and return it unchanged when it is safe. */
export function assertSafeSegment(name: string, value: string): string {
  if (isUnsafeSegment(value)) {
    throw new Error(`Unsafe path parameter: ${name}`);
  }
  return value;
}

const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;

/** Validate an HTTP header name (no separators, no CRLF). */
export function assertHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Reject CR/LF and control characters in a header name or value. */
export function cleanHeader(name: string, value: string): string {
  assertHeaderName(name);
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function sanitize(value: unknown, depth: number, budget: { nodes: number }): unknown {
  if (depth > MAX_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  budget.nodes -= 1;
  if (budget.nodes < 0) {
    throw new Error("Payload too large");
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitize(item, depth + 1, budget));
  }
  if (isPlainObject(value)) {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(value)) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error("Forbidden key in payload");
      }
      out[key] = sanitize(value[key], depth + 1, budget);
    }
    return out;
  }
  return value;
}

/**
 * Copy untrusted JSON into fresh plain objects, rejecting `__proto__`,
 * `constructor` and `prototype` keys plus oversized or deeply nested input.
 */
export function safeJson<T = unknown>(value: unknown): T {
  return sanitize(value, 0, { nodes: MAX_NODES }) as T;
}

/** {@link safeJson} over raw text, with a size limit before parsing. */
export function parseJsonSafe<T = unknown>(text: string): T {
  if (text.length > MAX_JSON_CHARS) {
    throw new Error("Payload too large");
  }
  return safeJson<T>(JSON.parse(text));
}

/** Serialise a body after hardening it. */
export function serializeBody(body: unknown): string {
  return JSON.stringify(safeJson(body));
}
