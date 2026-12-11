/**
 * Single-flight credential refresh.
 *
 * OAuth-style tokens expire under load: a burst of concurrent requests all
 * receive `401` at the same moment and all decide to refresh. Without
 * coordination that is a thundering herd against the authorization server and
 * a race where a slow, older refresh can overwrite a newer token.
 *
 * {@link createTokenSource} keeps at most one refresh in flight: every caller
 * that asks while a refresh is running receives the *same* promise, so exactly
 * one upstream load happens per expiry window. The slot is cleared when the
 * flight settles, whatever its outcome, so a failed refresh is retried by the
 * next caller instead of being cached forever.
 */

/** A cached credential with a single-flight refresh. */
export interface TokenSource {
  /** Last successfully loaded token, if any. */
  current(): string | undefined;
  /** Join (or start) the one in-flight refresh. */
  refresh(): Promise<string>;
  /** Forget the cached token, forcing the next `refresh()` to reload. */
  reset(): void;
}

/**
 * Build a single-flight token source over an async loader.
 *
 * @param load Upstream credential loader; called at most once per flight.
 */
export function createTokenSource(load: () => Promise<string>): TokenSource {
  let token: string | undefined;
  let inFlight: Promise<string> | undefined;

  return {
    current: () => token,
    refresh: () => {
      if (inFlight === undefined) {
        const flight: Promise<string> = load()
          .then((value) => {
            token = value;
            return value;
          })
          .finally(() => {
            if (inFlight === flight) {
              inFlight = undefined;
            }
          });
        inFlight = flight;
      }
      return inFlight;
    },
    reset: () => {
      token = undefined;
    },
  };
}
