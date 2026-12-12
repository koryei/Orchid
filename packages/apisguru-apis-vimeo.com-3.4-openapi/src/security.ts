/**
 * Hostile-input hardening primitives shared by the SDK client and MCP server.
 *
 * Every helper here treats its input as untrusted: it either returns a
 * sanitised value or throws a descriptive, secret-free error.
 */
import type { Query } from "./types";

/** Maximum number of query parameters accepted on a single request. */
export const MAX_QUERY_ENTRIES = 64;

/** Maximum length of a query parameter name. */
export const MAX_QUERY_KEY_LENGTH = 128;

/** Maximum length of a query parameter value. */
export const MAX_QUERY_VALUE_LENGTH = 2048;

/** Maximum length of a single path parameter. */
export const MAX_PATH_PARAMETER_LENGTH = 256;

/** Maximum nesting depth accepted in a JSON request body. */
export const MAX_BODY_DEPTH = 16;

/** Maximum number of values accepted in a JSON request body. */
export const MAX_BODY_NODES = 10_000;

/** Maximum serialized length of a JSON request body. */
export const MAX_BODY_BYTES = 1_000_000;

const UNSAFE_KEYS = new Set(["__proto__", "constructor", "prototype"]);

const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;

const UNSAFE_PATH_CHARS = /[\r\n\0\\/%?#]/;

const DOTS = /\.\./;

/** True when an object key cannot be used to pollute a prototype. */
export function isSafeKey(key: string): boolean {
  return key.length > 0 && !UNSAFE_KEYS.has(key);
}

/** Throws when a key would reach a prototype (`__proto__`, `constructor`, `prototype`). */
export function assertSafeKey(key: string): void {
  if (!isSafeKey(key)) throw new Error(`Unsafe object key rejected: ${key.slice(0, 32)}`);
  if (key.length > MAX_QUERY_KEY_LENGTH) throw new Error("Object key exceeds the maximum length");
}

/** Validates a header name and value, rejecting CRLF/NUL injection. */
export function assertSafeHeader(name: string, value: string): void {
  if (!HEADER_NAME.test(name)) throw new Error("Invalid header name rejected");
  if (/[\r\n\0]/.test(value)) throw new Error("Header value must not contain CR, LF or NUL");
  if (value.length > MAX_QUERY_VALUE_LENGTH) throw new Error("Header value exceeds the maximum length");
}

/** Validates a raw path parameter without encoding it. */
export function assertSafePathSegment(raw: string): void {
  if (raw.length === 0) throw new Error("Path parameter must not be empty");
  if (raw.length > MAX_PATH_PARAMETER_LENGTH) throw new Error("Path parameter exceeds the maximum length");
  if (UNSAFE_PATH_CHARS.test(raw) || DOTS.test(raw)) throw new Error("Unsafe path parameter rejected");
}

/** Validates and percent-encodes a raw path parameter. */
export function safePathSegment(raw: string): string {
  assertSafePathSegment(raw);
  return encodeURIComponent(raw);
}

/**
 * Copies untrusted query input into a null-prototype map, dropping unsafe
 * keys and enforcing size limits. Throws on prototype-pollution attempts.
 */
export function sanitizeQuery(raw: unknown): Query | undefined {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const source = raw as Record<string, unknown>;
  const query = Object.create(null) as Query;
  let count = 0;
  for (const key of Object.keys(source)) {
    assertSafeKey(key);
    const value = source[key];
    if (typeof value !== "string" && typeof value !== "number" && typeof value !== "boolean") continue;
    const text = String(value);
    if (text.length > MAX_QUERY_VALUE_LENGTH) throw new Error("Query parameter value exceeds the maximum length");
    query[key] = value;
    count += 1;
    if (count > MAX_QUERY_ENTRIES) throw new Error("Too many query parameters");
  }
  return count > 0 ? query : undefined;
}

/**
 * Iteratively validates an untrusted JSON body: no dangerous keys, bounded
 * depth, bounded node count and bounded serialized size. Iterative traversal
 * keeps hostile deep nesting from exhausting the call stack.
 */
export function assertSafeJson(value: unknown): void {
  const stack: Array<{ node: unknown; depth: number }> = [{ node: value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) break;
    nodes += 1;
    if (nodes > MAX_BODY_NODES) throw new Error("Request body exceeds the maximum node count");
    if (entry.depth > MAX_BODY_DEPTH) throw new Error("Request body exceeds the maximum nesting depth");
    const node = entry.node;
    if (node === null || typeof node !== "object") {
      if (typeof node === "function" || typeof node === "symbol" || typeof node === "bigint") {
        throw new Error("Request body contains a non-JSON value");
      }
      continue;
    }
    if (Array.isArray(node)) {
      for (const item of node) stack.push({ node: item, depth: entry.depth + 1 });
      continue;
    }
    for (const [key, child] of Object.entries(node)) {
      assertSafeKey(key);
      stack.push({ node: child, depth: entry.depth + 1 });
    }
  }
  const text = JSON.stringify(value);
  if (text !== undefined && text.length > MAX_BODY_BYTES) {
    throw new Error("Request body exceeds the maximum serialized size");
  }
}

/** Removes a secret (and any bearer credential) from a message. */
export function redactSecrets(message: string, secret?: string): string {
  let out = message;
  if (secret !== undefined && secret.length > 0) {
    out = out.split(secret).join("[redacted]");
  }
  return out.replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [redacted]");
}

/** Returns a copy of an error whose message no longer contains the secret. */
export function redactError(err: unknown, secret?: string): unknown {
  if (err instanceof Error) {
    err.message = redactSecrets(err.message, secret);
  }
  return err;
}

/**
 * Coalesces concurrent calls into one shared in-flight invocation, so a
 * concurrent OAuth refresh cannot race or leak two different tokens.
 */
export function singleFlight<T>(fn: () => Promise<T> | T): () => Promise<T> {
  let pending: Promise<T> | null = null;
  return (): Promise<T> => {
    if (pending === null) {
      pending = Promise.resolve()
        .then(fn)
        .finally(() => {
          pending = null;
        });
    }
    return pending;
  };
}
