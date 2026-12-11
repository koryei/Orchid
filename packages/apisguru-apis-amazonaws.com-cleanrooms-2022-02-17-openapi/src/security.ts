/**
 * Hardening helpers shared by the SDK client and the MCP server.
 *
 * Every helper refuses hostile input instead of silently forwarding it, and no
 * error message ever echoes a header value or a credential.
 */

/** Keys that could rewrite an object prototype when copied into a record. */
export const FORBIDDEN_KEYS: ReadonlySet<string> = new Set([
  "__proto__",
  "constructor",
  "prototype",
]);

/** Maximum nesting depth accepted for a JSON payload. */
export const MAX_DEPTH = 32;
/** Maximum number of values accepted in a single JSON payload. */
export const MAX_NODES = 10_000;
/** Maximum serialized request body size in bytes. */
export const MAX_BODY_BYTES = 1_000_000;
/** Maximum length of a single path parameter value. */
export const MAX_PATH_PARAM_LENGTH = 2_048;

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const TRAVERSAL_SEGMENT = /(^|\/)\.\.(\/|$)/;
const MAX_DECODE_PASSES = 4;

/** True when `key` must never be copied into a request record. */
export function isForbiddenKey(key: string): boolean {
  return FORBIDDEN_KEYS.has(key);
}

/**
 * Validates a path parameter before it is percent-encoded, looking through
 * nested percent-encoding so `..`, `%2e%2e` and `%252e%252e` are all refused.
 */
export function assertSafePathParam(name: string, value: string): void {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  if (value.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error(`Path parameter "${name}" exceeds the maximum length`);
  }
  let current = value;
  for (let pass = 0; pass < MAX_DECODE_PASSES; pass += 1) {
    if (CONTROL_CHARS.test(current)) {
      throw new Error(`Path parameter "${name}" contains control characters`);
    }
    if (current.includes("\\")) {
      throw new Error(`Path parameter "${name}" contains a backslash`);
    }
    if (TRAVERSAL_SEGMENT.test(current)) {
      throw new Error(`Path parameter "${name}" contains a path traversal sequence`);
    }
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      break;
    }
    if (next === current) {
      break;
    }
    current = next;
  }
}

/** Validates an HTTP header name and value against CRLF and control injection. */
export function assertSafeHeader(name: string, value: string): void {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid HTTP header name");
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`HTTP header "${name}" contains prohibited control characters`);
  }
}

/** Validates a raw request path before it is resolved against the base URL. */
export function assertSafePath(path: string): void {
  if (CONTROL_CHARS.test(path)) {
    throw new Error("Refusing to send a request with control characters in the path");
  }
  if (path.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
}

/**
 * Walks a JSON-like value and refuses payloads that are too deep or too large,
 * which bounds the work done by Zod schemas and JSON serialization.
 */
export function assertSafeStructure(
  value: unknown,
  maxDepth: number = MAX_DEPTH,
  maxNodes: number = MAX_NODES
): void {
  const stack: Array<[unknown, number]> = [[value, 0]];
  let nodes = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      break;
    }
    const [item, depth] = entry;
    nodes += 1;
    if (nodes > maxNodes) {
      throw new Error("Payload contains too many values");
    }
    if (depth > maxDepth) {
      throw new Error("Payload nesting depth exceeds the allowed maximum");
    }
    if (Array.isArray(item)) {
      for (const child of item) {
        stack.push([child, depth + 1]);
      }
    } else if (item !== null && typeof item === "object") {
      for (const [key, child] of Object.entries(item as Record<string, unknown>)) {
        if (isForbiddenKey(key)) {
          continue;
        }
        stack.push([child, depth + 1]);
      }
    }
  }
}

function cloneSafe(value: unknown, depth: number): unknown {
  if (depth > MAX_DEPTH) {
    throw new Error("Payload nesting depth exceeds the allowed maximum");
  }
  if (Array.isArray(value)) {
    return value.map((item) => cloneSafe(item, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      if (isForbiddenKey(key)) {
        continue;
      }
      Object.defineProperty(out, key, {
        value: cloneSafe(item, depth + 1),
        enumerable: true,
        writable: true,
        configurable: true,
      });
    }
    return out;
  }
  return value;
}

/**
 * Returns a prototype-pollution-free copy of `value`, dropping `__proto__`,
 * `constructor` and `prototype` keys at every level.
 */
export function sanitizePayload(value: unknown): unknown {
  assertSafeStructure(value);
  return cloneSafe(value, 0);
}
