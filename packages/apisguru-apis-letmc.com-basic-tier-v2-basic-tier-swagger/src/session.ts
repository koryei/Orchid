/**
 * OAuth-style session handling for the LetMC SDK.
 *
 * `sessionFetch` wraps a fetch implementation so a `401 Unauthorized` response
 * triggers exactly one token refresh (single flight) even when many requests
 * fail concurrently: every waiting caller shares the same refresh promise, and
 * each request is replayed with the refreshed bearer token. A rejected refresh
 * is never cached, so the next call starts a fresh attempt. Refreshed tokens
 * are validated like any other header value, so a token containing CRLF can
 * never inject a header.
 */
import { ApiError, type FetchLike } from "./client";
import { headerValue } from "./guard";

/** Options accepted by {@link sessionFetch}. */
export interface SessionOptions {
  /** Underlying fetch implementation (defaults to `globalThis.fetch`). */
  readonly fetch?: FetchLike;
  /** Obtains a fresh access token; return `undefined` to keep the 401. */
  readonly onUnauthorized: () => string | undefined | Promise<string | undefined>;
  /** How many refreshes a single request may trigger (default 1). */
  readonly maxAuthRetries?: number;
}

/** Wrap a fetch implementation with single-flight 401 token refresh. */
export function sessionFetch(options: SessionOptions): FetchLike {
  const base: FetchLike = options.fetch ?? globalThis.fetch;
  const maxAuthRetries = options.maxAuthRetries ?? 1;
  let token: string | undefined;
  let pending: Promise<string | undefined> | undefined;

  const refresh = (): Promise<string | undefined> => {
    if (pending === undefined) {
      const flight: Promise<string | undefined> = Promise.resolve()
        .then(() => options.onUnauthorized())
        .finally(() => {
          if (pending === flight) {
            pending = undefined;
          }
        });
      pending = flight;
    }
    return pending;
  };

  return async (input, init) => {
    for (let attempt = 0; ; attempt += 1) {
      const headers = new Headers(init?.headers);
      if (token !== undefined) {
        headers.set("Authorization", headerValue(`Bearer ${token}`));
      }
      const response = await base(input, { ...init, headers });
      if (response.status !== 401 || attempt >= maxAuthRetries) {
        return response;
      }
      let next: string | undefined;
      try {
        next = await refresh();
      } catch (error) {
        throw new ApiError(error instanceof Error ? error.message : "Token refresh failed", 401, undefined);
      }
      if (next === undefined) {
        return response;
      }
      token = next;
    }
  };
}
