/**
 * OAuth token plumbing shared by SDK callers.
 *
 * A token endpoint is expensive and rate limited, so concurrent requests that
 * notice an expired token must collapse into exactly ONE refresh (single
 * flight): every waiter receives the same promise, and a failed refresh is
 * dropped so the next caller can try again instead of caching the failure.
 */

import type { FetchLike } from "./client";

/** Cache of the current bearer token with single-flight refresh. */
export interface TokenSource {
  /** Resolve a usable token, refreshing at most once for concurrent callers. */
  getToken(): Promise<string>;
  /** Drop the cached token (optionally only when it is still `token`). */
  invalidate(token?: string): void;
}

/** Constructor options of {@link SingleFlightTokenSource}. */
export interface SingleFlightTokenSourceOptions {
  /** Performs the actual OAuth refresh call. */
  readonly refresh: () => Promise<string>;
  /** Invoked after every successful refresh with the token. */
  readonly onToken?: (token: string) => void;
}

/** Whether a value is a refresh callback rather than an options object. */
function isRefreshFunction(
  value: SingleFlightTokenSourceOptions | (() => Promise<string>)
): value is () => Promise<string> {
  return typeof value === "function";
}

/**
 * Token cache that performs at most one refresh at a time.
 *
 * `getToken()` returns the cached token when present, joins the in-flight
 * refresh when one is running, and starts a new refresh otherwise.
 */
export class SingleFlightTokenSource implements TokenSource {
  private readonly refreshFn: () => Promise<string>;
  private readonly onToken: ((token: string) => void) | undefined;
  private current: string | null = null;
  private inFlight: Promise<string> | null = null;
  private refreshes = 0;

  constructor(options: SingleFlightTokenSourceOptions | (() => Promise<string>)) {
    if (isRefreshFunction(options)) {
      this.refreshFn = options;
      this.onToken = undefined;
    } else {
      this.refreshFn = options.refresh;
      this.onToken = options.onToken;
    }
  }

  /** Number of refresh calls started so far (never counts joined waiters). */
  get refreshCount(): number {
    return this.refreshes;
  }

  /** Currently cached token, or `null` when it must be refreshed. */
  peek(): string | null {
    return this.current;
  }

  getToken(): Promise<string> {
    if (this.current !== null) {
      return Promise.resolve(this.current);
    }
    if (this.inFlight === null) {
      this.refreshes += 1;
      const pending = this.refreshFn().then((token) => {
        this.current = token;
        this.onToken?.(token);
        return token;
      });
      this.inFlight = pending.finally(() => {
        this.inFlight = null;
      });
    }
    return this.inFlight;
  }

  invalidate(token?: string): void {
    if (token !== undefined && this.current !== token) {
      return;
    }
    this.current = null;
  }
}

/**
 * Wrap a fetch implementation so every request carries a bearer token and a
 * `401` triggers exactly one shared refresh before the request is replayed.
 */
export function withBearerToken(fetchImpl: FetchLike, tokens: TokenSource): FetchLike {
  const send = async (
    input: string | URL | Request,
    init: RequestInit | undefined,
    token: string
  ): Promise<Response> => {
    const headers = new Headers(init?.headers);
    headers.set("Authorization", `Bearer ${token}`);
    return fetchImpl(input, { ...init, headers });
  };
  return async (input, init) => {
    const token = await tokens.getToken();
    const response = await send(input, init, token);
    if (response.status !== 401) {
      return response;
    }
    tokens.invalidate(token);
    const refreshed = await tokens.getToken();
    return send(input, init, refreshed);
  };
}
