import { parseBaseUrl, UnsafeInputError } from "./guard";

/** Value accepted as a query-string parameter. */
export type QueryValue =
  | string
  | number
  | boolean
  | readonly (string | number | boolean)[]
  | null
  | undefined;

const BLOCKED_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const CONTROL = /[\u0000-\u001f\u007f]/;
const ENCODED_TRAVERSAL = /(?:%2e|%2f|%5c|\.\.)/i;

/**
 * Percent-encodes a single path segment, rejecting traversal, encoded
 * separators, control characters and CRLF payloads. The value is never echoed
 * back in the error, because a path parameter can carry a signed token.
 */
export function encodeSegment(value: string | number | boolean): string {
  const raw = String(value);
  if (/[\r\n]/.test(raw)) {
    throw new UnsafeInputError("Unsafe path parameter: CRLF sequence");
  }
  if (CONTROL.test(raw) || raw.includes("\\") || ENCODED_TRAVERSAL.test(raw)) {
    throw new UnsafeInputError("Unsafe path parameter rejected");
  }
  return encodeURIComponent(raw);
}

function encodeQueryPart(value: string, kind: string): string {
  if (CONTROL.test(value)) {
    throw new UnsafeInputError(`Unsafe query ${kind} rejected: control characters`);
  }
  return encodeURIComponent(value);
}

/**
 * Appends query parameters to a path, preserving any existing query and
 * fragment. Array values are repeated, empty values are dropped, and keys that
 * could pollute an object prototype are refused.
 */
export function appendQuery(path: string, query: Record<string, QueryValue>): string {
  const hashIndex = path.indexOf("#");
  const fragment = hashIndex >= 0 ? path.slice(hashIndex) : "";
  const head = hashIndex >= 0 ? path.slice(0, hashIndex) : path;
  const queryIndex = head.indexOf("?");
  const base = queryIndex >= 0 ? head.slice(0, queryIndex) : head;
  const existing = queryIndex >= 0 ? head.slice(queryIndex + 1) : "";
  const parts: string[] = existing.length > 0 ? [existing] : [];
  for (const [key, value] of Object.entries(query)) {
    if (BLOCKED_KEYS.has(key)) {
      throw new UnsafeInputError("Unsafe query key rejected");
    }
    if (value === undefined || value === null) continue;
    const values = Array.isArray(value) ? value : [value];
    for (const item of values) {
      parts.push(`${encodeQueryPart(key, "key")}=${encodeQueryPart(String(item), "value")}`);
    }
  }
  const search = parts.join("&");
  return `${base}${search.length > 0 ? `?${search}` : ""}${fragment}`;
}

/**
 * Resolves a relative path against a base URL, refusing anything that would
 * escape the configured origin (protocol-relative or backslash tricks).
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = parseBaseUrl(baseUrl);
  if (path.startsWith("//") || path.startsWith("/\\") || path.includes("\\")) {
    throw new UnsafeInputError(`Refusing to resolve foreign origin path: ${path}`);
  }
  if (CONTROL.test(path)) {
    throw new UnsafeInputError("Refusing to resolve a path with control characters");
  }
  const resolved = new URL(path, base);
  if (resolved.origin !== base.origin) {
    throw new UnsafeInputError(`Refusing to resolve foreign origin: ${resolved.origin}`);
  }
  return resolved.toString();
}
