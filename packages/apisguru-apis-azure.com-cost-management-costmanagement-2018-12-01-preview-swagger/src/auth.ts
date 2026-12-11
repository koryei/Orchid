/**
 * Single-flight OAuth access-token refresh for the Cost Management SDK.
 *
 * Azure Cost Management accepts a bearer token that expires after roughly an
 * hour. Naive clients refresh per request, which stampedes the identity
 * provider under concurrency (and can hand a half-written token to a request).
 * {@link TokenProvider} keeps exactly one refresh in flight: every concurrent
 * caller awaits the same promise, so N racing requests produce one token call.
 */

/** A freshly issued access token and its absolute expiry timestamp (ms). */
export interface TokenSet {
  readonly accessToken: string;
  readonly expiresAt: number;
  readonly tokenType?: string;
}

/** Fetches a new token set from the identity provider. */
export type TokenFetcher = (signal?: AbortSignal) => Promise<TokenSet>;

/** Constructor options for {@link TokenProvider}. */
export interface TokenProviderOptions {
  /** Token endpoint call, usually a cached `fetch` against the identity URL. */
  readonly fetchToken: TokenFetcher;
  /** Refresh this many milliseconds before the token really expires (default 60000). */
  readonly refreshSkewMs?: number;
  /** Injectable clock, defaults to `Date.now` (used by deterministic tests). */
  readonly now?: () => number;
}

/** Single-flight, skew-aware bearer token cache. */
export class TokenProvider {
  private readonly fetchToken: TokenFetcher;
  private readonly refreshSkewMs: number;
  private readonly now: () => number;
  private current: TokenSet | null = null;
  private inflight: Promise<TokenSet> | null = null;
  private refreshCount = 0;
  private failureCount = 0;

  constructor(options: TokenProviderOptions) {
    this.fetchToken = options.fetchToken;
    this.refreshSkewMs = options.refreshSkewMs ?? 60_000;
    this.now = options.now ?? (() => Date.now());
  }

  /** Number of token endpoint calls actually started. */
  get refreshes(): number {
    return this.refreshCount;
  }

  /** Number of token endpoint calls that rejected. */
  get failures(): number {
    return this.failureCount;
  }

  /** Whether a refresh is currently in flight. */
  get pending(): boolean {
    return this.inflight !== null;
  }

  /** Drop the cached token so the next call refreshes (e.g. after a 401). */
  invalidate(): void {
    this.current = null;
  }

  /** Whether the cached token is still usable at the current clock reading. */
  isFresh(): boolean {
    const current = this.current;
    return current !== null && current.expiresAt - this.refreshSkewMs > this.now();
  }

  /** Current access token, refreshing at most once across concurrent callers. */
  async getToken(signal?: AbortSignal): Promise<string> {
    const cached = this.current;
    if (cached !== null && this.isFresh()) {
      return cached.accessToken;
    }
    const pending = this.inflight;
    if (pending !== null) {
      return (await pending).accessToken;
    }
    const started = this.refresh(signal);
    this.inflight = started;
    try {
      return (await started).accessToken;
    } finally {
      if (this.inflight === started) {
        this.inflight = null;
      }
    }
  }

  private async refresh(signal?: AbortSignal): Promise<TokenSet> {
    this.refreshCount += 1;
    let token: TokenSet;
    try {
      token = await this.fetchToken(signal);
    } catch (error) {
      this.failureCount += 1;
      throw error;
    }
    if (typeof token.accessToken !== "string" || token.accessToken.length === 0) {
      this.failureCount += 1;
      throw new Error("Token endpoint returned an empty access token");
    }
    this.current = token;
    return token;
  }
}
