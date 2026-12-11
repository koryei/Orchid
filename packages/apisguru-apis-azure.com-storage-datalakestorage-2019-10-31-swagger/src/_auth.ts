/**
 * Single-flight access-token holder.
 *
 * Concurrent requests that all notice an expired token must not each start an
 * OAuth refresh: the first caller starts it and every other caller awaits the
 * same promise, so exactly one refresh is in flight at a time.
 */

/** Fetches a fresh access token (OAuth refresh). */
export type TokenProvider = () => Promise<string>;

/** Holds the current token and de-duplicates concurrent refreshes. */
export class TokenSource {
  private readonly provider: TokenProvider | undefined;
  private cached: string | undefined;
  private inflight: Promise<string> | undefined;

  constructor(provider?: TokenProvider, initial?: string) {
    this.provider = provider;
    this.cached = initial;
  }

  /** True when a refresh can be requested at all. */
  canRefresh(): boolean {
    return this.provider !== undefined;
  }

  /** Returns the current token, refreshing at most once across all callers. */
  async get(): Promise<string | undefined> {
    if (this.provider === undefined) {
      return this.cached;
    }
    if (this.cached !== undefined) {
      return this.cached;
    }
    if (this.inflight === undefined) {
      this.inflight = this.provider().then(
        (token: string) => {
          this.cached = token;
          this.inflight = undefined;
          return token;
        },
        (error: unknown) => {
          this.inflight = undefined;
          throw error;
        }
      );
    }
    return this.inflight;
  }

  /** Drops the cached token so the next caller triggers one shared refresh. */
  invalidate(): void {
    this.cached = undefined;
  }
}
