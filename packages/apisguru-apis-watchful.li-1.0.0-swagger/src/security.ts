/**
 * Hardening primitives shared by the SDK client and the MCP server.
 *
 * Every helper is pure, dependency-free and safe to run on hostile input.
 */

/** Keys that would let an attacker walk the object prototype chain. */
const DANGEROUS_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** RFC 7230 token characters allowed in a header name. */
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

/** Control characters forbidden in header names and values. */
const HEADER_CONTROL = /[\r\n\0]/;

/** Resource limits applied before a payload reaches a Zod schema. */
export interface PayloadLimits {
  readonly maxDepth: number;
  readonly maxNodes: number;
  readonly maxStringLength: number;
}

/** Default denial-of-service limits for untrusted MCP tool input. */
export const DEFAULT_PAYLOAD_LIMITS: PayloadLimits = {
  maxDepth: 32,
  maxNodes: 10_000,
  maxStringLength: 100_000,
};

/** Credential shapes scrubbed from free-form messages, with their replacement. */
const SECRET_PATTERNS: readonly (readonly [RegExp, string])[] = [
  [/\bBearer\s+[A-Za-z0-9._~+/=-]+/g, "Bearer [REDACTED]"],
  [
    /\b(api[_-]?key|access[_-]?token|refresh[_-]?token|password|secret)(\s*[:=]\s*)["']?[A-Za-z0-9._~+/=-]+/gi,
    "$1$2[REDACTED]",
  ],
];

/** Reject CRLF / NUL injection in a header name or value. */
export function assertSafeHeader(name: string, value: string): void {
  if (!HEADER_NAME.test(name) || HEADER_CONTROL.test(name)) {
    throw new Error("Invalid header name");
  }
  if (HEADER_CONTROL.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
}

/**
 * Encode a path parameter after rejecting traversal in its raw form and in
 * every percent-decoded form (`../`, `%2e%2e%2f`, double encoding, NUL bytes).
 */
export function sanitizePathParam(value: string | number): string {
  const raw = String(value);
  let probe = raw;
  for (let round = 0; round < 4; round += 1) {
    if (/[/\\]|\.\.|\0|[\r\n]/.test(probe)) {
      throw new Error(`Unsafe path parameter: ${raw}`);
    }
    let next: string;
    try {
      next = decodeURIComponent(probe);
    } catch {
      break;
    }
    if (next === probe) {
      break;
    }
    probe = next;
  }
  return encodeURIComponent(raw);
}

/** Copy a query record while dropping prototype-polluting keys. */
export function sanitizeQuery<T>(query: Record<string, T>): Record<string, T> {
  const out: Record<string, T> = {};
  for (const key of Object.keys(query)) {
    if (DANGEROUS_KEYS.has(key)) {
      continue;
    }
    const value = query[key];
    if (value !== undefined) {
      out[key] = value;
    }
  }
  return out;
}

function isPlainObject(value: object): boolean {
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/** Deep-copy JSON-like data, dropping prototype-polluting keys. */
export function sanitizeJson(value: unknown, depth = 0): unknown {
  if (depth > DEFAULT_PAYLOAD_LIMITS.maxDepth) {
    throw new Error("Payload nesting too deep");
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeJson(item, depth + 1));
  }
  if (value !== null && typeof value === "object" && isPlainObject(value)) {
    const source = value as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(source)) {
      if (DANGEROUS_KEYS.has(key)) {
        continue;
      }
      out[key] = sanitizeJson(source[key], depth + 1);
    }
    return out;
  }
  return value;
}

/**
 * Iteratively enforce depth, node-count and string-length limits.
 *
 * Cycles are visited once instead of looping forever, and no recursion is used
 * so a hostile payload cannot exhaust the call stack.
 */
export function assertSafePayload(value: unknown, limits: PayloadLimits = DEFAULT_PAYLOAD_LIMITS): void {
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }];
  const seen: Set<object> = new Set();
  let nodes = 0;
  while (stack.length > 0) {
    const frame = stack.pop();
    if (frame === undefined) {
      break;
    }
    const node = frame.node;
    nodes += 1;
    if (nodes > limits.maxNodes) {
      throw new Error("Payload rejected: too many values");
    }
    if (frame.depth > limits.maxDepth) {
      throw new Error("Payload rejected: nesting too deep");
    }
    if (typeof node === "string") {
      if (node.length > limits.maxStringLength) {
        throw new Error("Payload rejected: string too long");
      }
      continue;
    }
    if (node === null || typeof node !== "object") {
      continue;
    }
    if (seen.has(node)) {
      continue;
    }
    seen.add(node);
    if (Array.isArray(node)) {
      for (const item of node) {
        stack.push({ node: item, depth: frame.depth + 1 });
      }
    } else {
      const record = node as Record<string, unknown>;
      for (const key of Object.keys(record)) {
        if (DANGEROUS_KEYS.has(key)) {
          continue;
        }
        stack.push({ node: record[key], depth: frame.depth + 1 });
      }
    }
  }
}

/** Replace every occurrence of a known secret with `[REDACTED]`. */
export function redactSecrets(text: string, secrets: readonly (string | undefined)[]): string {
  let out = text;
  for (const secret of secrets) {
    if (secret === undefined || secret.length < 4) {
      continue;
    }
    out = out.split(secret).join("[REDACTED]");
  }
  return out;
}

/** Mask bearer tokens and `key: value` credentials in free-form messages. */
export function scrubSecrets(text: string): string {
  let out = text;
  for (const [pattern, replacement] of SECRET_PATTERNS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}
