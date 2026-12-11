/**
 * Input-hardening primitives shared by the SDK client and the MCP server.
 *
 * Every helper is pure, zero-dependency and rejects hostile input by throwing
 * an error whose message never echoes the offending value.
 */

/** Maximum accepted length of a single path parameter. */
export const MAX_PATH_PARAM_LENGTH = 256;
/** Maximum accepted length of a single query parameter value. */
export const MAX_QUERY_VALUE_LENGTH = 2_048;
/** Maximum accepted nesting depth of a JSON request body. */
export const MAX_JSON_DEPTH = 16;
/** Maximum accepted serialized size of a JSON request body, in bytes. */
export const MAX_JSON_BYTES = 1_048_576;
/** Maximum accepted number of nodes visited while inspecting a JSON payload. */
export const MAX_JSON_NODES = 100_000;

/** Path values accepted by the templated routes. */
export type PathSegment = string | number | boolean;

const UNSAFE_PATH_SEGMENT = /(?:\.\.|[/\\@\u0000-\u001f\u007f])/;
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const HEADER_NAME_PATTERN = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const CONTROL_CHAR_PATTERN = /[\u0000-\u0008\u000a-\u001f\u007f]/;
const QUERY_KEY_PATTERN = /^[A-Za-z][\w.-]*$/;

function decodeOnce(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/**
 * Reject path-parameter values that could escape their URL segment.
 *
 * Rejects raw and repeatedly percent-encoded `..`, slashes, backslashes,
 * userinfo separators, NUL bytes and control characters, then percent-encodes
 * the value.
 */
export function assertSafePathParam(name: string, value: PathSegment): string {
  const raw = String(value);
  if (raw.length === 0 || raw.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error(`Invalid length for path parameter: ${name}`);
  }
  let probe = raw;
  for (let round = 0; round < 5; round += 1) {
    if (UNSAFE_PATH_SEGMENT.test(probe)) {
      throw new Error(`Unsafe path parameter: ${name}`);
    }
    const decoded = decodeOnce(probe);
    if (decoded === probe) {
      break;
    }
    probe = decoded;
  }
  return encodeURIComponent(raw);
}

/**
 * Reject header names or values that could split the HTTP message.
 *
 * Error messages name the offending header but never echo its value, so a
 * credential placed in a header can not leak through an exception.
 */
export function assertSafeHeaderValue(name: string, value: string): string {
  if (!HEADER_NAME_PATTERN.test(name)) {
    throw new Error(`Invalid header name: ${name}`);
  }
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (CONTROL_CHAR_PATTERN.test(value)) {
    throw new Error(`Invalid control character in header: ${name}`);
  }
  if (value.length > 8_192) {
    throw new Error(`Header value too long: ${name}`);
  }
  return value;
}

/** Reject query keys that could pollute a prototype or break the URL. */
export function assertSafeQueryKey(key: string): string {
  if (FORBIDDEN_KEYS.has(key)) {
    throw new Error(`Forbidden query parameter: ${key}`);
  }
  if (!QUERY_KEY_PATTERN.test(key)) {
    throw new Error(`Invalid query parameter name: ${key}`);
  }
  return key;
}

/** Reject query values that are oversized or carry control characters. */
export function assertSafeQueryValue(key: string, value: string): string {
  if (value.length > MAX_QUERY_VALUE_LENGTH) {
    throw new Error(`Query parameter too long: ${key}`);
  }
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error(`Invalid control character in query parameter: ${key}`);
  }
  return value;
}

/**
 * Reject prototype-polluting keys, excessive nesting and huge payloads.
 *
 * Iterative on purpose: a hostile payload can not exhaust the call stack.
 */
export function assertSafeJsonPayload(value: unknown): void {
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }];
  let visited = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (!entry) {
      break;
    }
    visited += 1;
    if (visited > MAX_JSON_NODES) {
      throw new Error("JSON payload has too many nodes");
    }
    if (entry.depth > MAX_JSON_DEPTH) {
      throw new Error("JSON payload is nested too deeply");
    }
    if (Array.isArray(entry.node)) {
      for (const item of entry.node) {
        stack.push({ node: item, depth: entry.depth + 1 });
      }
    } else if (entry.node !== null && typeof entry.node === "object") {
      for (const [key, item] of Object.entries(entry.node)) {
        if (FORBIDDEN_KEYS.has(key)) {
          throw new Error(`Forbidden JSON key: ${key}`);
        }
        stack.push({ node: item, depth: entry.depth + 1 });
      }
    }
  }
}

/** Replace a secret inside arbitrary response data so it can never be logged. */
export function redactSecrets(value: unknown, secret: string | undefined, depth = 0): unknown {
  if (!secret) {
    return value;
  }
  if (depth > 8) {
    return "[redacted]";
  }
  if (typeof value === "string") {
    return value.split(secret).join("[redacted]");
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactSecrets(item, secret, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      if (FORBIDDEN_KEYS.has(key)) {
        continue;
      }
      Object.defineProperty(out, key, {
        value: redactSecrets(item, secret, depth + 1),
        enumerable: true,
        writable: true,
        configurable: true,
      });
    }
    return out;
  }
  return value;
}
