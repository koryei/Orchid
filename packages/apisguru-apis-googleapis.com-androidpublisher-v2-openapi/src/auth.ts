/**
 * Single-flight OAuth token source.
 *
 * Concurrent requests that observe an expired (or rejected) access token share
 * exactly one refresh round-trip: the first caller starts the refresh and every
 * other caller awaits the same in-flight promise. This prevents refresh mutex
 * races where N parallel 401 responses would each burn a refresh token.
 */

/** Result of a refresh round-trip. */
export interface TokenResult {
  /** Freshly issued access token. */
  readonly token: string;
  /** Lifetime of the token in milliseconds (omit for a non-expiring token). */
  readonly expiresInMs?: number;
}

/** Refresh callback receiving the token that is about to be replaced. */
export type RefreshFn = (staleToken: string | undefined) => Promise<TokenResult>;

/** Constructor options for {@link TokenSource}. */
export interface TokenSourceOptions {
  /** Token already known to the caller (optional). */
  initialToken?: string;
  /** Rotation callback, invoked at most once per concurrent refresh burst. */
  refresh: RefreshFn;
  /** Injectable clock in milliseconds (default `Date.now`). */
  now?: () => number;
}

/** Cached, single-flight access token holder. */
export class TokenSource {
  private token: string | undefined;
  private expiresAt: number;
  private inFlight: Promise<string> | null = null;
  private refreshCount = 0;
  private readonly refreshFn: RefreshFn;
  private readonly clock: () => number;

  constructor(options: TokenSourceOptions) {
    this.token = options.initialToken;
    this.expiresAt = options.initialToken === undefined ? 0 : Number.POSITIVE_INFINITY;
    this.refreshFn = options.refresh;
    this.clock = options.now ?? Date.now;
  }

  /** Current cached token, if any. */
  get current(): string | undefined {
    return this.token;
  }

  /** Number of completed refresh round-trips. */
  get refreshes(): number {
    return this.refreshCount;
  }

  /** Returns a valid token, refreshing at most once across concurrent callers. */
  async getToken(): Promise<string> {
    if (this.token !== undefined && this.clock() < this.expiresAt) {
      return this.token;
    }
    return this.refreshOnce();
  }

  /**
   * Marks `usedToken` stale after an authorization failure and returns a valid
   * token. When another caller already rotated the token, the newer token is
   * returned without a second refresh.
   */
  async invalidate(usedToken: string | undefined): Promise<string> {
    if (this.token !== undefined && this.token !== usedToken) {
      return this.token;
    }
    this.expiresAt = 0;
    if (this.inFlight !== null) {
      return this.inFlight;
    }
    return this.refreshOnce();
  }

  /** Drops the cached token without starting a refresh. */
  clear(): void {
    this.token = undefined;
    this.expiresAt = 0;
  }

  private refreshOnce(): Promise<string> {
    if (this.inFlight !== null) {
      return this.inFlight;
    }
    const pending = this.runRefresh();
    this.inFlight = pending;
    return pending;
  }

  private async runRefresh(): Promise<string> {
    try {
      const result = await this.refreshFn(this.token);
      if (typeof result.token !== "string" || result.token.length === 0) {
        throw new Error("Token refresh returned an empty token");
      }
      this.token = result.token;
      this.expiresAt =
        result.expiresInMs === undefined ? Number.POSITIVE_INFINITY : this.clock() + result.expiresInMs;
      this.refreshCount += 1;
      return result.token;
    } finally {
      this.inFlight = null;
    }
  }
}
