/**
 * OAuth token refresh transport for the SpaceTraders SDK.
 *
 * Wraps a `fetch` implementation so that a `401 Unauthorized` response
 * triggers a single-flight token refresh: concurrent requests that all fail
 * with 401 share exactly one refresh promise instead of stampeding the
 * identity provider.
 */
import type { FetchLike } from "./client";

/** Options accepted by {@link createRefreshFetch}. */
export interface RefreshFetchOptions {
  /** Base fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
  /** Returns the access token currently in use, if any. */
  getToken?: () => string | undefined;
  /** Exchanges the refresh token for a fresh access token. */
  refreshToken: () => Promise<string>;
  /** Called with every freshly minted token. */
  onToken?: (token: string) => void;
  /** Maximum refresh attempts per request (default 1). */
  maxRefreshAttempts?: number;
}

/**
 * Wrap a fetch implementation with single-flight OAuth refresh.
 *
 * @example
 * const fetch = createRefreshFetch({
 *   getToken: () => token,
 *   refreshToken: async () => (token = await exchangeRefreshToken()),
 * });
 * const client = new OrchidClient({ fetch });
 */
export function createRefreshFetch(options: RefreshFetchOptions): FetchLike {
  const base = options.fetch ?? globalThis.fetch;
  const attempts = options.maxRefreshAttempts ?? 1;
  let pending: Promise<string> | null = null;

  const refresh = (): Promise<string> => {
    if (pending === null) {
      pending = (async (): Promise<string> => {
        try {
          const token = await options.refreshToken();
          options.onToken?.(token);
          return token;
        } finally {
          pending = null;
        }
      })();
    }
    return pending;
  };

  return async (input, init) => {
    const send = async (token: string | undefined): Promise<Response> => {
      const headers = new Headers(init?.headers);
      if (token !== undefined && token !== "") {
        headers.set("Authorization", `Bearer ${token}`);
      }
      return base(input, { ...init, headers });
    };

    let response = await send(options.getToken?.());
    for (let attempt = 0; attempt < attempts && response.status === 401; attempt += 1) {
      const token = await refresh();
      response = await send(token);
    }
    return response;
  };
}
