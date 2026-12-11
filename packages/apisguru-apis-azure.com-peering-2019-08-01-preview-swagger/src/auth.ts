/**
 * Single-flight OAuth token management and authenticated fetch for the Azure
 * Peering SDK.
 *
 * Many concurrent requests share one credential refresh: while a refresh is in
 * flight every waiter joins the same promise, and a request that observed an
 * older token generation never starts a second refresh.
 */

import type { FetchLike } from "./client";
import { headerValue } from "./security";

/** Options accepted by {@link TokenManager}. */
export interface TokenManagerOptions {
  /** Token already available before the first refresh. */
  readonly initialToken?: string;
  /** Async credential source, usually an OAuth refresh call. */
  readonly refresh: () => Promise<string>;
}

/** Single-flight bearer token holder. */
export class TokenManager {
  private readonly refreshFn: () => Promise<string>;
  private token: string | undefined;
  private pending: Promise<string> | undefined;
  private generationCount = 0;
  private refreshCount = 0;

  constructor(options: TokenManagerOptions) {
    this.token = options.initialToken;
    this.refreshFn = options.refresh;
  }

  /** The most recent token, if one has been obtained. */
  get current(): string | undefined {
    return this.token;
  }

  /** Increments once per completed refresh; used to detect stale attempts. */
  get generation(): number {
    return this.generationCount;
  }

  /** Number of completed refreshes (a single-flight refresh counts once). */
  get refreshes(): number {
    return this.refreshCount;
  }

  /** True while a refresh promise is shared by waiters. */
  get inFlight(): boolean {
    return this.pending !== undefined;
  }

  /**
   * Resolve a usable token.
   *
   * @param seenGeneration Generation observed when a request was sent. When the
   * token has been refreshed since, the newer token is returned instead of
   * starting another refresh.
   */
  async resolve(seenGeneration?: number): Promise<string> {
    if (this.pending !== undefined) {
      return this.pending;
    }
    if (
      this.token !== undefined &&
      (seenGeneration === undefined || seenGeneration !== this.generationCount)
    ) {
      return this.token;
    }
    return this.startRefresh();
  }

  /** Discard the cached token so the next resolve refreshes. */
  invalidate(): void {
    this.token = undefined;
  }

  private startRefresh(): Promise<string> {
    if (this.pending !== undefined) {
      return this.pending;
    }
    const pending = this.refreshFn()
      .then((value) => {
        this.token = value;
        this.generationCount += 1;
        this.refreshCount += 1;
        return value;
      })
      .finally(() => {
        this.pending = undefined;
      });
    this.pending = pending;
    return pending;
  }
}

/** Options accepted by {@link createAuthFetch}. */
export interface AuthFetchOptions {
  /** Transport that actually performs the HTTP request. */
  readonly fetch: FetchLike;
  /** Shared single-flight token manager. */
  readonly tokens: TokenManager;
  /** Extra attempts after a `401`, defaults to 1. */
  readonly maxAuthRetries?: number;
}

/**
 * Wrap a transport so every request carries a bearer token and a `401`
 * triggers at most one shared refresh before the request is replayed.
 */
export function createAuthFetch(options: AuthFetchOptions): FetchLike {
  const maxAuthRetries = options.maxAuthRetries ?? 1;
  const tokens = options.tokens;
  return async (input, init) => {
    let authRetries = 0;
    for (;;) {
      const generation = tokens.generation;
      const token = await tokens.resolve();
      const headers = new Headers(init?.headers);
      headers.set("Authorization", `Bearer ${headerValue(token)}`);
      const response = await options.fetch(input, { ...init, headers });
      if (response.status !== 401 || authRetries >= maxAuthRetries) {
        return response;
      }
      authRetries += 1;
      await tokens.resolve(generation);
    }
  };
}
