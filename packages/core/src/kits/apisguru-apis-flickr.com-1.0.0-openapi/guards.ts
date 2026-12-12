/**
 * Security primitives shared by the Flickr SDK client and its semantic MCP
 * server: header sanitisation, SSRF pinning, traversal rejection,
 * prototype-pollution-safe query/JSON handling, bounded input and redaction.
 */

/** Scalar value accepted as a query parameter. */
export type Scalar = string | number | boolean | null | undefined;

/** Hard limits applied to untrusted MCP tool input. */
export interface InputLimits {
  readonly maxBytes: number;
  readonly maxDepth: number;
  readonly maxStringLength: number;
  readonly maxNodes: number;
}

/** Default limits: 64 KB payload, 8 levels deep, 4 KB strings, 2048 nodes. */
export const DEFAULT_INPUT_LIMITS: InputLimits = {
  maxBytes: 65_536,
  maxDepth: 8,
  maxStringLength: 4096,
  maxNodes: 2048,
};

const DANGEROUS_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const CONTROL_CHARS = /[\r\n\u0000]/;
const SENSITIVE_PARAM = /([?&](?:api_key|oauth_[a-z_]+|secret|password|token)=)[^&\s"'#]+/gi;
const BEARER_TOKEN = /(Bearer\s+)[A-Za-z0-9._~+/-]+/gi;
const REDACTED = "[redacted]";

/** True for keys that would pollute `Object.prototype` when copied. */
export function isDangerousKey(key: string): boolean {
  return DANGEROUS_KEYS.has(key);
}

/** Reject header values carrying CR, LF or NUL (header smuggling). */
export function sanitizeHeaderValue(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Reject malformed header names (including CRLF-injected ones). */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/**
 * Reject request paths that attempt traversal through percent-encoding,
 * backslashes or control characters. Plain `..` segments are left to the URL
 * parser, which normalises them inside the pinned origin.
 */
export function assertSafeRequestPath(path: string): void {
  if (CONTROL_CHARS.test(path)) {
    throw new Error("Control characters in request path rejected");
  }
  const marker = path.indexOf("?");
  const rawPath = marker < 0 ? path : path.slice(0, marker);
  if (rawPath.includes("\\")) {
    throw new Error("Backslash in request path rejected");
  }
  let decoded = rawPath;
  for (let pass = 0; pass < 2; pass += 1) {
    let next: string;
    try {
      next = decodeURIComponent(decoded);
    } catch {
      return;
    }
    if (next === decoded) {
      return;
    }
    decoded = next;
    if (decoded.includes("\\") || /(?:^|\/)\.\.(?:\/|$)/.test(decoded)) {
      throw new Error("Encoded path traversal sequence rejected");
    }
  }
}

/** Own enumerable query entries only, dropping polluting and control keys. */
export function safeQueryEntries(query: Record<string, Scalar>): (readonly [string, Scalar])[] {
  const entries: (readonly [string, Scalar])[] = [];
  for (const key of Object.keys(query)) {
    if (DANGEROUS_KEYS.has(key) || CONTROL_CHARS.test(key)) {
      continue;
    }
    entries.push([key, query[key]]);
  }
  return entries;
}

/** `JSON.parse` with a reviver that drops prototype-polluting keys. */
export function parseJsonSafely(text: string): unknown {
  return JSON.parse(text, (key: string, value: unknown) => (DANGEROUS_KEYS.has(key) ? undefined : value));
}

/** Strip credentials from free-form text before it reaches logs or errors. */
export function redactSecrets(text: string): string {
  return text.replace(SENSITIVE_PARAM, `$1${REDACTED}`).replace(BEARER_TOKEN, `$1${REDACTED}`);
}

/**
 * Reject oversized, over-long or deeply nested untrusted input before it is
 * handed to a Zod schema, keeping parsing cost bounded and linear.
 */
export function assertBoundedInput(input: unknown, limits: InputLimits = DEFAULT_INPUT_LIMITS): void {
  const stack: { value: unknown; depth: number }[] = [{ value: input, depth: 0 }];
  let nodes = 0;
  let bytes = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      break;
    }
    const { value, depth } = entry;
    nodes += 1;
    if (nodes > limits.maxNodes) {
      throw new Error("Input rejected: too many nodes");
    }
    if (depth > limits.maxDepth) {
      throw new Error("Input rejected: nesting too deep");
    }
    if (typeof value === "string") {
      bytes += value.length;
      if (value.length > limits.maxStringLength) {
        throw new Error("Input rejected: string too long");
      }
    } else if (typeof value === "number" || typeof value === "boolean") {
      bytes += 8;
    } else if (typeof value === "bigint") {
      bytes += 16;
    } else if (value !== null && typeof value === "object") {
      if (typeof Blob !== "undefined" && value instanceof Blob) {
        bytes += value.size;
      } else if (Array.isArray(value)) {
        for (const item of value) {
          stack.push({ value: item, depth: depth + 1 });
        }
      } else {
        for (const key of Object.keys(value)) {
          if (DANGEROUS_KEYS.has(key)) {
            throw new Error(`Input rejected: unsafe key "${key}"`);
          }
          stack.push({ value: (value as Record<string, unknown>)[key], depth: depth + 1 });
        }
      }
    }
    if (bytes > limits.maxBytes) {
      throw new Error("Input rejected: payload too large");
    }
  }
}
