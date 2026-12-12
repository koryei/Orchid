/** Single-flight credential cache shared by the Lake Formation SDK client. */

export interface AuthToken {
  token: string;
  expiresAt: number;
}

/** Supplies credentials for each request; concurrent calls share one refresh. */
export interface TokenProvider {
  getToken(): Promise<AuthToken>;
}

/** Caches a token until it expires and de-duplicates concurrent refreshes. */
export class TokenCache {
  private pending: Promise<AuthToken> | null = null;
  private cached: AuthToken | null = null;

  /** Returns a valid token, refreshing at most once for concurrent callers. */
  get(provider: TokenProvider | undefined): Promise<AuthToken> {
    const cached = this.cached;
    if (cached !== null && cached.expiresAt > Date.now()) {
      return Promise.resolve(cached);
    }
    if (this.pending !== null) {
      return this.pending;
    }
    if (provider === undefined) {
      return Promise.reject(new Error("No token provider configured"));
    }
    const pending = provider.getToken().then(
      (token) => {
        this.pending = null;
        this.cached = token;
        return token;
      },
      (error: unknown) => {
        this.pending = null;
        throw error;
      }
    );
    this.pending = pending;
    return pending;
  }
}
