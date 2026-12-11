/**
 * Hostile-input hardening shared by the SDK client and the MCP server.
 *
 * Every helper refuses (throws) instead of silently repairing, so callers can
 * never accidentally send an attacker-controlled value upstream.
 */

const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

const MAX_STRING_LENGTH = 8192;
const MAX_DEPTH = 16;
const MAX_KEYS = 2000;

/** Keys that can rewrite an object's prototype chain when deep-merged. */
export function isProtoPollutionKey(key: string): boolean {
  return FORBIDDEN_KEYS.has(key);
}

/**
 * Recursively reject `__proto__`, `constructor` and `prototype` keys plus
 * oversized / deeply nested payloads (denial of service guard).
 */
export function assertSafePayload(value: unknown, depth = 0, budget = { keys: 0 }): void {
  if (depth > MAX_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (typeof value === "string") {
    if (value.length > MAX_STRING_LENGTH) {
      throw new Error("Payload string too long");
    }
    return;
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertSafePayload(item, depth + 1, budget);
    }
    return;
  }
  for (const key of Object.keys(value)) {
    if (isProtoPollutionKey(key)) {
      throw new Error(`Forbidden object key: ${key}`);
    }
    budget.keys += 1;
    if (budget.keys > MAX_KEYS) {
      throw new Error("Payload has too many keys");
    }
    assertSafePayload((value as Record<string, unknown>)[key], depth + 1, budget);
  }
}

/**
 * Validate a single path segment: no traversal, no encoded separators, no
 * scheme or query injection. Returns the percent-encoded segment.
 */
export function safePathSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (/[/\\?#@\u0000-\u001f\u007f]/.test(value)) {
    throw new Error(`Illegal character in path parameter: ${label}`);
  }
  let decoded = value;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    throw new Error(`Malformed percent-encoding in path parameter: ${label}`);
  }
  if (decoded !== value && /[/\\?#@\u0000-\u001f\u007f]/.test(decoded)) {
    throw new Error(`Encoded path separator in path parameter: ${label}`);
  }
  if (decoded.includes("..")) {
    throw new Error(`Path traversal in path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

/** Reject CRLF / control characters before a value reaches a header. */
export function safeHeaderValue(value: string, label = "header value"): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in ${label}`);
  }
  return value;
}

/** Redact bearer tokens, SAS signatures and long opaque secrets from a message. */
export function redactSecrets(message: string): string {
  return message
    .replace(/\b[Bb]earer\s+[A-Za-z0-9._~+/=-]+/g, "Bearer [redacted]")
    .replace(/\b(?:sig|se|token|access_token|refresh_token|password)=[^&\s"']+/gi, "$1=[redacted]")
    .replace(/\b[A-Za-z0-9_-]{32,}\b/g, "[redacted]");
}

/**
 * Copy `source` into a fresh null-prototype object, dropping forbidden keys, so
 * polluted input can never inherit from `Object.prototype`.
 */
export function safeRecord(source: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = Object.create(null) as Record<string, string>;
  for (const key of Object.keys(source)) {
    if (isProtoPollutionKey(key)) {
      throw new Error(`Forbidden header name: ${key}`);
    }
    const value = source[key];
    if (value === undefined) {
      continue;
    }
    out[key] = value;
  }
  return out;
}

/**
 * Single-flight async token source: concurrent callers share one in-flight
 * refresh, and a rejected refresh is never cached.
 */
export class TokenCache {
  private readonly provider: () => Promise<string>;
  private inflight: Promise<string> | null = null;
  private cached: string | null = null;

  constructor(provider: () => Promise<string>) {
    this.provider = provider;
  }

  /** Number of times the underlying provider actually started a refresh. */
  get refreshes(): number {
    return this.started;
  }

  private started = 0;

  async get(): Promise<string> {
    if (this.cached !== null) {
      return this.cached;
    }
    if (this.inflight === null) {
      this.started += 1;
      this.inflight = this.provider()
        .then((token) => {
          this.cached = token;
          return token;
        })
        .finally(() => {
          this.inflight = null;
        });
    }
    return this.inflight;
  }

  /** Drop the cached token so the next call refreshes. */
  invalidate(): void {
    this.cached = null;
  }
}
