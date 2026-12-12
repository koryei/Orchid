/**
 * Single-flight token provider for bearer/OAuth style credentials.
 *
 * Concurrent callers share one in-flight refresh, so a burst of requests can
 * never start a refresh storm or hand out a half-refreshed token. A refresh
 * that was invalidated while it was in flight is returned to its callers but
 * never cached, so a revoked token cannot come back to life. Failures are
 * reported without the token or the refresh response, so credentials cannot
 * leak into error messages or logs.
 */

/** Obtains a fresh token; receives the token that is being replaced, if any. */
export type RefreshFn = (current: string | undefined) => Promise<string>;

/** Caches one token and collapses concurrent refreshes into a single call. */
export class TokenProvider {
  private readonly refresh: RefreshFn;
  private token: string | undefined;
  private inflight: Promise<string> | null = null;
  private refreshes = 0;
  private generation = 0;

  constructor(refresh: RefreshFn, initialToken?: string) {
    this.refresh = refresh;
    this.token = initialToken;
  }

  /** Number of times the refresh function actually ran. */
  get refreshCount(): number {
    return this.refreshes;
  }

  /** Whether a token is cached. */
  get hasToken(): boolean {
    return this.token !== undefined;
  }

  /** Drops the cached token so the next caller refreshes. */
  invalidate(): void {
    this.generation += 1;
    this.token = undefined;
  }

  /**
   * Returns the cached token, joining (or starting) the single in-flight
   * refresh when none is cached.
   *
   * @throws Error when the refresh fails or yields an empty token.
   */
  async getToken(): Promise<string> {
    if (this.token !== undefined) {
      return this.token;
    }
    if (this.inflight === null) {
      this.inflight = this.run().finally(() => {
        this.inflight = null;
      });
    }
    return this.inflight;
  }

  private async run(): Promise<string> {
    const generation = this.generation;
    this.refreshes += 1;
    let next: string;
    try {
      next = await this.refresh(this.token);
    } catch {
      throw new Error("Token refresh failed");
    }
    if (typeof next !== "string" || next.length === 0) {
      throw new Error("Token refresh failed");
    }
    if (generation === this.generation) {
      this.token = next;
    }
    return next;
  }
}
