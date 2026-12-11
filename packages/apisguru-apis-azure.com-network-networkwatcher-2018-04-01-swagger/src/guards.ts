/**
 * Hostile-input hardening primitives shared by the SDK client and the MCP
 * server of the Azure Network Watcher package.
 *
 * Everything here is dependency-free so the SDK keeps its zero-runtime-dep
 * guarantee: payload sanitisation (prototype pollution), header validation
 * (CRLF injection), secret redaction (token leakage), single-flight token
 * refresh (OAuth race) and path-segment validation (traversal / SSRF).
 */

/** Keys that can rewrite an object prototype when merged or parsed. */
export const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Maximum object/array nesting accepted from any untrusted payload. */
export const MAX_PAYLOAD_DEPTH = 24;

/** Maximum serialized payload size accepted by the MCP tool boundary. */
export const MAX_PAYLOAD_BYTES = 512 * 1024;

const CRLF = /[\r\n]/;
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const TRAVERSAL = /(?:^|[\\/])\.{1,2}(?:[\\/]|$)|%2e|%2f|%5c/i;

/** Reject CR/LF sequences that would split a header into an injected one. */
export function sanitizeHeaderValue(value: string): string {
  if (CRLF.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Reject header names outside the RFC 7230 token grammar. */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Remove a secret from a message before it reaches a log or an error. */
export function redactSecret(message: string, secret: string | undefined): string {
  if (secret === undefined || secret.length === 0) {
    return message;
  }
  return message.split(secret).join("[REDACTED]");
}

/** True when a value carries a traversal sequence (`..`, `%2e`, `%2f`, `%5c`). */
export function hasTraversal(value: string): boolean {
  return TRAVERSAL.test(value);
}

/** Validate one path parameter and percent-encode it. */
export function safePathSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (hasTraversal(value)) {
    throw new Error("Path traversal sequence not allowed in path parameter");
  }
  return encodeURIComponent(value);
}

/**
 * Deep-copy a payload dropping prototype-polluting keys and rejecting
 * pathological nesting.
 */
export function sanitizePayload(value: unknown, depth = 0): unknown {
  if (depth > MAX_PAYLOAD_DEPTH) {
    throw new Error("Payload nesting exceeds the allowed depth");
  }
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizePayload(entry, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const clean: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      if (FORBIDDEN_KEYS.has(key)) {
        continue;
      }
      clean[key] = sanitizePayload(entry, depth + 1);
    }
    return clean;
  }
  return value;
}

/** True when an untrusted value nests deeper than {@link MAX_PAYLOAD_DEPTH}. */
export function exceedsDepth(value: unknown, limit = MAX_PAYLOAD_DEPTH, depth = 0): boolean {
  if (depth > limit) {
    return true;
  }
  if (Array.isArray(value)) {
    return value.some((entry) => exceedsDepth(entry, limit, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    return Object.values(value).some((entry) => exceedsDepth(entry, limit, depth + 1));
  }
  return false;
}

/** True when an untrusted value carries a prototype-polluting key. */
export function hasForbiddenKey(value: unknown, depth = 0): boolean {
  if (depth > MAX_PAYLOAD_DEPTH) {
    return false;
  }
  if (Array.isArray(value)) {
    return value.some((entry) => hasForbiddenKey(entry, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    for (const [key, entry] of Object.entries(value)) {
      if (FORBIDDEN_KEYS.has(key) || hasForbiddenKey(entry, depth + 1)) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Validate an untrusted MCP/tool payload before a Zod schema sees it.
 * Returns a human-readable rejection reason, or `null` when the input is safe.
 */
export function rejectUnsafeInput(input: unknown): string | null {
  if (hasForbiddenKey(input)) {
    return "Prototype pollution key rejected";
  }
  if (exceedsDepth(input)) {
    return "Input nesting exceeds the allowed depth";
  }
  let serialized: string | undefined;
  try {
    serialized = JSON.stringify(input);
  } catch {
    return "Input is not serializable";
  }
  if (serialized !== undefined && serialized.length > MAX_PAYLOAD_BYTES) {
    return "Input payload exceeds the maximum size";
  }
  return null;
}

/**
 * Collapse concurrent invocations of an async task into one in-flight
 * promise so a token refresh can never race with itself.
 *
 * The in-flight slot is released as soon as the task settles (success or
 * failure): waiters that arrived during the flight share its result, while a
 * later 401 starts a fresh refresh instead of being handed a stale token.
 */
export function createSingleFlight<T>(task: () => Promise<T>): () => Promise<T> {
  let pending: Promise<T> | null = null;
  return (): Promise<T> => {
    if (pending === null) {
      const started = Promise.resolve().then(task);
      pending = started.finally(() => {
        pending = null;
      });
    }
    return pending;
  };
}

const BEARER_TOKEN = /(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi;
const LONG_SECRET = /\b[A-Za-z0-9_-]{32,}\b/g;

/** Strip bearer tokens and long secret-looking strings from a message. */
export function redactTokens(message: string): string {
  return message.replace(BEARER_TOKEN, "$1[REDACTED]").replace(LONG_SECRET, "[REDACTED]");
}
