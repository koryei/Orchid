/**
 * Single-flight OAuth2 client-credentials token manager.
 *
 * Concurrent `getToken()` calls share exactly one in-flight refresh request so
 * a burst of SDK calls can never stampede the identity endpoint.
 */

/** A cached OAuth2 access token with its absolute expiry timestamp. */
export interface OAuthToken {
  readonly accessToken: string;
  readonly tokenType: string;
  readonly expiresAt: number;
}

/** Raw token endpoint response (RFC 6749 §5.1). */
export interface TokenEndpointResponse {
  readonly access_token?: unknown;
  readonly token_type?: unknown;
  readonly expires_in?: unknown;
}

/** Constructor options for {@link OAuthTokenManager}. */
export interface OAuthTokenManagerOptions {
  /** Token endpoint URL. */
  readonly tokenUrl: string;
  /** OAuth2 client id. */
  readonly clientId: string;
  /** OAuth2 client secret. */
  readonly clientSecret: string;
  /** OAuth2 scope, for example `https://management.azure.com/.default`. */
  readonly scope?: string;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: (input: string | URL | Request, init?: RequestInit) => Promise<Response>;
  /** Clock used for expiry math (default `Date.now`). */
  readonly now?: () => number;
  /** Refresh this many milliseconds before real expiry (default 60000). */
  readonly skewMs?: number;
}

const DEFAULT_SKEW_MS = 60_000;

/** Error raised when the token endpoint fails or returns no access token. */
export class OAuthError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "OAuthError";
    this.status = status;
  }
}

function isExpired(token: OAuthToken, now: number, skewMs: number): boolean {
  return token.expiresAt - skewMs <= now;
}

/** Single-flight, cache-aware OAuth2 token manager. */
export class OAuthTokenManager {
  private readonly tokenUrl: string;
  private readonly clientId: string;
  private readonly clientSecret: string;
  private readonly scope: string | undefined;
  private readonly fetchFn: (input: string | URL | Request, init?: RequestInit) => Promise<Response>;
  private readonly now: () => number;
  private readonly skewMs: number;
  private cached: OAuthToken | null = null;
  private inFlight: Promise<OAuthToken> | null = null;
  private refreshes = 0;

  constructor(options: OAuthTokenManagerOptions) {
    this.tokenUrl = options.tokenUrl;
    this.clientId = options.clientId;
    this.clientSecret = options.clientSecret;
    this.scope = options.scope;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.now = options.now ?? Date.now;
    this.skewMs = options.skewMs ?? DEFAULT_SKEW_MS;
  }

  /** Number of network refreshes issued so far (observability for tests). */
  get refreshCount(): number {
    return this.refreshes;
  }

  /** Currently cached token, if any. */
  get current(): OAuthToken | null {
    return this.cached;
  }

  /** Return a valid token, joining any in-flight refresh instead of starting one. */
  async getToken(): Promise<string> {
    const cached = this.cached;
    if (cached !== null && !isExpired(cached, this.now(), this.skewMs)) {
      return cached.accessToken;
    }
    const pending = this.inFlight;
    if (pending !== null) {
      return (await pending).accessToken;
    }
    const refresh = this.refresh().finally(() => {
      this.inFlight = null;
    });
    this.inFlight = refresh;
    return (await refresh).accessToken;
  }

  /** Drop the cached token so the next call refreshes. */
  invalidate(): void {
    this.cached = null;
  }

  private async refresh(): Promise<OAuthToken> {
    this.refreshes += 1;
    const params = new URLSearchParams();
    params.set("grant_type", "client_credentials");
    params.set("client_id", this.clientId);
    params.set("client_secret", this.clientSecret);
    if (this.scope !== undefined) {
      params.set("scope", this.scope);
    }
    const response = await this.fetchFn(this.tokenUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "application/json",
      },
      body: params.toString(),
    });
    const text = await response.text();
    if (!response.ok) {
      throw new OAuthError(`Token endpoint failed with HTTP ${response.status}`, response.status);
    }
    let payload: TokenEndpointResponse;
    try {
      payload = JSON.parse(text) as TokenEndpointResponse;
    } catch {
      throw new OAuthError("Token endpoint returned malformed JSON", response.status);
    }
    if (typeof payload.access_token !== "string" || payload.access_token.length === 0) {
      throw new OAuthError("Token endpoint returned no access_token", response.status);
    }
    const expiresIn =
      typeof payload.expires_in === "number"
        ? payload.expires_in
        : Number(payload.expires_in ?? 3600);
    const token: OAuthToken = {
      accessToken: payload.access_token,
      tokenType: typeof payload.token_type === "string" ? payload.token_type : "Bearer",
      expiresAt: this.now() + (Number.isFinite(expiresIn) ? expiresIn : 3600) * 1000,
    };
    this.cached = token;
    return token;
  }
}
