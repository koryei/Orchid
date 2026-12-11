/**
 * Shared hardening primitives for the Event Grid SDK and MCP server.
 *
 * Every helper is pure and dependency free and fails closed: hostile input
 * (SSRF origin overrides, path traversal, prototype pollution, CRLF header
 * injection and oversized/deeply nested payloads) is rejected before it can
 * reach `fetch`, a header bag or a Zod MCP schema.
 */

/** Object keys that can mutate a prototype chain when merged. */
export const FORBIDDEN_KEYS: ReadonlySet<string> = new Set<string>([
  "__proto__",
  "constructor",
  "prototype",
]);

/** Longest accepted path-parameter value. */
export const MAX_PATH_PARAM_LENGTH = 1024;

/** Longest accepted object key. */
export const MAX_OBJECT_KEY_LENGTH = 256;

/** Longest accepted string inside a JSON payload. */
export const MAX_STRING_LENGTH = 65_536;

/** Longest accepted query-string value. */
export const MAX_QUERY_VALUE_LENGTH = 2048;

/** Deepest accepted JSON nesting. */
export const MAX_JSON_DEPTH = 32;

/** Largest accepted JSON node count. */
export const MAX_JSON_NODES = 5000;

/** True when the text contains ASCII control characters (CRLF, NUL, DEL, ...). */
export function hasControlChars(value: string): boolean {
  return /[\u0000-\u001f\u007f]/.test(value);
}

/** Reject header values carrying CRLF or other control characters. */
export function sanitizeHeaderValue(value: string): string {
  if (hasControlChars(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Reject header names outside the RFC 7230 token grammar. */
export function sanitizeHeaderName(name: string): string {
  if (!/^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Mask a secret inside free-form text before it is logged or thrown. */
export function redact(value: string, secret: string | undefined): string {
  if (secret === undefined || secret.length < 4) {
    return value;
  }
  return value.split(secret).join("[REDACTED]");
}

/** Reject unsafe or oversized keys of a plain object. */
export function assertSafeObjectKey(key: string): void {
  if (FORBIDDEN_KEYS.has(key)) {
    throw new Error(`Unsafe object key rejected: ${key}`);
  }
  if (key.length > MAX_OBJECT_KEY_LENGTH) {
    throw new Error("Object key too long");
  }
}

/**
 * Validate the service root: only http(s), no embedded credentials, no
 * query/fragment and no control characters. Returns the normalized root.
 */
export function assertSafeBaseUrl(baseUrl: string): string {
  if (hasControlChars(baseUrl)) {
    throw new Error("Invalid base URL (control characters blocked)");
  }
  let parsed: URL;
  try {
    parsed = new URL(baseUrl);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${parsed.protocol}`);
  }
  if (parsed.username.length > 0 || parsed.password.length > 0) {
    throw new Error("Invalid base URL (embedded credentials blocked)");
  }
  if (parsed.search.length > 0 || parsed.hash.length > 0) {
    throw new Error("Invalid base URL (query and fragment blocked)");
  }
  return parsed.toString().replace(/\/+$/, "");
}

/** Decode percent-encoding repeatedly (up to three rounds) to defeat double encoding. */
function decodePercentEncoding(value: string): string {
  let current = value;
  for (let round = 0; round < 3; round += 1) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      throw new Error("malformed percent-encoding");
    }
    if (next === current) {
      return current;
    }
    current = next;
  }
  return current;
}

/**
 * Validate and expand one path parameter.
 *
 * `../`, `..`, `%2e%2e`, `%252e%252e`, backslashes and encoded slashes are all
 * rejected after full decoding. Values are re-encoded with
 * `encodeURIComponent` unless the OpenAPI parameter opts out (`scope`), in
 * which case the raw path is returned and `?`/`#` injection is blocked too.
 */
export function sanitizePathParam(key: string, value: string, skipEncode: boolean): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  if (value.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error(`Invalid path parameter ${key} (value too long)`);
  }
  if (hasControlChars(value) || value.includes("\\")) {
    throw new Error(`Invalid path parameter ${key} (control characters blocked)`);
  }
  let decoded: string;
  try {
    decoded = decodePercentEncoding(value);
  } catch {
    throw new Error(`Invalid path parameter ${key} (malformed percent-encoding)`);
  }
  if (hasControlChars(decoded)) {
    throw new Error(`Invalid path parameter ${key} (control characters blocked)`);
  }
  for (const segment of decoded.split("/")) {
    if (segment === "." || segment === "..") {
      throw new Error(`Invalid path parameter ${key} (path traversal blocked)`);
    }
  }
  if (skipEncode) {
    if (/[?#]/.test(decoded)) {
      throw new Error(`Invalid path parameter ${key} (query or fragment injection blocked)`);
    }
    return decoded.replace(/^\/+|\/+$/g, "");
  }
  return encodeURIComponent(decoded);
}

/** Recursively reject prototype-polluting keys and oversized JSON values. */
export function assertSafeJson(value: unknown, depth = 0): void {
  if (depth > MAX_JSON_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (typeof value === "string") {
    if (value.length > MAX_STRING_LENGTH) {
      throw new Error("Payload string too long");
    }
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertSafeJson(item, depth + 1);
    }
    return;
  }
  if (value !== null && typeof value === "object") {
    const record = value as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      assertSafeObjectKey(key);
      assertSafeJson(record[key], depth + 1);
    }
  }
}

/**
 * Bounded, non-recursive JSON walk used by Zod refinements: rejects forbidden
 * keys, excessive depth, excessive node count and oversized strings.
 */
export function isBoundedJson(
  value: unknown,
  maxDepth: number = MAX_JSON_DEPTH,
  maxNodes: number = MAX_JSON_NODES
): boolean {
  const stack: { value: unknown; depth: number }[] = [{ value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > maxNodes || entry.depth > maxDepth) {
      return false;
    }
    const current = entry.value;
    if (typeof current === "string") {
      if (current.length > MAX_STRING_LENGTH) {
        return false;
      }
      continue;
    }
    if (Array.isArray(current)) {
      for (const item of current) {
        stack.push({ value: item, depth: entry.depth + 1 });
      }
      continue;
    }
    if (current !== null && typeof current === "object") {
      const record = current as Record<string, unknown>;
      for (const key of Object.keys(record)) {
        if (FORBIDDEN_KEYS.has(key) || key.length > MAX_OBJECT_KEY_LENGTH) {
          return false;
        }
        stack.push({ value: record[key], depth: entry.depth + 1 });
      }
    }
  }
  return true;
}
