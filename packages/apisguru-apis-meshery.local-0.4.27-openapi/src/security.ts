/**
 * Defensive helpers shared by the SDK client and the MCP server.
 *
 * They neutralise the hostile input classes covered by the red-team suite:
 * origin/host injection (SSRF), path traversal and encoded separators,
 * prototype pollution keys, CRLF/header injection, oversized or deeply nested
 * payloads (denial of service) and secret leakage in error messages.
 */

/** Maximum accepted length of a single path parameter. */
export const MAX_PATH_SEGMENT = 1024;
/** Maximum accepted length of a single query parameter value. */
export const MAX_QUERY_VALUE = 4096;
/** Maximum accepted length of a JSON request or response body. */
export const MAX_BODY_BYTES = 1_000_000;
/** Maximum accepted nesting depth of a JSON payload. */
export const MAX_DEPTH = 32;
/** Maximum accepted number of values inside a JSON payload. */
export const MAX_NODES = 20_000;
/** Maximum accepted length of a single JSON string value. */
export const MAX_STRING = 100_000;

const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const URI_SCHEME = /^[A-Za-z][A-Za-z0-9+.-]*:/;

/** True when `key` is a prototype-pollution vector. */
export function isForbiddenKey(key: string): boolean {
  return FORBIDDEN_KEYS.has(key);
}

/** Decodes percent-escapes up to three times so double encoding is caught. */
export function decodeRepeatedly(value: string): string {
  let current = value;
  for (let pass = 0; pass < 3; pass++) {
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

/**
 * True when `value` is safe to place in a single URL path segment: non-empty,
 * bounded, free of control characters, and free (after decoding) of
 * separators, dot segments and absolute-URI prefixes.
 */
export function isSafePathSegment(value: string): boolean {
  if (typeof value !== "string" || value.length === 0 || value.length > MAX_PATH_SEGMENT) {
    return false;
  }
  if (CONTROL_CHARS.test(value)) {
    return false;
  }
  const decoded = decodeRepeatedly(value);
  if (decoded.length === 0 || CONTROL_CHARS.test(decoded)) {
    return false;
  }
  if (decoded.includes("/") || decoded.includes("\\") || decoded.includes("..")) {
    return false;
  }
  if (URI_SCHEME.test(decoded)) {
    return false;
  }
  return true;
}

/** Encodes a path parameter, refusing traversal, separators and empty values. */
export function assertSafePathSegment(value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (!isSafePathSegment(value)) {
    throw new Error("Unsafe path parameter rejected");
  }
  return encodeURIComponent(value);
}

/** Validates a query parameter name against prototype-pollution vectors. */
export function assertSafeQueryKey(key: string): string {
  if (isForbiddenKey(key)) {
    throw new Error(`Forbidden query parameter name: ${key}`);
  }
  if (key.length === 0 || key.length > 256 || CONTROL_CHARS.test(key)) {
    throw new Error("Unsafe query parameter name rejected");
  }
  return key;
}

/** Validates a query parameter value (bounded, no control characters). */
export function assertSafeQueryValue(value: string): string {
  if (value.length > MAX_QUERY_VALUE) {
    throw new Error("Query parameter value exceeds maximum length");
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Query parameter value contains control characters");
  }
  return value;
}

/** RFC 7230 token check for header names. */
export function assertSafeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name rejected");
  }
  return name;
}

/** Refuses header values that could split the message (CRLF injection). */
export function assertSafeHeaderValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR, LF or NUL");
  }
  return value;
}

/**
 * Removes secrets from text that may reach a log or an error message.
 * Replaces an exact known secret plus common `token=...`-style assignments.
 */
export function redactSecret(text: string, secret?: string): string {
  let out = text;
  if (secret !== undefined && secret.length >= 4) {
    out = out.split(secret).join("[redacted]");
  }
  return out.replace(/((?:token|authorization|api[-_]?key|cookie)=)[^&\s"']+/gi, "$1[redacted]");
}

/**
 * Describes why a payload is unacceptable (oversized, too deep, or carrying
 * prototype-pollution keys), or returns `null` when it is acceptable.
 * Iterative, so hostile nesting cannot exhaust the stack.
 */
export function payloadProblem(value: unknown): string | null {
  const stack: Array<{ value: unknown; depth: number }> = [{ value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const item = stack.pop();
    if (item === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > MAX_NODES) {
      return "Payload exceeds maximum number of values";
    }
    if (item.depth > MAX_DEPTH) {
      return "Payload exceeds maximum nesting depth";
    }
    const current = item.value;
    if (typeof current === "string") {
      if (current.length > MAX_STRING) {
        return "Payload string exceeds maximum length";
      }
      continue;
    }
    if (current === null || typeof current !== "object") {
      continue;
    }
    if (Array.isArray(current)) {
      for (const child of current) {
        stack.push({ value: child, depth: item.depth + 1 });
      }
      continue;
    }
    for (const [key, child] of Object.entries(current as Record<string, unknown>)) {
      if (isForbiddenKey(key)) {
        return `Payload contains forbidden key: ${key}`;
      }
      stack.push({ value: child, depth: item.depth + 1 });
    }
  }
  return null;
}

/**
 * Returns a deep copy of `value` with prototype-pollution keys dropped and
 * the depth bound enforced.
 */
export function sanitizePayload(value: unknown, depth = 0): unknown {
  if (depth > MAX_DEPTH) {
    throw new Error("Payload exceeds maximum nesting depth");
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((child) => sanitizePayload(child, depth + 1));
  }
  const source = value as Record<string, unknown>;
  const clean: Record<string, unknown> = {};
  for (const key of Object.keys(source)) {
    if (isForbiddenKey(key)) {
      continue;
    }
    clean[key] = sanitizePayload(source[key], depth + 1);
  }
  return clean;
}
