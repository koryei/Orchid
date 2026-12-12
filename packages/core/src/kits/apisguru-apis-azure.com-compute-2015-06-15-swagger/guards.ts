/**
 * Untrusted-input guards shared by every Orchid ARM client kit: path segments,
 * query values, header names and values, and JSON bodies.
 */
import type { QueryEntry } from "./types";

/** Longest accepted path segment. */
export const MAX_SEGMENT_LENGTH = 256;
/** Longest accepted query-string value. */
export const MAX_QUERY_LENGTH = 2048;
/** Deepest accepted JSON request body. */
export const MAX_BODY_DEPTH = 12;
/** Largest accepted JSON request body node count. */
export const MAX_BODY_NODES = 2000;

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const UNSAFE_SEGMENT = /[/\\?#@:]/;
const CRLF = /[\r\n\u0000]/;

/** Repeatedly percent-decode a value so encoded traversal cannot slip through. */
export function decodeRepeatedly(text: string, rounds = 3): string {
  let current = text;
  for (let i = 0; i < rounds; i++) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      return current;
    }
    if (next === current) {
      return current;
    }
    current = next;
  }
  return current;
}

function hasTraversal(candidate: string): boolean {
  if (candidate.includes("\0") || UNSAFE_SEGMENT.test(candidate)) {
    return true;
  }
  return candidate.split(/[/\\]/).some((part) => part === "." || part === "..");
}

/** Validate and encode a single path segment. */
export function pathParam(name: string, value: string | number | undefined | null): string {
  if (value === undefined || value === null || String(value).length === 0) {
    throw new Error(`Missing required path parameter "${name}"`);
  }
  const text = String(value);
  if (text.length > MAX_SEGMENT_LENGTH) {
    throw new Error(`Invalid path parameter "${name}": exceeds ${MAX_SEGMENT_LENGTH} characters`);
  }
  if (CONTROL_CHARS.test(text) || hasTraversal(text) || hasTraversal(decodeRepeatedly(text))) {
    throw new Error(`Invalid path parameter "${name}": ${text}`);
  }
  return encodeURIComponent(text);
}

/** Reject header names that are not RFC 7230 tokens. */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name: ${name}`);
  }
  return name;
}

/** Reject header values carrying CRLF sequences or NUL bytes (header injection). */
export function sanitizeHeaderValue(value: string): string {
  if (CRLF.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Reject keys that would rewrite an object prototype. */
export function assertSafeKey(key: string, context: string): void {
  if (FORBIDDEN_KEYS.has(key)) {
    throw new Error(`Prototype pollution attempt blocked in ${context}: ${key}`);
  }
}

/**
 * Copy query values into a plain object, dropping empty ones (`undefined`,
 * `null` and `""`).
 *
 * Assignment into a fresh object literal is deliberate: a `__proto__` key can
 * never become an own property, so it is silently dropped instead of being
 * forwarded to the URL, while `constructor` and `prototype` survive and are
 * rejected by the caller's key check.
 */
export function presentQuery(query: Record<string, QueryEntry>): Record<string, QueryEntry> {
  const out: Record<string, QueryEntry> = {};
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      out[key] = value;
    }
  }
  return out;
}

/** Check a query key and value before it is appended to a URL. */
export function assertSafeQuery(key: string, value: string): void {
  assertSafeKey(key, "query parameters");
  if (value.length > MAX_QUERY_LENGTH) {
    throw new Error(`Query parameter "${key}" exceeds ${MAX_QUERY_LENGTH} characters`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Query parameter "${key}" contains control characters`);
  }
}

function sanitizeNode(value: unknown, depth: number, counter: { nodes: number }, context: string): unknown {
  counter.nodes += 1;
  if (counter.nodes > MAX_BODY_NODES) {
    throw new Error(`Payload too large for ${context}`);
  }
  if (depth > MAX_BODY_DEPTH) {
    throw new Error(`Payload nesting too deep for ${context}`);
  }
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizeNode(entry, depth + 1, counter, context));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      assertSafeKey(key, context);
      out[key] = sanitizeNode(entry, depth + 1, counter, context);
    }
    return out;
  }
  return value;
}

/**
 * Deep-copy a JSON value while rejecting prototype-polluting keys and
 * unbounded / deeply nested payloads.
 */
export function sanitizeJsonValue(value: unknown, context = "request body"): unknown {
  return sanitizeNode(value, 0, { nodes: 0 }, context);
}

function childEntries(node: unknown): unknown[] {
  if (Array.isArray(node)) {
    return node;
  }
  if (node !== null && typeof node === "object") {
    return Object.values(node as Record<string, unknown>);
  }
  return [];
}

/** Maximum nesting depth of a JSON value (iterative, no recursion blow-up). */
export function jsonDepth(value: unknown): number {
  let max = 0;
  const stack: { value: unknown; depth: number }[] = [{ value, depth: 0 }];
  while (stack.length > 0) {
    const item = stack.pop();
    if (!item) {
      break;
    }
    max = Math.max(max, item.depth);
    if (item.depth > MAX_BODY_DEPTH + 4) {
      return max;
    }
    for (const entry of childEntries(item.value)) {
      stack.push({ value: entry, depth: item.depth + 1 });
    }
  }
  return max;
}

/** Count JSON nodes of a value (iterative). */
export function jsonNodes(value: unknown, limit = MAX_BODY_NODES + 1): number {
  let count = 0;
  const stack: unknown[] = [value];
  while (stack.length > 0) {
    const node = stack.pop();
    count += 1;
    if (count > limit) {
      return count;
    }
    for (const entry of childEntries(node)) {
      stack.push(entry);
    }
  }
  return count;
}

/** True when a JSON value carries a prototype-polluting key. */
export function hasUnsafeKey(value: unknown): boolean {
  const stack: unknown[] = [value];
  while (stack.length > 0) {
    const node = stack.pop();
    if (node !== null && typeof node === "object" && !Array.isArray(node)) {
      for (const [key, entry] of Object.entries(node as Record<string, unknown>)) {
        if (FORBIDDEN_KEYS.has(key)) {
          return true;
        }
        stack.push(entry);
      }
    } else {
      for (const entry of childEntries(node)) {
        stack.push(entry);
      }
    }
  }
  return false;
}

/** Strip bearer tokens and known secrets from a message before it is surfaced. */
export function redactSecrets(text: string, secrets: readonly (string | undefined)[] = []): string {
  let out = text.replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [REDACTED]");
  for (const secret of secrets) {
    if (secret && secret.length >= 4) {
      out = out.split(secret).join("[REDACTED]");
    }
  }
  return out;
}
