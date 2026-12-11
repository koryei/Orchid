/**
 * Hardening helpers shared by the SDK transport and the MCP server.
 *
 * They neutralise the hostile input classes that matter for a generated HTTP
 * client: origin overrides, path traversal, prototype pollution, header
 * injection, unbounded payloads and secret leakage in error messages.
 */

/** Keys that can mutate an object prototype when assigned blindly. */
export const DANGEROUS_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Maximum nesting depth accepted for a request payload. */
export const MAX_DEPTH = 12;

/** Maximum number of nodes accepted for a request payload. */
export const MAX_NODES = 5000;

/** Maximum length accepted for a single string query or form value. */
export const MAX_STRING = 4096;

/** True for object literals created by `{}` or `Object.create(null)`. */
export function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== "object") {
    return false;
  }
  const proto: unknown = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/**
 * Recursively copies a JSON payload while dropping prototype-mutating keys and
 * refusing payloads that are too deep or too large (denial-of-service guard).
 */
export function sanitizeJson(value: unknown, depth = 0, state: { nodes: number } = { nodes: 0 }): unknown {
  if (depth > MAX_DEPTH) {
    throw new Error("Payload nesting exceeds the maximum allowed depth");
  }
  state.nodes += 1;
  if (state.nodes > MAX_NODES) {
    throw new Error("Payload exceeds the maximum allowed size");
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeJson(item, depth + 1, state));
  }
  if (isPlainObject(value)) {
    const out: Record<string, unknown> = Object.create(null);
    for (const [key, item] of Object.entries(value)) {
      if (DANGEROUS_KEYS.has(key)) {
        continue;
      }
      out[key] = sanitizeJson(item, depth + 1, state);
    }
    return out;
  }
  return value;
}

/** Maximum nesting depth actually present in a value. */
export function depthOf(value: unknown, depth = 0): number {
  if (depth > MAX_DEPTH) {
    return depth;
  }
  if (Array.isArray(value)) {
    return value.reduce<number>((max, item) => Math.max(max, depthOf(item, depth + 1)), depth);
  }
  if (isPlainObject(value)) {
    return Object.entries(value).reduce<number>(
      (max, [, item]) => Math.max(max, depthOf(item, depth + 1)),
      depth
    );
  }
  return depth;
}

/** Removes control characters so a value can never break out of a URL or header. */
export function sanitizeScalar(value: string): string {
  return value.replace(/[\u0000-\u001f\u007f]/g, "");
}

/** Masks bearer tokens and common secret query parameters inside a message. */
export function redactSecrets(text: string): string {
  return text
    .replace(/(Bearer\s+)[^\s,;"']+/gi, "$1[redacted]")
    .replace(/([?&](?:token|accessToken|apiKey|password|secret|authorization)=)[^&\s]*/gi, "$1[redacted]")
    .replace(/\b((?:token|accessToken|apiKey|password|secret)=)[^&;\s]*/gi, "$1[redacted]");
}

const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

/** Rejects header names carrying separators, CR or LF. */
export function assertHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Refusing to send an invalid header name");
  }
  return name;
}

/** Rejects header values carrying CR or LF (header injection). */
export function assertHeaderValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}
