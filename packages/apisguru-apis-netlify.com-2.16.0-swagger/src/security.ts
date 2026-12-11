/**
 * Bounded input hardening shared by the Netlify SDK and its semantic MCP
 * server. Every helper here is synchronous and allocation-light so hostile
 * input can never turn into SSRF, path traversal, prototype pollution,
 * header injection, token leakage or a denial-of-service.
 */
export { redactSecrets } from "./redact-tail";

/** Error raised when hostile input is refused before any network call. */
export class SanitizeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SanitizeError";
  }
}

/** Longest single string accepted inside a request payload. */
export const MAX_STRING_LENGTH = 1_048_576;
/** Maximum nesting depth accepted inside a request payload. */
export const MAX_PAYLOAD_DEPTH = 12;
/** Maximum number of nodes accepted inside a request payload. */
export const MAX_PAYLOAD_NODES = 20_000;
/** Maximum length of one path parameter value. */
export const MAX_PATH_PARAM_LENGTH = 2_048;

const BAD_KEYS = ["__proto__", "constructor", "prototype"];
const CONTROL = /[\u0000-\u001f\u007f]/;
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const ENCODED_TRAVERSAL = /%2e|%2f|%5c/i;

/** Validate an HTTP header name (RFC 7230 token). */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) throw new SanitizeError("Invalid header name");
  return name;
}

/** Validate an HTTP header value against CRLF and control-character injection. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) throw new SanitizeError("Invalid CRLF sequence in header value");
  if (CONTROL.test(value)) throw new SanitizeError("Invalid control character in header value");
  return value;
}

/**
 * Encode one path parameter, refusing traversal segments (`.`, `..`),
 * pre-encoded traversal (`%2e%2e`, `%2f`, `%5c`) and control characters.
 */
export function sanitizePathParam(key: string, value: string | number): string {
  const text = String(value);
  if (text.length > MAX_PATH_PARAM_LENGTH) throw new SanitizeError(`Path parameter too long: ${key}`);
  if (CONTROL.test(text)) throw new SanitizeError(`Invalid control character in path parameter: ${key}`);
  if (ENCODED_TRAVERSAL.test(text) || text.split(/[\\/]+/).some((s) => s === "." || s === "..")) {
    throw new SanitizeError(`Path traversal blocked in path parameter: ${key}`);
  }
  return encodeURIComponent(text);
}

/**
 * Walk a JSON-like payload and refuse prototype-pollution keys, excessive
 * nesting, oversized strings and overly large documents before any network
 * call can be made with it.
 */
export function assertSafePayload(
  value: unknown,
  maxDepth: number = MAX_PAYLOAD_DEPTH,
  maxNodes: number = MAX_PAYLOAD_NODES
): void {
  const count = { n: 0 };
  const walk = (node: unknown, depth: number): void => {
    if (typeof node === "string") {
      if (node.length > MAX_STRING_LENGTH) throw new SanitizeError("Oversized string in payload");
    } else if (node !== null && typeof node === "object") {
      if (depth >= maxDepth) throw new SanitizeError("Payload nesting too deep");
      if (++count.n > maxNodes) throw new SanitizeError("Payload too large");
      for (const [key, child] of Object.entries(node)) {
        if (BAD_KEYS.includes(key)) throw new SanitizeError(`Prototype pollution blocked for key: ${key}`);
        walk(child, depth + 1);
      }
    }
  };
  walk(value, 0);
}
