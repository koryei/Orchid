/**
 * OAuth token source for the AppRegistry SDK.
 *
 * Access tokens are short lived, so a burst of concurrent requests that all
 * notice an expired credential must not stampede the identity endpoint: the
 * exchange is wrapped in {@link singleFlight}, which means exactly one refresh
 * runs at a time and every waiter receives the same result. A failed exchange
 * is never cached, so the next caller retries cleanly instead of inheriting a
 * rejected promise forever.
 */
import { singleFlight } from "./guards";

/** What the token endpoint returns. */
export interface TokenResponse {
  accessToken: string;
  /** Lifetime in seconds; omitted means {@link OAuthTokenSourceConfig.defaultTtlMs}. */
  expiresInSec?: number;
}

/** Configuration for {@link OAuthTokenSource}. */
export interface OAuthTokenSourceConfig {
  /** Performs the actual token exchange (one network round trip). */
  fetchToken: () => Promise<TokenResponse>;
  /** Clock, injectable so expiry tests need no real waiting. */
  now?: () => number;
  /** Refresh this many milliseconds before the token really expires. */
  skewMs?: number;
  /** Lifetime assumed when the endpoint omits `expiresInSec`. */
  defaultTtlMs?: number;
}

/**
 * Caches one access token and refreshes it at most once at a time.
 *
 * `getToken` is safe to call from any number of concurrent requests: callers
 * that arrive while a refresh is in flight join that refresh instead of
 * starting another one.
 */
export class OAuthTokenSource {
  private readonly fetchToken: () => Promise<TokenResponse>;
  private readonly now: () => number;
  private readonly skewMs: number;
  private readonly defaultTtlMs: number;
  private readonly refresh: () => Promise<string>;
  private token: string | null = null;
  private expiresAt = 0;
  private exchanges = 0;

  constructor(config: OAuthTokenSourceConfig) {
    this.fetchToken = config.fetchToken;
    this.now = config.now ?? ((): number => Date.now());
    this.skewMs = config.skewMs ?? 30_000;
    this.defaultTtlMs = config.defaultTtlMs ?? 3_600_000;
    this.refresh = singleFlight((): Promise<string> => this.exchange());
  }

  /** Number of real exchanges performed so far (tests and metrics). */
  get refreshCount(): number {
    return this.exchanges;
  }

  /** True when the cached token is present and not yet near expiry. */
  hasFreshToken(): boolean {
    return this.token !== null && this.now() < this.expiresAt;
  }

  /** Drops the cached token, forcing the next call to exchange a new one. */
  invalidate(): void {
    this.token = null;
    this.expiresAt = 0;
  }

  /** Returns a valid access token, refreshing at most once concurrently. */
  async getToken(): Promise<string> {
    if (this.token !== null && this.now() < this.expiresAt) {
      return this.token;
    }
    return this.refresh();
  }

  /** Returns `Bearer <token>`, ready for an Authorization header. */
  async authorizationHeader(): Promise<string> {
    return `Bearer ${await this.getToken()}`;
  }

  private async exchange(): Promise<string> {
    this.exchanges += 1;
    const response = await this.fetchToken();
    if (typeof response.accessToken !== "string" || response.accessToken.length === 0) {
      throw new Error("token endpoint returned an empty access token");
    }
    const ttlMs =
      response.expiresInSec === undefined ? this.defaultTtlMs : response.expiresInSec * 1000;
    this.token = response.accessToken;
    this.expiresAt = this.now() + Math.max(0, ttlMs - this.skewMs);
    return response.accessToken;
  }
}

/** Creates an {@link OAuthTokenSource} from `config`. */
export function createTokenSource(config: OAuthTokenSourceConfig): OAuthTokenSource {
  return new OAuthTokenSource(config);
}
