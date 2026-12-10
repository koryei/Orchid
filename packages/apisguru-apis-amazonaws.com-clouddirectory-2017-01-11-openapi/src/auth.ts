/**
 * Bearer token handling with single-flight OAuth refresh.
 *
 * Concurrent callers that observe an expired token share exactly one refresh
 * request: the first caller starts it, everyone else awaits the same promise.
 * A failed refresh clears the in-flight slot so the next caller can retry.
 */

/** A bearer token together with its absolute expiry (epoch milliseconds). */
export interface TokenSet {
  accessToken: string;
  expiresAt: number;
  refreshToken?: string;
}

/** Anything the SDK client can ask for an `Authorization` bearer token. */
export interface TokenProvider {
  getToken(): Promise<string>;
  invalidate?(): void;
}

/** Configuration for {@link OAuthTokenProvider}. */
export interface OAuthTokenProviderConfig {
  initialToken?: TokenSet;
  refresh: (current: TokenSet | null) => Promise<TokenSet>;
  now?: () => number;
  expirySkewMs?: number;
}

/** OAuth-style token cache with single-flight refresh. */
export class OAuthTokenProvider implements TokenProvider {
  private current: TokenSet | null;
  private inFlight: Promise<TokenSet> | null = null;
  private refreshes = 0;
  private readonly refreshFn: (current: TokenSet | null) => Promise<TokenSet>;
  private readonly now: () => number;
  private readonly skewMs: number;

  constructor(config: OAuthTokenProviderConfig) {
    this.current = config.initialToken ?? null;
    this.refreshFn = config.refresh;
    this.now = config.now ?? (() => Date.now());
    this.skewMs = config.expirySkewMs ?? 30_000;
  }

  /** Number of refresh requests actually issued. */
  get refreshCount(): number {
    return this.refreshes;
  }

  /** The cached token, if any. */
  get token(): TokenSet | null {
    return this.current;
  }

  private isFresh(token: TokenSet): boolean {
    return token.expiresAt - this.skewMs > this.now();
  }

  /** Returns a valid access token, refreshing at most once across callers. */
  async getToken(): Promise<string> {
    const cached = this.current;
    if (cached !== null && this.isFresh(cached)) {
      return cached.accessToken;
    }
    const refreshed = await this.refreshOnce();
    return refreshed.accessToken;
  }

  /** Drops the cached token so the next call refreshes (e.g. after a 401). */
  invalidate(): void {
    this.current = null;
  }

  private refreshOnce(): Promise<TokenSet> {
    if (this.inFlight !== null) {
      return this.inFlight;
    }
    this.refreshes += 1;
    const pending = this.refreshFn(this.current)
      .then((next) => {
        this.current = next;
        return next;
      })
      .finally(() => {
        this.inFlight = null;
      });
    this.inFlight = pending;
    return pending;
  }
}
