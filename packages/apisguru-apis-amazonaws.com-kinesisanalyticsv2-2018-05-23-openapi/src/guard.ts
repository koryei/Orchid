/**
 * Hostile-input hardening shared by the SDK transport and the MCP schemas.
 *
 * Every helper is total: it either returns a sanitised value or throws an
 * Error whose message never contains the rejected payload (so secrets cannot
 * leak through logs or error reporting).
 */

/** A hostile value was rejected. */
export class UnsafeInputError extends Error {
  constructor(reason: string) {
    super(reason);
    this.name = "UnsafeInputError";
  }
}

/** Maximum nesting depth accepted for structured payloads. */
export const MAX_DEPTH = 16;
/** Maximum number of values accepted in one structured payload. */
export const MAX_NODES = 5000;
/** Maximum accepted serialised payload size, in bytes. */
export const MAX_PAYLOAD_BYTES = 1_000_000;

const UNSAFE_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const CONTROL_CHARS = /[\r\n\u0000]/;
/** Every C0 control plus DEL: header and path smuggling vectors. */
const STRICT_CONTROL = /[\u0000-\u001f\u007f]/;
const TRAVERSAL = /(^|[\\/])\.\.([\\/]|$)|%2e|%2f|%5c|%252e/i;
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;
/** Headers that would let a caller override routing or message framing. */
const FORBIDDEN_HEADERS = new Set(["host", "content-length", "transfer-encoding", "connection"]);

/** True for a JSON object (not null, not an array). */
export function isJsonObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

/** Rejects `__proto__`, `prototype` and `constructor` keys at any depth. */
export function assertNoUnsafeKeys(value: unknown, depth = 0): void {
  if (depth > MAX_DEPTH) {
    throw new UnsafeInputError("payload nesting depth exceeded");
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertNoUnsafeKeys(item, depth + 1);
    }
    return;
  }
  if (!isJsonObject(value)) {
    return;
  }
  for (const key of Object.keys(value)) {
    if (UNSAFE_KEYS.has(key)) {
      throw new UnsafeInputError("payload contains a forbidden object key");
    }
    assertNoUnsafeKeys(value[key], depth + 1);
  }
}

/** Rejects CR, LF or NUL anywhere in a structured payload's strings. */
export function assertNoControlChars(value: unknown): void {
  const stack: unknown[] = [value];
  let visited = 0;
  while (stack.length > 0) {
    visited += 1;
    if (visited > MAX_NODES) {
      throw new UnsafeInputError("payload is too large");
    }
    const current = stack.pop();
    if (typeof current === "string") {
      if (CONTROL_CHARS.test(current)) {
        throw new UnsafeInputError("payload contains a control character");
      }
      continue;
    }
    if (!isJsonObject(current) && !Array.isArray(current)) {
      continue;
    }
    for (const child of Object.values(current as Record<string, unknown>)) {
      stack.push(child);
    }
  }
}

/**
 * Rejects header names or values that could split the message or override the
 * request target: CR/LF/NUL and every other control character, separators,
 * prototype keys and routing/framing headers.
 */
export function assertSafeHeader(name: string, value: string): void {
  const lower = name.toLowerCase();
  if (!HEADER_NAME.test(name) || UNSAFE_KEYS.has(lower) || FORBIDDEN_HEADERS.has(lower)) {
    throw new UnsafeInputError("header name is not allowed");
  }
  if (STRICT_CONTROL.test(value)) {
    throw new UnsafeInputError("header value contains a control character");
  }
}

/** Copies headers into a fresh record after validating each pair. */
export function sanitizeHeaders(
  headers: Record<string, string> | undefined
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [name, value] of Object.entries(headers ?? {})) {
    assertSafeHeader(name, value);
    out[name] = value;
  }
  return out;
}

/** Rejects traversal segments, encoded separators and control characters. */
export function assertSafePathSegment(segment: string): void {
  if (segment.length === 0) {
    throw new UnsafeInputError("path segment must not be empty");
  }
  if (STRICT_CONTROL.test(segment) || TRAVERSAL.test(segment) || segment.includes("\\")) {
    throw new UnsafeInputError("path segment contains a traversal or control sequence");
  }
}

/** Resolves `.` / `..` segments and returns the canonical absolute path. */
export function normalizePath(path: string): string {
  const out: string[] = [];
  for (const segment of path.split("/")) {
    if (segment === "" || segment === ".") {
      continue;
    }
    if (segment === "..") {
      out.pop();
      continue;
    }
    out.push(segment);
  }
  return `/${out.join("/")}`;
}

/**
 * Serialises a payload after validating its size, depth and keys, so a cyclic
 * or oversized hostile object is refused before it reaches the network.
 */
export function safeStringify(value: unknown): string {
  assertNoUnsafeKeys(value);
  let nodes = 0;
  const seen = new Set<object>();
  const stack: Array<{ value: unknown; depth: number }> = [{ value, depth: 0 }];
  while (stack.length > 0) {
    const next = stack.pop();
    if (next === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > MAX_NODES || next.depth > MAX_DEPTH) {
      throw new UnsafeInputError("payload is too large or too deeply nested");
    }
    const current = next.value;
    if (current === null || typeof current !== "object") {
      continue;
    }
    if (seen.has(current)) {
      throw new UnsafeInputError("payload contains a circular reference");
    }
    seen.add(current);
    for (const child of Object.values(current as Record<string, unknown>)) {
      stack.push({ value: child, depth: next.depth + 1 });
    }
  }
  const text = JSON.stringify(value) ?? "";
  if (new TextEncoder().encode(text).length > MAX_PAYLOAD_BYTES) {
    throw new UnsafeInputError("payload exceeds the maximum size");
  }
  return text;
}

const SECRET_ASSIGNMENT =
  /((?:authorization|x-amz-security-token|token|secret|password|credential|api[_-]?key)\s*[:=]\s*)\S+/gi;
const SECRET_BLOB = /\b[A-Za-z0-9+/]{32,}={0,2}\b/g;

/** Redacts credential-shaped substrings from a message. */
export function redact(value: string): string {
  return value.replace(SECRET_ASSIGNMENT, "$1[redacted]").replace(SECRET_BLOB, "[redacted]");
}

/**
 * Single-flight gate for credential refreshes.
 *
 * Concurrent callers share one in-flight refresh, so a rotating token is
 * fetched exactly once and every waiter receives the same fresh value instead
 * of racing and handing out a stale or half-refreshed credential. A refresh
 * that throws synchronously is turned into a shared rejection, so it is never
 * re-attempted once per waiter.
 */
export class RefreshGate<T> {
  private pending: Promise<T> | null = null;

  /** Runs `refresh`, or joins the refresh already in flight. */
  run(refresh: () => Promise<T>): Promise<T> {
    if (this.pending === null) {
      this.pending = Promise.resolve()
        .then(refresh)
        .finally(() => {
          this.pending = null;
        });
    }
    return this.pending;
  }
}
