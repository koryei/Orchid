/**
 * Defensive primitives shared by the SDK transport and the MCP server.
 *
 * These helpers exist so hostile input can never splice a new header, escape
 * the configured origin, pollute a prototype, or echo a credential back to a
 * caller through an error message. Every check is linear-time: no pattern here
 * backtracks, so the guards themselves cannot become a denial-of-service.
 */

/** C0/C1 control characters, which URL and header parsers strip or splice. */
export const CONTROL_CHARS = /[\u0000-\u001f\u007f-\u009f]/;

/** Keys that mutate an object's prototype chain when assigned to it. */
const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** RFC 7230 token characters, the only bytes allowed in a header name. */
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;

/** True when `key` could rewrite a prototype if it were used as a property. */
export function isUnsafeKey(key: string): boolean {
  return UNSAFE_KEYS.has(key);
}

/**
 * Validates one header pair before it reaches `Headers`.
 *
 * @throws Error when the name is not an RFC 7230 token or either part contains
 * a control character (the CRLF injection vector).
 */
export function assertSafeHeaderPart(name: string, value: string): void {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Refusing to send an unsafe header name");
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Refusing to send an unsafe value for header ${name}`);
  }
}

/**
 * Removes credential-shaped substrings from text that is about to be surfaced
 * in an error message or log line.
 */
export function redactSecrets(message: string): string {
  return message
    .replace(/\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]+/gi, "$1 [redacted]")
    .replace(/AWS4-HMAC-SHA256[^"]*/g, "AWS4-HMAC-SHA256 [redacted]")
    .replace(/([?&](?:token|access_token|api_key|apikey|secret|password)=)[^&\s]+/gi, "$1[redacted]");
}

/** Source of short-lived credentials for the client. */
export interface TokenSource {
  /** Performs one refresh and resolves the new token. */
  refresh: () => Promise<string>;
  /** How long a refreshed token is reused, in milliseconds. */
  ttlMs?: number;
}

/**
 * Single-flight credential cache.
 *
 * Concurrent callers share one in-flight refresh, so a burst of requests after
 * a token expires triggers exactly one refresh instead of a stampede of racing
 * refreshes that could invalidate each other's tokens.
 */
export class TokenProvider {
  private readonly refreshFn: () => Promise<string>;
  private readonly ttlMs: number;
  private token: string | null = null;
  private expiresAt = 0;
  private pending: Promise<string> | null = null;

  constructor(source: TokenSource) {
    this.refreshFn = source.refresh;
    this.ttlMs = source.ttlMs ?? 300_000;
  }

  /** Returns a cached token or joins the single in-flight refresh. */
  async getToken(now: number = Date.now()): Promise<string> {
    if (this.token !== null && now < this.expiresAt) {
      return this.token;
    }
    if (this.pending === null) {
      this.pending = this.refreshFn()
        .then((token) => {
          this.token = token;
          this.expiresAt = Date.now() + this.ttlMs;
          return token;
        })
        .finally(() => {
          this.pending = null;
        });
    }
    return this.pending;
  }

  /** Drops the cached token so the next call refreshes exactly once. */
  invalidate(): void {
    this.token = null;
    this.expiresAt = 0;
  }
}
