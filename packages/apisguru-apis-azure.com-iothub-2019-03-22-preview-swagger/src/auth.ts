/**
 * Single-flight OAuth2 token provider for the IoT Hub SDK.
 *
 * Concurrent callers share one in-flight refresh request so a token endpoint is
 * never stampeded, and a failed refresh is not cached.
 */

/** OAuth2 token endpoint response. */
export interface TokenResponse {
  readonly access_token: string;
  readonly token_type?: string;
  readonly expires_in?: number;
  readonly scope?: string;
}

/** Injectable clock and transport used by {@link OAuthTokenProvider}. */
export interface OAuthTokenProviderOptions {
  /** Token endpoint URL. */
  readonly tokenUrl: string;
  /** OAuth2 client identifier. */
  readonly clientId: string;
  /** OAuth2 client secret. */
  readonly clientSecret: string;
  /** OAuth2 scope requested for the token. */
  readonly scope?: string;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: (input: string | URL | Request, init?: RequestInit) => Promise<Response>;
  /** Clock returning epoch milliseconds (default `Date.now`). */
  readonly now?: () => number;
  /** Refresh this many milliseconds before the token expires (default 60000). */
  readonly skewMs?: number;
}

/** Cached token plus its absolute expiry. */
interface CachedToken {
  readonly value: string;
  readonly expiresAt: number;
}

/**
 * Caches an OAuth2 access token and refreshes it with a single-flight request.
 */
export class OAuthTokenProvider {
  private readonly tokenUrl: string;
  private readonly clientId: string;
  private readonly clientSecret: string;
  private readonly scope: string | undefined;
  private readonly fetchFn: (input: string | URL | Request, init?: RequestInit) => Promise<Response>;
  private readonly now: () => number;
  private readonly skewMs: number;
  private cached: CachedToken | null = null;
  private inFlight: Promise<string> | null = null;
  private refreshes = 0;

  constructor(options: OAuthTokenProviderOptions) {
    this.tokenUrl = options.tokenUrl;
    this.clientId = options.clientId;
    this.clientSecret = options.clientSecret;
    this.scope = options.scope;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.now = options.now ?? Date.now;
    this.skewMs = options.skewMs ?? 60_000;
  }

  /** Number of token endpoint requests actually issued. */
  get refreshCount(): number {
    return this.refreshes;
  }

  /** Drop the cached token so the next call refreshes. */
  invalidate(): void {
    this.cached = null;
  }

  /** Return a valid access token, refreshing at most once concurrently. */
  async getToken(): Promise<string> {
    const current = this.cached;
    if (current !== null && current.expiresAt - this.skewMs > this.now()) {
      return current.value;
    }
    const pending = this.inFlight;
    if (pending !== null) {
      return pending;
    }
    const request = this.refresh().finally(() => {
      this.inFlight = null;
    });
    this.inFlight = request;
    return request;
  }

  private async refresh(): Promise<string> {
    this.refreshes += 1;
    const body = new URLSearchParams({
      grant_type: "client_credentials",
      client_id: this.clientId,
      client_secret: this.clientSecret,
    });
    if (this.scope !== undefined) {
      body.set("scope", this.scope);
    }
    const response = await this.fetchFn(this.tokenUrl, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
      body: body.toString(),
    });
    if (!response.ok) {
      throw new Error(`Token endpoint responded with ${response.status}`);
    }
    const payload = (await response.json()) as TokenResponse;
    if (typeof payload.access_token !== "string" || payload.access_token.length === 0) {
      throw new Error("Token endpoint returned no access_token");
    }
    const lifetimeMs = typeof payload.expires_in === "number" ? payload.expires_in * 1000 : 3_600_000;
    this.cached = { value: payload.access_token, expiresAt: this.now() + lifetimeMs };
    return payload.access_token;
  }
}

/** Build an {@link OAuthTokenProvider}. */
export function createTokenProvider(options: OAuthTokenProviderOptions): OAuthTokenProvider {
  return new OAuthTokenProvider(options);
}
