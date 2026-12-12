/** Input hardening helpers for the DocSpring SDK. */

/** Value accepted as a path parameter. */
export type PathValue = string | number;

const MAX_PATH_PARAM_LENGTH = 512;
const MAX_JSON_DEPTH = 32;
const MAX_JSON_NODES = 20_000;

/** Keys that can mutate an object's prototype chain when merged blindly. */
export const DANGEROUS_KEYS: readonly string[] = [
  "__proto__",
  "prototype",
  "constructor",
  "toString",
  "valueOf",
];

const AUTH_PATTERN = /\b(?:Basic|Bearer)\s+[A-Za-z0-9+/=._-]{4,}/gi;
const SECRET_PATTERN =
  /\b(?:api[_-]?token|token|secret|password|authorization)\b\s*[:=]\s*"?[^"\s,&}]+/gi;

const toBase64 = (input: string): string =>
  btoa(String.fromCharCode(...new TextEncoder().encode(input)));

/** Strip credentials from any text that may reach a log or an error message. */
export function redactSecrets(text: string): string {
  return text.replace(AUTH_PATTERN, "[REDACTED]").replace(SECRET_PATTERN, "[REDACTED]");
}

/** Refuse header values that could smuggle a second header or a body. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Refuse header names that are not plain RFC 7230 tokens. */
export function sanitizeHeaderName(name: string): string {
  if (!/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Refuse traversal, encoded traversal, separators, schemes and control characters. */
export function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (!raw) {
    throw new Error("Empty path parameter");
  }
  if (raw.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error("Path parameter too long");
  }
  if (/[\u0000-\u001f\u007f]/.test(raw)) {
    throw new Error("Control character in path parameter");
  }
  if (/\.\.|[\/\\]|%2e|%2f|%5c|%00|^[a-z][a-z0-9+.-]*:/i.test(raw) || raw.startsWith("//")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/** Refuse keys that could pollute an object's prototype. */
export function assertSafeKey(key: string): void {
  if (DANGEROUS_KEYS.includes(key)) {
    throw new Error(`Unsafe object key: ${key}`);
  }
}

/**
 * Walk a JSON-like value and refuse prototype-polluting keys, cycles, excessive
 * depth and excessive node counts (denial-of-service guard).
 */
export function assertSafeJson(value: unknown, depth = 0, budget = { nodes: 0 }): void {
  if (depth > MAX_JSON_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (++budget.nodes > MAX_JSON_NODES) {
    throw new Error("Payload too large");
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertSafeJson(item, depth + 1, budget);
    }
    return;
  }
  const proto = Object.getPrototypeOf(value) as unknown;
  if (proto !== Object.prototype && proto !== null) {
    throw new Error("Payload must contain plain objects only");
  }
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    assertSafeKey(key);
    assertSafeJson(child, depth + 1, budget);
  }
}

/** Public guard for caller-supplied JSON payloads. */
export function assertSafePayload(value: unknown): void {
  assertSafeJson(value);
}

/** Build an HTTP Basic `Authorization` header value from a token pair. */
export function basicAuthHeader(apiTokenId: string, apiTokenSecret: string): string {
  if (apiTokenId.length === 0 || apiTokenSecret.length === 0) {
    throw new Error("apiTokenId and apiTokenSecret must be non-empty");
  }
  if (/[\r\n\u0000]/.test(apiTokenId) || /[\r\n\u0000]/.test(apiTokenSecret)) {
    throw new Error("Invalid CRLF sequence in credentials");
  }
  return `Basic ${toBase64(`${apiTokenId}:${apiTokenSecret}`)}`;
}

/** True when the caller's own signal has been aborted (never retryable). */
export function callerAborted(signal: AbortSignal | undefined): boolean {
  return signal !== undefined && signal.aborted;
}
