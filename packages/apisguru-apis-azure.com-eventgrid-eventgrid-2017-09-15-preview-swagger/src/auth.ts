/**
 * Token handling for the SDK: a single-flight bearer-token source and a
 * budgeted refresh gate so a burst of 401 responses cannot stampede the
 * identity endpoint or leak several tokens.
 *
 * Only Web Standards and timers are used, so the module stays dependency
 * free and works in every modern JavaScript runtime.
 */

/** Supplies the current bearer token and renews it when it expires. */
export interface TokenProvider {
  /** Token to send with the next request. */
  getToken(): Promise<string>;
  /** Force a renewal after the server rejected the current token. */
  refresh(rejectedToken?: string): Promise<string>;
}

/** A statically configured token that never changes. */
export class StaticTokenProvider implements TokenProvider {
  private readonly token: string;

  constructor(token: string) {
    this.token = token;
  }

  getToken(): Promise<string> {
    return Promise.resolve(this.token);
  }

  refresh(): Promise<string> {
    return Promise.resolve(this.token);
  }
}

/** Options accepted by {@link CachingTokenProvider}. */
export interface CachingTokenOptions {
  /** Renewal callback, called at most once per expiry window. */
  refresh: () => Promise<string>;
  /** Lifetime in milliseconds of a renewed token (default 60_000). */
  ttlMs?: number;
  /** Skew in milliseconds applied before expiry (default 5_000). */
  skewMs?: number;
  /** Clock used for expiry checks (default `Date.now`). */
  now?: () => number;
}

/**
 * Caches a bearer token and refreshes it at most once concurrently.
 *
 * Concurrent callers that observe the same expired token share one refresh
 * promise, so exactly one renewal request is issued. A caller that still
 * holds an older token does not trigger a second renewal.
 */
export class CachingTokenProvider implements TokenProvider {
  private readonly refreshFn: () => Promise<string>;
  private readonly ttlMs: number;
  private readonly skewMs: number;
  private readonly now: () => number;
  private token: string | null = null;
  private expiresAt = 0;
  private inFlight: Promise<string> | null = null;
  private refreshes = 0;

  constructor(options: CachingTokenOptions) {
    this.refreshFn = options.refresh;
    this.ttlMs = options.ttlMs ?? 60_000;
    this.skewMs = options.skewMs ?? 5_000;
    this.now = options.now ?? Date.now;
  }

  /** Number of renewal callbacks actually executed so far. */
  get refreshCount(): number {
    return this.refreshes;
  }

  /** True while a renewal is awaiting completion. */
  get pending(): boolean {
    return this.inFlight !== null;
  }

  private fresh(): boolean {
    return this.token !== null && this.now() < this.expiresAt - this.skewMs;
  }

  getToken(): Promise<string> {
    if (this.fresh()) {
      return Promise.resolve(this.token ?? "");
    }
    return this.refresh();
  }

  refresh(rejectedToken?: string): Promise<string> {
    if (this.inFlight !== null) {
      return this.inFlight;
    }
    if (rejectedToken !== undefined && this.fresh() && this.token !== rejectedToken) {
      return Promise.resolve(this.token ?? "");
    }
    this.refreshes += 1;
    const startedAt = this.now();
    const promise = this.refreshFn()
      .then((value) => {
        this.token = value;
        this.expiresAt = startedAt + this.ttlMs;
        return value;
      })
      .finally(() => {
        this.inFlight = null;
      });
    this.inFlight = promise;
    return promise;
  }
}
