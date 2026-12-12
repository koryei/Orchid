/**
 * Hostile-input hardening shared by the SDK and the MCP server.
 *
 * Every helper either returns a sanitised value or throws a short message that
 * never contains the offending secret. All patterns are linear-time and all
 * recursive walks are depth-limited so a hostile payload cannot exhaust the
 * stack or the event loop.
 */

/** Maximum object/array nesting accepted in a JSON body. */
export const MAX_PAYLOAD_DEPTH = 32;

/** Maximum number of entries accepted in one object or array. */
export const MAX_PAYLOAD_ENTRIES = 10_000;

/** Maximum length accepted for one path parameter value. */
export const MAX_PATH_VALUE_LENGTH = 2_048;

/** Maximum number of query parameters accepted in one request. */
export const MAX_QUERY_PARAMS = 64;

const DANGEROUS_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

const ENCODED_SEPARATOR = /%2e|%2f|%5c|%00/i;

/** True when a key would mutate an object prototype if assigned. */
export function isDangerousKey(key: string): boolean {
  return DANGEROUS_KEYS.has(key);
}

/** Reject CRLF, NUL and other control characters before a value reaches a header. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

/**
 * Validate one path parameter before it is substituted into a route template.
 * Rejects separators, dot segments, encoded separators and control characters,
 * including multi-encoded forms (`%252e%252e`).
 */
export function assertSafePathValue(name: string, raw: string): string {
  if (raw.length > MAX_PATH_VALUE_LENGTH) {
    throw new Error(`Path parameter too long: ${name}`);
  }
  let current = raw;
  for (let round = 0; round < 3; round += 1) {
    if (CONTROL_CHARS.test(current)) {
      throw new Error(`Unsafe control character in path parameter: ${name}`);
    }
    if (current.includes("/") || current.includes("\\")) {
      throw new Error(`Unsafe path separator in path parameter: ${name}`);
    }
    if (current.includes("..")) {
      throw new Error(`Path traversal blocked in path parameter: ${name}`);
    }
    if (ENCODED_SEPARATOR.test(current)) {
      throw new Error(`Unsafe encoded sequence in path parameter: ${name}`);
    }
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      return raw;
    }
    if (next === current) {
      return raw;
    }
    current = next;
  }
  return raw;
}

/** Validate an assembled request path (dot segments, backslashes, encoded separators). */
export function assertSafePath(path: string): string {
  if (CONTROL_CHARS.test(path)) {
    throw new Error("Unsafe control character in request path");
  }
  if (path.includes("\\")) {
    throw new Error("Unsafe path separator in request path");
  }
  if (ENCODED_SEPARATOR.test(path)) {
    throw new Error("Unsafe encoded sequence in request path");
  }
  for (const segment of path.split("/")) {
    const lowered = segment.toLowerCase();
    if (lowered === "." || lowered === "..") {
      throw new Error("Path traversal blocked");
    }
  }
  return path;
}

/**
 * Walk a parsed JSON value and reject prototype-polluting keys, oversized
 * collections and excessive nesting. Cycles are stopped by the depth limit.
 */
export function assertNoPrototypePollution(value: unknown, depth = 0): void {
  if (depth > MAX_PAYLOAD_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  if (Array.isArray(value)) {
    if (value.length > MAX_PAYLOAD_ENTRIES) {
      throw new Error("Payload array too large");
    }
    for (const item of value) {
      assertNoPrototypePollution(item, depth + 1);
    }
    return;
  }
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record);
  if (keys.length > MAX_PAYLOAD_ENTRIES) {
    throw new Error("Payload object too large");
  }
  for (const key of keys) {
    if (DANGEROUS_KEYS.has(key)) {
      throw new Error(`Unsafe object key: ${key}`);
    }
    assertNoPrototypePollution(record[key], depth + 1);
  }
}

/** Validate query parameter names and count before serialising them. */
export function assertSafeQuery(query: Record<string, unknown>): void {
  const keys = Object.keys(query);
  if (keys.length > MAX_QUERY_PARAMS) {
    throw new Error("Too many query parameters");
  }
  for (const key of keys) {
    if (DANGEROUS_KEYS.has(key)) {
      throw new Error(`Unsafe query parameter: ${key}`);
    }
    if (CONTROL_CHARS.test(key)) {
      throw new Error("Unsafe control character in query parameter");
    }
  }
}

/** Remove a secret from any message before it reaches an error or a log. */
export function redactSecret(message: string, secret: string | undefined): string {
  if (!secret || secret.length < 4) {
    return message;
  }
  const bearer = `Bearer ${secret}`;
  return message.split(bearer).join("Bearer [REDACTED]").split(secret).join("[REDACTED]");
}

/** Truncate and flatten a message so it can be returned safely to a caller. */
export function sanitizeMessage(message: string, maxLength = 500): string {
  const flat = message.replace(CONTROL_CHARS, " ");
  return flat.length > maxLength ? `${flat.slice(0, maxLength)}...` : flat;
}

/** Produces a fresh access token. */
export type TokenRefresher = () => Promise<string>;

/**
 * Holds the access token and collapses concurrent refreshes into one request,
 * so a burst of 401 responses cannot race several token rotations.
 */
export class TokenStore {
  private current: string | undefined;
  private inFlight: Promise<string> | null = null;
  private readonly refresher: TokenRefresher | undefined;

  constructor(initial?: string, refresher?: TokenRefresher) {
    this.current = initial;
    this.refresher = refresher;
  }

  /** Current token, if any. */
  get token(): string | undefined {
    return this.current;
  }

  /** Replace the token (for example after a logout). */
  set(token: string | undefined): void {
    this.current = token;
  }

  /** True when a refresher was configured. */
  canRefresh(): boolean {
    return this.refresher !== undefined;
  }

  /** Refresh once: every concurrent caller shares the same in-flight promise. */
  refresh(): Promise<string> {
    const refresher = this.refresher;
    if (!refresher) {
      return Promise.reject(new Error("No token refresher configured"));
    }
    if (this.inFlight) {
      return this.inFlight;
    }
    const pending: Promise<string> = refresher()
      .then((token) => {
        this.current = token;
        return token;
      })
      .finally(() => {
        this.inFlight = null;
      });
    this.inFlight = pending;
    return pending;
  }
}
