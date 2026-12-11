/**
 * Single-flight OAuth token handling for the SDK transport.
 *
 * Azure AD issues short lived bearer tokens, so a busy client refreshes often.
 * A naive refresh fires one request per in-flight call (a stampede that the
 * identity provider answers with 429s). {@link TokenSource} collapses every
 * concurrent refresh into one promise, {@link refreshingFetch} retries a 401
 * exactly once with the refreshed token, and neither ever puts a token into an
 * error message.
 */

import type { FetchLike } from "./client";
import { assertHeaderValue } from "./guard";

/** An issued access token together with its absolute expiry (epoch ms). */
export interface AccessToken {
  readonly token: string;
  readonly expiresAt: number;
}

/** How a {@link TokenSource} obtains new tokens. */
export interface TokenSourceOptions {
  /** Performs the OAuth exchange and resolves the issued token. */
  fetchToken: () => Promise<AccessToken>;
  /** Clock, injectable for deterministic expiry tests (default `Date.now`). */
  now?: () => number;
  /** Renew this many milliseconds before the real expiry (default 30000). */
  skewMs?: number;
}

const DEFAULT_SKEW_MS = 30_000;

/**
 * Caches an access token and refreshes it at most once at a time.
 *
 * @example
 * const tokens = new TokenSource({ fetchToken: () => identity.exchange() });
 * const fetch = refreshingFetch({ fetch: globalThis.fetch, tokens });
 * const client = new OrchidClient({ fetch, subscriptionId });
 */
export class TokenSource {
  private readonly fetchToken: () => Promise<AccessToken>;
  private readonly now: () => number;
  private readonly skewMs: number;
  private current: AccessToken | null = null;
  private inflight: Promise<string> | null = null;
  private refreshes = 0;

  constructor(options: TokenSourceOptions) {
    this.fetchToken = options.fetchToken;
    this.now = options.now ?? Date.now;
    this.skewMs = options.skewMs ?? DEFAULT_SKEW_MS;
  }

  /** Number of completed OAuth exchanges (a stampede would raise this fast). */
  get refreshCount(): number {
    return this.refreshes;
  }

  /** The cached token when it is still valid, otherwise null. */
  peek(): string | null {
    return this.valid();
  }

  /**
   * Resolve a usable bearer token, sharing one refresh across every caller.
   *
   * @returns the cached or freshly issued token
   */
  async get(): Promise<string> {
    const cached = this.valid();
    if (cached !== null) {
      return cached;
    }
    if (this.inflight !== null) {
      return this.inflight;
    }
    const pending = this.fetchToken().then((issued) => {
      this.current = issued;
      this.refreshes += 1;
      return issued.token;
    });
    this.inflight = pending.finally(() => {
      this.inflight = null;
    });
    return this.inflight;
  }

  /**
   * Drop the cached token so the next call refreshes.
   *
   * @param token - the token that failed; a newer cached token is kept
   */
  invalidate(token?: string): void {
    if (this.current !== null && (token === undefined || this.current.token === token)) {
      this.current = null;
    }
  }

  /** Cached token while it is outside the expiry skew window, else null. */
  private valid(): string | null {
    if (this.current === null) {
      return null;
    }
    if (this.current.expiresAt - this.skewMs <= this.now()) {
      return null;
    }
    return this.current.token;
  }
}

/** Configuration for {@link refreshingFetch}. */
export interface RefreshingFetchOptions {
  /** Transport that performs the actual HTTP call. */
  fetch: FetchLike;
  /** Single-flight token source attached to every request. */
  tokens: TokenSource;
  /** How many times a 401 may be retried (default 1). */
  maxRefresh?: number;
}

/**
 * Wrap a transport so every request carries a fresh bearer token and a 401
 * triggers exactly one shared refresh before the request is replayed.
 *
 * @param options - transport, token source and refresh budget
 * @returns a fetch implementation usable as `ClientOptions.fetch`
 */
export function refreshingFetch(options: RefreshingFetchOptions): FetchLike {
  const inner = options.fetch;
  const tokens = options.tokens;
  const maxRefresh = options.maxRefresh ?? 1;
  return async (input, init) => {
    let attempt = 0;
    for (;;) {
      const token = await tokens.get();
      const headers = new Headers(init?.headers);
      headers.set("Authorization", `Bearer ${assertHeaderValue(token)}`);
      const response = await inner(input, { ...init, headers });
      if (response.status !== 401 || attempt >= maxRefresh) {
        return response;
      }
      attempt += 1;
      tokens.invalidate(token);
    }
  };
}
