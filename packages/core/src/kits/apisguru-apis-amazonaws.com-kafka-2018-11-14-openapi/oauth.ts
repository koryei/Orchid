/**
 * Single-flight OAuth token cache used by the resilient MSK transport.
 */

/** Default freshness margin applied to cached OAuth tokens. */
export const DEFAULT_TOKEN_SKEW_MS = 30_000;

/** One OAuth access token with its absolute expiry. */
export interface OAuthToken {
  readonly accessToken: string;
  readonly expiresAt: number;
  readonly tokenType?: string;
}

/** Configuration of an {@link OAuthTokenProvider}. */
export interface OAuthTokenProviderOptions {
  readonly refresh: (signal?: AbortSignal) => Promise<OAuthToken>;
  readonly now?: () => number;
  readonly skewMs?: number;
}

/**
 * Single-flight OAuth token cache.
 *
 * Concurrent callers that find no fresh token share one in-flight refresh, so
 * a thundering herd of SDK calls triggers exactly one token request. A failed
 * refresh clears the in-flight slot and is rethrown to every waiter, letting
 * the next call try again.
 */
export class OAuthTokenProvider {
  private token: OAuthToken | null = null;
  private inFlight: Promise<OAuthToken> | null = null;
  private refreshCount = 0;
  private readonly refresh: (signal?: AbortSignal) => Promise<OAuthToken>;
  private readonly now: () => number;
  private readonly skewMs: number;

  constructor(options: OAuthTokenProviderOptions) {
    this.refresh = options.refresh;
    this.now = options.now ?? ((): number => Date.now());
    this.skewMs = options.skewMs ?? DEFAULT_TOKEN_SKEW_MS;
  }

  /** Number of refresh operations actually started (single-flight deduped). */
  get refreshes(): number {
    return this.refreshCount;
  }

  /** The cached token, if any, without refreshing. */
  get cached(): OAuthToken | null {
    return this.token;
  }

  /** Returns a valid access token, refreshing at most once concurrently. */
  async getToken(signal?: AbortSignal): Promise<string> {
    const cached = this.token;
    if (cached !== null && cached.expiresAt - this.skewMs > this.now()) {
      return cached.accessToken;
    }
    return (await this.refreshOnce(signal)).accessToken;
  }

  /** Drops the cached token; the next call performs a fresh refresh. */
  invalidate(): void {
    this.token = null;
  }

  private refreshOnce(signal?: AbortSignal): Promise<OAuthToken> {
    if (this.inFlight === null) {
      this.refreshCount += 1;
      const pending = this.refresh(signal).then((token) => {
        this.token = token;
        return token;
      });
      this.inFlight = pending.finally(() => {
        this.inFlight = null;
      });
    }
    return this.inFlight;
  }
}
