/**
 * Hardening primitives shared by the SDK client and the semantic MCP server:
 * path-parameter validation, header sanitisation, secret redaction and
 * prototype-pollution-safe JSON normalisation.
 */

/** Longest accepted path parameter value. */
export const MAX_PATH_PARAM_LENGTH = 512;
/** Longest accepted query parameter value. */
export const MAX_QUERY_VALUE_LENGTH = 2048;
/** Longest accepted query parameter name or JSON object key. */
export const MAX_KEY_LENGTH = 128;
/** Maximum number of query parameters accepted on one request. */
export const MAX_QUERY_KEYS = 32;
/** Maximum JSON nesting depth accepted for request bodies. */
export const MAX_JSON_DEPTH = 12;
/** Maximum serialised request body size in bytes. */
export const MAX_JSON_BYTES = 1024 * 1024;
/** Maximum number of entries accepted inside one JSON array or object. */
export const MAX_JSON_ENTRIES = 10000;

const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/;
const PATH_SEPARATORS = /[/\\]/;
const DOT_SEGMENT = /^(?:\.|\.\.)$/;
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const MAX_DECODE_ROUNDS = 4;

/** Does the text contain ASCII control characters (CR, LF, NUL, ...)? */
export function hasControlCharacters(value: string): boolean {
  return CONTROL_CHARACTERS.test(value);
}

/** Is this object key a prototype-pollution vector? */
export function isForbiddenKey(key: string): boolean {
  return FORBIDDEN_KEYS.has(key);
}

function decodeOnce(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** Fully decode a value (bounded rounds) so encoded traversal is visible. */
function decodeFully(value: string): string {
  let current = value;
  for (let round = 0; round < MAX_DECODE_ROUNDS; round += 1) {
    const next = decodeOnce(current);
    if (next === current) {
      return current;
    }
    current = next;
  }
  return current;
}

/**
 * Validate and percent-encode one OpenAPI path parameter.
 *
 * Rejects empty values, control characters, path separators and `.`/`..` dot
 * segments in any percent-encoded form, so a hostile parameter can never
 * escape its URL segment.
 */
export function encodePathParam(name: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Invalid path parameter ${name}: value is empty`);
  }
  if (value.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error(`Invalid path parameter ${name}: value exceeds ${MAX_PATH_PARAM_LENGTH} characters`);
  }
  if (hasControlCharacters(value)) {
    throw new Error(`Invalid path parameter ${name}: control characters are not allowed`);
  }
  const decoded = decodeFully(value);
  if (hasControlCharacters(decoded)) {
    throw new Error(`Invalid path parameter ${name}: control characters are not allowed`);
  }
  if (PATH_SEPARATORS.test(decoded)) {
    throw new Error(`Invalid path parameter ${name}: path separators are not allowed`);
  }
  if (DOT_SEGMENT.test(decoded) || DOT_SEGMENT.test(value)) {
    throw new Error(`Invalid path parameter ${name}: dot segments are not allowed`);
  }
  return encodeURIComponent(value);
}

/** Validate a header name against the RFC 7230 token grammar. */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name: ${name.slice(0, 64)}`);
  }
  return name;
}

/** Reject header values that could inject extra headers or response lines. */
export function sanitizeHeaderValue(value: string): string {
  if (CONTROL_CHARACTERS.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Remove a secret from text before it reaches an error message or a log. */
export function redact(text: string, secret: string | undefined): string {
  if (secret === undefined || secret.length < 4) {
    return text;
  }
  return text.split(secret).join("[REDACTED]");
}

/**
 * Deep-copy a JSON value while dropping prototype-polluting keys and bounding
 * the nesting depth, so attacker-controlled payloads stay inert data.
 */
export function sanitizeJson(value: unknown, depth = 0): unknown {
  if (depth > MAX_JSON_DEPTH) {
    throw new Error(`JSON payload exceeds maximum nesting depth of ${MAX_JSON_DEPTH}`);
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    if (value.length > MAX_JSON_ENTRIES) {
      throw new Error("JSON payload exceeds maximum array length");
    }
    return value.map((entry) => sanitizeJson(entry, depth + 1));
  }
  const source = value as Record<string, unknown>;
  const target: Record<string, unknown> = {};
  for (const key of Object.keys(source)) {
    if (FORBIDDEN_KEYS.has(key)) {
      continue;
    }
    target[key] = sanitizeJson(source[key], depth + 1);
  }
  return target;
}

/** One primitive query-string value. */
export type QueryPrimitive = string | number | boolean;

/**
 * Validate a query-string bag and return only primitive, bounded values.
 * Prototype-polluting keys are dropped instead of being forwarded.
 */
export function sanitizeQuery(query: Record<string, unknown>): Record<string, QueryPrimitive> {
  const result: Record<string, QueryPrimitive> = {};
  let count = 0;
  for (const [key, value] of Object.entries(query)) {
    if (FORBIDDEN_KEYS.has(key)) {
      continue;
    }
    if (value === undefined || value === null || value === "") {
      continue;
    }
    count += 1;
    if (count > MAX_QUERY_KEYS) {
      throw new Error(`Too many query parameters (maximum ${MAX_QUERY_KEYS})`);
    }
    if (key.length === 0 || key.length > MAX_KEY_LENGTH) {
      throw new Error(`Invalid query parameter name: ${key.slice(0, 32)}`);
    }
    if (hasControlCharacters(key)) {
      throw new Error("Invalid query parameter name: control characters are not allowed");
    }
    if (typeof value === "string") {
      if (value.length > MAX_QUERY_VALUE_LENGTH) {
        throw new Error(`Query parameter ${key} exceeds ${MAX_QUERY_VALUE_LENGTH} characters`);
      }
      if (hasControlCharacters(value)) {
        throw new Error(`Query parameter ${key} contains control characters`);
      }
      result[key] = value;
    } else if (typeof value === "number") {
      if (!Number.isFinite(value)) {
        throw new Error(`Query parameter ${key} must be a finite number`);
      }
      result[key] = value;
    } else if (typeof value === "boolean") {
      result[key] = value;
    } else {
      throw new Error(`Query parameter ${key} has an unsupported type`);
    }
  }
  return result;
}

/**
 * Iteratively verify that a JSON value is bounded in depth, size and entry
 * count. Iterative on purpose: a recursive walk would overflow the stack on a
 * deeply nested hostile payload. Cyclic inputs terminate via the `seen` set.
 */
export function isBoundedJson(value: unknown): boolean {
  const seen = new Set<object>();
  const stack: { value: unknown; depth: number }[] = [{ value, depth: 0 }];
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      return false;
    }
    if (entry.depth > MAX_JSON_DEPTH) {
      return false;
    }
    const current = entry.value;
    if (typeof current === "string") {
      if (current.length > MAX_JSON_BYTES) {
        return false;
      }
      continue;
    }
    if (current === null || typeof current !== "object") {
      continue;
    }
    if (seen.has(current)) {
      continue;
    }
    seen.add(current);
    if (Array.isArray(current)) {
      if (current.length > MAX_JSON_ENTRIES) {
        return false;
      }
      for (const item of current) {
        stack.push({ value: item, depth: entry.depth + 1 });
      }
      continue;
    }
    const keys = Object.keys(current);
    if (keys.length > MAX_JSON_ENTRIES) {
      return false;
    }
    for (const key of keys) {
      if (key.length > MAX_KEY_LENGTH) {
        return false;
      }
      stack.push({ value: (current as Record<string, unknown>)[key], depth: entry.depth + 1 });
    }
  }
  return true;
}
