/**
 * Hostile-input hardening primitives shared by the SDK client and the MCP server.
 *
 * Every helper is pure and dependency free (so the SDK bundle stays tiny) and
 * refuses or neutralises one class of attack:
 *
 * - SSRF / origin override: {@link assertSafeBaseUrl}, {@link assertSafeRequestPath}
 * - path traversal: {@link assertSafePathSegment}
 * - prototype pollution: {@link isUnsafeKey}, {@link sanitizeJsonValue}
 * - CRLF / header injection: {@link assertHeaderName}, {@link assertHeaderValue}
 * - ReDoS / oversized payload & deep nesting: {@link sanitizeJsonValue}, {@link assertWithinLimits}
 * - token leakage: {@link redactSecrets}
 */

/** Resource limits applied to untrusted JSON payloads and responses. */
export interface InputLimits {
  /** Maximum container nesting depth (objects and arrays). */
  readonly maxDepth: number;
  /** Maximum number of values visited while walking a payload. */
  readonly maxNodes: number;
  /** Maximum length of a single string value. */
  readonly maxStringLength: number;
  /** Maximum serialized payload size in bytes. */
  readonly maxBytes: number;
}

/** Defaults: deep enough for real ARM payloads, small enough to stay bounded. */
export const DEFAULT_LIMITS: InputLimits = {
  maxDepth: 64,
  maxNodes: 200_000,
  maxStringLength: 1_048_576,
  maxBytes: 8_388_608,
};

/** Longest accepted path parameter value. */
export const MAX_PATH_PARAM_LENGTH = 512;

/** Longest accepted header value. */
export const MAX_HEADER_VALUE_LENGTH = 8_192;

/** Longest accepted query parameter value. */
export const MAX_QUERY_VALUE_LENGTH = 4_096;

/** Marker substituted for secrets in error messages. */
export const REDACTED = "[redacted]";

/** Keys that can reach a prototype chain and must never be copied or trusted. */
const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Header names a caller may not override (host confusion and request smuggling). */
const RESERVED_HEADERS: ReadonlySet<string> = new Set(["host", "content-length", "transfer-encoding", "connection"]);

/** True when `key` is a prototype-walking key such as `__proto__`. */
export function isUnsafeKey(key: string): boolean {
  return UNSAFE_KEYS.has(key);
}

/** RFC 7230 token check plus a reserved-name deny list. */
export function assertHeaderName(name: string): string {
  if (!/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(name)) {
    throw new Error(`Invalid header name: ${name.slice(0, 32)}`);
  }
  if (RESERVED_HEADERS.has(name.toLowerCase())) {
    throw new Error(`Reserved header name rejected: ${name}`);
  }
  return name;
}

/** Rejects CRLF (response splitting), other control characters and oversized values. */
export function assertHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value)) {
    throw new Error("Control character in header value");
  }
  if (value.length > MAX_HEADER_VALUE_LENGTH) {
    throw new Error("Header value too long");
  }
  return value;
}

/** Percent-decode up to `rounds` times, ignoring malformed escape sequences. */
export function decodeRepeatedly(value: string, rounds = 2): string {
  let current = value;
  for (let round = 0; round < rounds; round += 1) {
    let next = current;
    try {
      next = decodeURIComponent(current);
    } catch {
      next = current;
    }
    if (next === current) {
      return current;
    }
    current = next;
  }
  return current;
}

/**
 * Validates one path parameter before it is percent-encoded into a URL path.
 * Pre-encoded traversal (`%2e%2e%2f`), backslashes, control characters and
 * oversized values are refused; plain values are returned unchanged and are
 * always encoded by the caller, so `../` can never escape its segment.
 */
export function assertSafePathSegment(key: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  if (value.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error(`Path parameter too long: ${key}`);
  }
  if (/[\u0000-\u001f\u007f]/.test(value)) {
    throw new Error(`Control character in path parameter: ${key}`);
  }
  if (value.includes("\\")) {
    throw new Error("Path traversal segment rejected");
  }
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  const decoded = decodeRepeatedly(value);
  if (decoded !== value && (decoded.includes("/") || decoded.includes("\\") || /(^|[\\/])\.\.([\\/]|$)/.test(decoded))) {
    throw new Error("Path traversal segment rejected");
  }
  return value;
}

