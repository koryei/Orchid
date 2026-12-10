/**
 * Single-flight OAuth-style token provider.
 *
 * A burst of concurrent requests that all notice an expired token shares one
 * in-flight refresh instead of racing N refreshes against each other.
 */

/** Access token plus its absolute expiry. */
export interface TokenSet {
  readonly accessToken: string;
  readonly refreshToken?: string;
  readonly expiresAt: number;
}

/** Constructor options for {@link TokenProvider}. */
export interface TokenProviderOptions {
  /** Token set to start from. */
  readonly initial: TokenSet;
  /** Refresh implementation; receives the current refresh token. */
  readonly refresh: (refreshToken: string | undefined) => Promise<TokenSet>;
  /** Clock override, defaults to `Date.now`. */
  readonly now?: () => number;
  /** Refresh this many milliseconds before expiry (default 30000). */
  readonly skewMs?: number;
  /** Attempts per refresh cycle before the error is surfaced (default 1). */
  readonly maxAttempts?: number;
}

const DEFAULT_SKEW_MS = 30_000;

/** Serialises token refreshes so only one is ever in flight. */
export class TokenProvider {
  private current: TokenSet;
  private readonly refreshFn: (refreshToken: string | undefined) => Promise<TokenSet>;
  private readonly clock: () => number;
  private readonly skewMs: number;
  private readonly maxAttempts: number;
  private pending: Promise<TokenSet> | undefined = undefined;
  private completedRefreshes = 0;

  constructor(options: TokenProviderOptions) {
    this.current = options.initial;
    this.refreshFn = options.refresh;
    this.clock = options.now ?? (() => Date.now());
    this.skewMs = options.skewMs ?? DEFAULT_SKEW_MS;
    this.maxAttempts = Math.max(1, options.maxAttempts ?? 1);
  }

  /** Token set currently held by the provider. */
  snapshot(): TokenSet {
    return this.current;
  }

  /** Number of refresh attempts that reached the refresh function. */
  get refreshCount(): number {
    return this.completedRefreshes;
  }

  /** True when the token is expired or inside the expiry skew window. */
  isExpired(): boolean {
    return this.clock() >= this.current.expiresAt - this.skewMs;
  }

  /** Force the next {@link getToken} call to refresh. */
  invalidate(): void {
    this.current = { ...this.current, expiresAt: 0 };
  }

  /** Resolve a usable access token, refreshing at most once concurrently. */
  async getToken(): Promise<string> {
    if (!this.isExpired()) {
      return this.current.accessToken;
    }
    const next = await this.refreshOnce();
    return next.accessToken;
  }

  private refreshOnce(): Promise<TokenSet> {
    if (this.pending) {
      return this.pending;
    }
    const run = this.runRefresh().then(
      (token) => {
        this.pending = undefined;
        return token;
      },
      (error: unknown) => {
        this.pending = undefined;
        throw error;
      }
    );
    this.pending = run;
    return run;
  }

  private async runRefresh(): Promise<TokenSet> {
    let lastError: unknown = undefined;
    for (let attempt = 0; attempt < this.maxAttempts; attempt += 1) {
      try {
        this.completedRefreshes += 1;
        const next = await this.refreshFn(this.current.refreshToken);
        if (next.accessToken.length === 0) {
          throw new Error("Refresh returned an empty access token");
        }
        this.current = next;
        return next;
      } catch (error) {
        lastError = error;
      }
    }
    throw lastError instanceof Error ? lastError : new Error("Token refresh failed");
  }
}

/** Convenience factory mirroring `new TokenProvider(options)`. */
export function createTokenProvider(options: TokenProviderOptions): TokenProvider {
  return new TokenProvider(options);
}
