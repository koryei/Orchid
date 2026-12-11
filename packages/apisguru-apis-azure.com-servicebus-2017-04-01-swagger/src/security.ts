/**
 * Dependency-free hardening helpers used by the guarded Service Bus client.
 *
 * Every helper either returns a neutralised value or throws a descriptive
 * error that never contains the offending secret material.
 */
import type { FetchLike } from "./client";

/** Resource limits applied to untrusted JSON payloads. */
export interface PayloadLimits {
  readonly maxBytes?: number;
  readonly maxDepth?: number;
  readonly maxKeys?: number;
  readonly maxItems?: number;
  readonly maxString?: number;
}

/** Default limits: shallow, small and bounded payloads only. */
export const DEFAULT_LIMITS: Required<PayloadLimits> = {
  maxBytes: 65_536,
  maxDepth: 8,
  maxKeys: 128,
  maxItems: 128,
  maxString: 4_096,
};

const CRLF = /[\r\n]/;
const CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/;
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;
const PRE_ENCODED = /%(?:2e|2f|5c|00|25)/i;
const UNSAFE_PATH = /[\\\u0000]/;
const FORBIDDEN_KEYS: readonly string[] = ["__proto__", "constructor", "prototype"];
const BEARER = /Bearer\s+[A-Za-z0-9._~+/=-]+/gi;
const SAS = /(SharedAccessKey|SharedAccessSignature|sig|key)=[^;&\s"']+/gi;

/** Reject CRLF and control characters inside an HTTP header value. */
export function sanitizeHeaderValue(value: string): string {
  if (CRLF.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (CONTROL.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

/** Reject header names outside the RFC 7230 token grammar. */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Reject prototype-pollution key names used in headers, queries or JSON. */
export function assertSafeKeyName(key: string): string {
  if (FORBIDDEN_KEYS.includes(key)) {
    throw new Error(`Rejected unsafe object key: ${key}`);
  }
  return key;
}

/** Reject control characters inside a query-string value. */
export function sanitizeQueryValue(value: string): string {
  if (value.includes("\u0000")) {
    throw new Error("Invalid NUL byte in query parameter");
  }
  if (CONTROL.test(value) || CRLF.test(value)) {
    throw new Error("Invalid control character in query parameter");
  }
  return value;
}

/**
 * Percent-encode a path parameter after rejecting NUL bytes, backslashes and
 * already-encoded traversal sequences (`%2e`, `%2f`, `%5c`, `%00`, `%25`).
 */
export function encodePathParam(name: string, value: string): string {
  if (value.includes("\u0000")) {
    throw new Error(`Invalid NUL byte in path parameter: ${name}`);
  }
  if (value.includes("\\")) {
    throw new Error(`Invalid backslash in path parameter: ${name}`);
  }
  if (PRE_ENCODED.test(value)) {
    throw new Error(`Invalid pre-encoded sequence in path parameter: ${name}`);
  }
  return encodeURIComponent(value);
}

/**
 * Reject path values that can escape the request origin (backslashes are
 * treated as separators by the WHATWG URL parser) and collapse leading
 * duplicate slashes so a path can never look like an authority component.
 */
export function assertSafePath(path: string): string {
  if (UNSAFE_PATH.test(path) || CRLF.test(path)) {
    throw new Error("Invalid character in request path");
  }
  const trimmed = path.replace(/^\/+/, "/");
  return trimmed.length === 0 ? "/" : trimmed;
}

/** Read an own property only, so inherited prototype values are ignored. */
export function ownValue(source: object, key: string): unknown {
  return Object.prototype.hasOwnProperty.call(source, key)
    ? (source as Record<string, unknown>)[key]
    : undefined;
}

/**
 * Walk an untrusted JSON value and reject prototype-pollution keys, excessive
 * nesting, oversized strings, arrays and objects.
 */
export function assertSafeKeys(value: unknown, depth = 0, limits: PayloadLimits = {}): void {
  const bounds: Required<PayloadLimits> = { ...DEFAULT_LIMITS, ...limits };
  if (depth > bounds.maxDepth) {
    throw new Error("Payload nesting exceeds the supported depth");
  }
  if (typeof value === "string") {
    if (value.length > bounds.maxString) {
      throw new Error("Payload string exceeds the supported size");
    }
    return;
  }
  if (Array.isArray(value)) {
    if (value.length > bounds.maxItems) {
      throw new Error("Payload array exceeds the supported size");
    }
    for (const item of value) {
      assertSafeKeys(item, depth + 1, bounds);
    }
    return;
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  const keys = Object.keys(value);
  if (keys.length > bounds.maxKeys) {
    throw new Error("Payload object exceeds the supported size");
  }
  for (const key of keys) {
    assertSafeKeyName(key);
    assertSafeKeys((value as Record<string, unknown>)[key], depth + 1, bounds);
  }
}

/** Validate a serialized JSON payload (or raw text) against the limits. */
export function validatePayload(text: string, limits: PayloadLimits = {}): void {
  const bounds: Required<PayloadLimits> = { ...DEFAULT_LIMITS, ...limits };
  if (text.length > bounds.maxBytes) {
    throw new Error("Payload exceeds the supported size");
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return;
  }
  assertSafeKeys(parsed, 0, bounds);
}

/** Wrap an error, redacting bearer tokens and SAS keys from its message. */
export function sanitizeError(error: unknown, secrets: readonly (string | undefined)[] = []): Error {
  const message = error instanceof Error ? error.message : String(error);
  const safe = new Error(redact(message, secrets));
  if (error instanceof Error && error.name.length > 0) {
    safe.name = error.name;
  }
  return safe;
}

/** Remove bearer tokens, SAS keys and known secrets from free-form text. */
export function redact(text: string, secrets: readonly (string | undefined)[] = []): string {
  let out = text.replace(BEARER, "Bearer [redacted]").replace(SAS, "$1=[redacted]");
  for (const secret of secrets) {
    if (secret !== undefined && secret.length >= 4) {
      out = out.split(secret).join("[redacted]");
    }
  }
  return out;
}

/**
 * Wrap a fetch implementation so every outgoing request is checked for header
 * injection, prototype-pollution keys and oversized payloads, and every
 * failure is redacted before it reaches the caller.
 */
export function guardedFetch(inner: FetchLike, limits: PayloadLimits = {}): FetchLike {
  return async (input, init) => {
    const headers = new Headers(init?.headers);
    headers.forEach((value, name) => {
      sanitizeHeaderName(name);
      sanitizeHeaderValue(value);
    });
    if (typeof init?.body === "string") {
      validatePayload(init.body, limits);
    }
    try {
      return await inner(input, init);
    } catch (error) {
      throw sanitizeError(error);
    }
  };
}
