/**
 * Hardening primitives shared by the Kusto SDK client and the MCP server:
 * origin validation helpers, path-parameter encoding, header sanitising,
 * secret redaction and bounded-input guards for the Zod tool schemas.
 */

/** Object keys that can poison prototypes when merged or deep-assigned. */
export const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Longest accepted path parameter value. */
export const MAX_PATH_PARAM_LENGTH = 512;
/** Deepest accepted MCP tool input. */
export const MAX_INPUT_DEPTH = 8;
/** Largest accepted MCP tool input node count. */
export const MAX_INPUT_NODES = 5_000;
/** Longest accepted MCP tool input string. */
export const MAX_INPUT_STRING = 8_192;
/** Largest accepted MCP tool input array length or object key count. */
export const MAX_INPUT_KEYS = 256;

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const TRAVERSAL_SEGMENT = /(?:^|[\\/])\.\.?(?:[\\/]|$)/;
const HEADER_NAME_CHARS = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;

/** True for object literals and null-prototype dictionaries only. */
export function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const proto: unknown = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/**
 * Walk a JSON-like value and reject prototype-polluting keys, cycles and
 * unreasonable nesting before the value is merged, serialised or validated.
 */
export function assertSafeKeys(value: unknown, label: string): void {
  const seen = new WeakSet<object>();
  const walk = (node: unknown, depth: number): void => {
    if (depth > 16) {
      throw new Error(`${label}: nesting too deep`);
    }
    if (Array.isArray(node)) {
      for (const item of node) {
        walk(item, depth + 1);
      }
      return;
    }
    if (!isPlainObject(node)) {
      return;
    }
    if (seen.has(node)) {
      throw new Error(`${label}: cyclic reference rejected`);
    }
    seen.add(node);
    for (const key of Object.keys(node)) {
      if (UNSAFE_KEYS.has(key)) {
        throw new Error(`${label}: unsafe key "${key}" rejected`);
      }
      walk(node[key], depth + 1);
    }
  };
  walk(value, 0);
}

/**
 * Encode one OpenAPI path parameter.
 *
 * Rejects empty values, control characters, path separators and every
 * traversal spelling (`..`, `../`, `%2e%2e`, `..%2f`, `a/../b`).
 */
export function encodePathValue(key: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  if (value.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error(`Path parameter too long: ${key}`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Control characters rejected in path parameter: ${key}`);
  }
  if (value.includes("/") || value.includes("\\")) {
    throw new Error(`Path separators rejected in path parameter: ${key}`);
  }
  let decoded = value;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    decoded = value;
  }
  if (value === "." || value === ".." || decoded === "." || decoded === ".." || TRAVERSAL_SEGMENT.test(decoded)) {
    throw new Error("Path traversal segment rejected");
  }
  return encodeURIComponent(value);
}

/** Validate an HTTP header field name. */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME_CHARS.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Validate an HTTP header field value against CRLF and control characters. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

/** Replace every occurrence of a secret in a message with a placeholder. */
export function redactSecrets(message: string, secrets: readonly (string | undefined)[]): string {
  let out = message;
  for (const secret of secrets) {
    if (secret !== undefined && secret.length > 0) {
      out = out.split(secret).join("[REDACTED]");
    }
  }
  return out;
}

/**
 * Bound an untrusted MCP tool input before Zod runs: this defeats ReDoS-style
 * payload flooding, deep-nesting recursion and prototype pollution.
 */
export function assertBoundedInput(input: unknown): void {
  let nodes = 0;
  const walk = (node: unknown, depth: number): void => {
    nodes += 1;
    if (nodes > MAX_INPUT_NODES) {
      throw new Error("MCP input rejected: payload too large");
    }
    if (depth > MAX_INPUT_DEPTH) {
      throw new Error("MCP input rejected: nesting too deep");
    }
    if (typeof node === "string") {
      if (node.length > MAX_INPUT_STRING) {
        throw new Error("MCP input rejected: string too long");
      }
      return;
    }
    if (typeof node === "number" && !Number.isFinite(node)) {
      throw new Error("MCP input rejected: non-finite number");
    }
    if (Array.isArray(node)) {
      if (node.length > MAX_INPUT_KEYS) {
        throw new Error("MCP input rejected: array too long");
      }
      for (const item of node) {
        walk(item, depth + 1);
      }
      return;
    }
    if (typeof node === "object" && node !== null) {
      const record = node as Record<string, unknown>;
      const keys = Object.keys(record);
      if (keys.length > MAX_INPUT_KEYS) {
        throw new Error("MCP input rejected: too many keys");
      }
      for (const key of keys) {
        if (UNSAFE_KEYS.has(key)) {
          throw new Error(`MCP input rejected: unsafe key "${key}"`);
        }
        if (key.length > 128) {
          throw new Error("MCP input rejected: key too long");
        }
        walk(record[key], depth + 1);
      }
    }
  };
  walk(input, 0);
}

/** True when a dictionary has a bounded size and no prototype-polluting keys. */
export function isBoundedRecord(record: Record<string, unknown>, maxEntries = 64): boolean {
  const keys = Object.keys(record);
  if (keys.length > maxEntries) {
    return false;
  }
  return keys.every((key) => key.length <= 128 && !UNSAFE_KEYS.has(key));
}
