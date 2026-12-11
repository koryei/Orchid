import type { FetchLike } from "./client";

/** Supplies a bearer token; invoked only when a fresh token is required. */
export type TokenSource = () => Promise<string>;

/**
 * Single-flight OAuth token cache.
 *
 * Concurrent callers that need a token while a refresh is already running
 * share the same in-flight promise, so a burst of 401 responses can never
 * stampede the identity provider with parallel refresh requests.
 */
export class TokenRefresher {
  private readonly source: TokenSource;
  private cached: string | undefined;
  private inflight: Promise<string> | null = null;
  private invocations = 0;

  constructor(source: TokenSource) {
    this.source = source;
  }

  /** Number of times the underlying source was actually invoked. */
  get sourceCalls(): number {
    return this.invocations;
  }

  /** Last successfully refreshed token, if any. */
  get token(): string | undefined {
    return this.cached;
  }

  /** Return the cached token, refreshing it once when absent. */
  async get(): Promise<string> {
    return this.cached ?? this.refresh();
  }

  /** Refresh the token, sharing one in-flight request between all callers. */
  refresh(): Promise<string> {
    if (this.inflight) {
      return this.inflight;
    }
    const flight = (async (): Promise<string> => {
      try {
        this.invocations += 1;
        const value = await this.source();
        this.cached = value;
        return value;
      } finally {
        this.inflight = null;
      }
    })();
    this.inflight = flight;
    return flight;
  }

  /**
   * Refresh only when `stale` is still the cached token.
   *
   * Another request may already have refreshed while this one was in flight;
   * in that case the newer token is returned without touching the source.
   */
  async refreshIfStale(stale: string | undefined): Promise<string> {
    if (this.cached !== undefined && this.cached !== stale) {
      return this.cached;
    }
    return this.refresh();
  }

  /** Discard the cached token (logout, revoked grant, credential rotation). */
  reset(): void {
    this.cached = undefined;
  }
}

/** Options for {@link withAuth}. */
export interface AuthFetchOptions {
  /** Header carrying the access token (default `Authorization`). */
  readonly header?: string;
  /** Refresh-and-replay attempts per request (default 1). */
  readonly maxRefreshRetries?: number;
}

/**
 * Wrap a fetch implementation so every request carries the current token and
 * a 401 response triggers exactly one single-flight refresh plus replay.
 */
export function withAuth(
  fetchImpl: FetchLike,
  refresher: TokenRefresher,
  options: AuthFetchOptions = {}
): FetchLike {
  const header = options.header ?? "Authorization";
  const maxRefreshRetries = options.maxRefreshRetries ?? 1;

  const send = (
    input: string | URL | Request,
    init: RequestInit | undefined,
    token: string
  ): Promise<Response> => {
    const headers = new Headers(init?.headers);
    headers.set(header, token);
    return fetchImpl(input, { ...init, headers });
  };

  return async (input, init) => {
    let token = await refresher.get();
    let response = await send(input, init, token);
    let refreshes = 0;
    while (response.status === 401 && refreshes < maxRefreshRetries) {
      refreshes += 1;
      const next = await refresher.refreshIfStale(token);
      if (next === token) {
        break;
      }
      await response.body?.cancel();
      token = next;
      response = await send(input, init, token);
    }
    return response;
  };
}
