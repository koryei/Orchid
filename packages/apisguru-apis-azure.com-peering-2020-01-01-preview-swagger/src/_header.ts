/**
 * Request-shaping helpers shared by the SDK client: header, path-segment and
 * query-string sanitizers that keep hostile input out of the wire format.
 */
import type { QueryValue } from "./types";

export const MAX_QUERY_VALUE_LENGTH = 2048;
export const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** Keys that can mutate an object prototype when merged downstream. */
export const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

export function fail(reason: string): never {
  throw new Error(reason);
}

export function sanitizeHeaderName(name: string): string {
  if (!/^[A-Za-z0-9!#$%&'*+.^_`|~-]{1,64}$/.test(name)) {
    fail("Invalid HTTP header name");
  }
  return name;
}

export function sanitizeHeaderValue(name: string, value: string): string {
  if (CONTROL_CHARS.test(value)) {
    fail(`Invalid control character in header "${name}"`);
  }
  if (value.length > MAX_QUERY_VALUE_LENGTH) {
    fail(`Header "${name}" value too long`);
  }
  return value;
}

function decodeRepeatedly(raw: string): string {
  let current = raw;
  for (let pass = 0; pass < 3; pass += 1) {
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

/** Percent-encode one path segment, refusing traversal and control chars. */
export function encodeSegment(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length === 0) {
    fail("Empty path parameter");
  }
  if (raw.length > 1024) {
    fail("Path parameter too long");
  }
  if (CONTROL_CHARS.test(raw)) {
    fail("Control character in path parameter");
  }
  const decoded = decodeRepeatedly(raw);
  if (decoded.includes("..") || decoded.includes("/") || decoded.includes("\\")) {
    fail("Unsafe path parameter (traversal blocked)");
  }
  return encodeURIComponent(raw);
}

/** Keep only safe, non-empty query pairs. */
export function sanitizeQuery(query: Record<string, QueryValue>): [string, string][] {
  const entries: [string, string][] = [];
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (FORBIDDEN_KEYS.has(key)) {
      fail(`Forbidden query parameter "${key}"`);
    }
    if (key.length === 0 || key.length > 256 || CONTROL_CHARS.test(key)) {
      fail("Invalid query parameter name");
    }
    const text = String(value);
    if (text.length > MAX_QUERY_VALUE_LENGTH || CONTROL_CHARS.test(text)) {
      fail(`Invalid query parameter value for "${key}"`);
    }
    entries.push([key, text]);
  }
  return entries;
}
