/**
 * Hostile-input guards shared by the SDK client and the MCP schemas.
 *
 * Every helper either returns a neutralised value or throws; error messages
 * describe the *class* of the problem and never echo the offending value, so a
 * token or hostile payload can never leak through an error string.
 */

/** Maximum accepted length of a single path/query/header value. */
export const MAX_VALUE_LENGTH = 2048;

/** Maximum accepted length of one string inside a request body. */
export const MAX_BODY_STRING = 65_536;

/** Maximum accepted JSON nesting depth of a request body. */
export const MAX_BODY_DEPTH = 16;

/** Maximum accepted number of keys/nodes in a request body. */
export const MAX_BODY_NODES = 4096;

const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** Longest dotted chain accepted in a query-string key. */
const MAX_KEY_SEGMENTS = 8;

/**
 * Throw when a string carries control characters (CR, LF, NUL, ...).
 * The message names the parameter only, never the value.
 */
export function assertNoControlChars(value: string, label = "value"): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Invalid control character in ${label}`);
  }
  return value;
}

/** Throw when a header value would inject a header or split the request. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value) || CONTROL_CHARS.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Throw when a header name is not an RFC 7230 token. */
export function assertHeaderName(name: string): string {
  if (!/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

function isDangerous(segment: string): boolean {
  return (
    segment === "." ||
    segment === ".." ||
    segment.includes("/") ||
    segment.includes("\\") ||
    CONTROL_CHARS.test(segment)
  );
}

/**
 * True when a path value is a traversal attempt: a dot segment (raw or
 * double-encoded), an encoded separator, a backslash or a control character.
 */
export function isTraversalSegment(segment: string): boolean {
  if (segment.length === 0) {
    return true;
  }
  let decoded = segment;
  for (let round = 0; round < 3; round += 1) {
    if (isDangerous(decoded)) {
      return true;
    }
    let next: string;
    try {
      next = decodeURIComponent(decoded);
    } catch {
      return true;
    }
    if (next === decoded) {
      return false;
    }
    decoded = next;
  }
  return isDangerous(decoded);
}

/** Validate and percent-encode one path parameter value. */
export function encodePathValue(name: string, value: string | number): string {
  const raw = String(value);
  if (raw.length === 0 || raw.length > MAX_VALUE_LENGTH) {
    throw new Error(`Invalid length for path parameter: ${name}`);
  }
  if (isTraversalSegment(raw)) {
    throw new Error(`Path traversal blocked in path parameter: ${name}`);
  }
  return encodeURIComponent(raw);
}

/**
 * Validate a query-string key: no prototype-pollution segments, no control
 * characters, a bounded number of dotted segments.
 */
export function assertQueryKey(key: string): string {
  if (key.length === 0 || key.length > 256) {
    throw new Error("Invalid query parameter name length");
  }
  assertNoControlChars(key, "query parameter name");
  const segments = key.split(/[.[\]]+/).filter(Boolean);
  if (segments.length > MAX_KEY_SEGMENTS) {
    throw new Error("Query parameter name is too deeply nested");
  }
  for (const segment of segments) {
    if (FORBIDDEN_KEYS.has(segment)) {
      throw new Error("Prototype pollution blocked in query parameter name");
    }
  }
  return key;
}

/** Validate one query value: bounded length, no control characters. */
export function assertQueryValue(key: string, value: string): string {
  if (value.length > MAX_VALUE_LENGTH) {
    throw new Error(`Query parameter value too long: ${key}`);
  }
  assertNoControlChars(value, `query parameter ${key}`);
  return value;
}

/**
 * Walk a JSON-like value and reject prototype-pollution keys, cycles,
 * oversized strings, excessive depth and excessive size.
 * Returns the number of visited nodes.
 */
export function assertSafePayload(value: unknown, label = "request body"): number {
  let nodes = 0;
  const seen = new Set<object>();
  const walk = (node: unknown, depth: number): void => {
    nodes += 1;
    if (nodes > MAX_BODY_NODES) {
      throw new Error(`Payload too large for ${label}`);
    }
    if (depth > MAX_BODY_DEPTH) {
      throw new Error(`Payload too deeply nested for ${label}`);
    }
    if (typeof node === "string") {
      if (node.length > MAX_BODY_STRING) {
        throw new Error(`Payload string too long for ${label}`);
      }
      return;
    }
    if (node === null || typeof node !== "object") {
      return;
    }
    if (seen.has(node)) {
      throw new Error(`Cyclic payload rejected for ${label}`);
    }
    seen.add(node);
    if (Array.isArray(node)) {
      for (const entry of node) {
        walk(entry, depth + 1);
      }
    } else {
      for (const [key, entry] of Object.entries(node as Record<string, unknown>)) {
        assertNoControlChars(key, `${label} key`);
        if (FORBIDDEN_KEYS.has(key)) {
          throw new Error(`Prototype pollution blocked in ${label}`);
        }
        walk(entry, depth + 1);
      }
    }
    seen.delete(node);
  };
  walk(value, 0);
  return nodes;
}

/** Normalise a base URL: only http(s), no credentials, no query/fragment. */
export function assertBaseUrl(baseUrl: string): URL {
  let url: URL;
  try {
    url = new URL(baseUrl);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.username.length > 0 || url.password.length > 0) {
    throw new Error("Base URL must not contain credentials");
  }
  if (url.search.length > 0 || url.hash.length > 0) {
    throw new Error("Base URL must not contain a query string or fragment");
  }
  return url;
}

/** Enforce same-origin resolution: the built URL must keep the base origin. */
export function assertSameOrigin(url: URL, origin: string): URL {
  if (url.origin !== origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  if (url.username.length > 0 || url.password.length > 0) {
    throw new Error("URL must not contain credentials");
  }
  return url;
}

/**
 * Redact anything that looks like a bearer token, a password field or a long
 * opaque secret from a message before it is surfaced to a caller.
 */
export function redactSecrets(message: string): string {
  return message
    .replace(/(bearer)\s+[A-Za-z0-9._~+/=-]+/gi, "$1 [REDACTED]")
    .replace(
      /("?(?:password|passwd|secret|token|access_token|refresh_token|apiKey|api_key)"?\s*[:=]\s*)("[^"]*"|'[^']*'|[^\s,;}&]+)/gi,
      "$1[REDACTED]"
    )
    .replace(/\b[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g, "[REDACTED]");
}
