/**
 * Hardening primitives shared by the SDK client and the MCP server:
 * header and path validation, prototype-pollution guards, payload limits and
 * secret redaction.
 *
 * Everything here is zero-dependency so it can be bundled into the SDK.
 */

/** Thrown when an input would enable an injection, traversal or DoS vector. */
export class SecurityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SecurityError";
  }
}

/** Maximum serialized request body size (UTF-16 code units). */
export const MAX_BODY_BYTES = 5 * 1024 * 1024;
/** Maximum nesting depth accepted for JSON payloads. */
export const MAX_JSON_DEPTH = 24;
/** Maximum number of own keys accepted in one object or array. */
export const MAX_OBJECT_KEYS = 10_000;
/** Maximum characters accepted in a single query-string value. */
export const MAX_QUERY_VALUE_LENGTH = 8_192;

const HEADER_NAME_PATTERN = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const CONTROL_PATTERN = /[\u0000-\u0008\u000a-\u001f\u007f]/;
const TRAVERSAL_PATTERN = /\.\.|%2e|%2f|%5c|\\/i;
const QUERY_KEY_PATTERN = /^[A-Za-z0-9_.-]{1,64}$/;
const SENSITIVE_HEADER_PATTERN = /auth|token|key|secret|password|cookie/i;
const AUTH_TOKEN_PATTERN = /\b(Bearer|Basic|Token)\s+[A-Za-z0-9._~+/=-]+/gi;
const FORBIDDEN_KEYS: readonly string[] = ["__proto__", "constructor", "prototype"];

function isForbiddenKey(key: string): boolean {
  return FORBIDDEN_KEYS.includes(key);
}

function preview(value: string): string {
  return JSON.stringify(value.slice(0, 32));
}

/** Reject header names outside the RFC 7230 token grammar. */
export function assertSafeHeaderName(name: string): string {
  if (!HEADER_NAME_PATTERN.test(name)) {
    throw new SecurityError(`Invalid header name: ${preview(name)}`);
  }
  return name;
}

/** Reject CRLF and other control characters that enable header injection. */
export function assertSafeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new SecurityError("Invalid CRLF sequence in header value");
  }
  if (CONTROL_PATTERN.test(value)) {
    throw new SecurityError("Invalid control character in header value");
  }
  return value;
}

/** Reject path-parameter values that could escape the endpoint template. */
export function assertSafePathParam(name: string, value: string): string {
  if (/[\r\n]/.test(value) || CONTROL_PATTERN.test(value)) {
    throw new SecurityError(`Invalid control character in path parameter "${name}"`);
  }
  if (TRAVERSAL_PATTERN.test(value)) {
    throw new SecurityError(`Unsafe path parameter "${name}" (path traversal blocked)`);
  }
  return value;
}

/** Reject query-string keys that are malformed or pollution vectors. */
export function assertSafeQueryKey(key: string): string {
  if (isForbiddenKey(key)) {
    throw new SecurityError(`Prototype pollution key "${key}" rejected`);
  }
  if (!QUERY_KEY_PATTERN.test(key)) {
    throw new SecurityError(`Invalid query parameter name: ${preview(key)}`);
  }
  return key;
}

/** Reject NUL bytes and oversized query-string values. */
export function assertSafeQueryValue(key: string, value: string): string {
  if (value.includes("\u0000")) {
    throw new SecurityError(`Invalid NUL character in query parameter "${key}"`);
  }
  if (value.length > MAX_QUERY_VALUE_LENGTH) {
    throw new SecurityError(`Query parameter "${key}" exceeds ${MAX_QUERY_VALUE_LENGTH} characters`);
  }
  return value;
}

/**
 * Walk a JSON-like value and reject `__proto__`, `constructor` and
 * `prototype` keys, excessive depth and excessive width.
 */
export function assertNoPrototypePollution(value: unknown, depth = 0): void {
  if (depth > MAX_JSON_DEPTH) {
    throw new SecurityError(`JSON payload exceeds maximum depth of ${MAX_JSON_DEPTH}`);
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  if (Array.isArray(value)) {
    if (value.length > MAX_OBJECT_KEYS) {
      throw new SecurityError(`JSON array exceeds maximum length of ${MAX_OBJECT_KEYS}`);
    }
    for (const item of value) {
      assertNoPrototypePollution(item, depth + 1);
    }
    return;
  }
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record);
  if (keys.length > MAX_OBJECT_KEYS) {
    throw new SecurityError(`JSON object exceeds maximum key count of ${MAX_OBJECT_KEYS}`);
  }
  for (const key of keys) {
    if (isForbiddenKey(key)) {
      throw new SecurityError(`Prototype pollution key "${key}" rejected`);
    }
    assertNoPrototypePollution(record[key], depth + 1);
  }
}

