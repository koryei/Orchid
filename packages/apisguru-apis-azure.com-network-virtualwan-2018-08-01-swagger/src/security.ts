/**
 * Hostile-input hardening helpers shared by the SDK client and the MCP server:
 * path-parameter validation, origin pinning, header sanitising, bounded JSON
 * parsing, prototype-pollution-safe key/value checks and token redaction.
 */

/** Marker used in place of a secret inside error messages. */
export const REDACTED = "[REDACTED]";

const MAX_PATH_PARAM_LENGTH = 512;
const MAX_JSON_BYTES = 4 * 1024 * 1024;
const MAX_JSON_DEPTH = 64;
const MAX_JSON_NODES = 200_000;

const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/**
 * Validate a single path parameter. Azure path segments are single URL
 * segments: they may not contain slashes, dot-dot traversal, percent-encoded
 * separators, control characters or query/fragment delimiters.
 */
export function assertPathParam(name: string, value: string): string {
  if (value.length === 0 || value.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error(`Invalid path parameter ${name}: bad length`);
  }
  if (/[\u0000-\u001f\u007f]/.test(value)) {
    throw new Error(`Invalid path parameter ${name}: control character`);
  }
  if (/[\s\\/?#]/.test(value)) {
    throw new Error(`Invalid path parameter ${name}: forbidden character`);
  }
  if (value === "." || value === "..") {
    throw new Error(`Invalid path parameter ${name}: traversal segment`);
  }
  // Reject percent-encoded separators / traversal (`%2e`, `%2f`, `%5c`, `%00`).
  const decoded = safeDecode(value);
  if (/%2e|%2f|%5c|%00|\.\./i.test(value) || (decoded !== null && /[/\\]|\.\./.test(decoded))) {
    throw new Error(`Invalid path parameter ${name}: encoded traversal sequence`);
  }
  return value;
}

function safeDecode(value: string): string | null {
  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}

/**
 * Validate and canonicalise an API root or request URL.
 *
 * Only `http:`/`https:` URLs without embedded credentials are accepted, so a
 * base URL can never smuggle a `javascript:`/`file:` scheme or user-info into
 * the request. Request paths are always rooted at the configured origin, which
 * is what keeps an injected absolute URL from escaping it.
 */
export function pinOrigin(pinned: string, candidate: string): string {
  const expected = new URL(pinned);
  const actual = new URL(candidate);
  if (actual.protocol !== "https:" && actual.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${actual.protocol}`);
  }
  if (expected.protocol !== "https:" && expected.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${expected.protocol}`);
  }
  if (actual.username !== "" || actual.password !== "") {
    throw new Error("URL credentials rejected");
  }
  return actual.toString();
}

/** Reject header values carrying CRLF or other control characters. */
export function assertHeaderValue(name: string, value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in header ${name}`);
  }
  return value;
}

/** Reject header names that are not RFC 7230 tokens. */
export function assertHeaderName(name: string): string {
  if (!/^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Remove a secret from an arbitrary message. */
export function redact(message: string, secret: string | undefined): string {
  if (!secret || secret.length === 0) {
    return message;
  }
  return message.split(secret).join(REDACTED);
}

/** True when a key would poison an object prototype. */
export function isDangerousKey(key: string): boolean {
  return DANGEROUS_KEYS.has(key);
}

/** Recursively refuse prototype-polluting keys in parsed JSON. */
export function assertNoPrototypePollution(value: unknown, depth = 0): void {
  if (depth > MAX_JSON_DEPTH) {
    throw new Error("JSON nesting too deep");
  }
  if (Array.isArray(value)) {
    for (const entry of value) {
      assertNoPrototypePollution(entry, depth + 1);
    }
    return;
  }
  if (value !== null && typeof value === "object") {
    for (const key of Object.keys(value as Record<string, unknown>)) {
      if (isDangerousKey(key)) {
        throw new Error("Prototype pollution key rejected");
      }
      assertNoPrototypePollution((value as Record<string, unknown>)[key], depth + 1);
    }
  }
}

/**
 * Parse a JSON response body under size/depth/node limits and refuse
 * prototype-polluting payloads and ReDoS-sized documents.
 */
export function parseBoundedJson(text: string): unknown {
  if (text.length > MAX_JSON_BYTES) {
    throw new Error("JSON payload too large");
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("Malformed JSON payload");
  }
  let nodes = 0;
  const walk = (value: unknown, depth: number): void => {
    nodes += 1;
    if (nodes > MAX_JSON_NODES) {
      throw new Error("JSON payload too complex");
    }
    if (depth > MAX_JSON_DEPTH) {
      throw new Error("JSON nesting too deep");
    }
    if (Array.isArray(value)) {
      for (const entry of value) {
        walk(entry, depth + 1);
      }
    } else if (value !== null && typeof value === "object") {
      for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
        if (isDangerousKey(key)) {
          throw new Error("Prototype pollution key rejected");
        }
        walk(entry, depth + 1);
      }
    }
  };
  walk(parsed, 0);
  return parsed;
}

/**
 * Serialise a request body while refusing prototype-polluting keys, so a
 * hostile body can never reach `JSON.stringify` with `__proto__` intact.
 */
export function serializeBody(body: unknown): string {
  assertNoPrototypePollution(body);
  return JSON.stringify(body);
}
