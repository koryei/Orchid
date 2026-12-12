/**
 * Durable OAuth credential holder with single-flight refresh.
 *
 * Concurrent callers share one in-flight refresh, so a burst of requests never
 * spends more than one refresh token (refresh-token rotation race protection).
 * The clock is injectable so expiry and the skew window stay deterministic.
 */

/** A durable OAuth credential set returned by a refresh endpoint. */
export interface OAuthToken {
  readonly accessToken: string;
  readonly refreshToken?: string;
  /** Lifetime of the access token in seconds (defaults to 3600). */
  readonly expiresInSec?: number;
}

/** Exchanges a refresh token for a fresh access token. */
export type TokenRefresher = (refreshToken: string) => Promise<OAuthToken>;

/** Constructor options for {@link OAuthTokenProvider}. */
export interface OAuthTokenProviderOptions {
  /** Initial access token, possibly already expired. */
  accessToken: string;
  /** Refresh token used when the access token expires. */
  refreshToken?: string;
  /** Lifetime of the initial access token in seconds (defaults to 3600). */
  expiresInSec?: number;
  /** Refresh implementation; required to renew an expired token. */
  refresh?: TokenRefresher;
  /** Clock injection for deterministic expiry tests. */
  now?: () => number;
  /** Refresh this many seconds before the real expiry (defaults to 60). */
  skewSec?: number;
}

/**
 * Single-flight OAuth token provider shared by concurrent SDK requests.
 */
export class OAuthTokenProvider {
  private accessToken: string;
  private refreshToken: string | undefined;
  private expiresAt: number;
  private readonly expiresInSec: number;
  private readonly refreshFn: TokenRefresher | undefined;
  private readonly now: () => number;
  private readonly skewSec: number;
  private inflight: Promise<string> | null = null;
  /** Number of refresh calls actually started (observable for tests/bench). */
  refreshes = 0;

  constructor(options: OAuthTokenProviderOptions) {
    this.accessToken = options.accessToken;
    this.refreshToken = options.refreshToken;
    this.expiresInSec = options.expiresInSec ?? 3600;
    this.refreshFn = options.refresh;
    this.now = options.now ?? (() => Date.now());
    this.skewSec = options.skewSec ?? 60;
    this.expiresAt = this.now() + this.expiresInSec * 1000;
  }

  /** True when the cached token is missing, expired or inside the skew window. */
  isExpired(): boolean {
    return this.now() >= this.expiresAt - this.skewSec * 1000;
  }

  /** Current cached token without triggering a refresh. */
  get current(): string {
    return this.accessToken;
  }

  /** Returns a valid access token, refreshing at most once concurrently. */
  async getToken(): Promise<string> {
    if (!this.isExpired()) {
      return this.accessToken;
    }
    if (this.inflight !== null) {
      return this.inflight;
    }
    const refreshFn = this.refreshFn;
    const refreshToken = this.refreshToken;
    if (refreshFn === undefined) {
      throw new Error("OAuth access token expired and no refresh implementation is configured");
    }
    if (refreshToken === undefined) {
      throw new Error("OAuth access token expired and no refresh token is available");
    }
    this.refreshes += 1;
    const pending = refreshFn(refreshToken)
      .then((token) => {
        this.accessToken = token.accessToken;
        if (token.refreshToken !== undefined) {
          this.refreshToken = token.refreshToken;
        }
        const lifetime = token.expiresInSec ?? this.expiresInSec;
        this.expiresAt = this.now() + lifetime * 1000;
        return token.accessToken;
      })
      .finally(() => {
        this.inflight = null;
      });
    this.inflight = pending;
    return pending;
  }

  /** Forces the next {@link getToken} call to refresh. */
  expire(): void {
    this.expiresAt = this.now() - 1;
  }
}
