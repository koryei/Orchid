/**
 * Hostile-input hardening shared by the Storage Sync SDK client and MCP server.
 *
 * Every helper is dependency free and fails closed: unsafe input throws a
 * descriptive error instead of being forwarded to the network, the filesystem
 * or the JavaScript object prototype chain.
 */

/** JSON value of unknown shape. */
export type JsonValue = unknown;

/** Keys that can mutate an object prototype when merged. */
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Longest accepted path parameter. */
const MAX_PATH_PARAMETER_LENGTH = 512;

/** Maximum nesting depth of a forwarded JSON payload. */
const MAX_JSON_DEPTH = 24;

/** Maximum number of nodes in a forwarded JSON payload. */
const MAX_JSON_NODES = 4096;

/** Maximum length of a forwarded JSON string or query value. */
const MAX_STRING_LENGTH = 65_536;

/** Maximum length of an object key or query parameter name. */
const MAX_KEY_LENGTH = 256;

/** Control characters that enable header, path and log injection. */
const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/;

/** RFC 7230 token characters accepted in a header name. */
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;

/**
 * Percent-decode a value repeatedly so that double and triple encoded
 * traversal sequences (`%252e%252e`) are visible to the validators.
 */
export function decodeRepeatedly(value: string): string {
  let current = value;
  for (let pass = 0; pass < 4; pass += 1) {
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

/** True when a decoded string still hides a traversal, scheme or control sequence. */
function isUnsafePathValue(decoded: string): boolean {
  if (CONTROL_CHARACTERS.test(decoded) || decoded.includes("\\")) {
    return true;
  }
  if (/^[a-z][a-z0-9+.-]*:/i.test(decoded) || decoded.startsWith("//")) {
    return true;
  }
  return decoded.split("/").some((segment) => segment === "." || segment === "..");
}

/** Validate and accept one path parameter value. */
export function assertSafePathParameter(name: string, value: string): void {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  if (value.length > MAX_PATH_PARAMETER_LENGTH) {
    throw new Error(`Path parameter too long: ${name}`);
  }
  if (CONTROL_CHARACTERS.test(value)) {
    throw new Error(`Control character blocked in path parameter: ${name}`);
  }
  if (isUnsafePathValue(decodeRepeatedly(value))) {
    throw new Error(`Unsafe path parameter blocked: ${name}`);
  }
}

/** Validate an already expanded request path (traversal and control characters). */
export function assertSafePath(path: string): void {
  if (CONTROL_CHARACTERS.test(path) || path.includes("\\")) {
    throw new Error("Illegal character blocked in request path");
  }
  const decoded = decodeRepeatedly(path);
  if (decoded.split("/").some((segment) => segment === "..")) {
    throw new Error("Path traversal blocked in request path");
  }
}

/** Validate a header name/value pair; returns the value unchanged when safe. */
export function sanitizeHeader(name: string, value: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  if (name.toLowerCase() === "host") {
    throw new Error("Host header override blocked");
  }
  if (CONTROL_CHARACTERS.test(value)) {
    throw new Error(`Invalid CRLF sequence in header value: ${name}`);
  }
  return value;
}

/** Value accepted as a query-string parameter. */
export type QueryPrimitive = string | number | boolean | null | undefined;

/** Copy query parameters into a null-prototype map, rejecting pollution keys. */
export function sanitizeQuery(query: Record<string, QueryPrimitive>): Record<string, QueryPrimitive> {
  const out: Record<string, QueryPrimitive> = Object.create(null) as Record<string, QueryPrimitive>;
  for (const [key, value] of Object.entries(query)) {
    if (FORBIDDEN_KEYS.has(key)) {
      throw new Error(`Prototype pollution blocked: forbidden query key ${key}`);
    }
    if (key.length === 0 || key.length > MAX_KEY_LENGTH || CONTROL_CHARACTERS.test(key)) {
      throw new Error("Invalid query parameter name");
    }
    if (typeof value === "string") {
      if (value.length > MAX_STRING_LENGTH) {
        throw new Error(`Query parameter too long: ${key}`);
      }
      if (CONTROL_CHARACTERS.test(value)) {
        throw new Error(`Invalid query parameter value: ${key}`);
      }
    }
    out[key] = value;
  }
  return out;
}

/**
 * Reject prototype-pollution keys, excessive nesting, oversized strings and
 * oversized node counts before a JSON payload is serialized.
 */
export function assertSafeJson(value: JsonValue): void {
  let nodes = 0;
  const visit = (current: JsonValue, depth: number): void => {
    if (depth > MAX_JSON_DEPTH) {
      throw new Error("JSON payload exceeds maximum depth");
    }
    nodes += 1;
    if (nodes > MAX_JSON_NODES) {
      throw new Error("JSON payload exceeds maximum node count");
    }
    if (typeof current === "string") {
      if (current.length > MAX_STRING_LENGTH) {
        throw new Error("JSON string value too long");
      }
      return;
    }
    if (Array.isArray(current)) {
      for (const item of current) {
        visit(item, depth + 1);
      }
      return;
    }
    if (current !== null && typeof current === "object") {
      for (const [key, child] of Object.entries(current)) {
        if (FORBIDDEN_KEYS.has(key)) {
          throw new Error(`Prototype pollution blocked: forbidden key ${key}`);
        }
        if (key.length > MAX_KEY_LENGTH) {
          throw new Error("JSON object key too long");
        }
        visit(child, depth + 1);
      }
    }
  };
  visit(value, 0);
}

/** Remove a secret from a message before it reaches logs or error surfaces. */
export function redactSecret(message: string, secret: string | undefined): string {
  if (secret === undefined || secret.length === 0) {
    return message;
  }
  return message.split(secret).join("[REDACTED]");
}
