/**
 * Hardening helpers shared by the SDK transport and the MCP server.
 *
 * Every helper is pure and side-effect free: it either returns a neutralised
 * value or throws a descriptive error that never contains the offending input
 * (so credentials can never leak through logs or error messages).
 */

/** Maximum length accepted for a single path, query or header value. */
export const MAX_PARAM_LENGTH = 512;

/** Maximum serialized JSON payload accepted by the transport. */
export const MAX_PAYLOAD_BYTES = 1_048_576;

/** Maximum object nesting accepted in a JSON payload. */
export const MAX_PAYLOAD_DEPTH = 16;

/** Maximum number of entries accepted in a single array or object. */
export const MAX_COLLECTION_SIZE = 1024;

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const TRAVERSAL_RAW = /(^|[\\/])\.\.([\\/]|$)/;
const TRAVERSAL_ENCODED = /%2e|%2f|%5c|%252e|%c0%ae|%e0%80%ae/i;

/** Header names must be RFC 7230 tokens. */
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

/** Keys that must never be honoured when they come from untrusted input. */
export const FORBIDDEN_KEYS: ReadonlySet<string> = new Set([
  "__proto__",
  "constructor",
  "prototype",
]);

/**
 * Validate a path parameter before it is percent-encoded.
 *
 * Rejects traversal payloads (`..`, `%2e%2e`, encoded slashes/backslashes),
 * control characters and oversized values. A single `/` stays legal because it
 * is percent-encoded afterwards and therefore cannot change the URL structure.
 */
export function assertPathSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (value.length > MAX_PARAM_LENGTH) {
    throw new Error(`Path parameter too long: ${label}`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Control character in path parameter: ${label}`);
  }
  if (TRAVERSAL_RAW.test(value) || TRAVERSAL_ENCODED.test(value)) {
    throw new Error(`Path traversal sequence rejected in path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

/** Validate a query-string value (no CRLF, no control characters, bounded). */
export function assertQueryValue(value: string, label: string): string {
  if (value.length > MAX_PARAM_LENGTH) {
    throw new Error(`Query parameter too long: ${label}`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Control character in query parameter: ${label}`);
  }
  return value;
}

/** Validate a header name. */
export function assertHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Validate a header value: no CRLF / header injection, bounded length. */
export function assertHeaderValue(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (value.length > MAX_PARAM_LENGTH) {
    throw new Error("Header value too long");
  }
  return value;
}

/**
 * Validate the configured base URL: only `http:`/`https:`, no embedded
 * credentials, no query or fragment (which could be used to smuggle an
 * origin override).
 */
export function assertBaseUrl(baseUrl: string): string {
  let parsed: URL;
  try {
    parsed = new URL(baseUrl);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${parsed.protocol}`);
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new Error("Base URL must not contain credentials");
  }
  if (parsed.search !== "" || parsed.hash !== "") {
    throw new Error("Base URL must not contain a query or fragment");
  }
  return baseUrl;
}

interface Frame {
  readonly value: unknown;
  readonly depth: number;
}

/**
 * Walk an untrusted value iteratively (no recursion, so a hostile payload can
 * never blow the stack) and reject:
 *
 * - prototype-polluting keys (`__proto__`, `constructor`, `prototype`),
 * - excessive nesting (denial of service),
 * - oversized strings and collections,
 * - cyclic references.
 */
export function assertSafeInput(payload: unknown): unknown {
  const stack: Frame[] = [{ value: payload, depth: 0 }];
  const seen = new Set<object>();
  let entries = 0;

  while (stack.length > 0) {
    const frame = stack.pop();
    if (frame === undefined) {
      break;
    }
    const value = frame.value;
    if (typeof value === "string") {
      if (value.length > MAX_PARAM_LENGTH) {
        throw new Error("String value too long");
      }
      continue;
    }
    if (value === null || typeof value !== "object") {
      continue;
    }
    if (frame.depth > MAX_PAYLOAD_DEPTH) {
      throw new Error("Payload nesting too deep");
    }
    if (seen.has(value)) {
      throw new Error("Cyclic payload rejected");
    }
    seen.add(value);
    entries += 1;
    if (entries > MAX_COLLECTION_SIZE * MAX_COLLECTION_SIZE) {
      throw new Error("Payload too large");
    }
    const keys = Object.keys(value);
    if (keys.length > MAX_COLLECTION_SIZE) {
      throw new Error("Collection too large");
    }
    for (const key of keys) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error("Prototype pollution key rejected");
      }
      if (key.length > MAX_PARAM_LENGTH) {
        throw new Error("Object key too long");
      }
      stack.push({ value: (value as Record<string, unknown>)[key], depth: frame.depth + 1 });
    }
  }

  const size = JSON.stringify(payload)?.length ?? 0;
  if (size > MAX_PAYLOAD_BYTES) {
    throw new Error("Payload too large");
  }
  return payload;
}

/** Validate an outgoing JSON payload (backwards-compatible name). */
export function assertJsonPayload(payload: unknown): unknown {
  return assertSafeInput(payload);
}

/** Redact anything that looks like a bearer credential from a message. */
export function redactSecret(message: string, secret?: string): string {
  let out = message.replace(/Bearer\s+[^\s,;]+/gi, "Bearer [redacted]");
  if (secret !== undefined && secret.length > 0) {
    out = out.split(secret).join("[redacted]");
  }
  return out;
}
