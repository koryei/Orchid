/**
 * OAuth access-token helpers for the Azure Bot Service SDK.
 *
 * `TokenProvider` caches a bearer token and collapses every concurrent refresh
 * into a single in-flight request, so a burst of SDK calls can never stampede
 * the identity provider. `createAuthorizedFetch` composes that cache with any
 * {@link FetchLike}, including a single retry after a `401 Unauthorized`.
 */
import type { FetchLike } from "./client";

/** Options accepted by {@link TokenProvider}. */
export interface TokenProviderOptions {
  /** Obtains a fresh access token from the identity provider. */
  refresh: () => Promise<string>;
  /** Lifetime of a refreshed token in milliseconds (default 60000). */
  ttlMs?: number;
  /** Clock used for expiry checks (default `Date.now`). */
  now?: () => number;
}

/** Options accepted by {@link createAuthorizedFetch}. */
export interface AuthorizedFetchOptions {
  /** Token cache used to obtain bearer tokens. */
  tokenProvider: TokenProvider;
  /** Transport that performs the actual HTTP request. */
  fetch: FetchLike;
  /** Header carrying the token (default `Authorization`). */
  headerName?: string;
}

/**
 * Single-flight OAuth token cache.
 *
 * Every caller that observes an expired token awaits the same refresh promise,
 * so exactly one refresh request is issued per expiry window even under heavy
 * concurrency. A failed refresh rejects all waiters and the next call retries.
 */
export class TokenProvider {
  private readonly refreshFn: () => Promise<string>;
  private readonly ttlMs: number;
  private readonly now: () => number;
  private token: string | undefined;
  private expiresAt = 0;
  private inflight: Promise<string> | null = null;
  private refreshes = 0;

  constructor(options: TokenProviderOptions) {
    this.refreshFn = options.refresh;
    this.ttlMs = options.ttlMs ?? 60_000;
    this.now = options.now ?? Date.now;
  }

  /** Number of refresh requests started so far (telemetry and tests). */
  get refreshCount(): number {
    return this.refreshes;
  }

  /** Returns a valid token, refreshing at most once for concurrent callers. */
  async getToken(): Promise<string> {
    const current = this.token;
    if (current !== undefined && this.now() < this.expiresAt) {
      return current;
    }
    if (this.inflight === null) {
      this.inflight = this.refreshOnce();
    }
    return this.inflight;
  }

  /**
   * Drops the cached token so the next {@link getToken} refreshes.
   *
   * When `expected` is supplied the cache is only cleared if it still holds
   * that exact token, so a late `401` for an already-replaced token cannot
   * invalidate a fresher one (and cannot trigger a redundant refresh).
   */
  invalidate(expected?: string): void {
    if (expected !== undefined && this.token !== expected) {
      return;
    }
    this.token = undefined;
    this.expiresAt = 0;
  }

  private async refreshOnce(): Promise<string> {
    this.refreshes += 1;
    try {
      const token = await this.refreshFn();
      this.token = token;
      this.expiresAt = this.now() + this.ttlMs;
      return token;
    } finally {
      this.inflight = null;
    }
  }
}

/**
 * Wraps a transport so every request carries a bearer token.
 *
 * A `401 Unauthorized` response invalidates the token it used, triggers one
 * single-flight refresh and replays the request exactly once.
 */
export function createAuthorizedFetch(options: AuthorizedFetchOptions): FetchLike {
  const transport = options.fetch;
  const tokenProvider = options.tokenProvider;
  const headerName = options.headerName ?? "Authorization";
  const withToken = (init: RequestInit | undefined, token: string): RequestInit => {
    const headers = new Headers(init?.headers);
    headers.set(headerName, `Bearer ${token}`);
    return { ...(init ?? {}), headers };
  };
  return async (input, init) => {
    const token = await tokenProvider.getToken();
    const response = await transport(input, withToken(init, token));
    if (response.status !== 401) {
      return response;
    }
    tokenProvider.invalidate(token);
    const refreshed = await tokenProvider.getToken();
    return transport(input, withToken(init, refreshed));
  };
}
