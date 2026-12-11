/**
 * Hardening helpers shared by the SDK client and the MCP server.
 *
 * Every helper here is deliberately dependency-free so that `src/client.ts`
 * stays a zero-runtime-dependency entry point. The URL builders live here too
 * so that origin pinning, path-traversal rejection and query sanitisation are
 * a single audited surface.
 */

/** Maximum length accepted for a single untrusted string field. */
export const MAX_STRING_LENGTH = 8_192;

/** Maximum number of elements accepted in a single untrusted array. */
export const MAX_ARRAY_LENGTH = 1_024;

/** Maximum nesting depth accepted for a JSON payload or tool argument. */
export const MAX_JSON_DEPTH = 12;

/** Maximum number of nodes accepted for a single tool argument tree. */
export const MAX_JSON_NODES = 5_000;

/** Property names that can rewrite an object's prototype chain. */
const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "prototype", "constructor"]);

/** Query parameters whose values are credentials and must never be logged. */
const SECRET_QUERY_KEYS: ReadonlySet<string> = new Set([
  "access_token",
  "api_key",
  "apikey",
  "client_secret",
  "id_token",
  "key",
  "oauth_token",
  "refresh_token",
  "token",
]);

/** RFC 7230 `token` production, the only characters legal in a header name. */
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

/** Placeholder substituted for redacted material. */
export const REDACTED = "[redacted]";

/**
 * Characters RFC 3986 allows unencoded inside a path segment: unreserved
 * characters plus sub-delims and `:`/`@` (Google resource names use `:` for
 * version qualifiers, e.g. `nginx@sha256:abc`).
 */
const SAFE_SEGMENT_CHARS: Record<string, string> = {
  "%3A": ":",
  "%40": "@",
  "%21": "!",
  "%24": "$",
  "%26": "&",
  "%27": "'",
  "%28": "(",
  "%29": ")",
  "%2A": "*",
  "%2B": "+",
  "%2C": ",",
  "%3B": ";",
  "%3D": "=",
};

/** Returns true when `value` contains a byte that could split a header. */
export function hasControlChars(value: string): boolean {
  return /[\r\n\0]/.test(value);
}

/** Validates a header name, rejecting separators and injected field names. */
export function assertHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name: ${JSON.stringify(name.slice(0, 64))}`);
  }
  return name;
}

/** Validates a header value, rejecting CR, LF and NUL injection. */
export function assertHeaderValue(name: string, value: string): string {
  if (hasControlChars(value)) {
    throw new Error(`Refusing to send header ${JSON.stringify(name)} containing CR or LF`);
  }
  return value;
}

/** Validates a query parameter name against prototype-polluting keys. */
export function assertQueryKey(key: string): string {
  if (UNSAFE_KEYS.has(key)) {
    throw new Error(`Refusing unsafe query parameter name: ${JSON.stringify(key)}`);
  }
  if (key.length === 0 || key.length > 256) {
    throw new Error("Query parameter name has an invalid length");
  }
  return key;
}

/** Scrubs credential query parameters out of a URL before it reaches a message. */
export function redactUrl(raw: string): string {
  const queryStart = raw.indexOf("?");
  if (queryStart < 0) {
    return raw;
  }
  const head = raw.slice(0, queryStart);
  const params = new URLSearchParams(raw.slice(queryStart + 1));
  const parts: string[] = [];
  for (const [key, value] of params) {
    const shown = SECRET_QUERY_KEYS.has(key.toLowerCase()) ? REDACTED : value;
    parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(shown)}`);
  }
  return `${head}?${parts.join("&")}`;
}

/** Removes any literal occurrence of a live credential from a message. */
export function redactSecret(text: string, secret?: string): string {
  if (!secret || secret.length < 4) {
    return text;
  }
  return text.split(secret).join(REDACTED);
}

/**
 * Deep-copies a JSON value while dropping prototype-polluting keys, bounding
 * depth, string length and array length. Throws on any budget violation.
 */
export function sanitizeJson(value: unknown, depth = 0): unknown {
  if (depth > MAX_JSON_DEPTH) {
    throw new Error(`JSON payload exceeds the maximum nesting depth of ${MAX_JSON_DEPTH}`);
  }
  if (value === null || value === undefined) {
    return value;
  }
  if (typeof value === "string") {
    if (value.length > MAX_STRING_LENGTH) {
      throw new Error(`JSON string exceeds the maximum length of ${MAX_STRING_LENGTH}`);
    }
    return value;
  }
  if (typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    if (value.length > MAX_ARRAY_LENGTH) {
      throw new Error(`JSON array exceeds the maximum length of ${MAX_ARRAY_LENGTH}`);
    }
    return value.map((item) => sanitizeJson(item, depth + 1));
  }
  const source = value as Record<string, unknown>;
  const clean: Record<string, unknown> = {};
  for (const key of Object.keys(source)) {
    if (UNSAFE_KEYS.has(key)) {
      continue;
    }
    Object.defineProperty(clean, key, {
      value: sanitizeJson(source[key], depth + 1),
      enumerable: true,
      writable: true,
      configurable: true,
    });
  }
  return clean;
}

