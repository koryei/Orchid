/**
 * Hardening primitives shared by the SDK client and the semantic MCP server.
 *
 * Every helper is a pure function so the SDK stays zero-dependency and the
 * minified bundle stays small: control-character rejection, path-segment
 * validation (traversal), header sanitising (CRLF), prototype-pollution
 * neutralising, payload bounding (denial of service) and secret redaction.
 */

/** Control characters that could split a header or smuggle a response. */
export const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** Keys that could rewrite an object prototype when copied into a fresh object. */
export const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** RFC 7230 token characters allowed in a header name. */
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;

/** Longest accepted path parameter value. */
const MAX_SEGMENT = 512;

/** Deepest structure accepted in a JSON body or MCP tool input. */
const MAX_DEPTH = 16;

/** Validate a header name and return it unchanged. */
export function headerName(name: string): string {
  if (name.length === 0 || name.length > 64 || !HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Reject header values containing CR, LF, NUL or another control character. */
export function headerValue(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function decode(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

function safeSegment(text: string): boolean {
  if (text.length === 0 || text.length > MAX_SEGMENT) {
    return false;
  }
  for (const candidate of [text, decode(text)]) {
    if (candidate === "." || candidate === "..") {
      return false;
    }
    if (candidate.includes("/") || candidate.includes("\\") || CONTROL_CHARS.test(candidate)) {
      return false;
    }
  }
  return true;
}

/**
 * Validate and percent-encode one path parameter.
 *
 * Rejects `..`, `%2e%2e`, encoded slashes, backslashes and control characters so
 * a caller-supplied identifier can never climb out of its route segment.
 */
export function pathSegment(name: string, value: unknown): string {
  const text = String(value);
  if (!safeSegment(text)) {
    throw new Error(`Unsafe path parameter "${name}"`);
  }
  return encodeURIComponent(text);
}

/**
 * Copy a value into prototype-free plain data, dropping `__proto__`,
 * `constructor` and `prototype` keys at every level.
 */
export function plain(value: unknown, depth = 0): unknown {
  if (depth > MAX_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (Array.isArray(value)) {
    return value.map((item) => plain(item, depth + 1));
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = Object.create(null);
    for (const [key, item] of Object.entries(value)) {
      if (!UNSAFE_KEYS.has(key)) {
        out[key] = plain(item, depth + 1);
      }
    }
    return out;
  }
  return value;
}

/** Throw when any level of the value carries a prototype-polluting key. */
export function assertSafeKeys(value: unknown, depth = 0): void {
  if (depth > MAX_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertSafeKeys(item, depth + 1);
    }
    return;
  }
  if (value !== null && typeof value === "object") {
    for (const [key, item] of Object.entries(value)) {
      if (UNSAFE_KEYS.has(key)) {
        throw new Error("Unsafe key in payload");
      }
      assertSafeKeys(item, depth + 1);
    }
  }
}

/** Resource limits applied to untrusted MCP tool input. */
export interface Bounds {
  readonly maxDepth: number;
  readonly maxNodes: number;
  readonly maxString: number;
}

/** Default limits: shallow, small and short strings only. */
export const MCP_BOUNDS: Bounds = { maxDepth: 6, maxNodes: 256, maxString: 512 };

interface Counter {
  nodes: number;
}

function walk(value: unknown, depth: number, bounds: Bounds, state: Counter): boolean {
  state.nodes += 1;
  if (state.nodes > bounds.maxNodes || depth > bounds.maxDepth) {
    return false;
  }
  if (typeof value === "string") {
    return value.length <= bounds.maxString;
  }
  if (Array.isArray(value)) {
    if (value.length > bounds.maxNodes) {
      return false;
    }
    return value.every((item) => walk(item, depth + 1, bounds, state));
  }
  if (value !== null && typeof value === "object") {
    return Object.values(value).every((item) => walk(item, depth + 1, bounds, state));
  }
  return true;
}

/** True when the value fits the depth, node-count and string-length limits. */
export function bounded(value: unknown, bounds: Bounds = MCP_BOUNDS): boolean {
  return walk(value, 0, bounds, { nodes: 0 });
}

/** Replace every literal secret occurrence in a message. */
export function redact(message: string, secrets: readonly (string | undefined)[]): string {
  let out = message;
  for (const secret of secrets) {
    if (secret !== undefined && secret.length >= 4) {
      out = out.split(secret).join("[redacted]");
    }
  }
  return out;
}

/** `keyword [scheme] value` triples whose value is a credential. */
const SECRET_PAIR = /\b(bearer|basic|apikey|api[_-]?key|authorization|token|password|secret)\b(\s*[=:]?\s*)((?:bearer|basic)\s+)?\S+/gi;

/** Mask credential-shaped substrings so tokens never reach a log or a tool result. */
export function scrubSecrets(message: string): string {
  return message.replace(SECRET_PAIR, (_match, key: string, separator: string) => `${key}${separator}[redacted]`);
}
