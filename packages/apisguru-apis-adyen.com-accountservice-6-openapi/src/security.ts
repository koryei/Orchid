/**
 * Hostile-input hardening shared by the SDK client and the MCP tool layer.
 *
 * Every helper is pure, allocation-light and throws a plain `Error` whose
 * message never echoes credentials or the offending payload.
 */

/** Marker key used to detect a globally polluted prototype. */
const POLLUTED = "__orchidPolluted";

/** Header names whose values are treated as credentials. */
const SECRET_HEADER = /^(?:authorization|proxy-authorization|cookie|x-api-key|api-key|x-auth-token|x-adyen-api-key)$/i;

/** Bearer / Basic credential fragments that must never reach an error message. */
const SECRET_VALUE = /\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]+/gi;

/** Header assignment carrying a credential. */
const SECRET_HEADER_VALUE =
  /((?:authorization|proxy-authorization|x-api-key|api-key|cookie|set-cookie|x-auth-token)\s*[:=]\s*)\S+/gi;

/** Path traversal sequences, including encoded dots, slashes and null bytes. */
const TRAVERSAL = /(?:\.\.|%2e|%252e|%2f|%5c|%00)/i;

/** Characters allowed in a relative endpoint path. */
const SAFE_PATH = /^\/[A-Za-z0-9._~/-]*$/;

/**
 * Removes credentials from a message before it is surfaced to a caller.
 * `Bearer`/`Basic` fragments are masked first, then whole header assignments.
 */
export function redactSecrets(message: string): string {
  return message.replace(SECRET_VALUE, "$1 [redacted]").replace(SECRET_HEADER_VALUE, "$1[redacted]");
}

/** Returns true when a header name carries a credential. */
export function isSecretHeader(name: string): boolean {
  return SECRET_HEADER.test(name.trim());
}

/** Rejects header names or values that could smuggle a second request line. */
export function assertHeaderSafe(name: string, value: string): void {
  const nameBad = name.length === 0 || /[^!#$%&'*+.^_`|~0-9A-Za-z-]/.test(name);
  const valueBad = /[\r\n\0]/.test(value);
  if (nameBad || valueBad) {
    throw new Error(`Refusing to send an unsafe header (${isSecretHeader(name) ? "[redacted]" : name})`);
  }
}

/** Rejects a URL whose origin escaped the configured base origin (SSRF). */
export function assertSameOrigin(url: URL, origin: string): void {
  if (url.origin !== origin) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  if (url.username !== "" || url.password !== "") {
    throw new Error("Refusing to send a request with embedded credentials");
  }
}

/**
 * Rejects traversal, encoded separators, authority overrides and absolute
 * URLs smuggled in a relative path.
 */
export function assertPathSafe(path: string): void {
  if (!path.startsWith("/") || path.startsWith("//") || path.startsWith("/\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  if (TRAVERSAL.test(path)) {
    throw new Error("Refusing to send a request with a traversal sequence in its path");
  }
  if (!SAFE_PATH.test(path)) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
}

/** Deepest container nesting accepted from a JSON payload. */
export const MAX_DEPTH = 32;

/** Number of nodes accepted from a single JSON payload. */
export const MAX_NODES = 20_000;

/** Character length accepted from a single JSON string value or object key. */
export const MAX_STRING = 32_768;

function scan(value: unknown, depth: number, budget: { nodes: number }): void {
  budget.nodes -= 1;
  if (budget.nodes < 0) {
    throw new Error("Request payload rejected: too many nodes");
  }
  if (depth > MAX_DEPTH) {
    throw new Error("Request payload rejected: nesting too deep");
  }
  if (typeof value === "string") {
    if (value.length > MAX_STRING) {
      throw new Error("Request payload rejected: string too long");
    }
    return;
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      scan(item, depth + 1, budget);
    }
    return;
  }
  for (const [key, item] of Object.entries(value)) {
    if (key === "__proto__" || key === "constructor" || key === "prototype") {
      throw new Error("Request payload rejected: forbidden key");
    }
    if (key.length > MAX_STRING) {
      throw new Error("Request payload rejected: key too long");
    }
    scan(item, depth + 1, budget);
  }
}

/** Bounds a payload's depth, node count and string sizes (denial-of-service guard). */
export function assertPayloadBounded(value: unknown): void {
  scan(value, 0, { nodes: MAX_NODES });
}

/**
 * Detects prototype pollution: flags payload keys named `__proto__`,
 * `constructor` or `prototype`, and any inherited marker left by a prior
 * polluting assignment.
 */
export function assertNotPolluted(value: unknown): void {
  if (value === null || typeof value !== "object") {
    return;
  }
  const record = value as Record<string, unknown>;
  if ((Object.prototype as Record<string, unknown>)[POLLUTED] !== undefined) {
    throw new Error("Request payload rejected: global prototype is polluted");
  }
  if (Object.prototype.hasOwnProperty.call(record, "__proto__")) {
    throw new Error("Request payload rejected: forbidden key");
  }
  if (record.constructor !== Object && record.constructor !== undefined && record.constructor !== Array) {
    throw new Error("Request payload rejected: forbidden key");
  }
  assertPayloadBounded(value);
}

/** Sanitises a free-form payload before it is serialised onto the wire. */
export function sanitizePayload<T>(value: T): T {
  assertNotPolluted(value);
  return value;
}

/** Returns a detached copy of a parsed JSON value with no inherited keys. */
export function ownCopy(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => ownCopy(item));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      if (key === "__proto__") {
        continue;
      }
      out[key] = ownCopy(item);
    }
    return out;
  }
  return value;
}
