/**
 * Single-flight bearer token source for OAuth style refresh races.
 *
 * Concurrent callers share one in-flight refresh, so a burst of requests can
 * never stampede the identity provider with parallel token exchanges. An
 * `invalidate()` (logout, revocation, 401) bumps a generation counter: a
 * refresh that started before the invalidation is handed to the callers that
 * were already waiting, but it can never repopulate the cache with the stale
 * token afterwards.
 */

/** Result of one token refresh. */
export interface TokenResult {
  /** The bearer token value. */
  token: string;
  /** Lifetime in milliseconds; omitted means the token never expires. */
  expiresInMs?: number;
}

/** Cache that refreshes once for all concurrent callers. */
export interface TokenSource {
  /** Last cached token, if any. */
  readonly current: string | undefined;
  /** Resolve a fresh token, sharing one refresh across concurrent callers. */
  get(): Promise<string>;
  /** Drop the cached token, forcing the next `get()` to refresh. */
  invalidate(): void;
}

/**
 * Create a single-flight token source.
 *
 * @param refresh Performs the actual token exchange.
 * @param now Injectable clock used for expiry checks.
 */
export function createTokenSource(refresh: () => Promise<TokenResult>, now: () => number = Date.now): TokenSource {
  let cached: string | undefined;
  let expiresAt = 0;
  let inflight: Promise<string> | undefined;
  let inflightGeneration = 0;
  let generation = 0;

  const isFresh = (): boolean => cached !== undefined && now() < expiresAt;

  return {
    get current(): string | undefined {
      return cached;
    },
    get(): Promise<string> {
      if (isFresh() && cached !== undefined) {
        return Promise.resolve(cached);
      }
      if (inflight !== undefined && inflightGeneration === generation) {
        return inflight;
      }
      const started = generation;
      const pending = (async (): Promise<string> => {
        try {
          const result = await refresh();
          if (started === generation) {
            cached = result.token;
            expiresAt = result.expiresInMs === undefined ? Number.POSITIVE_INFINITY : now() + result.expiresInMs;
          }
          return result.token;
        } finally {
          if (inflightGeneration === started) {
            inflight = undefined;
          }
        }
      })();
      inflight = pending;
      inflightGeneration = started;
      return pending;
    },
    invalidate(): void {
      cached = undefined;
      expiresAt = 0;
      generation += 1;
    },
  };
}
