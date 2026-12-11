/**
 * OAuth/bearer token handling: a single-flight token cache.
 *
 * Concurrent API calls that discover an expired token must not each start
 * their own refresh (that is the classic refresh race: a burst of refreshes,
 * the last one winning and invalidating the token the others just received).
 * {@link AuthTokenCache} collapses every concurrent caller onto one refresh
 * promise, never caches a failed refresh, and only lets a caller invalidate
 * the exact token it saw fail, so a stale 401 cannot discard a newer token.
 */

/** Token factory; may be synchronous, async, and may fail. */
export type TokenRefresher = () => Promise<string> | string;

/** Credentials embedded in a header or log line. */
const TOKEN_PATTERN = /\b(?:Basic|Bearer)\s+[A-Za-z0-9._~+/=-]+/g;

/** Replace credentials in text that may be logged or returned to a caller. */
export function redactToken(text: string): string {
  return text.replace(TOKEN_PATTERN, "[REDACTED]");
}

/** Single-flight, stale-safe cache for an expiring auth token. */
export class AuthTokenCache {
  private readonly refresher: TokenRefresher;
  private readonly ttlMs: number;
  private token: string | undefined;
  private issuedAt = 0;
  private pending: Promise<string> | undefined;

  /**
   * @param refresher performs the actual token exchange.
   * @param ttlMs how long a token is reused before it is refreshed again.
   */
  constructor(refresher: TokenRefresher, ttlMs = 60_000) {
    this.refresher = refresher;
    this.ttlMs = ttlMs;
  }

  /** Current token, refreshing at most once for all concurrent callers. */
  async get(): Promise<string> {
    const current = this.token;
    if (current !== undefined && Date.now() - this.issuedAt < this.ttlMs) {
      return current;
    }
    return this.pending ?? this.refresh();
  }

  /**
   * Drop a token after a 401. Only the token the caller actually used can be
   * dropped: a stale rejection never discards a newer refreshed token.
   */
  invalidate(stale?: string): void {
    if (stale === undefined || stale === this.token) {
      this.token = undefined;
      this.issuedAt = 0;
    }
  }

  private refresh(): Promise<string> {
    const pending = Promise.resolve()
      .then(() => this.refresher())
      .then((token) => {
        if (typeof token !== "string" || token.length === 0) {
          throw new Error("token refresher returned an empty token");
        }
        this.token = token;
        this.issuedAt = Date.now();
        return token;
      })
      .catch((error: unknown) => {
        const message = error instanceof Error ? error.message : "token refresh failed";
        throw new Error(redactToken(message));
      })
      .finally(() => {
        this.pending = undefined;
      });
    this.pending = pending;
    return pending;
  }
}
