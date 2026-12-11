/**
 * Single-flight helpers used by OAuth-bearing callers of the SDK.
 *
 * A concurrent burst of requests that all see an expired access token must
 * trigger exactly one refresh round-trip; every other caller awaits that same
 * promise. A failed refresh is never cached, so the next caller retries.
 */

/** In-flight de-duplicating wrapper around an async token factory. */
export interface SingleFlightToken {
  /** Current token, if one was already resolved. */
  current(): string | undefined;
  /** Resolve a token, sharing one in-flight refresh with concurrent callers. */
  get(): Promise<string>;
  /** Drop the cached token (for example after a 401). */
  invalidate(): void;
  /** How many times the underlying factory actually ran. */
  refreshCount(): number;
}

/**
 * Build a single-flight token holder.
 *
 * @param factory performs the real (network) token exchange.
 */
export function createSingleFlightToken(factory: () => Promise<string>): SingleFlightToken {
  let token: string | undefined;
  let inFlight: Promise<string> | null = null;
  let refreshes = 0;

  return {
    current: () => token,
    invalidate: () => {
      token = undefined;
    },
    refreshCount: () => refreshes,
    get: (): Promise<string> => {
      if (token !== undefined) {
        return Promise.resolve(token);
      }
      if (inFlight !== null) {
        return inFlight;
      }
      refreshes += 1;
      const pending = factory()
        .then((value) => {
          token = value;
          return value;
        })
        .finally(() => {
          inFlight = null;
        });
      inFlight = pending;
      return pending;
    },
  };
}
