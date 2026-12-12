/**
 * Defensive primitives shared by the zero-dependency SDK transport and the
 * semantic MCP server.
 *
 * Every check here is intentionally iterative and uses only linear-time
 * regular expressions, so hostile input cannot trigger catastrophic
 * backtracking, unbounded recursion, or stack exhaustion.
 */

/** Maximum accepted length of a single string crossing the trust boundary. */
export const MAX_STRING_LENGTH = 1_048_576;
/** Maximum accepted nesting depth of an inbound JSON payload. */
export const MAX_JSON_DEPTH = 12;
/** Maximum accepted number of keys in one JSON object. */
export const MAX_OBJECT_KEYS = 256;
/** Maximum accepted number of elements in one JSON array. */
export const MAX_ARRAY_ITEMS = 1_024;
/** Maximum accepted size in bytes of an HTTP response body. */
export const MAX_RESPONSE_BYTES = 8 * 1024 * 1024;
/** Maximum accepted length of a header name or header value. */
export const MAX_HEADER_LENGTH = 8_192;

/** Hard ceiling on the number of nodes visited while walking a payload. */
const NODE_BUDGET = MAX_ARRAY_ITEMS * MAX_OBJECT_KEYS;

/** Property names that can rewrite an object prototype when assigned. */
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Any C0/C1 control character, including CR, LF and NUL. */
const CONTROL_CHAR = /[\u0000-\u001f\u007f]/;

/** A `..` or `.` path segment delimited by a slash or a backslash. */
const TRAVERSAL_SEGMENT = /(?:^|[\\/])\.{1,2}(?:[\\/]|$)/;

/** Percent-encoded traversal primitives: `%2e`, `%2f`, `%5c`, `%00`. */
const ENCODED_TRAVERSAL = /%2e|%2f|%5c|%00/i;

/** RFC 7230 `token` grammar for header field names. */
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;

/** A value made only of dots, which collapses to a parent directory. */
const DOTS_ONLY = /^\.+$/;

/** A URI scheme followed by `:`, which the URL parser would treat as absolute. */
const URI_SCHEME = /^[a-z][a-z0-9+.-]*:/i;

/** `Bearer <credential>` occurrences in free text. */
const BEARER_SECRET = /(bearer\s+)[A-Za-z0-9._~+/=-]+/gi;

/** JSON Web Token shaped credentials. */
const JWT_SECRET = /\beyJ[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{4,}/g;

/** `key=value` / `key: value` pairs whose key names a credential. */
const SECRET_PAIR =
  /((?:authorization|password|passwd|secret|token|api[-_]?key|account[-_]?key|shared[-_]?access[-_]?signature|sig|sas)\s*[=:]\s*)("(?:[^"\\]|\\.)*"|'[^']*'|[^\s,;&}]+)/gi;

/** True when a property name can rewrite a prototype. */
export function isForbiddenKey(key: string): boolean {
  return FORBIDDEN_KEYS.has(key);
}

/**
 * Walk a value iteratively and reject prototype-polluting keys, custom
 * prototypes, excessive nesting, and oversized strings or containers.
 */
export function assertSafeJsonValue(value: unknown, label = "payload"): void {
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }];
  let visited = 0;
  while (stack.length > 0) {
    const current = stack.pop();
    if (current === undefined) {
      break;
    }
    visited += 1;
    if (visited > NODE_BUDGET) {
      throw new Error(`Payload too large: ${label}`);
    }
    if (current.depth > MAX_JSON_DEPTH) {
      throw new Error(`Payload nesting too deep: ${label}`);
    }
    const node = current.node;
    if (typeof node === "string") {
      if (node.length > MAX_STRING_LENGTH) {
        throw new Error(`Payload string too long: ${label}`);
      }
      continue;
    }
    if (node === null || typeof node !== "object") {
      continue;
    }
    if (Array.isArray(node)) {
      if (node.length > MAX_ARRAY_ITEMS) {
        throw new Error(`Payload array too large: ${label}`);
      }
      for (const item of node) {
        stack.push({ node: item, depth: current.depth + 1 });
      }
      continue;
    }
    const prototype: unknown = Object.getPrototypeOf(node);
    if (prototype !== Object.prototype && prototype !== null) {
      throw new Error(`Prototype pollution blocked: ${label} has a custom prototype`);
    }
    const entries = Object.entries(node as Record<string, unknown>);
    if (entries.length > MAX_OBJECT_KEYS) {
      throw new Error(`Payload object too large: ${label}`);
    }
    for (const [key, child] of entries) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error(`Prototype pollution blocked: ${label} contains key "${key}"`);
      }
      if (key.length > 128) {
        throw new Error(`Payload key too long: ${label}`);
      }
      stack.push({ node: child, depth: current.depth + 1 });
    }
  }
}

