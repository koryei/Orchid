/**
 * OAuth token refresh coordination for the Azure CDN SDK.
 *
 * Azure AD access tokens expire while a client is in flight. When several
 * requests notice the expiry at the same time they must not each hit the token
 * endpoint: {@link singleFlightToken} collapses every concurrent caller onto a
 * single refresh and hands the same token to all of them.
 */

/** Function returning an access token, synchronously or asynchronously. */
export type TokenProvider = () => string | Promise<string>;

/** Single-flight wrapper around a token provider. */
export interface SingleFlightToken {
  /** Resolve the shared in-flight refresh, starting one when idle. */
  readonly getToken: () => Promise<string>;
  /** Drop the cached in-flight refresh so the next call starts a new one. */
  readonly invalidate: () => void;
  /** Number of refreshes started so far. */
  readonly refreshCount: () => number;
}

/**
 * Wrap a token provider so concurrent callers share one refresh.
 *
 * The flight is cleared as soon as it settles, so a rejected refresh never
 * poisons later attempts and a successful one is never handed out stale.
 *
 * @example
 * const token = singleFlightToken(async () => fetchAccessToken());
 * const client = new OrchidClient({ accessToken: () => token.getToken() });
 */
export function singleFlightToken(provider: TokenProvider): SingleFlightToken {
  let pending: Promise<string> | null = null;
  let refreshes = 0;

  const getToken = async (): Promise<string> => {
    let current = pending;
    if (current === null) {
      refreshes += 1;
      current = Promise.resolve()
        .then(provider)
        .finally(() => {
          pending = null;
        });
      pending = current;
    }
    return current;
  };

  return {
    getToken,
    invalidate: () => {
      pending = null;
    },
    refreshCount: () => refreshes,
  };
}
