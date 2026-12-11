/**
 * Hardening helpers shared by the SDK transport and the MCP schemas.
 *
 * Each helper refuses one class of hostile input: origin overrides, path
 * traversal, prototype pollution, header injection, and unbounded payloads.
 * Errors name the offending field but never echo a credential.
 */

const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

const MAX_DECODE_ROUNDS = 3;

/** Upper bound for the nesting depth of any JSON value sent or accepted. */
export const MAX_JSON_DEPTH = 64;

/** Upper bound for the nesting depth of an MCP tool input. */
export const MAX_INPUT_DEPTH = 12;

/** Upper bound for the number of values in an MCP tool input. */
export const MAX_INPUT_NODES = 5000;

/** Upper bound for a single string in an MCP tool input. */
export const MAX_INPUT_STRING = 200_000;

/** True when `key` could rewrite an object prototype. */
export function isForbiddenKey(key: string): boolean {
  return FORBIDDEN_KEYS.has(key);
}

/** True when `value` carries a control character (CR, LF, NUL, ...). */
export function containsControlChars(value: string): boolean {
  return CONTROL_CHARS.test(value);
}

/**
 * Decodes a percent-encoded value repeatedly until it stops changing, so a
 * doubly encoded `%252e%252e` cannot slip past a single-pass check.
 *
 * @throws Error when the value contains malformed percent-encoding.
 */
export function decodeFully(value: string): string {
  let decoded = value;
  for (let round = 0; round < MAX_DECODE_ROUNDS; round += 1) {
    let next: string;
    try {
      next = decodeURIComponent(decoded);
    } catch {
      throw new Error("Malformed percent-encoding");
    }
    if (next === decoded) {
      return decoded;
    }
    decoded = next;
  }
  return decoded;
}

/**
 * Validates a value that will be substituted into a `{placeholder}` of a
 * request path.
 *
 * Refuses, after full decoding: control characters, backslashes, a leading
 * slash (which would escape the placeholder segment), and any `..` sequence
 * (plain, encoded, or double encoded).
 *
 * @returns the original value, ready for `encodeURIComponent`.
 * @throws Error naming `name` when the value is unsafe.
 */
export function assertSafePathValue(name: string, value: string): string {
  let decoded: string;
  try {
    decoded = decodeFully(value);
  } catch {
    throw new Error(`Unsafe path parameter: ${name}`);
  }
  if (
    containsControlChars(decoded) ||
    decoded.includes("\\") ||
    decoded.startsWith("/") ||
    decoded.includes("..")
  ) {
    throw new Error(`Unsafe path parameter: ${name}`);
  }
  return value;
}

/**
 * Validates an HTTP header name and value.
 *
 * @throws Error when the name is not an RFC 7230 token or the value contains a
 * control character that could split the header.
 */
export function assertSafeHeader(name: string, value: string): void {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid HTTP header name");
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Invalid HTTP header value for ${name}`);
  }
}

/**
 * Copies `value`, dropping `__proto__`, `constructor` and `prototype` keys at
 * every depth so a JSON payload cannot rewrite an object prototype.
 *
 * @throws Error when the value nests deeper than {@link MAX_JSON_DEPTH}.
 */
export function sanitizeJson(value: unknown, depth = 0): unknown {
  if (depth > MAX_JSON_DEPTH) {
    throw new Error("JSON payload exceeds the maximum nesting depth");
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeJson(item, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const clean: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      if (FORBIDDEN_KEYS.has(key)) {
        continue;
      }
      clean[key] = sanitizeJson(item, depth + 1);
    }
    return clean;
  }
  return value;
}

/**
 * Walks an untrusted value and refuses payloads that are too deep, too wide or
 * too long, which bounds the work a schema or handler can be made to do.
 *
 * @throws Error describing the exceeded limit.
 */
export function assertBoundedInput(value: unknown): void {
  let nodes = 0;
  const walk = (node: unknown, depth: number): void => {
    nodes += 1;
    if (nodes > MAX_INPUT_NODES) {
      throw new Error("MCP input exceeds the maximum node count");
    }
    if (depth > MAX_INPUT_DEPTH) {
      throw new Error("MCP input exceeds the maximum nesting depth");
    }
    if (typeof node === "string") {
      if (node.length > MAX_INPUT_STRING) {
        throw new Error("MCP input exceeds the maximum string length");
      }
      return;
    }
    if (Array.isArray(node)) {
      for (const item of node) {
        walk(item, depth + 1);
      }
      return;
    }
    if (node !== null && typeof node === "object") {
      for (const [key, item] of Object.entries(node)) {
        if (key.length > 512) {
          throw new Error("MCP input key is too long");
        }
        walk(item, depth + 1);
      }
    }
  };
  walk(value, 0);
}
