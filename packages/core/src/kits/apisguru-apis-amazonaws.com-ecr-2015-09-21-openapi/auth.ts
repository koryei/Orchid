/**
 * Single-flight credential provider for the ECR SDK.
 *
 * Concurrent callers share one refresh attempt, so a burst of requests can
 * never race several token refreshes, and a failed refresh never leaks the
 * credential into the error it raises.
 */

/** Refreshes and returns a bearer credential. */
export type TokenRefresher = () => Promise<string>;

/** Caches one credential and de-duplicates concurrent refreshes. */
export interface TokenProvider {
  getToken(): Promise<string>;
  invalidate(token?: string): void;
}

function credentialError(): Error {
  return new Error("Credential refresh failed");
}

/**
 * Wraps `refresh` in a single-flight, cache-invalidating provider.
 *
 * @param refresh Called at most once per concurrent refresh wave.
 */
export function createTokenProvider(refresh: TokenRefresher): TokenProvider {
  let cached: string | null = null;
  let inFlight: Promise<string> | null = null;

  return {
    getToken(): Promise<string> {
      if (cached !== null) {
        return Promise.resolve(cached);
      }
      if (inFlight !== null) {
        return inFlight;
      }
      const attempt: Promise<string> = refresh()
        .then((token: string) => {
          if (typeof token !== "string" || token.length === 0) {
            throw new Error("Credential refresh returned an empty token");
          }
          cached = token;
          return token;
        })
        .catch(() => {
          throw credentialError();
        })
        .finally(() => {
          inFlight = null;
        });
      inFlight = attempt;
      return attempt;
    },
    invalidate(token?: string): void {
      if (token === undefined || token === cached) {
        cached = null;
      }
    },
  };
}
