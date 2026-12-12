/**
 * Hardened input validation shared by the SDK and the MCP server.
 *
 * Every hostile value that reaches a request (path segment, query entry,
 * header, JSON body, bearer token) passes through one of the guards below.
 * The guards throw {@link SecurityError} instead of letting the value travel.
 */

/** Error raised when an input fails a security guard. */
export class SecurityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SecurityError";
  }
}

/** Longest accepted path parameter value. */
export const MAX_PATH_PARAM_LENGTH = 512;
/** Longest accepted query-string key. */
export const MAX_QUERY_KEY_LENGTH = 128;
/** Longest accepted query-string value. */
export const MAX_QUERY_VALUE_LENGTH = 2_048;
/** Longest accepted header value. */
export const MAX_HEADER_VALUE_LENGTH = 4_096;
/** Deepest accepted JSON body. */
export const MAX_BODY_DEPTH = 32;
/** Largest accepted JSON body node count. */
export const MAX_BODY_NODES = 20_000;
/** Largest accepted serialized JSON body. */
export const MAX_BODY_BYTES = 1_000_000;
/** Longest error message kept before truncation. */
export const MAX_ERROR_MESSAGE_LENGTH = 500;

const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const ENCODED_TRAVERSAL = /%(?:2e|2f|5c|00)/i;
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const BEARER = /Bearer\s+[^\s"',;]+/gi;
const JWT_LIKE = /\b[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{16,}(?:\.[A-Za-z0-9_-]{8,})?\b/g;
const SECRET_ASSIGNMENT =
  /((?:token|access_token|refresh_token|api[-_]?key|authorization|secret|password)\s*[=:]\s*)("[^"]*"|'[^']*'|[^\s&,;]+)/gi;

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** `true` when a path parameter cannot escape its path segment. */
export function isSafePathParam(value: string): boolean {
  if (value.length === 0 || value.length > MAX_PATH_PARAM_LENGTH) {
    return false;
  }
  if (CONTROL_CHARS.test(value) || value.includes("\\")) {
    return false;
  }
  const decoded = safeDecode(value);
  for (const candidate of [value, decoded]) {
    if (ENCODED_TRAVERSAL.test(candidate)) {
      return false;
    }
    if (candidate.split(/[/\\]/).some((segment) => segment === ".." || segment === ".")) {
      return false;
    }
  }
  return true;
}

/** Reject path traversal, encoded separators and control characters. */
export function assertSafePathParam(name: string, value: string): string {
  if (value.length > MAX_PATH_PARAM_LENGTH) {
    throw new SecurityError(`Path parameter "${name}" exceeds ${MAX_PATH_PARAM_LENGTH} characters`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new SecurityError(`Path parameter "${name}" contains control characters`);
  }
  if (value.includes("\\")) {
    throw new SecurityError(`Path parameter "${name}" contains a backslash`);
  }
  if (!isSafePathParam(value)) {
    throw new SecurityError(`Path parameter "${name}" contains a traversal sequence`);
  }
  return value;
}

/** Reject prototype-pollution keys, CRLF and oversized query entries. */
export function assertSafeQueryEntry(key: string, value: string | number | boolean): void {
  if (key.length === 0 || key.length > MAX_QUERY_KEY_LENGTH) {
    throw new SecurityError(`Query parameter name must be 1-${MAX_QUERY_KEY_LENGTH} characters`);
  }
  if (FORBIDDEN_KEYS.has(key)) {
    throw new SecurityError(`Query parameter "${key}" is not allowed`);
  }
  if (CONTROL_CHARS.test(key)) {
    throw new SecurityError(`Query parameter "${key}" contains control characters`);
  }
  const text = String(value);
  if (text.length > MAX_QUERY_VALUE_LENGTH) {
    throw new SecurityError(`Query parameter "${key}" exceeds ${MAX_QUERY_VALUE_LENGTH} characters`);
  }
  if (CONTROL_CHARS.test(text)) {
    throw new SecurityError(`Query parameter "${key}" contains control characters`);
  }
}

/** `true` when a header name is a valid RFC 7230 token. */
export function isSafeHeaderName(name: string): boolean {
  return name.length > 0 && name.length <= 64 && HEADER_NAME.test(name);
}

/** Reject header names outside the RFC 7230 token grammar. */
export function assertSafeHeaderName(name: string): string {
  if (!isSafeHeaderName(name)) {
    throw new SecurityError(`Invalid header name: ${name.slice(0, 32)}`);
  }
  return name;
}

/** Reject CRLF / NUL and oversized header values (response splitting). */
export function assertSafeHeaderValue(name: string, value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new SecurityError("Invalid CRLF sequence in header value");
  }
  if (value.includes("\u0000")) {
    throw new SecurityError(`Header "${name}" contains a NUL byte`);
  }
  if (value.length > MAX_HEADER_VALUE_LENGTH) {
    throw new SecurityError(`Header "${name}" exceeds ${MAX_HEADER_VALUE_LENGTH} characters`);
  }
  return value;
}

/**
 * Describe why a payload is unsafe, or `null` when it is acceptable.
 * Bounded in depth and node count so deeply nested input cannot exhaust the
 * stack, and rejects prototype-pollution keys, cycles and control characters.
 */
export function describeUnsafePayload(value: unknown): string | null {
  const seen = new WeakSet<object>();
  let nodes = 0;

  const walk = (input: unknown, depth: number): string | null => {
    nodes += 1;
    if (nodes > MAX_BODY_NODES) {
      return "Request body exceeds the node limit";
    }
    if (depth > MAX_BODY_DEPTH) {
      return "Request body exceeds the nesting limit";
    }
    if (input === null || typeof input !== "object") {
      return null;
    }
    if (seen.has(input)) {
      return "Request body contains a cyclic reference";
    }
    seen.add(input);
    if (Array.isArray(input)) {
      for (const item of input) {
        const problem = walk(item, depth + 1);
        if (problem !== null) {
          return problem;
        }
      }
      return null;
    }
    for (const [key, child] of Object.entries(input)) {
      if (FORBIDDEN_KEYS.has(key)) {
        return `Request body key "${key}" is not allowed`;
      }
      if (CONTROL_CHARS.test(key)) {
        return "Request body key contains control characters";
      }
      const problem = walk(child, depth + 1);
      if (problem !== null) {
        return problem;
      }
    }
    return null;
  };

  return walk(value, 0);
}

/** Throw when {@link describeUnsafePayload} reports a problem. */
export function assertSafePayload(value: unknown): void {
  const problem = describeUnsafePayload(value);
  if (problem !== null) {
    throw new SecurityError(problem);
  }
}

/** Serialize a JSON body after hardening it against pollution and DoS. */
export function serializeJsonBody(value: unknown): string {
  assertSafePayload(value);
  const text = JSON.stringify(value);
  if (text === undefined) {
    throw new SecurityError("Request body is not JSON serializable");
  }
  if (text.length > MAX_BODY_BYTES) {
    throw new SecurityError(`Request body exceeds ${MAX_BODY_BYTES} bytes`);
  }
  return text;
}

/** Remove bearer tokens, JWT-like values and known secrets from a message. */
export function redactSecrets(message: string, secret?: string): string {
  let out = message
    .replace(BEARER, "Bearer [redacted]")
    .replace(JWT_LIKE, "[redacted]")
    .replace(SECRET_ASSIGNMENT, "$1[redacted]");
  if (secret !== undefined && secret.length > 0) {
    out = out.split(secret).join("[redacted]");
  }
  if (out.length > MAX_ERROR_MESSAGE_LENGTH) {
    out = `${out.slice(0, MAX_ERROR_MESSAGE_LENGTH)}[truncated]`;
  }
  return out;
}

/**
 * Collapse concurrent calls into one in-flight promise so a token refresh
 * race cannot mint several tokens (or replay a stale one).
 */
export function createSingleFlight<T>(loader: () => Promise<T>): () => Promise<T> {
  let pending: Promise<T> | null = null;
  return () => {
    if (pending !== null) {
      return pending;
    }
    const run = loader();
    pending = run;
    const clear = (): void => {
      if (pending === run) {
        pending = null;
      }
    };
    run.then(clear, clear);
    return run;
  };
}
