/**
 * Defence-in-depth guards shared by the SDK client and the MCP server.
 *
 * Every hostile value that can reach a request (path segments, query values,
 * header names/values, JSON bodies) is validated here before it is used.
 */

/** Hard limits applied to untrusted input. */
export const LIMITS = {
  headerLength: 8192,
  pathSegmentLength: 512,
  queryValueLength: 2048,
  stringLength: 65536,
  arrayLength: 1024,
  jsonDepth: 12,
  jsonNodes: 20000,
  decodePasses: 3,
} as const;

const REDACTED = "[REDACTED]";
const BEARER_PATTERN = /Bearer\s+[A-Za-z0-9._~+/=-]+/gi;
const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const HEADER_NAME_PATTERN = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/;
const TRAVERSAL_PATTERN = /(^|[\\/])(\.{1,2})([\\/]|$)/;

/** Budget shared while walking one JSON payload. */
interface JsonBudget {
  nodes: number;
}

/** Reject keys that can pollute an object prototype. */
export function assertSafeKey(key: string): void {
  if (UNSAFE_KEYS.has(key)) {
    throw new Error(`Unsafe object key rejected: ${key}`);
  }
}

/** Validate an HTTP header name (RFC 7230 token) and reject prototype keys. */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME_PATTERN.test(name)) {
    throw new Error("Invalid header name");
  }
  assertSafeKey(name.toLowerCase());
  return name;
}

/** Validate an HTTP header value, rejecting CRLF/control-character injection. */
export function sanitizeHeaderValue(value: unknown): string {
  if (typeof value !== "string") {
    throw new Error("Invalid header value: expected a string");
  }
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (CONTROL_CHARACTERS.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  if (value.length > LIMITS.headerLength) {
    throw new Error("Invalid header value: too long");
  }
  return value;
}

/** Decode a value repeatedly so double/triple encoded payloads are visible. */
function decodeRepeatedly(value: string): string {
  let current = value;
  for (let pass = 0; pass < LIMITS.decodePasses; pass += 1) {
    let next: string;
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
 * Validate one path parameter and return it percent-encoded.
 * Rejects empty values, control characters and any decoded `..`/`.` segment.
 */
export function assertSafePathSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (value.length > LIMITS.pathSegmentLength) {
    throw new Error(`Invalid path parameter ${label}: value too long`);
  }
  const decoded = decodeRepeatedly(value);
  if (CONTROL_CHARACTERS.test(decoded)) {
    throw new Error(`Invalid path parameter ${label}: control characters`);
  }
  if (decoded === "." || decoded === ".." || TRAVERSAL_PATTERN.test(decoded)) {
    throw new Error(`Invalid path parameter ${label}: path traversal rejected`);
  }
  return encodeURIComponent(value);
}

/** Validate one query-string entry. */
export function assertSafeQuery(key: string, value: string): void {
  assertSafeKey(key);
  if (value.length > LIMITS.queryValueLength) {
    throw new Error(`Invalid query parameter ${key}: value too long`);
  }
  if (CONTROL_CHARACTERS.test(value)) {
    throw new Error(`Invalid query parameter ${key}: control characters`);
  }
}

/**
 * Walk a JSON payload rejecting prototype-polluting keys, cycles, oversized
 * strings/arrays and excessively deep nesting.
 */
export function assertSafeJson(
  value: unknown,
  depth = 0,
  budget: JsonBudget = { nodes: 0 },
  seen: WeakSet<object> = new WeakSet()
): void {
  budget.nodes += 1;
  if (budget.nodes > LIMITS.jsonNodes) {
    throw new Error("Input rejected: payload too large");
  }
  if (depth > LIMITS.jsonDepth) {
    throw new Error("Input rejected: nesting too deep");
  }
  if (typeof value === "string") {
    if (value.length > LIMITS.stringLength) {
      throw new Error("Input rejected: string too long");
    }
    return;
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  if (seen.has(value)) {
    throw new Error("Input rejected: cyclic payload");
  }
  seen.add(value);
  if (Array.isArray(value)) {
    if (value.length > LIMITS.arrayLength) {
      throw new Error("Input rejected: array too long");
    }
    for (const item of value) {
      assertSafeJson(item, depth + 1, budget, seen);
    }
    return;
  }
  for (const key of Object.keys(value)) {
    assertSafeKey(key);
    assertSafeJson((value as Record<string, unknown>)[key], depth + 1, budget, seen);
  }
}

/** Remove bearer tokens and known secrets from text that may be logged. */
export function redactSecrets(text: string, secrets: readonly (string | undefined)[] = []): string {
  let out = text;
  for (const secret of secrets) {
    if (secret !== undefined && secret.length >= 4) {
      out = out.split(secret).join(REDACTED);
    }
  }
  return out.replace(BEARER_PATTERN, `Bearer ${REDACTED}`);
}
