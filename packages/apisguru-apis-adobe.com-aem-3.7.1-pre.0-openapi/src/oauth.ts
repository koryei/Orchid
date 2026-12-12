/**
 * Single-flight OAuth access-token holder for the AEM SDK.
 *
 * A burst of concurrent requests that all observe an expired token shares one
 * in-flight refresh, so a rotating refresh token is never spent twice. The
 * clock is injectable, which keeps expiry and skew-window tests deterministic.
 */

/** A credential set returned by an OAuth refresh endpoint. */
export interface OAuthToken {
  readonly accessToken: string;
  readonly refreshToken?: string;
  /** Lifetime of the access token in seconds (defaults to the provider lifetime). */
  readonly expiresInSec?: number;
}

/** Exchanges a refresh token for a fresh access token. */
export type RefreshFn = (refreshToken: string) => Promise<OAuthToken>;

/** Constructor options for {@link SingleFlightTokenProvider}. */
export interface TokenProviderOptions {
  /** Initial access token, possibly already expired. */
  readonly accessToken: string;
  /** Refresh token used once the access token expires. */
  readonly refreshToken?: string;
  /** Lifetime of the initial access token in seconds (defaults to 3600). */
  readonly expiresInSec?: number;
  /** Refresh implementation; required to renew an expired token. */
  readonly refresh?: RefreshFn;
  /** Clock injection for deterministic expiry tests. */
  readonly now?: () => number;
  /** Refresh this many seconds before the real expiry (defaults to 60). */
  readonly skewSec?: number;
}

/**
 * Access-token cache with a single-flight refresh.
 *
 * Every concurrent caller that finds the token expired awaits the same
 * refresh promise. A failed refresh clears the in-flight slot so the next
 * caller can try again instead of inheriting the rejection forever.
 */
export class SingleFlightTokenProvider {
  private accessToken: string;
  private refreshToken: string | undefined;
  private expiresAt: number;
  private inflight: Promise<string> | null = null;
  private readonly lifetimeSec: number;
  private readonly refreshFn: RefreshFn | undefined;
  private readonly now: () => number;
  private readonly skewSec: number;
  /** Number of refresh calls actually started (observable for tests and bench). */
  refreshes = 0;

  constructor(options: TokenProviderOptions) {
    this.accessToken = options.accessToken;
    this.refreshToken = options.refreshToken;
    this.lifetimeSec = options.expiresInSec ?? 3600;
    this.refreshFn = options.refresh;
    this.now = options.now ?? (() => Date.now());
    this.skewSec = options.skewSec ?? 60;
    this.expiresAt = this.now() + this.lifetimeSec * 1000;
  }

  /** Cached token, without triggering a refresh. */
  get current(): string {
    return this.accessToken;
  }

  /** True when the token is missing, expired or inside the skew window. */
  isExpired(): boolean {
    return this.now() >= this.expiresAt - this.skewSec * 1000;
  }

  /** Returns a valid access token, refreshing at most once concurrently. */
  async getToken(): Promise<string> {
    if (!this.isExpired()) {
      return this.accessToken;
    }
    const shared = this.inflight;
    if (shared !== null) {
      return shared;
    }
    const refreshFn = this.refreshFn;
    if (refreshFn === undefined) {
      throw new Error("Access token expired and no refresh implementation is configured");
    }
    const refreshToken = this.refreshToken;
    if (refreshToken === undefined) {
      throw new Error("Access token expired and no refresh token is available");
    }
    this.refreshes += 1;
    const pending = refreshFn(refreshToken).then((token) => {
      this.accessToken = token.accessToken;
      if (token.refreshToken !== undefined) {
        this.refreshToken = token.refreshToken;
      }
      const lifetime = token.expiresInSec ?? this.lifetimeSec;
      this.expiresAt = this.now() + lifetime * 1000;
      return token.accessToken;
    });
    const tracked = pending.finally(() => {
      this.inflight = null;
    });
    this.inflight = tracked;
    return tracked;
  }

  /** Forces the next {@link getToken} call to refresh. */
  expire(): void {
    this.expiresAt = this.now() - 1;
  }

  /** Ready-to-send `Authorization` header value. */
  async authorizationHeader(): Promise<string> {
    return `Bearer ${await this.getToken()}`;
  }
}
