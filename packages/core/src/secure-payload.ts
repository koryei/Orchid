/**
 * Reusable request-hardening primitives shared by generated SDK clients.
 *
 * Everything here operates on untrusted input: path parameters, query strings,
 * header names and values, and JSON payloads. Each helper either returns a
 * safe value or throws, so a caller never has to re-check the result.
 */
import type { JsonObject, QueryValue } from "./billing-conductor-types";

/** Deepest object nesting accepted in a request body. */
export const MAX_PAYLOAD_DEPTH = 32;
/** Largest serialized request body accepted, in characters. */
export const MAX_PAYLOAD_BYTES = 1_048_576;
/** Keys that would rewrite an object prototype when assigned. */
export const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
/** Control characters that are never valid in a header, path or payload. */
export const CONTROL_CHARS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/;
/** Carriage return / line feed pair smuggled into a value. */
export const CRLF = /[\r\n]/;
/** RFC 7230 token characters allowed in a header name. */
export const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;
/** Already percent-encoded traversal sequences. */
export const PRE_ENCODED_TRAVERSAL = /%2e|%2f|%5c/i;

/** Encodes one path segment, rejecting CRLF and traversal attempts. */
export function encodeSegment(value: string): string {
  if (CRLF.test(value)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  if (value.length === 0) {
    throw new Error("Path parameter must be a non-empty string");
  }
  if (value.includes("..") || PRE_ENCODED_TRAVERSAL.test(value) || value.includes("\\")) {
    throw new Error("Refusing path traversal sequence in path parameter");
  }
  return encodeURIComponent(value);
}

/** Substitutes `{name}` placeholders in a path template. */
export function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeSegment(value);
  });
}

function assertSafeQueryPart(key: string, value: string): void {
  if (FORBIDDEN_KEYS.has(key)) {
    throw new Error(`Refusing forbidden query key: ${key}`);
  }
  if (CONTROL_CHARS.test(value) || CRLF.test(value)) {
    throw new Error("Invalid control character in query parameter");
  }
}

/** Appends query parameters to `path`, preserving any fragment. */
export function appendQueryParams(path: string, params: Record<string, QueryValue>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        assertSafeQueryPart(key, item);
        search.append(key, item);
      }
    } else {
      const text = String(value);
      assertSafeQueryPart(key, text);
      search.append(key, text);
    }
  }
  const qs = search.toString();
  if (qs.length === 0) {
    return path;
  }
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  return `${head}${head.includes("?") ? "&" : "?"}${qs}${tail}`;
}

/** Strips credentials and secret tokens from a message before it is surfaced. */
export function redactSecrets(input: string): string {
  return input
    .replace(/\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]+/gi, "$1 [redacted]")
    .replace(/\b[A-Za-z0-9+/]{20,}={0,2}\b/g, "[redacted]")
    .replace(
      /([?&](?:X-Amz-Signature|X-Amz-Credential|X-Amz-Security-Token|token|api[_-]?key)=)[^&\s]*/gi,
      "$1[redacted]"
    );
}

/** Validates a header name and value, refusing CRLF injection. */
export function sanitizeHeader(name: string, value: string): { name: string; value: string } {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in header ${name}`);
  }
  return { name, value };
}

/** Recursively copies a JSON value, rejecting prototype keys, cycles and deep nesting. */
export function sanitizeJsonValue(value: unknown, depth = 0, seen = new WeakSet<object>()): unknown {
  if (depth > MAX_PAYLOAD_DEPTH) {
    throw new Error("Payload exceeds maximum nesting depth");
  }
  if (typeof value === "string") {
    if (CONTROL_CHARS.test(value)) {
      throw new Error("Invalid control character in payload");
    }
    return value;
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new Error("Non finite number in payload");
    }
    return value;
  }
  if (typeof value === "bigint" || typeof value === "function" || typeof value === "symbol") {
    throw new Error(`Unsupported payload value of type ${typeof value}`);
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (seen.has(value)) {
    throw new Error("Cyclic payload is not allowed");
  }
  seen.add(value);
  if (Array.isArray(value)) {
    const items = value.map((entry) => sanitizeJsonValue(entry, depth + 1, seen));
    seen.delete(value);
    return items;
  }
  const out: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (FORBIDDEN_KEYS.has(key)) {
      throw new Error(`Refusing forbidden payload key: ${key}`);
    }
    if (CONTROL_CHARS.test(key)) {
      throw new Error("Invalid control character in payload key");
    }
    out[key] = sanitizeJsonValue(entry, depth + 1, seen);
  }
  seen.delete(value);
  return out;
}

/** Sanitizes a request body and enforces the maximum serialized size. */
export function sanitizePayload(body: JsonObject): JsonObject {
  const clean = sanitizeJsonValue(body) as Record<string, unknown>;
  if (JSON.stringify(clean).length > MAX_PAYLOAD_BYTES) {
    throw new Error("Payload exceeds maximum size");
  }
  return clean as JsonObject;
}
