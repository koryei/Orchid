/**
 * Single-flight token source.
 *
 * Many concurrent requests share one credential. Without single-flight each
 * request would refresh on its own, burning the refresh grant and racing the
 * cached value (the classic OAuth refresh race). This provider collapses every
 * concurrent caller onto one in-flight refresh and only caches a token that
 * actually resolved.
 */

/** Anything that can hand out a bearer token on demand. */
export interface TokenSource {
  getToken(): Promise<string>;
  /** Drops the cached token so the next call refreshes. Optional. */
  invalidate?(): void;
}

/** Tuning knobs for {@link SingleFlightTokenProvider}. */
export interface TokenProviderOptions {
  /** Lifetime of a refreshed token in milliseconds (default: unlimited). */
  ttlMs?: number;
  /** Treat a token as expired this many milliseconds before it really is. */
  expirySkewMs?: number;
  /** Clock, injectable so expiry is testable without waiting. */
  now?: () => number;
}

/** Refreshes at most once at a time and shares the result with every waiter. */
export class SingleFlightTokenProvider implements TokenSource {
  private readonly refresh: () => Promise<string>;
  private readonly ttlMs: number;
  private readonly skewMs: number;
  private readonly now: () => number;
  private token: string | null = null;
  private expiresAt = 0;
  private inflight: Promise<string> | null = null;
  private refreshCount = 0;

  constructor(refresh: () => Promise<string>, options: TokenProviderOptions = {}) {
    this.refresh = refresh;
    this.ttlMs = options.ttlMs ?? Number.POSITIVE_INFINITY;
    this.skewMs = options.expirySkewMs ?? 0;
    this.now = options.now ?? (() => Date.now());
  }

  /** Number of refresh calls actually started (never counts collapsed ones). */
  get refreshes(): number {
    return this.refreshCount;
  }

  /** True when a cached token is still inside its usable window. */
  private fresh(): boolean {
    return this.token !== null && this.now() < this.expiresAt - this.skewMs;
  }

  /** Returns a valid token, joining an in-flight refresh instead of racing it. */
  async getToken(): Promise<string> {
    if (this.fresh()) {
      return this.token ?? "";
    }
    const pending = this.inflight;
    if (pending !== null) {
      return pending;
    }
    this.refreshCount += 1;
    const started = this.refresh().then(
      (token) => {
        this.token = token;
        this.expiresAt = this.now() + this.ttlMs;
        return token;
      }
    );
    const settled = started.finally(() => {
      this.inflight = null;
    });
    this.inflight = settled;
    return settled;
  }

  /** Forgets the cached token; the next call refreshes again. */
  invalidate(): void {
    this.token = null;
    this.expiresAt = 0;
  }
}
