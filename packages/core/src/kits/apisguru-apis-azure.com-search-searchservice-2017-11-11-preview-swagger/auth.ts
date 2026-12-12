/**
 * Single-flight bearer token refresher of the Azure Search Service SDK.
 *
 * Concurrent requests that observe an expired token share one refresh call, so
 * a burst of 401 responses can never fan out into a stampede of token requests
 * (or leak several distinct tokens into the same client).
 */
export class TokenRefreshCoordinator {
  private readonly provider: () => Promise<string>;
  private token: string | null = null;
  private inFlight: Promise<string> | null = null;
  private refreshes = 0;

  constructor(provider: () => Promise<string>) {
    this.provider = provider;
  }

  /** Number of times the underlying provider has actually been invoked. */
  get refreshCount(): number {
    return this.refreshes;
  }

  /** Current token, refreshing exactly once if none is cached yet. */
  async current(): Promise<string> {
    if (this.token !== null) {
      return this.token;
    }
    return this.refresh(null);
  }

  /**
   * Refresh after `stale` was rejected. Concurrent callers with the same stale
   * token await a single provider invocation; a token already refreshed by a
   * peer is returned without calling the provider again.
   */
  async refresh(stale: string | null): Promise<string> {
    if (this.inFlight !== null) {
      return this.inFlight;
    }
    if (stale !== null && this.token !== null && this.token !== stale) {
      return this.token;
    }
    this.refreshes += 1;
    const pending = this.provider().then(
      (fresh: string) => {
        this.token = fresh;
        this.inFlight = null;
        return fresh;
      },
      (error: unknown) => {
        this.inFlight = null;
        throw error;
      }
    );
    this.inFlight = pending;
    return pending;
  }
}
