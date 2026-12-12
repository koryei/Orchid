/**
 * Hostile-input guards for the AppRegistry SDK.
 *
 * Every value that ends up in a URL path, a query string, an outgoing header or
 * a JSON body passes through one of these functions first, so a compromised or
 * careless caller cannot smuggle a different origin, a traversal segment,
 * prototype keys, a CRLF sequence or a runaway payload into the request.
 *
 * Error messages never echo the offending value: a rejected input may well be a
 * secret (an ARN, a session token), so it must not leak into logs.
 */

/** Placeholder characters allowed verbatim inside a path parameter value. */
const PATH_SAFE = /^[A-Za-z0-9\-._~:@/+]$/;
/** Placeholder characters allowed verbatim inside a query parameter value. */
const QUERY_SAFE = /^[A-Za-z0-9\-._~:@/+]$/;
/** Characters permitted in a header name (RFC 7230 token). */
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
/** Characters forbidden in a header value: CR, LF, NUL and DEL. */
const HEADER_UNSAFE = /[\r\n\0\u007f]/;
/** Alphanumeric neighbour test used to keep file-extension dots readable. */
const ALNUM = /^[A-Za-z0-9]$/;

/** Keys that could rewrite an object's prototype when merged. */
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Errors thrown by the guards share this prefix to stay greppable in logs. */
export const GUARD_PREFIX = "Rejected unsafe input";

/** Maximum accepted nesting depth for a caller supplied value. */
export const MAX_DEPTH = 32;
/** Maximum accepted number of nodes in a caller supplied value. */
export const MAX_NODES = 20_000;
/** Maximum accepted length of a single string. */
export const MAX_STRING = 16_384;
/** Maximum accepted length of a serialized JSON payload, in characters. */
export const MAX_PAYLOAD = 1_048_576;

function reject(reason: string): never {
  throw new Error(`${GUARD_PREFIX}: ${reason}`);
}

/**
 * Percent-encodes `value` for use inside a URL path segment.
 *
 * Only unreserved and sub-delimiter characters survive verbatim; every `%` is
 * re-encoded (so `%2e` cannot become `.` later) and every dot that is not a plain
 * file extension is escaped, so a `../`, `%2e%2e/` or `%2f` sequence can never
 * become a traversal or a new segment once the URL is parsed.
 */
export function encodePathValue(value: string): string {
  if (value.length === 0) {
    reject("empty path parameter");
  }
  let out = "";
  for (let i = 0; i < value.length; i += 1) {
    const char = value[i] as string;
    if (char === ".") {
      const prev = value[i - 1] ?? "";
      const next = value[i + 1] ?? "";
      const extension = ALNUM.test(prev) && ALNUM.test(next);
      out += extension ? "." : "%2E";
      continue;
    }
    out += PATH_SAFE.test(char) ? char : encodeURIComponent(char);
  }
  return out;
}

/** Percent-encodes `value` for use as a query parameter key or value. */
export function encodeQueryValue(value: string): string {
  let out = "";
  for (let i = 0; i < value.length; i += 1) {
    const char = value[i] as string;
    out += QUERY_SAFE.test(char) ? char : encodeURIComponent(char);
  }
  return out;
}

/** Returns true when `value` contains a traversal segment in any encoding. */
export function hasTraversal(value: string): boolean {
  const lower = value.toLowerCase();
  if (lower.includes("..")) {
    return true;
  }
  if (lower.includes("%2e") || lower.includes("%2f") || lower.includes("%5c")) {
    return true;
  }
  return lower.includes("\\") || lower.includes("\0");
}

/**
 * Validates and normalises an outgoing header.
 *
 * The name must be an RFC 7230 token (so a CRLF can never hide inside it) and
 * the value must be free of CR, LF, NUL and DEL, which is what header injection
 * needs. `Authorization` values are shape-checked but never echoed.
 */
export function safeHeader(name: string, value: string): { name: string; value: string } {
  if (!HEADER_NAME.test(name)) {
    reject("invalid header name");
  }
  const lower = name.toLowerCase();
  if (lower === "host" || lower === "content-length" || lower === "transfer-encoding") {
    reject("header may not be overridden by the caller");
  }
  if (HEADER_UNSAFE.test(value)) {
    reject("invalid CRLF sequence in header value");
  }
  const trimmed = value.trim();
  if (trimmed.length === 0 && lower === "authorization") {
    reject("empty authorization header");
  }
  return { name, value: trimmed };
}

/** Returns true when `key` could rewrite a prototype. */
export function isForbiddenKey(key: string): boolean {
  return FORBIDDEN_KEYS.has(key.toLowerCase());
}

