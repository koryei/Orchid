/**
 * Defensive primitives shared by the SDK client and the MCP server.
 *
 * Every helper treats its input as hostile: object keys are screened for
 * prototype-pollution gadgets, header and path values are screened for
 * injection, payloads are bounded before they reach a schema, and secrets are
 * stripped from anything that may end up in a log or an error message.
 */

/** Maximum nesting depth accepted for one untrusted JSON payload. */
export const MAX_INPUT_DEPTH = 32;
/** Maximum number of object keys accepted for one untrusted payload. */
export const MAX_INPUT_KEYS = 4096;
/** Maximum length accepted for one untrusted string. */
export const MAX_STRING_LENGTH = 262144;

const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const HEADER_TOKEN = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const SENSITIVE_KEY =
  /^(?:authorization|cookie|set-cookie|password|passwd|secret|client[_-]?secret|token|access[_-]?token|refresh[_-]?token|id[_-]?token|session[_-]?token|api[_-]?key|x-api-key|x-amz-security-token)$/i;
const SECRET_SHAPED =
  /\b(?:bearer\s+[A-Za-z0-9._~+/-]{8,}=*|aws4-hmac-sha256\s+[^\s,]+|AQoDYXdz[A-Za-z0-9+/=]{8,})/gi;

/** Raised when untrusted input would be unsafe to forward. */
export class UnsafeInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnsafeInputError";
  }
}

/** True when `key` is not a prototype-pollution gadget. */
export function isSafeKey(key: string): boolean {
  return !DANGEROUS_KEYS.has(key);
}

/**
 * Rejects `__proto__`, `constructor` and `prototype` keys, which are the
 * building blocks of prototype-pollution attacks.
 */
export function assertSafeKey(key: string): void {
  if (!isSafeKey(key)) {
    throw new UnsafeInputError(`Refusing unsafe object key: ${key}`);
  }
}

/**
 * Rejects header names that are not RFC 7230 tokens and header values that
 * contain CR, LF or NUL (header/response splitting).
 */
export function assertSafeHeader(name: string, value: string): void {
  if (!HEADER_TOKEN.test(name)) {
    throw new UnsafeInputError(`Refusing invalid header name: ${name}`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new UnsafeInputError(`Refusing header value with control characters: ${name}`);
  }
}

/** Rejects control characters in query parameter names or values. */
export function assertSafeQueryPart(kind: string, value: string): void {
  if (CONTROL_CHARS.test(value)) {
    throw new UnsafeInputError(`Refusing ${kind} with control characters`);
  }
}

/**
 * Walks an untrusted payload iteratively and rejects dangerous keys, excessive
 * nesting depth, too many keys or oversized strings before any schema or
 * recursive consumer sees it.
 */
export function assertBounded(value: unknown): void {
  const stack: Array<{ node: unknown; depth: number }> = [{ node: value, depth: 0 }];
  let keys = 0;
  while (stack.length > 0) {
    const frame = stack.pop();
    if (frame === undefined) {
      return;
    }
    const { node, depth } = frame;
    if (depth > MAX_INPUT_DEPTH) {
      throw new UnsafeInputError(`Payload exceeds maximum depth of ${MAX_INPUT_DEPTH}`);
    }
    if (typeof node === "string") {
      if (node.length > MAX_STRING_LENGTH) {
        throw new UnsafeInputError(`String exceeds maximum length of ${MAX_STRING_LENGTH}`);
      }
      continue;
    }
    if (node === null || typeof node !== "object") {
      continue;
    }
    if (Array.isArray(node)) {
      for (const item of node) {
        stack.push({ node: item, depth: depth + 1 });
      }
      continue;
    }
    for (const [key, child] of Object.entries(node as Record<string, unknown>)) {
      assertSafeKey(key);
      keys += 1;
      if (keys > MAX_INPUT_KEYS) {
        throw new UnsafeInputError(`Payload exceeds maximum key count of ${MAX_INPUT_KEYS}`);
      }
      stack.push({ node: child, depth: depth + 1 });
    }
  }
}

function sanitizeValue(value: unknown, depth: number): unknown {
  if (depth > MAX_INPUT_DEPTH) {
    throw new UnsafeInputError(`Payload exceeds maximum depth of ${MAX_INPUT_DEPTH}`);
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeValue(item, depth + 1));
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  const copy: Record<string, unknown> = {};
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    assertSafeKey(key);
    Object.defineProperty(copy, key, {
      value: sanitizeValue(child, depth + 1),
      enumerable: true,
      writable: true,
      configurable: true,
    });
  }
  return copy;
}

/**
 * Deep-copies a payload while rejecting prototype-pollution keys and
 * unbounded nesting, so the copy can be serialized or merged safely.
 */
export function sanitizePayload<T>(value: T): T {
  return sanitizeValue(value, 0) as T;
}

function redactValue(value: unknown, depth: number): unknown {
  if (depth > 64) {
    return "[TRUNCATED]";
  }
  if (typeof value === "string") {
    return value.replace(SECRET_SHAPED, "[REDACTED]");
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactValue(item, depth + 1));
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  const copy: Record<string, unknown> = {};
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    copy[key] = SENSITIVE_KEY.test(key) ? "[REDACTED]" : redactValue(child, depth + 1);
  }
  return copy;
}

/** Removes credential-bearing fields and token-shaped substrings from a value. */
export function redactSecrets(value: unknown): unknown {
  return redactValue(value, 0);
}

/** Removes token-shaped substrings from a free-form message. */
export function redactMessage(message: string): string {
  return message.replace(SECRET_SHAPED, "[REDACTED]");
}

/** A source of short-lived credentials. */
export interface CredentialSource {
  get(): Promise<string>;
}

/**
 * Single-flight credential cache.
 *
 * Concurrent callers share exactly one in-flight refresh, so a burst of
 * requests can never race several refreshes or observe a half-written token.
 * A failed refresh rejects every waiter and leaves no cached value behind, so
 * the next call retries cleanly.
 */
export class SingleFlightCredentials implements CredentialSource {
  private readonly refresh: () => Promise<string>;
  private readonly ttlMs: number;
  private inflight: Promise<string> | null = null;
  private cached: { token: string; expiresAt: number } | null = null;
  private refreshes = 0;

  constructor(refresh: () => Promise<string>, ttlMs = 300_000) {
    this.refresh = refresh;
    this.ttlMs = ttlMs;
  }

  /** Number of refresh attempts performed so far. */
  get refreshCount(): number {
    return this.refreshes;
  }

  /** Drops the cached token so the next `get` refreshes. */
  invalidate(): void {
    this.cached = null;
  }

  get(): Promise<string> {
    const cached = this.cached;
    if (cached !== null && cached.expiresAt > Date.now()) {
      return Promise.resolve(cached.token);
    }
    if (this.inflight !== null) {
      return this.inflight;
    }
    const pending = this.refreshOnce();
    this.inflight = pending;
    return pending;
  }

  private async refreshOnce(): Promise<string> {
    this.refreshes += 1;
    try {
      const token = await this.refresh();
      assertSafeHeader("Authorization", token);
      this.cached = { token, expiresAt: Date.now() + this.ttlMs };
      return token;
    } finally {
      this.inflight = null;
    }
  }
}
