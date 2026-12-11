/**
 * Defence-in-depth helpers shared by the SDK client, the MCP server and the
 * red-team regression suite.
 *
 * They neutralise the six hostile vectors tracked by this package:
 * origin override, path traversal, prototype pollution, CRLF/header
 * injection, oversized or deeply nested payloads and secret leakage in
 * error messages.
 */

/** Maximum object/array nesting accepted in a JSON payload. */
const MAX_DEPTH = 8;
/** Maximum number of values accepted in a JSON payload. */
const MAX_NODES = 5000;
/** Maximum length accepted for a single JSON string. */
const MAX_STRING = 65536;
/** Maximum length accepted for one path parameter. */
const MAX_SEGMENT = 1024;
/** Maximum length accepted for one header value. */
const MAX_HEADER = 8192;

/** Keys that can never be copied onto a parsed payload. */
const FORBIDDEN_KEYS = new Set(["__proto__", "prototype", "constructor"]);
/** Control characters that could split a request line or a header. */
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/**
 * Validate one OpenAPI path parameter and percent-encode it.
 *
 * The value is always encoded as a single path segment, so `/`, `\`, `%2e%2e`
 * and encoded slashes cannot escape the segment they belong to. Dot segments
 * are rejected outright because the URL parser normalises them even when they
 * are percent-encoded.
 */
export function sanitizePathSegment(key: string, raw: unknown): string {
  const value = String(raw);
  if (value.length > MAX_SEGMENT) {
    throw new Error(`Path parameter too long: ${key}`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Invalid characters in path parameter: ${key}`);
  }
  if (value === "." || value === "..") {
    throw new Error(`Invalid path parameter: ${key}`);
  }
  return encodeURIComponent(value);
}

/** Reject CRLF, NUL and oversized header values (names and values alike). */
export function sanitizeHeaderValue(value: string): string {
  if (value.length > MAX_HEADER) {
    throw new Error("Header value too long");
  }
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Deep-copy a JSON value while dropping prototype-poisoning keys and
 * enforcing structural limits (depth, node count, string length).
 *
 * Throws when the payload is too large or too deeply nested, which bounds the
 * work an attacker can force on the parser.
 */
export function sanitizeJson(value: unknown): unknown {
  let nodes = 0;

  const walk = (current: unknown, depth: number): unknown => {
    nodes += 1;
    if (nodes > MAX_NODES) {
      throw new Error("Payload has too many values");
    }
    if (depth > MAX_DEPTH) {
      throw new Error("Payload nesting is too deep");
    }
    if (typeof current === "string") {
      if (current.length > MAX_STRING) {
        throw new Error("Payload string is too long");
      }
      return current;
    }
    if (current === null || typeof current === "number" || typeof current === "boolean") {
      return current;
    }
    if (Array.isArray(current)) {
      const items: unknown[] = [];
      for (const item of current) {
        items.push(walk(item, depth + 1));
      }
      return items;
    }
    if (typeof current === "object") {
      const source = current as Record<string, unknown>;
      const copy: Record<string, unknown> = {};
      for (const key of Object.keys(source)) {
        if (FORBIDDEN_KEYS.has(key)) {
          continue;
        }
        Object.defineProperty(copy, key, {
          value: walk(source[key], depth + 1),
          enumerable: true,
          writable: true,
          configurable: true,
        });
      }
      return copy;
    }
    return undefined;
  };

  return walk(value, 0);
}

/** `true` when {@link sanitizeJson} accepts the value without throwing. */
export function isSafePayload(value: unknown): boolean {
  try {
    sanitizeJson(value);
    return true;
  } catch {
    return false;
  }
}

/**
 * Replace every occurrence of a secret in a message with `[REDACTED]`.
 * Short values are ignored so that ordinary words are not mangled.
 */
export function redactSecrets(message: string, secrets: readonly (string | undefined)[]): string {
  let out = message;
  for (const secret of secrets) {
    if (secret !== undefined && secret.length >= 4) {
      out = out.split(secret).join("[REDACTED]");
    }
  }
  return out;
}