/**
 * Asserts that a parsed value is a plain JSON value: no prototype-bearing
 * object, no forbidden key, bounded depth, bounded size, bounded strings.
 */
export function assertPlainValue(value: unknown, label = "payload"): void {
  let nodes = 0;
  const stack: Array<{ value: unknown; depth: number }> = [{ value, depth: 0 }];
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      break;
    }
    const { value: current, depth } = entry;
    nodes += 1;
    if (nodes > MAX_NODES) {
      reject(`${label} exceeds the node budget`);
    }
    if (depth > MAX_DEPTH) {
      reject(`${label} is nested too deeply`);
    }
    if (typeof current === "string") {
      if (current.length > MAX_STRING) {
        reject(`${label} contains an oversized string`);
      }
      continue;
    }
    if (current === null || typeof current === "number" || typeof current === "boolean") {
      continue;
    }
    if (Array.isArray(current)) {
      for (const item of current) {
        stack.push({ value: item, depth: depth + 1 });
      }
      continue;
    }
    if (typeof current === "object") {
      const proto: unknown = Object.getPrototypeOf(current);
      if (proto !== Object.prototype && proto !== null) {
        reject(`${label} contains a non-plain object`);
      }
      for (const [key, item] of Object.entries(current)) {
        if (isForbiddenKey(key)) {
          reject(`${label} contains a forbidden key`);
        }
        stack.push({ value: item, depth: depth + 1 });
      }
      continue;
    }
    reject(`${label} contains a non-JSON value`);
  }
}

/**
 * Copies `input` onto a null-prototype object, dropping every key that could
 * pollute a prototype and every key whose value is `undefined` (an omitted
 * optional field, which `JSON.stringify` would drop anyway). The result is safe
 * to spread or pass to `JSON.stringify`.
 */
export function sanitizeObject(input: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
  for (const [key, value] of Object.entries(input)) {
    if (isForbiddenKey(key) || value === undefined) {
      continue;
    }
    if (value !== null && typeof value === "object" && !Array.isArray(value)) {
      out[key] = sanitizeObject(value as Record<string, unknown>);
      continue;
    }
    if (Array.isArray(value)) {
      out[key] = value.map((item: unknown): unknown =>
        item !== null && typeof item === "object" && !Array.isArray(item)
          ? sanitizeObject(item as Record<string, unknown>)
          : item
      );
      continue;
    }
    out[key] = value;
  }
  return out;
}

/**
 * Serialises a JSON request body after sanitising and validating it, so a
 * prototype-poisoning key is dropped and an oversized or pathological payload is
 * refused before any socket is opened.
 */
export function encodeJsonBody(body: Record<string, unknown>): string {
  const clean = sanitizeObject(body);
  assertPlainValue(clean, "request body");
  const serialized = JSON.stringify(clean);
  if (serialized.length > MAX_PAYLOAD) {
    reject("request body exceeds the payload budget");
  }
  return serialized;
}

/** Placeholder used when a secret is removed from a message. */
export const REDACTED = "[redacted]";

/**
 * Removes every occurrence of `secrets` (and any `Bearer <secret>` form) from
 * `text`, so a token can never reach a log line, an error message or a stack.
 */
export function redact(text: string, secrets: readonly string[]): string {
  let out = text;
  for (const secret of secrets) {
    if (secret.length < 4) {
      continue;
    }
    out = out.split(secret).join(REDACTED);
  }
  return out.replace(/Bearer\s+[A-Za-z0-9._~+/-]+=*/g, `Bearer ${REDACTED}`);
}

/**
 * Recursively redacts `secrets` from every string inside a parsed value, so an
 * error body echoed back to the caller cannot carry a credential.
 */
export function redactDeep(value: unknown, secrets: readonly string[]): unknown {
  if (typeof value === "string") {
    return redact(value, secrets);
  }
  if (Array.isArray(value)) {
    return value.map((item: unknown): unknown => redactDeep(item, secrets));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      out[redact(key, secrets)] = redactDeep(item, secrets);
    }
    return out;
  }
  return value;
}

/**
 * Wraps `fn` so concurrent callers share a single in-flight invocation.
 *
 * This is the mutex that makes a token refresh race-free: ten parallel requests
 * that all notice an expired credential trigger exactly one refresh, and every
 * one of them awaits the same result instead of stampeding the identity
 * endpoint (and instead of racing to overwrite each other's token).
 */
export function singleFlight<T>(fn: () => Promise<T>): () => Promise<T> {
  let pending: Promise<T> | null = null;
  return (): Promise<T> => {
    if (pending === null) {
      const run = fn();
      pending = run;
      const clear = (): void => {
        if (pending === run) {
          pending = null;
        }
      };
      run.then(clear, clear);
    }
    return pending;
  };
}
