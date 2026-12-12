/**
 * Token-refreshing fetch adapter for the Firewall Manager SDK.
 *
 * AWS uses SigV4 in production, but deployments that front the service with an
 * OAuth proxy still need the classic race handled: many requests in flight at
 * once all receive 401 and must share exactly one token refresh (single
 * flight), then retry with the refreshed token.
 */

/** Options accepted by {@link createTokenFetch}. */
export interface TokenFetchOptions {
  /** Returns a token; `forceRefresh` asks for a new one after a 401. */
  getToken: (forceRefresh: boolean) => Promise<string>;
  /** Header carrying the token. Defaults to `Authorization`. */
  headerName?: string;
  /** Prefix prepended to the token, e.g. `Bearer `. Defaults to empty. */
  headerPrefix?: string;
  /** Maximum refresh-and-retry rounds per request. Defaults to 1. */
  maxRefreshAttempts?: number;
  /** Transport used to send the retried request. Defaults to global fetch. */
  fetch?: typeof globalThis.fetch;
}

function withToken(
  input: RequestInfo | URL,
  init: RequestInit | undefined,
  headerName: string,
  value: string
): [RequestInfo | URL, RequestInit] {
  const headers = new Headers(init?.headers);
  headers.set(headerName, value);
  return [input, { ...init, headers }];
}

/**
 * Wraps `fetch` so that every request carries a token and a 401 triggers one
 * shared refresh. Concurrent 401s coalesce into a single `getToken(true)`
 * call: the first response starts the refresh, the rest await the same
 * promise or reuse the token it produced.
 */
export function createTokenFetch(options: TokenFetchOptions): typeof globalThis.fetch {
  const headerName = options.headerName ?? "Authorization";
  const headerPrefix = options.headerPrefix ?? "";
  const maxRefreshAttempts = options.maxRefreshAttempts ?? 1;
  const baseFetch = options.fetch ?? globalThis.fetch;

  let token: string | null = null;
  let pending: Promise<string> | null = null;

  function current(forceRefresh: boolean): Promise<string> {
    if (!forceRefresh && token !== null) {
      return Promise.resolve(token);
    }
    if (pending === null) {
      pending = options.getToken(forceRefresh).then(
        (value) => {
          token = value;
          pending = null;
          return value;
        },
        (error: unknown) => {
          pending = null;
          throw error;
        }
      );
    }
    return pending;
  }

  async function send(
    input: RequestInfo | URL,
    init: RequestInit | undefined,
    value: string
  ): Promise<Response> {
    const [nextInput, nextInit] = withToken(
      input,
      init,
      headerName,
      `${headerPrefix}${value}`
    );
    return baseFetch(nextInput, nextInit);
  }

  const tokenFetch = async (
    input: RequestInfo | URL,
    init?: RequestInit
  ): Promise<Response> => {
    let used = await current(false);
    let response = await send(input, init, used);
    for (let attempt = 0; attempt < maxRefreshAttempts && response.status === 401; attempt += 1) {
      const fresh = token !== null && token !== used ? token : await current(true);
      used = fresh;
      response = await send(input, init, used);
    }
    return response;
  };

  return tokenFetch as unknown as typeof globalThis.fetch;
}
