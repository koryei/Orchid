/**
 * Input hardening shared by the SDK client and the MCP server.
 *
 * Everything that can reach the wire (path segments, query keys, header names,
 * header values, auth tokens and JSON bodies) is validated here so hostile
 * input is refused before a request is built. Error messages are deliberately
 * generic: they never echo the rejected value, so credentials cannot leak into
 * logs or MCP tool results.
 */

/** A value that survives {@link sanitizeJson}. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Maximum nesting depth accepted in a JSON payload. */
export const MAX_DEPTH = 12;

/** Maximum length accepted for a single string. */
export const MAX_STRING = 8192;

/** Maximum number of entries accepted in one array or object. */
export const MAX_ENTRIES = 256;

/** Maximum length accepted for a single path segment. */
export const MAX_SEGMENT = 256;

/** Keys that can rewrite an object prototype when merged blindly. */
const UNSAFE_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Control characters (CR, LF, NUL, ...) are never legal on the wire. */
const CONTROL = /[\u0000-\u001f\u007f]/;

/** Legal HTTP field name (RFC 7230 token). */
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

/** A segment made only of dots would traverse the path. */
const DOT_SEGMENT = /^\.+$/;

/** Legal query-string parameter name. */
const QUERY_NAME = /^[A-Za-z0-9._~$-]+$/;

/** Credential shapes: `Bearer <token>` and `key=value` pairs. */
const SECRET =
  /\b(?:(bearer|basic)\s+([A-Za-z0-9._~+/=-]{6,})|(token|secret|authorization|password|api[_-]?key)\s*[:=]?\s*(?!bearer\b|basic\b)([A-Za-z0-9._~+/=-]{6,}))/gi;

function reject(message: string): never {
  throw new Error(message);
}

/** Validate an HTTP field name. */
export function headerName(name: string): string {
  return HEADER_NAME.test(name) ? name : reject("Invalid header name");
}

/** Validate an HTTP field value; the value is never echoed back. */
export function headerValue(value: string): string {
  if (value.includes("\r") || value.includes("\n")) {
    reject("Invalid CRLF sequence in header value");
  }
  return CONTROL.test(value) ? reject("Invalid control character in header value") : value;
}

/** Validate and percent-encode one path parameter as a single URL segment. */
export function pathSegment(value: string): string {
  if (value.length === 0 || value.length > MAX_SEGMENT) {
    reject("Invalid path parameter length");
  }
  if (CONTROL.test(value)) {
    reject("Invalid control character in path parameter");
  }
  if (DOT_SEGMENT.test(value)) {
    reject("Path traversal blocked");
  }
  return encodeURIComponent(value);
}

/** Reject a resolved pathname that still contains a dot segment. */
export function assertSafePath(pathname: string): void {
  for (const segment of pathname.split("/")) {
    if (segment === "." || segment === "..") {
      reject("Path traversal blocked");
    }
  }
}

/** Mask credential-looking substrings in a message. */
export function redactSecrets(text: string): string {
  return text.replace(
    SECRET,
    (_match: string, scheme?: string, _schemeValue?: string, key?: string) =>
      `${scheme ?? key ?? "credential"} [redacted]`
  );
}

/** Validate a query-string parameter name. */
export function queryName(name: string): string {
  if (!QUERY_NAME.test(name) || UNSAFE_KEYS.has(name)) {
    reject("Invalid query parameter name");
  }
  return name;
}

/** Validate a query-string parameter value. */
export function queryValue(value: string): string {
  return CONTROL.test(value) ? reject("Invalid control character in query parameter") : value;
}

/**
 * Inspect an untrusted JSON payload iteratively (no recursion, so a hostile
 * deeply nested value cannot overflow the stack) and return a problem
 * description, or `null` when the payload is safe.
 */
export function inspectJson(value: unknown): string | null {
  const stack: { value: unknown; depth: number }[] = [{ value, depth: 0 }];
  while (stack.length > 0) {
    const item = stack.pop();
    if (!item) {
      break;
    }
    const current: unknown = item.value;
    const depth = item.depth;
    if (current === null || current === undefined) {
      continue;
    }
    const kind = typeof current;
    if (kind === "string") {
      if ((current as string).length > MAX_STRING) {
        return "Payload string exceeds the maximum length";
      }
      continue;
    }
    if (kind === "number" || kind === "boolean") {
      continue;
    }
    if (kind !== "object") {
      return "Unsupported payload value";
    }
    if (depth >= MAX_DEPTH) {
      return "Payload nesting exceeds the maximum depth";
    }
    if (Array.isArray(current)) {
      if (current.length > MAX_ENTRIES) {
        return "Payload exceeds the maximum number of entries";
      }
      for (const child of current) {
        stack.push({ value: child, depth: depth + 1 });
      }
      continue;
    }
    const proto: unknown = Object.getPrototypeOf(current);
    if (proto !== Object.prototype && proto !== null) {
      return "Unsupported payload object";
    }
    const entries = Object.entries(current as Record<string, unknown>);
    if (entries.length > MAX_ENTRIES) {
      return "Payload exceeds the maximum number of entries";
    }
    for (const [key, child] of entries) {
      if (UNSAFE_KEYS.has(key)) {
        return "Unsafe object key rejected";
      }
      stack.push({ value: child, depth: depth + 1 });
    }
  }
  return null;
}

function clean(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((entry) => clean(entry));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (!UNSAFE_KEYS.has(key)) {
        out[key] = clean(entry);
      }
    }
    return out;
  }
  return value;
}

/**
 * Validate a JSON payload and return a prototype-safe copy of it (unsafe keys
 * dropped, bounded depth/size guaranteed).
 */
export function sanitizeJson(value: unknown): JsonValue {
  const problem = inspectJson(value);
  if (problem !== null) {
    reject(problem);
  }
  return clean(value) as JsonValue;
}

/** True when a JSON payload passes {@link inspectJson}. */
export function isSafeJson(value: unknown): boolean {
  return inspectJson(value) === null;
}

/** True when a value can be encoded into one path segment unchanged. */
export function isSafeSegment(value: string): boolean {
  try {
    pathSegment(value);
    return true;
  } catch {
    return false;
  }
}

/** True when a value is a plain object (not an array or class instance). */
export function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }
  const proto: unknown = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}