/** Rejects absolute and protocol-relative request paths (origin override). */
export function assertSafeRequestPath(path: string): string {
  if (/^[A-Za-z][A-Za-z0-9+.-]*:/.test(path)) {
    throw new Error("Absolute URL in request path rejected (SSRF blocked)");
  }
  if (path.startsWith("//")) {
    throw new Error("Protocol-relative request path rejected (SSRF blocked)");
  }
  if (/[\u0000-\u001f\u007f]/.test(path)) {
    throw new Error("Control character in request path");
  }
  return path;
}

/**
 * Validates a base URL: parseable, no embedded credentials, no query and no
 * fragment. The scheme is enforced later, when a request URL is built, so an
 * unsupported scheme always surfaces as `Unsupported protocol`.
 */
export function assertSafeBaseUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error(`Invalid base URL: ${raw.slice(0, 64)}`);
  }
  if (url.username.length > 0 || url.password.length > 0) {
    throw new Error("base URL must not contain credentials");
  }
  if (url.search.length > 0) {
    throw new Error("base URL must not contain a query string");
  }
  if (url.hash.length > 0) {
    throw new Error("base URL must not contain a fragment");
  }
  return url;
}

/** Rejects prototype-walking or malformed query parameter names. */
export function assertSafeQueryKey(key: string): string {
  if (isUnsafeKey(key)) {
    throw new Error(`Unsafe query parameter name: ${key}`);
  }
  if (!/^[A-Za-z0-9_$.-]+$/.test(key)) {
    throw new Error(`Invalid query parameter name: ${key.slice(0, 32)}`);
  }
  return key;
}

interface WalkBudget {
  nodes: number;
}

function walkJson(value: unknown, limits: InputLimits, budget: WalkBudget, depth: number, keep: boolean): unknown {
  if (depth > limits.maxDepth) {
    throw new Error("Payload nesting depth exceeded");
  }
  budget.nodes += 1;
  if (budget.nodes > limits.maxNodes) {
    throw new Error("Payload node budget exceeded");
  }
  if (typeof value === "string") {
    if (value.length > limits.maxStringLength) {
      throw new Error("Payload string too long");
    }
    return value;
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    const entries = value.map((entry) => walkJson(entry, limits, budget, depth + 1, keep));
    return keep ? entries : value;
  }
  const source = value as Record<string, unknown>;
  const proto = Object.getPrototypeOf(source);
  if (proto !== Object.prototype && proto !== null) {
    return value;
  }
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(source)) {
    if (isUnsafeKey(key)) {
      continue;
    }
    out[key] = walkJson(source[key], limits, budget, depth + 1, keep);
  }
  return keep ? out : value;
}

/**
 * Enforces depth, node-count and string-length limits on an untrusted value
 * without changing it. Throws instead of letting a hostile payload exhaust the
 * stack or the heap.
 */
export function assertWithinLimits(value: unknown, limits: InputLimits = DEFAULT_LIMITS): unknown {
  return walkJson(value, limits, { nodes: 0 }, 0, false);
}

/**
 * Deep-copies a JSON-ish value while dropping `__proto__` / `constructor` /
 * `prototype` keys and enforcing depth, node, string-length and total-size
 * limits. Hostile or oversized payloads throw instead of exhausting memory.
 */
export function sanitizeJsonValue(value: unknown, limits: InputLimits = DEFAULT_LIMITS): unknown {
  const clean = walkJson(value, limits, { nodes: 0 }, 0, true);
  if (clean !== undefined) {
    const size = JSON.stringify(clean)?.length ?? 0;
    if (size > limits.maxBytes) {
      throw new Error("Payload too large");
    }
  }
  return clean;
}

/** Removes every known secret from a message before it reaches a caller or a log. */
export function redactSecrets(message: string, secrets: readonly (string | undefined)[]): string {
  let out = message;
  for (const secret of secrets) {
    if (secret === undefined || secret.length < 4) {
      continue;
    }
    out = out.split(secret).join(REDACTED);
  }
  return out;
}
