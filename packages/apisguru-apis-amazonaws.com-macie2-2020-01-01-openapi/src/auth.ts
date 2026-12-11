import { redactSecrets } from "./security";

/** A credential set returned by an OAuth token endpoint. */
export interface TokenSet {
  /** Bearer token sent on each request. */
  readonly accessToken: string;
  /** Epoch milliseconds at which {@link TokenSet.accessToken} expires. */
  readonly expiresAt?: number;
  /** Token used to obtain the next access token. */
  readonly refreshToken?: string;
}

/** Options for {@link TokenManager}. */
export interface TokenManagerOptions {
  /** Performs the refresh; receives the last known token set. */
  readonly refresh: (previous?: TokenSet) => Promise<TokenSet>;
  /** Clock in epoch milliseconds (default `Date.now`). */
  readonly now?: () => number;
  /** Refresh this many milliseconds before expiry (default 30000). */
  readonly skewMs?: number;
}

/**
 * Single-flight OAuth token cache.
 *
 * Concurrent callers that observe an expired token share exactly one refresh
 * promise, so a burst of requests cannot stampede the token endpoint or race
 * two refreshes against each other. A failed refresh is never cached: every
 * waiter sees the rejection and the next caller retries.
 *
 * {@link TokenManager.invalidate} takes the token that was rejected by the API,
 * so a late 401 for a stale token cannot evict a token that a concurrent
 * refresh already replaced.
 */
export class TokenManager {
  private readonly refreshFn: (previous?: TokenSet) => Promise<TokenSet>;
  private readonly nowFn: () => number;
  private readonly skewMs: number;
  private current: TokenSet | undefined;
  private inflight: Promise<TokenSet> | undefined;
  private refreshCount = 0;

  constructor(options: TokenManagerOptions) {
    this.refreshFn = options.refresh;
    this.nowFn = options.now ?? Date.now;
    this.skewMs = options.skewMs ?? 30_000;
  }

  /** Number of refresh calls started so far (one per concurrent batch). */
  get refreshCalls(): number {
    return this.refreshCount;
  }

  /** The cached token set without refreshing, if any. */
  peek(): TokenSet | undefined {
    return this.current;
  }

  /** True when no token is cached or the cached token is inside the skew. */
  isExpired(): boolean {
    const current = this.current;
    if (!current) {
      return true;
    }
    if (current.expiresAt === undefined) {
      return false;
    }
    return current.expiresAt - this.skewMs <= this.nowFn();
  }

  /** A valid bearer token, refreshing at most once across concurrent callers. */
  async getToken(): Promise<string> {
    const set = await this.getTokenSet();
    return set.accessToken;
  }

  /** A valid token set, refreshing at most once across concurrent callers. */
  getTokenSet(): Promise<TokenSet> {
    const current = this.current;
    if (current && !this.isExpired()) {
      return Promise.resolve(current);
    }
    return this.refreshOnce();
  }

  /**
   * Drop the cached token.
   *
   * With no argument the cache is always cleared. With a token, it is cleared
   * only when the cache still holds that exact token.
   */
  invalidate(token?: string): void {
    if (token === undefined || this.current?.accessToken === token) {
      this.current = undefined;
    }
  }

  private refreshOnce(): Promise<TokenSet> {
    const existing = this.inflight;
    if (existing) {
      return existing;
    }
    this.refreshCount += 1;
    const pending = this.runRefresh();
    this.inflight = pending;
    const clear = (): void => {
      if (this.inflight === pending) {
        this.inflight = undefined;
      }
    };
    pending.then(clear, clear);
    return pending;
  }

  private async runRefresh(): Promise<TokenSet> {
    try {
      const next = await this.refreshFn(this.current);
      if (typeof next.accessToken !== "string" || next.accessToken.length === 0) {
        throw new Error("Token refresh returned an empty access token");
      }
      this.current = next;
      return next;
    } catch (error) {
      throw new Error(redactSecrets(error instanceof Error ? error.message : "Token refresh failed"));
    }
  }
}
