/**
 * Hardening primitives for the Azure Recovery Services Backup SDK.
 *
 * Every helper is a pure function that either returns the accepted input or
 * throws. They are applied at the transport boundary (path segments, query
 * parameters, headers, JSON payloads and diagnostics) so hostile input can
 * never reach `fetch` or an error message.
 */

/** Header names accepted by the HTTP token grammar (RFC 7230). */
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

/** Control characters that enable header/CRLF injection (tab excluded). */
const HEADER_CONTROL = /[\u0000-\u0008\u000a-\u001f\u007f]/;

/** Keys that could poison an object prototype when merged or assigned. */
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Maximum accepted nesting depth for request payloads. */
export const MAX_DEPTH = 32;

/** Maximum accepted length of a single path segment or query value. */
export const MAX_VALUE_LENGTH = 4096;

/** Number of decoding rounds applied when inspecting a path segment. */
const DECODE_ROUNDS = 3;

/**
 * Reject header names outside the HTTP token grammar.
 *
 * The name is never echoed back: a rejected name may itself carry CRLF.
 */
export function safeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Reject CRLF, NUL and other control characters in a header value. */
export function safeHeaderValue(value: string): string {
  if (HEADER_CONTROL.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Reject keys that would poison `Object.prototype`. */
export function safeKey(key: string): string {
  if (FORBIDDEN_KEYS.has(key)) {
    throw new Error(`Forbidden key: ${key}`);
  }
  return key;
}

/** Reject oversized path segments or query values. */
export function bounded(key: string, value: string): string {
  if (value.length > MAX_VALUE_LENGTH) {
    throw new Error(`Parameter too long: ${key}`);
  }
  return value;
}

/**
 * Reject traversal (`..`, `%2e%2e`, double-encoded variants), path separators
 * (`/`, `\`, `%2f`, `%5c`) and NUL bytes in a single path segment.
 */
export function safeSegment(key: string, value: string): string {
  bounded(key, value);
  let decoded = value;
  for (let round = 0; round < DECODE_ROUNDS; round += 1) {
    let next: string;
    try {
      next = decodeURIComponent(decoded);
    } catch {
      break;
    }
    if (next === decoded) {
      break;
    }
    decoded = next;
  }
  if (decoded === "." || decoded === ".." || /(^|[\\/])\.\.([\\/]|$)/.test(decoded) || decoded.includes("\u0000")) {
    throw new Error("Path traversal segment rejected");
  }
  if (/[\\/]/.test(decoded)) {
    throw new Error(`Path separator rejected in path parameter: ${key}`);
  }
  return value;
}

/** Reject prototype-poisoning keys and excessive nesting in a JSON payload. */
export function safePayload(value: unknown, depth = 0): void {
  if (depth > MAX_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (Array.isArray(value)) {
    for (const entry of value) {
      safePayload(entry, depth + 1);
    }
    return;
  }
  if (value !== null && typeof value === "object") {
    for (const [key, entry] of Object.entries(value)) {
      safeKey(key);
      safePayload(entry, depth + 1);
    }
  }
}

/**
 * Validate an untrusted inbound value (MCP tool input) before schema parsing:
 * bounded depth, bounded string length, no prototype-poisoning keys.
 */
export function safeInput(value: unknown, depth = 0): void {
  if (depth > MAX_DEPTH) {
    throw new Error("Input nesting too deep");
  }
  if (typeof value === "string") {
    bounded("input", value);
    return;
  }
  if (Array.isArray(value)) {
    for (const entry of value) {
      safeInput(entry, depth + 1);
    }
    return;
  }
  if (value !== null && typeof value === "object") {
    for (const [key, entry] of Object.entries(value)) {
      safeKey(key);
      safeInput(entry, depth + 1);
    }
  }
}

/** Strip a bearer secret from a diagnostic message. */
export function redact(message: string, secret?: string): string {
  let out = message;
  if (secret !== undefined && secret.length >= 4) {
    out = out.split(secret).join("[redacted]");
  }
  return out.replace(/(Bearer\s+)[^\s"',;]+/gi, "$1[redacted]");
}

/** Wrap an arbitrary failure into an error whose message carries no secret. */
export function safeError(error: unknown, secret?: string): Error {
  const base = error instanceof Error ? error : new Error("Request failed");
  const wrapped = new Error(redact(base.message, secret));
  wrapped.name = base.name;
  return wrapped;
}
