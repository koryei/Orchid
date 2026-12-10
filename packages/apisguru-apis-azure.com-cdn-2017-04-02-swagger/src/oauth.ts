/**
 * Single-flight OAuth 2.0 token manager for the Azure CDN SDK.
 *
 * Azure AD access tokens are short lived, so long running clients must refresh
 * them. Naive refresh logic fires one refresh request per in-flight API call and
 * races the results (the "OAuth refresh mutex race"). This manager collapses
 * every concurrent caller onto one shared refresh promise, discards results that
 * were produced for an invalidated generation, and retries transient refresh
 * failures.
 */

/** A freshly minted set of OAuth credentials. */
export interface OAuthTokenSet {
  readonly accessToken: string;
  readonly refreshToken?: string;
  readonly expiresInSeconds?: number;
}

/** Exchanges a refresh token for a new token set. */
export type TokenFetcher = (refreshToken: string | undefined) => Promise<OAuthTokenSet>;

/** Anything the SDK can ask for a bearer token. */
export interface TokenProvider {
  getAccessToken(): Promise<string>;
  invalidate(): void;
}

/** Constructor options for {@link OAuthTokenManager}. */
export interface OAuthTokenManagerOptions {
  /** Exchanges the refresh token for a new token set. */
  readonly fetchTokens: TokenFetcher;
  /** Token set already held by the caller, if any. */
  readonly initialTokens?: OAuthTokenSet;
  /** Clock injection for deterministic expiry tests (default `Date.now`). */
  readonly now?: () => number;
  /** Refresh this many milliseconds before the real expiry (default 30000). */
  readonly expirySkewMs?: number;
  /** Total refresh attempts before giving up (default 2). */
  readonly maxRefreshAttempts?: number;
  /** Base delay between failed refresh attempts in milliseconds (default 10). */
  readonly retryDelayMs?: number;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Deduplicating, generation-aware OAuth token cache.
 *
 * @example
 * const tokens = new OAuthTokenManager({ fetchTokens: exchange });
 * const client = new OrchidClient({ tokenProvider: tokens });
 */
export class OAuthTokenManager implements TokenProvider {
  private readonly fetchTokens: TokenFetcher;
  private readonly now: () => number;
  private readonly expirySkewMs: number;
  private readonly maxRefreshAttempts: number;
  private readonly retryDelayMs: number;
  private tokens: OAuthTokenSet | undefined;
  private refreshToken: string | undefined;
  private expiresAt = 0;
  private inFlight: Promise<string> | undefined;
  private generation = 0;
  private refreshes = 0;

  constructor(options: OAuthTokenManagerOptions) {
    this.fetchTokens = options.fetchTokens;
    this.now = options.now ?? Date.now;
    this.expirySkewMs = options.expirySkewMs ?? 30_000;
    this.maxRefreshAttempts = Math.max(1, options.maxRefreshAttempts ?? 2);
    this.retryDelayMs = options.retryDelayMs ?? 10;
    if (options.initialTokens !== undefined) {
      this.remember(options.initialTokens);
    }
  }

  /** Number of successful token fetches performed so far. */
  get refreshCount(): number {
    return this.refreshes;
  }

  /** The cached access token, if one is held. */
  get currentToken(): string | undefined {
    return this.tokens?.accessToken;
  }

  /** True while a refresh is in flight. */
  get refreshing(): boolean {
    return this.inFlight !== undefined;
  }

  /** Resolve a usable bearer token, refreshing at most once concurrently. */
  getAccessToken(): Promise<string> {
    if (this.inFlight !== undefined) {
      return this.inFlight;
    }
    if (this.tokens !== undefined && !this.isExpired()) {
      return Promise.resolve(this.tokens.accessToken);
    }
    return this.startRefresh();
  }

  /**
   * Drop the cached access token (for example after a 401).
   *
   * The refresh token is retained, the in-flight refresh is detached from the
   * cache and its result will not be stored, so the next call refreshes again.
   */
  invalidate(): void {
    this.generation += 1;
    this.tokens = undefined;
    this.expiresAt = 0;
    this.inFlight = undefined;
  }

  private isExpired(): boolean {
    if (this.tokens === undefined) {
      return true;
    }
    if (this.tokens.expiresInSeconds === undefined) {
      return false;
    }
    return this.now() + this.expirySkewMs >= this.expiresAt;
  }

  private remember(tokens: OAuthTokenSet): void {
    this.tokens = tokens;
    this.refreshToken = tokens.refreshToken ?? this.refreshToken;
    this.expiresAt =
      tokens.expiresInSeconds === undefined
        ? Number.POSITIVE_INFINITY
        : this.now() + tokens.expiresInSeconds * 1000;
  }

  private startRefresh(): Promise<string> {
    const generation = this.generation;
    const refreshToken = this.refreshToken;
    const promise = this.runRefresh(generation, refreshToken);
    this.inFlight = promise;
    promise.then(
      () => {
        if (this.inFlight === promise) {
          this.inFlight = undefined;
        }
      },
      () => {
        if (this.inFlight === promise) {
          this.inFlight = undefined;
        }
      }
    );
    return promise;
  }

  private async runRefresh(generation: number, refreshToken: string | undefined): Promise<string> {
    let attempt = 0;
    for (;;) {
      try {
        const tokens = await this.fetchTokens(refreshToken);
        this.refreshes += 1;
        if (generation === this.generation) {
          this.remember(tokens);
        }
        return tokens.accessToken;
      } catch (error) {
        attempt += 1;
        if (attempt >= this.maxRefreshAttempts) {
          throw error;
        }
        await delay(this.retryDelayMs * attempt);
      }
    }
  }
}
