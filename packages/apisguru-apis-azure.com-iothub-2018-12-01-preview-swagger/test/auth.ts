/**
 * Single-flight OAuth token refresh used by the chaos suites: concurrent
 * callers share one in-flight refresh instead of stampeding the identity
 * endpoint, and a failed refresh is not cached.
 */

/** Monotonic clock in milliseconds. */
export type Clock = () => number;

/** Options for {@link SingleFlightTokenProvider}. */
export interface TokenProviderOptions {
  /** Exchange the (possibly stale) token for a fresh one. */
  refresh: (staleToken: string | undefined) => Promise<string>;
  /** Lifetime of a token in milliseconds (default 60_000). */
  ttlMs?: number;
  /** Clock injection for deterministic expiry tests (default `Date.now`). */
  clock?: Clock;
}

/**
 * Caches one OAuth access token and refreshes it at most once at a time.
 * Callers that arrive during a refresh await the same promise.
 */
export class SingleFlightTokenProvider {
  private token: string | undefined;
  private expiresAt = 0;
  private inflight: Promise<string> | null = null;
  private readonly refresh: (staleToken: string | undefined) => Promise<string>;
  private readonly ttlMs: number;
  private readonly clock: Clock;
  /** Number of refreshes actually performed (used by tests and benchmarks). */
  refreshCount = 0;

  constructor(options: TokenProviderOptions) {
    this.refresh = options.refresh;
    this.ttlMs = options.ttlMs ?? 60_000;
    this.clock = options.clock ?? (() => Date.now());
  }

  /** Current cached token, if it has not expired yet. */
  peek(): string | undefined {
    return this.token !== undefined && this.clock() < this.expiresAt ? this.token : undefined;
  }

  /** The token held in the cache, expired or not (the refresh may revoke it). */
  current(): string | undefined {
    return this.token;
  }

  /** Invalidate the cached token (for example after a 401). */
  invalidate(): void {
    this.token = undefined;
    this.expiresAt = 0;
  }

  /** Resolve a valid token, refreshing at most once concurrently. */
  async getToken(): Promise<string> {
    const cached = this.peek();
    if (cached !== undefined) {
      return cached;
    }
    if (this.inflight !== null) {
      return this.inflight;
    }
    const stale = this.token;
    const pending = (async () => {
      try {
        const fresh = await this.refresh(stale);
        this.refreshCount += 1;
        this.token = fresh;
        this.expiresAt = this.clock() + this.ttlMs;
        return fresh;
      } finally {
        this.inflight = null;
      }
    })();
    this.inflight = pending;
    return pending;
  }

  /** Force a refresh even when the cached token is still valid. */
  async forceRefresh(): Promise<string> {
    const stale = this.token;
    this.invalidate();
    if (this.inflight !== null) {
      return this.inflight;
    }
    const pending = (async () => {
      try {
        const fresh = await this.refresh(stale);
        this.refreshCount += 1;
        this.token = fresh;
        this.expiresAt = this.clock() + this.ttlMs;
        return fresh;
      } finally {
        this.inflight = null;
      }
    })();
    this.inflight = pending;
    return pending;
  }
}
