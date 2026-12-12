/**
 * Hardening helpers shared by the SDK client and the MCP server: path and URL
 * validation, header checks, payload budgets, error redaction and single-flight
 * token refresh.
 */

/** Maximum serialized request body size, in bytes. */
export const MAX_BODY_BYTES = 262_144;

/** Maximum nesting depth accepted in a request body. */
export const MAX_DEPTH = 12;

/** Maximum number of values accepted in a request body. */
export const MAX_NODES = 5_000;

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const ENCODED_TRAVERSAL = /%(?:2e|2f|5c)/i;
const DOT_SEGMENT = /(?:^|[./])\.\.?(?:[./]|$)/;
const PATH_DOT_SEGMENT = /(?:^|\/)\.\.?(?:\/|$)/;
const UNSAFE_KEYS = new Set(["__proto__", "prototype", "constructor"]);
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const SENSITIVE_KEY = /(?:authorization|password|passwd|secret|token|credential|api[-_]?key|cookie|signature)/i;
const BEARER = /\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]+/gi;
const QUERY_SECRET = /([?&](?:token|access_token|id_token|api_key|sig|signature|x-amz-security-token)=)[^&\s]+/gi;

/** True when `key` would rewrite an object prototype. */
export function isUnsafeKey(key: string): boolean {
  return UNSAFE_KEYS.has(key);
}

/**
 * Validate and percent-encode one path parameter value.
 *
 * Rejects traversal (`.`/`..` segments, `%2e`, `%2f`, `%5c`), backslashes and
 * control characters so a value can never escape its path segment.
 */
export function assertSafeSegment(key: string, value: string): string {
  if (value === "") {
    throw new Error(`Missing path parameter: ${key}`);
  }
  if (CONTROL_CHARS.test(value) || value.includes("\\")) {
    throw new Error(`Invalid path parameter: ${key}`);
  }
  if (ENCODED_TRAVERSAL.test(value) || DOT_SEGMENT.test(value)) {
    throw new Error(`Invalid path parameter: ${key}`);
  }
  const encoded = encodeURIComponent(value);
  if (encoded === "." || encoded === "..") {
    throw new Error(`Invalid path parameter: ${key}`);
  }
  return encoded;
}

/**
 * Validate a request path before it is joined to the base URL.
 *
 * The path must be absolute, free of backslashes and control characters, free
 * of dot segments and not protocol-relative, so URL normalisation cannot move
 * it off the base path or point it at another host.
 */
export function assertSafePath(path: string): string {
  if (!path.startsWith("/") || path.startsWith("//")) {
    throw new Error("Invalid request path");
  }
  if (path.includes("\\") || CONTROL_CHARS.test(path)) {
    throw new Error("Invalid request path");
  }
  if (PATH_DOT_SEGMENT.test(path)) {
    throw new Error("Invalid request path");
  }
  return path;
}

/** Validate a header name and value (CRLF and NUL injection, unsafe names). */
export function assertSafeHeader(name: string, value: string): void {
  if (!HEADER_NAME.test(name) || isUnsafeKey(name)) {
    throw new Error("Invalid header name");
  }
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
}

/**
 * Walk a payload once, rejecting prototype-polluting keys, excessive nesting
 * and excessive size before the value is serialized or parsed.
 */
export function assertSafePayload(value: unknown): void {
  if (value === undefined) {
    return;
  }
  let nodes = 0;
  const stack: { readonly value: unknown; readonly depth: number }[] = [{ value, depth: 0 }];
  while (stack.length > 0) {
    const item = stack.pop();
    if (item === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > MAX_NODES) {
      throw new Error("Input exceeds maximum size");
    }
    if (item.depth > MAX_DEPTH) {
      throw new Error("Input exceeds maximum depth");
    }
    const current = item.value;
    if (current === null || typeof current !== "object") {
      continue;
    }
    if (Array.isArray(current)) {
      for (const child of current) {
        stack.push({ value: child, depth: item.depth + 1 });
      }
      continue;
    }
    const record = current as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      if (isUnsafeKey(key)) {
        throw new Error(`Unsafe object key: ${key}`);
      }
      stack.push({ value: record[key], depth: item.depth + 1 });
    }
  }
}

/** Mask bearer credentials and secret query parameters inside free text. */
export function redactText(text: string): string {
  return text.replace(BEARER, "$1 [REDACTED]").replace(QUERY_SECRET, "$1[REDACTED]");
}

/** Deep-copy a value, masking every secret-looking key and credential string. */
export function redactValue(value: unknown, depth = 0): unknown {
  if (depth > MAX_DEPTH) {
    return "[REDACTED]";
  }
  if (typeof value === "string") {
    return redactText(value);
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactValue(item, depth + 1));
  }
  const source = value as Record<string, unknown>;
  const target: Record<string, unknown> = {};
  for (const key of Object.keys(source)) {
    const entry = SENSITIVE_KEY.test(key) ? "[REDACTED]" : redactValue(source[key], depth + 1);
    Object.defineProperty(target, key, { value: entry, enumerable: true, configurable: true, writable: true });
  }
  return target;
}

/**
 * Serialise concurrent calls of one async task so a token refresh storm (many
 * parallel requests hitting an expired token) results in a single refresh.
 */
export class SingleFlight<T> {
  private pending: Promise<T> | null = null;

  run(task: () => Promise<T>): Promise<T> {
    if (this.pending !== null) {
      return this.pending;
    }
    const started = task().finally(() => {
      this.pending = null;
    });
    this.pending = started;
    return started;
  }
}
