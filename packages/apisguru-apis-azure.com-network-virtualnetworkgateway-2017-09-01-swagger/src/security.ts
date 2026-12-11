/**
 * Hostile-input hardening shared by the SDK client and the MCP server.
 *
 * Every helper either returns a sanitised value or throws an `Error` whose
 * message describes the class of attack that was refused. Messages never echo
 * caller-supplied secrets (tokens, keys, header values) back to the caller.
 */

/** Maximum nesting depth accepted from untrusted JSON. */
export const MAX_JSON_DEPTH = 24;

/** Maximum number of nodes accepted from untrusted JSON. */
export const MAX_JSON_NODES = 20_000;

/** Maximum accepted length of a single string input field. */
export const MAX_STRING_LENGTH = 1_024;

/** Maximum accepted length of a header value. */
export const MAX_HEADER_LENGTH = 4_096;

const DANGEROUS_KEYS = new Set(["__proto__", "prototype", "constructor"]);

const HOST_LIKE = /^[a-z][a-z0-9+.-]*:|^\/\/|@/i;

const ENCODED_TRAVERSAL = /%2e|%2f|%5c|%252e|%00/i;

const TRAVERSAL = /\.\.|[/\\\u0000]/;

const CRLF = /[\r\n\u0000]/;

const CONTROL = /[\u0000-\u001f\u007f]/;

const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;

const BEARER = /\bBearer\s+([A-Za-z0-9._~+/-]{8,}=*)/gi;
const JWT = /\beyJ[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}/g;
const LONG_TOKEN = /\b[A-Za-z0-9+/_-]{24,}={0,2}\b/g;

/**
 * Redact anything that looks like a credential from free-form text.
 * Used before a message reaches an error result, a log line or a tool output.
 */
export function redactSecrets(text: string): string {
  return text
    .replace(BEARER, "Bearer [REDACTED]")
    .replace(JWT, "[REDACTED]")
    .replace(LONG_TOKEN, "[REDACTED]");
}

/** Validate and normalise a base URL so the origin can never be overridden. */
export function assertSafeBaseUrl(raw: string): URL {
  const base = new URL(raw);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  if (base.username || base.password) {
    throw new Error("Credentials are not allowed in the base URL");
  }
  return base;
}

/** Validate a caller-supplied API version or query token. */
export function assertSafeQueryValue(name: string, value: string): string {
  if (CRLF.test(value) || CONTROL.test(value)) {
    throw new Error(`Control characters are not allowed in query parameter "${name}"`);
  }
  if (value.length > MAX_STRING_LENGTH) {
    throw new Error(`Query parameter "${name}" exceeds ${MAX_STRING_LENGTH} characters`);
  }
  return value;
}

/** Validate one header name/value pair, refusing CRLF and header smuggling. */
export function assertSafeHeader(name: string, value: string): void {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  if (CRLF.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (value.length > MAX_HEADER_LENGTH) {
    throw new Error("Header value too long");
  }
}

/**
 * Validate one path parameter: no traversal, no encoded traversal, no
 * separators, no absolute/host-like values and no control characters.
 */
export function assertSafePathParam(name: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Empty path parameter: ${name}`);
  }
  if (value.length > MAX_STRING_LENGTH) {
    throw new Error(`Path parameter "${name}" exceeds ${MAX_STRING_LENGTH} characters`);
  }
  if (CRLF.test(value) || CONTROL.test(value)) {
    throw new Error(`Control characters are not allowed in path parameter "${name}"`);
  }
  if (ENCODED_TRAVERSAL.test(value)) {
    throw new Error(`Encoded traversal sequence in path parameter "${name}"`);
  }
  if (TRAVERSAL.test(value)) {
    throw new Error(`Unsafe path parameter: ${name}`);
  }
  if (HOST_LIKE.test(value)) {
    throw new Error(`Host-like value is not allowed in path parameter "${name}"`);
  }
  return value;
}

/** True when a key could be used to pollute a prototype. */
export function isDangerousKey(key: string): boolean {
  return DANGEROUS_KEYS.has(key);
}

/**
 * Deeply validate untrusted JSON: bounded depth and size, no prototype
 * pollution keys, no control characters in keys.
 */
export function assertSafeJson(value: unknown, label = "payload"): unknown {
  let nodes = 0;
  const walk = (current: unknown, depth: number): void => {
    nodes += 1;
    if (nodes > MAX_JSON_NODES) {
      throw new Error(`${label} exceeds ${MAX_JSON_NODES} nodes`);
    }
    if (depth > MAX_JSON_DEPTH) {
      throw new Error(`${label} nesting exceeds ${MAX_JSON_DEPTH} levels`);
    }
    if (current === null || typeof current !== "object") {
      return;
    }
    if (Array.isArray(current)) {
      for (const entry of current) {
        walk(entry, depth + 1);
      }
      return;
    }
    if (Object.getPrototypeOf(current) !== Object.prototype && Object.getPrototypeOf(current) !== null) {
      throw new Error(`${label} contains a non-plain object`);
    }
    for (const key of Object.keys(current)) {
      if (isDangerousKey(key)) {
        throw new Error(`Prototype pollution key rejected in ${label}`);
      }
      if (CONTROL.test(key)) {
        throw new Error(`Control character in ${label} key`);
      }
      walk((current as Record<string, unknown>)[key], depth + 1);
    }
  };
  walk(value, 0);
  return value;
}

/** Copy a record without ever reading inherited or dangerous keys. */
export function safeRecord(input: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
  for (const key of Object.keys(input)) {
    if (isDangerousKey(key)) {
      continue;
    }
    out[key] = input[key];
  }
  return out;
}

/** Strip control characters and bound the length of a display string. */
export function sanitizeDisplay(value: string, max = 200): string {
  const cleaned = value.replace(/[\u0000-\u001f\u007f]/g, " ");
  const redacted = redactSecrets(cleaned);
  return redacted.length > max ? `${redacted.slice(0, max)}` : redacted;
}