/** Remove polluted own keys from a parsed JSON value, in place. */
export function stripPollutionInPlace(value: unknown, depth = 0): void {
  if (depth > MAX_JSON_DEPTH || value === null || typeof value !== "object") {
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      stripPollutionInPlace(item, depth + 1);
    }
    return;
  }
  const record = value as Record<string, unknown>;
  for (const key of FORBIDDEN_KEYS) {
    if (Object.prototype.hasOwnProperty.call(record, key)) {
      delete record[key];
    }
  }
  for (const key of Object.keys(record)) {
    stripPollutionInPlace(record[key], depth + 1);
  }
}

/** Enforce the request-body size ceiling. */
export function assertBodySize(serialized: string, maxBytes: number = MAX_BODY_BYTES): string {
  if (serialized.length > maxBytes) {
    throw new SecurityError(`Request body is ${serialized.length} characters, exceeds limit of ${maxBytes}`);
  }
  return serialized;
}

/**
 * Validate a JSON payload for the MCP layer.
 *
 * @returns `null` when the payload is acceptable, otherwise the reason.
 */
export function boundedJsonIssue(value: unknown): string | null {
  try {
    assertNoPrototypePollution(value);
    const serialized = JSON.stringify(value);
    const size = typeof serialized === "string" ? serialized.length : 0;
    if (size > MAX_BODY_BYTES) {
      return `JSON payload is ${size} characters, exceeds limit of ${MAX_BODY_BYTES}`;
    }
    return null;
  } catch (error) {
    return error instanceof Error ? error.message : "Invalid JSON payload";
  }
}

/** Mask `Bearer`/`Basic`/`Token` credentials embedded in free-form text. */
export function redactAuthTokens(text: string): string {
  return text.replace(AUTH_TOKEN_PATTERN, (match, scheme: string) => {
    const prefix = scheme.charAt(0).toUpperCase() + scheme.slice(1).toLowerCase();
    return `${prefix} [redacted]`;
  });
}

/** Replace every occurrence of a known secret in `text`, then mask credentials. */
export function redactSecrets(text: string, secrets: readonly string[]): string {
  let redacted = text;
  for (const secret of secrets) {
    if (secret.length < 4) {
      continue;
    }
    redacted = redacted.split(secret).join("[redacted]");
  }
  return redactAuthTokens(redacted);
}

/** Collect the values of headers that look like credentials. */
export function sensitiveHeaderValues(headers: Record<string, string>): string[] {
  const values: string[] = [];
  for (const [name, value] of Object.entries(headers)) {
    if (SENSITIVE_HEADER_PATTERN.test(name) && value.length > 0) {
      values.push(value);
    }
  }
  return values;
}

/** Clock function used by {@link TokenCache}. */
export type Clock = () => number;

/**
 * Single-flight credential cache.
 *
 * Concurrent callers share one in-flight refresh, so a burst of requests can
 * never stampede the OAuth endpoint or observe a half-refreshed token. Tokens
 * are validated (no CRLF) before they are cached, and are never included in
 * thrown error messages.
 */
export class TokenCache {
  private readonly refreshFn: () => Promise<string>;
  private readonly ttlMs: number;
  private readonly clock: Clock;
  private token: string | null = null;
  private expiresAt = 0;
  private inflight: Promise<string> | null = null;
  private refreshes = 0;

  constructor(refreshFn: () => Promise<string>, ttlMs = 60_000, clock: Clock = Date.now) {
    this.refreshFn = refreshFn;
    this.ttlMs = ttlMs;
    this.clock = clock;
  }

  /** Number of refreshes actually performed (observability for tests/metrics). */
  get refreshCount(): number {
    return this.refreshes;
  }

  /** Return a valid token, refreshing at most once for concurrent callers. */
  async get(): Promise<string> {
    const cached = this.token;
    if (cached !== null && this.clock() < this.expiresAt) {
      return cached;
    }
    const pending = this.inflight;
    if (pending !== null) {
      return pending;
    }
    const started: Promise<string> = (async () => {
      this.refreshes += 1;
      const fresh = await this.refreshFn();
      assertSafeHeaderValue(fresh);
      this.token = fresh;
      this.expiresAt = this.clock() + this.ttlMs;
      return fresh;
    })();
    this.inflight = started;
    try {
      return await started;
    } finally {
      this.inflight = null;
    }
  }

  /** Drop the cached token so the next call refreshes. */
  invalidate(): void {
    this.token = null;
    this.expiresAt = 0;
  }
}
