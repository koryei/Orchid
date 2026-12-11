/**
 * Single-flight OAuth style token refresh.
 *
 * AWS JSON services use SigV4, but long-lived sessions are usually fronted by
 * an OAuth/bearer token broker. When many concurrent SDK calls notice an
 * expired token they must all share exactly ONE refresh request: otherwise a
 * burst of requests stampedes the identity provider and half of them race a
 * revoked token. {@link SingleFlightTokenSource} collapses every concurrent
 * caller onto the same in-flight promise and caches the result until expiry.
 */

/** A bearer token together with its absolute expiry (epoch milliseconds). */
export interface TokenSet {
  readonly accessToken: string;
  readonly expiresAt: number;
}

/** Produces a fresh token. Called at most once per concurrent refresh wave. */
export type TokenRefresher = () => Promise<TokenSet>;

/** Minimal contract the SDK client needs from an auth source. */
export interface TokenSource {
  getToken(): Promise<string>;
  invalidate(): void;
}

/** Tuning knobs for {@link SingleFlightTokenSource}. */
export interface SingleFlightOptions {
  /** Refresh this many milliseconds before the token actually expires. */
  skewMs?: number;
  /** Clock override, used by tests to travel in time. */
  now?: () => number;
}

/**
 * Caches a token and de-duplicates concurrent refreshes.
 *
 * A failed refresh clears the in-flight slot so the next caller retries instead
 * of awaiting a permanently rejected promise. A successful refresh is stored
 * and served to every waiter until it enters the expiry skew window.
 */
export class SingleFlightTokenSource implements TokenSource {
  private readonly refresher: TokenRefresher;
  private readonly skewMs: number;
  private readonly clock: () => number;
  private cached: TokenSet | null = null;
  private inflight: Promise<TokenSet> | null = null;
  private refreshCount = 0;

  constructor(refresher: TokenRefresher, options: SingleFlightOptions = {}) {
    this.refresher = refresher;
    this.skewMs = options.skewMs ?? 30_000;
    this.clock = options.now ?? Date.now;
  }

  /** How many times the underlying refresher actually ran. */
  get refreshes(): number {
    return this.refreshCount;
  }

  /** Returns a valid token, refreshing first when needed. */
  async getToken(): Promise<string> {
    const cached = this.cached;
    if (cached !== null && cached.expiresAt - this.skewMs > this.clock()) {
      return cached.accessToken;
    }
    const refreshed = await this.refresh();
    return refreshed.accessToken;
  }

  /** Joins the in-flight refresh or starts a new one. */
  refresh(): Promise<TokenSet> {
    const inflight = this.inflight;
    if (inflight !== null) {
      return inflight;
    }
    this.refreshCount += 1;
    const pending = this.refresher()
      .then((token) => {
        this.cached = token;
        return token;
      })
      .finally(() => {
        this.inflight = null;
      });
    this.inflight = pending;
    return pending;
  }

  /** Drops the cached token so the next call refreshes. */
  invalidate(): void {
    this.cached = null;
  }
}
