/**
 * Single-flight OAuth token provider.
 *
 * Concurrent callers that observe an expired token share exactly one refresh
 * request: the first caller installs the in-flight promise, every other caller
 * awaits that same promise, and a failed refresh is cleared so the next caller
 * can retry instead of being pinned to a rejected promise forever.
 */

/** Minimal Web Standard fetch signature (subset used here). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** A token plus the epoch milliseconds at which it expires. */
export interface OAuthToken {
  readonly accessToken: string;
  readonly expiresAt: number;
}

/** Constructor options for {@link OAuthTokenProvider}. */
export interface OAuthOptions {
  /** Token endpoint returning `{"access_token": "...", "expires_in": seconds}`. */
  tokenUrl: string;
  /** OAuth client identifier. */
  clientId: string;
  /** OAuth client secret (never logged, never returned). */
  clientSecret: string;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
  /** Clock override used by tests (default `Date.now`). */
  now?: () => number;
  /** Safety window subtracted from `expires_in`, in milliseconds (default 5000). */
  skewMs?: number;
  /** Extra headers merged into the refresh request. */
  headers?: Record<string, string>;
}

/** Token endpoint response shape. */
interface TokenResponse {
  access_token?: unknown;
  expires_in?: unknown;
}

/** Error thrown when the token endpoint refuses a refresh. */
export class OAuthError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "OAuthError";
    this.status = status;
  }
}

/** Encode credentials for the HTTP basic auth header of the refresh call. */
function basic(clientId: string, clientSecret: string): string {
  return `Basic ${btoa(`${clientId}:${clientSecret}`)}`;
}

/**
 * Caches one access token and refreshes it at most once at a time.
 */
export class OAuthTokenProvider {
  private readonly tokenUrl: string;
  private readonly clientId: string;
  private readonly clientSecret: string;
  private readonly fetchFn: FetchLike;
  private readonly now: () => number;
  private readonly skewMs: number;
  private readonly headers: Record<string, string>;
  private token: OAuthToken | null = null;
  private inflight: Promise<OAuthToken> | null = null;
  /** Number of refresh requests actually issued (asserted by the race tests). */
  refreshes = 0;

  constructor(options: OAuthOptions) {
    this.tokenUrl = options.tokenUrl;
    this.clientId = options.clientId;
    this.clientSecret = options.clientSecret;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.now = options.now ?? (() => Date.now());
    this.skewMs = options.skewMs ?? 5_000;
    this.headers = options.headers ?? {};
  }

  /** Whether the cached token is missing or inside the expiry skew window. */
  isExpired(): boolean {
    if (this.token === null) {
      return true;
    }
    return this.token.expiresAt - this.skewMs <= this.now();
  }

  /** Seed a token without calling the network (used after an out-of-band login). */
  setToken(token: OAuthToken): void {
    this.token = token;
  }

  /** Current cached token, if any. */
  peek(): OAuthToken | null {
    return this.token;
  }

  /** Drop the cached token so the next call refreshes. */
  invalidate(): void {
    this.token = null;
  }

  /** Resolve a valid access token, refreshing it single-flight when needed. */
  async getToken(): Promise<string> {
    if (!this.isExpired() && this.token !== null) {
      return this.token.accessToken;
    }
    if (this.inflight === null) {
      this.inflight = this.refresh().finally(() => {
        this.inflight = null;
      });
    }
    const token = await this.inflight;
    return token.accessToken;
  }

  private async refresh(): Promise<OAuthToken> {
    this.refreshes += 1;
    const body = new URLSearchParams({ grant_type: "client_credentials" });
    const response = await this.fetchFn(this.tokenUrl, {
      method: "POST",
      headers: {
        ...this.headers,
        Authorization: basic(this.clientId, this.clientSecret),
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "application/json",
      },
      body: body.toString(),
    });
    const text = await response.text();
    if (!response.ok) {
      throw new OAuthError(`OAuth refresh failed with HTTP ${response.status}`, response.status);
    }
    let parsed: TokenResponse;
    try {
      parsed = JSON.parse(text) as TokenResponse;
    } catch {
      throw new OAuthError("OAuth token response was not valid JSON", response.status);
    }
    const accessToken = parsed.access_token;
    if (typeof accessToken !== "string" || accessToken.length === 0) {
      throw new OAuthError("OAuth token response is missing access_token", response.status);
    }
    const expiresIn = typeof parsed.expires_in === "number" ? parsed.expires_in : 3600;
    const token: OAuthToken = { accessToken, expiresAt: this.now() + expiresIn * 1000 };
    this.token = token;
    return token;
  }
}
