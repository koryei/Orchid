/**
 * Hardening helpers shared by the SDK client, the URL builder and the MCP server.
 *
 * Every helper rejects hostile input instead of silently coercing it:
 * origin overrides and path traversal (SSRF / open redirect), prototype
 * pollution keys, CRLF header injection, oversized or deeply nested payloads,
 * and credential leakage through error messages.
 */

/** Maximum number of bytes accepted in a JSON request body. */
export const MAX_BODY_BYTES = 1_048_576;

/** Maximum nesting depth accepted in a JSON request body. */
export const MAX_BODY_DEPTH = 16;

/** Maximum length of a single path parameter value. */
export const MAX_PATH_SEGMENT_LENGTH = 512;

/** Maximum length of a single header or query string value. */
export const MAX_PARAM_LENGTH = 8_192;

/** Keys that can mutate object prototypes when merged into plain objects. */
const DANGEROUS_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const QUERY_NAME = /^[A-Za-z0-9_.\-[\]]+$/;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const ENCODED_TRAVERSAL = /%2e|%2f|%5c|%00/i;

/** True when `key` is a prototype-polluting property name. */
export function isDangerousKey(key: string): boolean {
  return DANGEROUS_KEYS.has(key);
}

/** Validate an HTTP header name (RFC 7230 token). */
export function assertSafeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name: ${name.slice(0, 64)}`);
  }
  return name;
}

/** Reject CRLF / NUL sequences that would split or smuggle headers. */
export function sanitizeHeaderValue(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (value.length > MAX_PARAM_LENGTH) {
    throw new Error(`Header value exceeds ${MAX_PARAM_LENGTH} characters`);
  }
  return value;
}

/** Validate a query-string parameter name. */
export function assertSafeQueryKey(key: string): string {
  if (isDangerousKey(key)) {
    throw new Error(`Prototype pollution key rejected: ${key}`);
  }
  if (!QUERY_NAME.test(key)) {
    throw new Error(`Invalid query parameter name: ${key.slice(0, 64)}`);
  }
  return key;
}

/**
 * Validate one path parameter before it is interpolated into an endpoint path.
 *
 * Rejects control characters, over-long values, encoded and double-encoded
 * traversal sequences (`%2e%2e`, `%2f`, `%5c`, `%00`) and any decoded value that
 * still contains a traversal segment or a path separator.
 */
export function assertSafePathValue(name: string, raw: string): string {
  if (raw.length > MAX_PATH_SEGMENT_LENGTH) {
    throw new Error(`Path parameter "${name}" exceeds ${MAX_PATH_SEGMENT_LENGTH} characters`);
  }
  if (CONTROL_CHARS.test(raw)) {
    throw new Error(`Control character in path parameter "${name}"`);
  }
  if (ENCODED_TRAVERSAL.test(raw)) {
    throw new Error(`Encoded path traversal sequence in path parameter "${name}"`);
  }
  let decoded = raw;
  for (let round = 0; round < 3; round += 1) {
    let next: string;
    try {
      next = decodeURIComponent(decoded);
    } catch {
      break;
    }
    if (next === decoded) {
      break;
    }
    decoded = next;
  }
  if (decoded.includes("..")) {
    throw new Error(`Path traversal sequence in path parameter "${name}"`);
  }
  if (decoded.includes("/") || decoded.includes("\\")) {
    throw new Error(`Path separator in path parameter "${name}"`);
  }
  return raw;
}

/**
 * Recursively validate a value that is about to be serialized as JSON.
 *
 * Rejects exotic prototypes, prototype-polluting keys, functions/symbols and
 * payloads that exceed {@link MAX_BODY_DEPTH} nesting levels.
 */
export function assertSafeJsonValue(value: unknown, depth = 0): void {
  if (depth > MAX_BODY_DEPTH) {
    throw new Error(`JSON payload nesting exceeds ${MAX_BODY_DEPTH} levels`);
  }
  if (value === null || value === undefined) {
    return;
  }
  const kind = typeof value;
  if (kind === "string") {
    if ((value as string).length > MAX_BODY_BYTES) {
      throw new Error(`JSON string value exceeds ${MAX_BODY_BYTES} characters`);
    }
    return;
  }
  if (kind === "number" || kind === "boolean") {
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertSafeJsonValue(item, depth + 1);
    }
    return;
  }
  if (typeof value === "object") {
    const record: object = value;
    const prototype = Object.getPrototypeOf(record);
    if (prototype !== Object.prototype && prototype !== null) {
      throw new Error("Unsupported JSON object prototype");
    }
    for (const [key, entry] of Object.entries(record)) {
      if (isDangerousKey(key)) {
        throw new Error(`Prototype pollution key rejected: ${key}`);
      }
      assertSafeJsonValue(entry, depth + 1);
    }
    return;
  }
  throw new Error(`Unsupported JSON value type: ${kind}`);
}

/** Validate and serialize a JSON request body within the configured limits. */
export function serializeJsonBody(body: unknown): string {
  assertSafeJsonValue(body);
  const text = JSON.stringify(body);
  if (text === undefined) {
    throw new Error("Unsupported JSON body");
  }
  const bytes = new TextEncoder().encode(text).length;
  if (bytes > MAX_BODY_BYTES) {
    throw new Error(`JSON payload is ${bytes} bytes, exceeds ${MAX_BODY_BYTES}`);
  }
  return text;
}

const BEARER_PATTERN = /\b(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi;
const ASSIGNMENT_PATTERN =
  /\b(app[-_]?id|app[-_]?key|api[-_]?key|access[-_]?token|refresh[-_]?token|token|secret|password|authorization)\b(\s*[:=]\s*)["']?[^\s"',;}]+/gi;

/**
 * Remove credentials from a message before it is surfaced to callers or logs.
 *
 * `secrets` are exact values (application id/key, tokens) and are replaced
 * verbatim; well-known `key=value` and `Bearer` shapes are redacted as well.
 */
export function redactSecrets(message: string, secrets: readonly (string | undefined)[] = []): string {
  let out = message;
  for (const secret of secrets) {
    if (secret !== undefined && secret.length >= 4) {
      out = out.split(secret).join("[redacted]");
    }
  }
  return out.replace(BEARER_PATTERN, "$1[redacted]").replace(ASSIGNMENT_PATTERN, "$1$2[redacted]");
}

/** Convert any thrown value into an `Error` whose message carries no credentials. */
export function toSafeError(error: unknown, secrets: readonly (string | undefined)[] = []): Error {
  const message = error instanceof Error ? error.message : "Unknown error";
  const safe = new Error(redactSecrets(message, secrets));
  safe.name = error instanceof Error ? error.name : "Error";
  return safe;
}

/**
 * De-duplicate concurrent async work.
 *
 * Used for auth refreshes: a burst of parallel 401 responses must trigger a
 * single refresh instead of a race of token exchanges.
 */
export class SingleFlight<T> {
  private pending: Promise<T> | null = null;

  /** True while a task is running. */
  get inFlight(): boolean {
    return this.pending !== null;
  }

  /** Run `task`, or join the already running invocation. */
  run(task: () => Promise<T>): Promise<T> {
    if (this.pending !== null) {
      return this.pending;
    }
    const promise = Promise.resolve()
      .then(task)
      .finally(() => {
        this.pending = null;
      });
    this.pending = promise;
    return promise;
  }
}
