/**
 * Hostile-input hardening shared by the SDK client and the MCP server.
 *
 * The helpers here defend against the red-team classes this package is
 * audited for: SSRF/origin override, path traversal, prototype pollution,
 * CRLF/header injection, oversized or deeply nested payloads, and secret
 * leakage in error messages.
 */

/** Keys that can mutate a prototype chain when assigned. */
const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Maximum object nesting accepted from a caller. */
export const MAX_JSON_DEPTH = 32;

/** Maximum number of values accepted from a caller. */
export const MAX_JSON_NODES = 100_000;

/** Error raised when caller input is structurally hostile. */
export class UnsafeInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnsafeInputError";
  }
}

interface Budget {
  nodes: number;
}

function walk(value: unknown, depth: number, budget: Budget): unknown {
  budget.nodes += 1;
  if (budget.nodes > MAX_JSON_NODES) {
    throw new UnsafeInputError("Input exceeds the maximum value count");
  }
  if (depth > MAX_JSON_DEPTH) {
    throw new UnsafeInputError("Input nesting is too deep");
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => walk(item, depth + 1, budget));
  }
  const source = value as Record<string, unknown>;
  const target: Record<string, unknown> = {};
  for (const key of Object.keys(source)) {
    if (UNSAFE_KEYS.has(key)) {
      continue;
    }
    target[key] = walk(source[key], depth + 1, budget);
  }
  return target;
}

/**
 * Deep-copy caller input, dropping prototype-mutating keys and refusing
 * payloads that are too large or too deeply nested.
 */
export function sanitizeJson(value: unknown): unknown {
  return walk(value, 0, { nodes: 0 });
}

/** True when `key` is a prototype-mutating key. */
export function isUnsafeKey(key: string): boolean {
  return UNSAFE_KEYS.has(key);
}

/** Dot segments, plain or percent-encoded, that a URL parser would collapse. */
const DOT_SEGMENT = /^(?:\.|%2e){1,2}$/i;

/**
 * Reject paths that could escape their origin or be normalised away:
 * empty segments, dot segments, encoded dot segments and backslashes.
 */
export function assertSafePath(path: string): void {
  if (!path.startsWith("/")) {
    throw new UnsafeInputError("Request path must start with '/'");
  }
  if (path.includes("\\")) {
    throw new UnsafeInputError("Backslashes are not allowed in a request path");
  }
  for (const segment of path.split("/").slice(1)) {
    if (segment === "") {
      throw new UnsafeInputError("Empty path segment is not allowed");
    }
    if (DOT_SEGMENT.test(segment)) {
      throw new UnsafeInputError("Path traversal segment is not allowed");
    }
  }
}

/** RFC 7230 token characters allowed in a header name. */
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

/** Header names that must never be set by a caller. */
const FORBIDDEN_HEADERS: ReadonlySet<string> = new Set([
  "__proto__",
  "constructor",
  "prototype",
  "host",
  "content-length",
  "transfer-encoding",
]);

/** Validate a caller-supplied header name. */
export function safeHeaderName(name: string): string {
  if (FORBIDDEN_HEADERS.has(name.toLowerCase()) || !HEADER_NAME.test(name)) {
    const printable = name.replace(/[^\w.-]/g, "?").slice(0, 32);
    throw new UnsafeInputError(`Invalid header name: ${printable}`);
  }
  return name;
}

/** Remove CR, LF and NUL so a value can never split a header or a log line. */
export function cleanHeaderValue(value: string): string {
  return value.replace(/[\r\n\0]/g, "");
}

/** Replace every occurrence of a secret with a fixed marker. */
export function redactSecret(message: string, secret: string | undefined): string {
  if (!secret) {
    return message;
  }
  return message.split(secret).join("[redacted]");
}

/** Rules for scanning already-parsed caller input. */
export interface PayloadRules {
  /** Top-level keys that are interpolated into a URL path. */
  readonly pathKeys: ReadonlySet<string>;
  /** Longest string accepted anywhere in the payload. */
  readonly maxText: number;
  /** Deepest nesting accepted. */
  readonly maxDepth: number;
  /** Most values accepted. */
  readonly maxNodes: number;
}

/** Control characters that could inject a header or a log line. */
const CONTROL = /[\u0000-\u001f\u007f]/;

/**
 * Scan parsed caller input for hostile structure and content.
 *
 * Returns a human-readable problem description, or `null` when the payload
 * is safe. Prototype-mutating keys, control characters, over-long strings,
 * path separators inside path parameters and excessive size are all refused.
 */
export function scanPayload(value: unknown, rules: PayloadRules): string | null {
  let nodes = 0;
  const visit = (node: unknown, key: string | null, depth: number): string | null => {
    nodes += 1;
    if (nodes > rules.maxNodes) {
      return "Input exceeds the maximum value count";
    }
    if (depth > rules.maxDepth) {
      return "Input nesting is too deep";
    }
    if (typeof node === "string") {
      if (node.length > rules.maxText) {
        return `Value for "${key ?? "input"}" is too long`;
      }
      if (CONTROL.test(node)) {
        return `Value for "${key ?? "input"}" contains control characters`;
      }
      if (key !== null && rules.pathKeys.has(key) && /[\\/]/.test(node)) {
        return `Value for "${key}" must not contain path separators`;
      }
      return null;
    }
    if (node === null || typeof node !== "object") {
      return null;
    }
    if (Array.isArray(node)) {
      for (const item of node) {
        const problem = visit(item, key, depth + 1);
        if (problem !== null) {
          return problem;
        }
      }
      return null;
    }
    for (const childKey of Object.keys(node as Record<string, unknown>)) {
      if (UNSAFE_KEYS.has(childKey)) {
        return `Prototype-mutating key "${childKey}" is not allowed`;
      }
      const problem = visit((node as Record<string, unknown>)[childKey], childKey, depth + 1);
      if (problem !== null) {
        return problem;
      }
    }
    return null;
  };
  return visit(value, null, 0);
}
