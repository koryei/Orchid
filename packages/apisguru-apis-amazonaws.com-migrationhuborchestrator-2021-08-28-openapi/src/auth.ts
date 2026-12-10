/**
 * Single-flight token provider.
 *
 * Concurrent callers share one in-flight refresh, so a burst of requests can
 * never trigger a token-refresh stampede or hand out a half-refreshed token.
 */

/** A source of bearer tokens. */
export interface TokenSource {
  /** Returns a valid token, refreshing it at most once at a time. */
  getToken(): Promise<string>;
  /** Drops the cached token so the next call refreshes it. */
  invalidate(): void;
}

/** Refreshes a bearer token at most once concurrently. */
export class SingleFlightTokenProvider implements TokenSource {
  private readonly refreshToken: () => Promise<string>;
  private readonly maxAgeMs: number;
  private current: string | null = null;
  private issuedAt = 0;
  private inflight: Promise<string> | null = null;

  constructor(refreshToken: () => Promise<string>, maxAgeMs = 60_000) {
    this.refreshToken = refreshToken;
    this.maxAgeMs = maxAgeMs;
  }

  getToken(): Promise<string> {
    if (this.current !== null && Date.now() - this.issuedAt < this.maxAgeMs) {
      return Promise.resolve(this.current);
    }
    if (this.inflight !== null) {
      return this.inflight;
    }
    const pending = this.refreshToken()
      .then((token) => {
        this.current = token;
        this.issuedAt = Date.now();
        return token;
      })
      .finally(() => {
        this.inflight = null;
      });
    this.inflight = pending;
    return pending;
  }

  invalidate(): void {
    this.current = null;
    this.issuedAt = 0;
  }
}
