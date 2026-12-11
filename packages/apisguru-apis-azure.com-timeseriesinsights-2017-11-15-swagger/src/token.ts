/**
 * Single-flight OAuth token caching shared by SDK clients.
 *
 * Concurrent requests share one in-flight refresh, a failed refresh is never
 * cached, and a token that resolves after {@link TokenCache.invalidate} is
 * handed to the callers that were already waiting but is not stored, so a
 * rotated or revoked token can never be reinstated.
 */

/** A refresh function returning a fresh bearer token. */
export type TokenRefresh = () => string | Promise<string>;

/** Cached, invalidatable, single-flight token holder. */
export interface TokenCache {
  /** Resolve the token, refreshing at most once at a time. */
  get(): Promise<string>;
  /** Drop the cached token and mark any in-flight refresh as stale. */
  invalidate(): void;
}

/** Create a {@link TokenCache} around a refresh function. */
export function createTokenCache(refresh: TokenRefresh): TokenCache {
  let cached: string | null = null;
  let inFlight: Promise<string> | null = null;
  let inFlightGeneration = -1;
  let generation = 0;

  return {
    get: async (): Promise<string> => {
      if (cached !== null) {
        return cached;
      }
      if (inFlight === null || inFlightGeneration !== generation) {
        const startedAt = generation;
        inFlightGeneration = startedAt;
        inFlight = Promise.resolve()
          .then(refresh)
          .then((token) => {
            if (startedAt === generation) {
              cached = token;
            }
            return token;
          })
          .finally(() => {
            if (inFlightGeneration === startedAt) {
              inFlight = null;
              inFlightGeneration = -1;
            }
          });
      }
      return inFlight;
    },
    invalidate: (): void => {
      cached = null;
      generation += 1;
    },
  };
}
