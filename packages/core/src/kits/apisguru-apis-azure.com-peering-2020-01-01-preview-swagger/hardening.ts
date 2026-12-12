/**
 * Request-shaping and payload hardening shared by the Azure Peering SDK and
 * its MCP server: header, path-segment and query sanitizers, prototype-safe
 * JSON copying and credential redaction.
 */
import type { QueryValue } from "./types";

/** Longest accepted query or header value. */
export const MAX_QUERY_VALUE_LENGTH = 2048;
/** Control characters that are never valid on the wire. */
export const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
/** Keys that can mutate an object prototype when merged downstream. */
export const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

const SECRET_PATTERNS: readonly (readonly [RegExp, string])[] = [
  [/(bearer\s+)[\w.~+/-]{8,}=*/gi, "$1[REDACTED]"],
  [
    /((?:api[-_]?key|access[-_]?token|refresh[-_]?token|token|secret|password|sig|sharedaccesskey|authorization)[=:\s"']+)[\w.~+/=-]{8,}/gi,
    "$1[REDACTED]",
  ],
];

/** Throws a plain `Error`; used where a value must be rejected. */
export function fail(reason: string): never {
  throw new Error(reason);
}

/** Rejects header names that are not RFC 7230 tokens. */
export function sanitizeHeaderName(name: string): string {
  if (!/^[A-Za-z0-9!#$%&'*+.^_`|~-]{1,64}$/.test(name)) {
    fail("Invalid HTTP header name");
  }
  return name;
}

/** Rejects header values carrying control characters or excessive length. */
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

/** Mask credential-looking substrings before a message reaches a log. */
export function redactSecrets(input: string): string {
  let output = input;
  for (const [pattern, replacement] of SECRET_PATTERNS) {
    output = output.replace(pattern, replacement);
  }
  return output;
}

/**
 * Deep-copy a JSON value while rejecting prototype-polluting keys, excessive
 * nesting depth and oversized arrays.
 */
export function sanitizeJsonValue(value: unknown, maxDepth: number = 24): unknown {
  const walk = (current: unknown, depth: number): unknown => {
    if (depth > maxDepth) {
      fail("JSON payload nesting too deep");
    }
    if (current === null || typeof current !== "object") {
      return current;
    }
    if (Array.isArray(current)) {
      if (current.length > 1000) {
        fail("JSON payload array too large");
      }
      return current.map((entry) => walk(entry, depth + 1));
    }
    const source: Record<string, unknown> = current as Record<string, unknown>;
    const copy: Record<string, unknown> = {};
    for (const key of Object.keys(source)) {
      if (FORBIDDEN_KEYS.has(key)) {
        fail(`Forbidden payload key "${key}"`);
      }
      copy[key] = walk(source[key], depth + 1);
    }
    return copy;
  };
  return walk(value, 0);
}

/** `JSON.parse` reviver that drops polluting keys instead of honouring them. */
export function reviveSafely(key: string, value: unknown): unknown {
  return FORBIDDEN_KEYS.has(key) ? undefined : value;
}

/** Resolve after a delay, used by the retry policy. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