/**
 * Parse JSON while dropping any key that could rewrite a prototype.
 *
 * The reviver runs bottom-up, so a hostile `__proto__` member is discarded
 * before it is ever assigned onto a parent object.
 */
export function safeJsonParse(text: string): unknown {
  if (text.length > MAX_RESPONSE_BYTES) {
    throw new Error("Response body exceeds the maximum accepted size");
  }
  return JSON.parse(text, (key: string, value: unknown) =>
    FORBIDDEN_KEYS.has(key) ? undefined : value
  ) as unknown;
}

/** Validate a header field name against the RFC 7230 token grammar. */
export function assertHeaderName(name: string): string {
  if (name.length === 0 || name.length > MAX_HEADER_LENGTH || !HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name: ${name.slice(0, 40)}`);
  }
  if (FORBIDDEN_KEYS.has(name.toLowerCase())) {
    throw new Error(`Invalid header name: ${name.slice(0, 40)}`);
  }
  return name;
}

/** Reject CRLF, NUL, and other control characters in a header value. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (/[\u0001-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  if (value.length > MAX_HEADER_LENGTH) {
    throw new Error("Header value too long");
  }
  return value;
}

/**
 * Encode one path parameter, rejecting traversal and origin-escape payloads.
 *
 * Raw `..`, encoded `%2e`/`%2f`/`%5c`, backslashes, control characters, and
 * values the URL parser would read as an absolute URI are all refused before
 * percent-encoding, so a parameter can never address a sibling or parent
 * resource, and can never retarget the request origin.
 */
export function encodePathSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (value.length > MAX_STRING_LENGTH) {
    throw new Error(`Path parameter too long: ${label}`);
  }
  if (CONTROL_CHAR.test(value)) {
    throw new Error(`Invalid control character in path parameter: ${label}`);
  }
  if (URI_SCHEME.test(value)) {
    throw new Error(`Absolute URI blocked in path parameter: ${label}`);
  }
  if (
    ENCODED_TRAVERSAL.test(value) ||
    TRAVERSAL_SEGMENT.test(value) ||
    DOTS_ONLY.test(value) ||
    value.includes("\\")
  ) {
    throw new Error(`Path traversal blocked in path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

/**
 * Parse an API root and reject credential, query, fragment, and opaque-origin
 * smuggling.
 *
 * The scheme itself is re-checked when a request URL is built, so a client may
 * be constructed with any parseable network root and every request still has
 * to be `http:`/`https:` and same-origin.
 */
export function assertSafeBaseUrl(baseUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(baseUrl);
  } catch {
    throw new Error(`Invalid base URL: ${baseUrl.slice(0, 120)}`);
  }
  if (parsed.origin === "null") {
    throw new Error("Base URL must have a network origin");
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new Error("Base URL must not embed credentials");
  }
  if (parsed.search !== "" || parsed.hash !== "") {
    throw new Error("Base URL must not contain a query or fragment");
  }
  return parsed;
}

/** Validate a query-string parameter name. */
export function assertQueryKey(key: string): string {
  if (key.length === 0 || key.length > 128 || CONTROL_CHAR.test(key) || FORBIDDEN_KEYS.has(key)) {
    throw new Error(`Invalid query parameter name: ${key.slice(0, 40)}`);
  }
  return key;
}

/** Validate a query-string parameter value before URL encoding. */
export function assertQueryValue(value: string): string {
  if (value.length > MAX_STRING_LENGTH) {
    throw new Error("Query parameter value too long");
  }
  if (CONTROL_CHAR.test(value)) {
    throw new Error("Invalid control character in query parameter value");
  }
  return value;
}

/** Validate a request body, then serialize it to JSON. */
export function serializeJsonBody(body: unknown): string {
  assertSafeJsonValue(body, "request body");
  return JSON.stringify(body);
}

/** Remove credentials from free text before it reaches a message or a log. */
export function redactSecrets(text: string): string {
  return text
    .replace(BEARER_SECRET, "$1[REDACTED]")
    .replace(JWT_SECRET, "[REDACTED]")
    .replace(SECRET_PAIR, "$1[REDACTED]");
}
