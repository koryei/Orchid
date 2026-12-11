/**
 * Single-flight access-token manager shared by the SDK client and the MCP server.
 *
 * Concurrent callers that need a token while a refresh is already running join
 * the in-flight promise instead of starting a second refresh, which is what
 * makes OAuth refresh races safe.
 */

/** Pluggable bearer-token source consumed by the SDK client. */
export interface TokenProvider {
  /** Scheme used in the `Authorization` header (default `Bearer`). */
  readonly tokenType?: string;
  /** Resolve a usable token, refreshing at most once across concurrent callers. */
  getToken(): Promise<string>;
  /** Drop a token that the API rejected so the next call refreshes. */
  invalidate?(token: string): void;
}

/** Constructor options for {@link TokenManager}. */
export interface TokenManagerOptions {
  /** Mints a fresh access token (an OAuth refresh call, a cache read, ...). */
  refresh: () => Promise<string>;
  /** Lifetime of a minted token in milliseconds (default 60000). */
  ttlMs?: number;
  /** Clock used for expiry checks (default `Date.now`). */
  now?: () => number;
}

/** Raised when a token refresh fails; never retried by the HTTP layer. */
export class TokenError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TokenError";
  }
}

/** Caches one access token and de-duplicates concurrent refreshes. */
export class TokenManager implements TokenProvider {
  readonly tokenType = "Bearer";

  private readonly refreshFn: () => Promise<string>;
  private readonly ttlMs: number;
  private readonly now: () => number;
  private token: string | null = null;
  private expiresAt = 0;
  private inflight: Promise<string> | null = null;
  private generation = 0;
  private refreshes = 0;

  constructor(options: TokenManagerOptions) {
    this.refreshFn = options.refresh;
    this.ttlMs = options.ttlMs ?? 60_000;
    this.now = options.now ?? Date.now;
  }

  /** Number of refresh calls actually performed (single-flight proof). */
  get refreshesPerformed(): number {
    return this.refreshes;
  }

  /** True while a refresh promise is shared by concurrent callers. */
  get refreshing(): boolean {
    return this.inflight !== null;
  }

  /** Resolve a cached token or join/start exactly one refresh. */
  async getToken(): Promise<string> {
    if (this.token !== null && this.now() < this.expiresAt) {
      return this.token;
    }
    if (this.inflight !== null) {
      return this.inflight;
    }
    const generation = this.generation;
    const pending = (async (): Promise<string> => {
      try {
        const minted = await this.refreshFn();
        if (typeof minted !== "string" || minted.length === 0) {
          throw new TokenError("Token refresh returned an empty token");
        }
        this.refreshes += 1;
        if (generation === this.generation) {
          this.token = minted;
          this.expiresAt = this.now() + this.ttlMs;
        }
        return minted;
      } catch (error) {
        throw error instanceof TokenError
          ? error
          : new TokenError(error instanceof Error ? error.message : String(error));
      } finally {
        this.inflight = null;
      }
    })();
    this.inflight = pending;
    return pending;
  }

  /** Discard a rejected token; refreshes minted before this call are not cached. */
  invalidate(token: string): void {
    if (this.token !== null && this.token === token) {
      this.token = null;
      this.expiresAt = 0;
      this.generation += 1;
    }
  }
}
