/**
 * Single-flight bearer token source for OAuth style refresh races.
 *
 * Concurrent callers share one in-flight refresh, so a burst of requests can
 * never stampede the identity provider with parallel token exchanges.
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

  const isFresh = (): boolean => cached !== undefined && now() < expiresAt;

  return {
    get current(): string | undefined {
      return cached;
    },
    get(): Promise<string> {
      if (isFresh() && cached !== undefined) {
        return Promise.resolve(cached);
      }
      if (inflight !== undefined) {
        return inflight;
      }
      const pending = (async (): Promise<string> => {
        try {
          const result = await refresh();
          cached = result.token;
          expiresAt = result.expiresInMs === undefined ? Number.POSITIVE_INFINITY : now() + result.expiresInMs;
          return result.token;
        } finally {
          inflight = undefined;
        }
      })();
      inflight = pending;
      return pending;
    },
    invalidate(): void {
      cached = undefined;
      expiresAt = 0;
    },
  };
}
