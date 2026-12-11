/**
 * Single-flight OAuth token manager.
 *
 * Concurrent callers share exactly one in-flight refresh so a burst of 401s
 * never stampedes the token endpoint. Failed refreshes are not cached, and a
 * token that is already fresh is never re-fetched.
 */

/** Fetch signature the manager depends on (Web Standard subset). */
export type TokenFetch = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Options for {@link OAuthTokenManager}. */
export interface OAuthOptions {
  /** Token endpoint URL. */
  readonly tokenUrl: string;
  /** Long-lived credential used to mint access tokens. */
  readonly refreshToken: string;
  /** Client identifier sent with the refresh grant. */
  readonly clientId?: string;
  /** Injectable fetch implementation. */
  readonly fetch?: TokenFetch;
  /** Clock injection for deterministic expiry tests. */
  readonly now?: () => number;
  /** Safety margin subtracted from `expires_in` (default 5000 ms). */
  readonly skewMs?: number;
}

/** Raw token response shape. */
interface TokenPayload {
  readonly access_token?: unknown;
  readonly expires_in?: unknown;
}

/** Refreshes and caches one access token with single-flight semantics. */
export class OAuthTokenManager {
  private readonly tokenUrl: string;
  private readonly refreshToken: string;
  private readonly clientId: string | undefined;
  private readonly fetchFn: TokenFetch;
  private readonly now: () => number;
  private readonly skewMs: number;
  private token: string | null = null;
  private expiresAt = 0;
  private inflight: Promise<string> | null = null;
  private refreshes = 0;

  constructor(options: OAuthOptions) {
    this.tokenUrl = options.tokenUrl;
    this.refreshToken = options.refreshToken;
    this.clientId = options.clientId;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.now = options.now ?? Date.now;
    this.skewMs = options.skewMs ?? 5_000;
  }

  /** Number of completed network refreshes (observability for tests). */
  get refreshCount(): number {
    return this.refreshes;
  }

  /** Cached token without any network access. */
  peek(): string | null {
    return this.token;
  }

  /** True when a refresh promise is currently shared by callers. */
  get busy(): boolean {
    return this.inflight !== null;
  }

  /** Drop the cached token (e.g. after a 401). */
  invalidate(): void {
    this.token = null;
    this.expiresAt = 0;
  }

  /** Return a valid access token, refreshing at most once concurrently. */
  async getToken(): Promise<string> {
    if (this.token !== null && this.now() < this.expiresAt) {
      return this.token;
    }
    if (this.inflight !== null) {
      return this.inflight;
    }
    const pending = this.refresh();
    this.inflight = pending;
    try {
      return await pending;
    } finally {
      this.inflight = null;
    }
  }

  private async refresh(): Promise<string> {
    const headers = new Headers({ "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" });
    const form = new URLSearchParams({ grant_type: "refresh_token", refresh_token: this.refreshToken });
    if (this.clientId !== undefined) {
      form.set("client_id", this.clientId);
    }
    const response = await this.fetchFn(this.tokenUrl, { method: "POST", headers, body: form.toString() });
    const text = await response.text();
    if (!response.ok) {
      throw new Error(`Token refresh failed with HTTP ${response.status}`);
    }
    let payload: TokenPayload;
    try {
      payload = JSON.parse(text) as TokenPayload;
    } catch {
      throw new Error("Token refresh returned malformed JSON");
    }
    if (typeof payload.access_token !== "string" || payload.access_token.length === 0) {
      throw new Error("Token refresh response missing access_token");
    }
    const expiresIn = typeof payload.expires_in === "number" ? payload.expires_in : 3600;
    this.token = payload.access_token;
    this.expiresAt = this.now() + expiresIn * 1000 - this.skewMs;
    this.refreshes += 1;
    return this.token;
  }
}
