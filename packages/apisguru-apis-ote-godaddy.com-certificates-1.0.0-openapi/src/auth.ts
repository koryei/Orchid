/**
 * OAuth style credential refresh for the Certificates SDK.
 *
 * The wrapper performs a single-flight refresh: however many concurrent
 * requests discover an expired token, exactly one refresh call is made and
 * every caller replays with the same fresh credential.
 */
import type { FetchLike } from "./client";

/** Options controlling {@link createOAuthFetch}. */
export interface OAuthRefreshOptions {
  /** Obtains a fresh access token. Concurrent callers share one in-flight call. */
  refreshToken: () => Promise<string>;
  /** Header carrying the credential (default `Authorization`). */
  headerName?: string;
  /** Prefix prepended to the token (default `sso-key `). */
  headerPrefix?: string;
  /** Status codes that invalidate the token and replay the request (default `[401]`). */
  refreshStatuses?: readonly number[];
  /** Replays allowed after a refresh (default 1). */
  maxRefreshAttempts?: number;
}

/** A fetch wrapper that transparently refreshes an expired OAuth credential. */
export interface OAuthFetch extends FetchLike {
  /** The credential currently cached, if any. */
  currentToken(): string | undefined;
  /** Drop the cached credential so the next request refreshes it. */
  invalidate(): void;
}

/**
 * Wrap a fetch implementation so expired credentials are refreshed once and
 * the request is replayed with the new token.
 */
export function createOAuthFetch(baseFetch: FetchLike, options: OAuthRefreshOptions): OAuthFetch {
  const headerName = options.headerName ?? "Authorization";
  const headerPrefix = options.headerPrefix ?? "sso-key ";
  const refreshStatuses = new Set(options.refreshStatuses ?? [401]);
  const maxRefreshAttempts = options.maxRefreshAttempts ?? 1;
  let token: string | undefined;
  let inflight: Promise<string> | undefined;

  const refresh = (): Promise<string> => {
    if (token !== undefined) {
      return Promise.resolve(token);
    }
    if (inflight === undefined) {
      inflight = options
        .refreshToken()
        .then((next) => {
          token = next;
          return next;
        })
        .finally(() => {
          inflight = undefined;
        });
    }
    return inflight;
  };

  const call = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    let credential = await refresh();
    for (let attempt = 0; ; attempt += 1) {
      const headers = new Headers(init?.headers);
      headers.set(headerName, `${headerPrefix}${credential}`);
      const response = await baseFetch(input, { ...init, headers });
      if (!refreshStatuses.has(response.status) || attempt >= maxRefreshAttempts) {
        return response;
      }
      if (token === credential) {
        token = undefined;
      }
      await response.body?.cancel();
      credential = await refresh();
    }
  };

  return Object.assign(call, {
    currentToken: (): string | undefined => token,
    invalidate: (): void => {
      token = undefined;
    },
  });
}
