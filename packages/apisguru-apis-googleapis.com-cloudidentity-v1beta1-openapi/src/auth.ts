/**
 * Single-flight OAuth access-token provider.
 *
 * The Cloud Identity SDK asks for a token before every attempt. Handing it a
 * bare `getAccessToken` function means N concurrent requests trigger N token
 * refreshes, which races the refresh mutex of most OAuth servers and burns
 * the refresh token. {@link createTokenProvider} collapses every concurrent
 * caller onto one in-flight refresh and can optionally cache the result.
 */

/** Options accepted by {@link createTokenProvider}. */
export interface TokenProviderOptions {
  /** Performs the actual token refresh. Called at most once per flight. */
  refresh: () => Promise<string | undefined> | string | undefined;
  /** How long a fetched token stays reusable, in milliseconds (default 0). */
  ttlMs?: number;
  /** Injectable clock, useful for deterministic expiry tests. */
  now?: () => number;
}

/** Callable token supplier with an explicit cache-busting hook. */
export interface AccessTokenProvider {
  (): Promise<string | undefined>;
  /** Drops the cached token so the next call refreshes. */
  invalidate(): void;
}

/**
 * Build a token supplier that de-duplicates concurrent refreshes.
 *
 * - While a refresh is in flight every caller awaits the same promise.
 * - With `ttlMs > 0` the resolved token is reused until it expires.
 * - A rejected refresh is never cached: the next call retries.
 */
export function createTokenProvider(options: TokenProviderOptions): AccessTokenProvider {
  const ttlMs = options.ttlMs ?? 0;
  const now = options.now ?? (() => Date.now());
  let inflight: Promise<string | undefined> | null = null;
  let cached: { readonly token: string | undefined; readonly expiresAt: number } | null = null;

  const select = async (): Promise<string | undefined> => {
    if (inflight) {
      return inflight;
    }
    if (cached && ttlMs > 0 && cached.expiresAt > now()) {
      return cached.token;
    }
    const pending = (async () => options.refresh())();
    inflight = pending;
    try {
      const token = await pending;
      cached = { token, expiresAt: now() + ttlMs };
      return token;
    } finally {
      inflight = null;
    }
  };

  return Object.assign(select, {
    invalidate: (): void => {
      cached = null;
    },
  });
}