/** Enforces the depth and node budget of an untrusted argument tree. */
export function assertBoundedTree(value: unknown): void {
  let nodes = 0;
  const walk = (node: unknown, depth: number): void => {
    nodes += 1;
    if (nodes > MAX_JSON_NODES) {
      throw new Error(`Input exceeds the maximum node budget of ${MAX_JSON_NODES}`);
    }
    if (depth > MAX_JSON_DEPTH) {
      throw new Error(`Input exceeds the maximum nesting depth of ${MAX_JSON_DEPTH}`);
    }
    if (typeof node === "string" && node.length > MAX_STRING_LENGTH) {
      throw new Error(`Input string exceeds the maximum length of ${MAX_STRING_LENGTH}`);
    }
    if (Array.isArray(node)) {
      if (node.length > MAX_ARRAY_LENGTH) {
        throw new Error(`Input array exceeds the maximum length of ${MAX_ARRAY_LENGTH}`);
      }
      for (const item of node) {
        walk(item, depth + 1);
      }
      return;
    }
    if (node && typeof node === "object") {
      for (const child of Object.values(node as Record<string, unknown>)) {
        walk(child, depth + 1);
      }
    }
  };
  walk(value, 0);
}

/** Rejects `__proto__`, `constructor` and `prototype` anywhere in a tree. */
export function assertNoUnsafeKeys(value: unknown, depth = 0): void {
  if (depth > MAX_JSON_DEPTH) {
    throw new Error(`Input exceeds the maximum nesting depth of ${MAX_JSON_DEPTH}`);
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertNoUnsafeKeys(item, depth + 1);
    }
    return;
  }
  if (value && typeof value === "object") {
    for (const key of Object.keys(value as Record<string, unknown>)) {
      if (UNSAFE_KEYS.has(key)) {
        throw new Error(`Refusing unsafe argument key: ${JSON.stringify(key)}`);
      }
      assertNoUnsafeKeys((value as Record<string, unknown>)[key], depth + 1);
    }
  }
}

/** Decodes percent escapes until the value stops changing, so double encoding cannot hide a dot. */
function fullyDecode(segment: string): string {
  let current = segment;
  for (let round = 0; round < 4; round++) {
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

function encodeSegment(segment: string): string {
  let encoded = encodeURIComponent(segment);
  for (const [escaped, literal] of Object.entries(SAFE_SEGMENT_CHARS)) {
    encoded = encoded.split(escaped).join(literal);
  }
  return encoded;
}

/**
 * Encodes a Google resource name for use inside a URL path. Slashes are kept
 * as path separators (resource names are hierarchical) while every segment is
 * percent-encoded and traversal segments (`.`, `..`, `%2e%2e`, `%2f`) are
 * rejected after full unescaping.
 */
export function encodeResourcePath(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (raw.length > MAX_STRING_LENGTH) {
    throw new Error(`Path parameter exceeds the maximum length of ${MAX_STRING_LENGTH}`);
  }
  if (hasControlChars(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  if (raw.includes("\\")) {
    throw new Error("Path parameter must not contain a backslash");
  }
  return raw
    .split("/")
    .map((segment) => {
      const decoded = fullyDecode(segment);
      if (decoded === "" || decoded === "." || decoded === "..") {
        throw new Error(`Unsafe path parameter segment: ${JSON.stringify(segment)}`);
      }
      if (decoded.includes("/") || decoded.includes("\\")) {
        throw new Error("Path parameter segment must not contain an encoded slash");
      }
      if (hasControlChars(decoded)) {
        throw new Error("Path parameter must not contain CR or LF");
      }
      return encodeSegment(segment);
    })
    .join("/");
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: Record<string, string | number | boolean | undefined>
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  if (base.username || base.password) {
    throw new Error("Base URL must not embed credentials");
  }
  if (hasControlChars(pathTemplate)) {
    throw new Error("Path template must not contain CR or LF");
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    if (!pathParams || !Object.prototype.hasOwnProperty.call(pathParams, name)) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    const value = pathParams[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodeResourcePath(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin || url.host !== base.host) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined) {
        continue;
      }
      assertQueryKey(key);
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}
