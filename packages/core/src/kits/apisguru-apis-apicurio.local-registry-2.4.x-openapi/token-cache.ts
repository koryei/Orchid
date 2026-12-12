import { assertSafeHeaderValue } from "./guards";

/** Clock function used by {@link TokenCache}. */
export type Clock = () => number;

/**
 * Single-flight credential cache.
 *
 * Concurrent callers share one in-flight refresh, so a burst of requests can
 * never stampede the OAuth endpoint or observe a half-refreshed token. Tokens
 * are validated (no CRLF) before they are cached, and are never included in
 * thrown error messages.
 */
export class TokenCache {
  private readonly refreshFn: () => Promise<string>;
  private readonly ttlMs: number;
  private readonly clock: Clock;
  private token: string | null = null;
  private expiresAt = 0;
  private inflight: Promise<string> | null = null;
  private refreshes = 0;

  constructor(refreshFn: () => Promise<string>, ttlMs = 60_000, clock: Clock = Date.now) {
    this.refreshFn = refreshFn;
    this.ttlMs = ttlMs;
    this.clock = clock;
  }

  /** Number of refreshes actually performed (observability for tests/metrics). */
  get refreshCount(): number {
    return this.refreshes;
  }

  /** Return a valid token, refreshing at most once for concurrent callers. */
  async get(): Promise<string> {
    const cached = this.token;
    if (cached !== null && this.clock() < this.expiresAt) {
      return cached;
    }
    const pending = this.inflight;
    if (pending !== null) {
      return pending;
    }
    const started: Promise<string> = (async () => {
      this.refreshes += 1;
      const fresh = await this.refreshFn();
      assertSafeHeaderValue(fresh);
      this.token = fresh;
      this.expiresAt = this.clock() + this.ttlMs;
      return fresh;
    })();
    this.inflight = started;
    try {
      return await started;
    } finally {
      this.inflight = null;
    }
  }

  /** Drop the cached token so the next call refreshes. */
  invalidate(): void {
    this.token = null;
    this.expiresAt = 0;
  }
}
