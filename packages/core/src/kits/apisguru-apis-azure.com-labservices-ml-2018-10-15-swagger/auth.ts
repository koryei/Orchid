/**
 * Single-flight OAuth token refresh helpers.
 *
 * A burst of concurrent requests that all observe an expired access token must
 * trigger exactly ONE refresh call, otherwise every in-flight request races to
 * rotate the refresh token and all but one of them are rejected by the server.
 */

import type { FetchLike } from "./client";
import { redactSecrets, sanitizeHeaderValue } from "./guard";

/** A token source that can be read, refreshed and invalidated. */
export interface TokenRefresher {
  /** Current token, refreshing first when it is missing or expired. */
  getToken(): Promise<string>;
  /** Force (or join) a refresh and return the new token. */
  refresh(force?: boolean): Promise<string>;
  /** Drop the cached token so the next read refreshes. */
  invalidate(): void;
}

/** Constructor options for {@link SingleFlightTokenRefresher}. */
export interface TokenRefresherOptions {
  /** Performs the actual token exchange. */
  fetchToken: () => Promise<string>;
  /** Monotonic clock in milliseconds (default `Date.now`). */
  now?: () => number;
  /** Lifetime of a freshly issued token in milliseconds (default 300000). */
  ttlMs?: number;
}

/**
 * Caches one access token and collapses concurrent refreshes into a single
 * in-flight promise.
 */
export class SingleFlightTokenRefresher implements TokenRefresher {
  private readonly fetchToken: () => Promise<string>;
  private readonly now: () => number;
  private readonly ttlMs: number;
  private token: string | null = null;
  private expiresAt = 0;
  private inFlight: Promise<string> | null = null;

  /** Number of completed token exchanges (useful for assertions/telemetry). */
  refreshes = 0;

  constructor(options: TokenRefresherOptions) {
    this.fetchToken = options.fetchToken;
    this.now = options.now ?? Date.now;
    this.ttlMs = options.ttlMs ?? 300_000;
  }

  async getToken(): Promise<string> {
    if (this.token !== null && this.now() < this.expiresAt) {
      return this.token;
    }
    return this.refresh();
  }

  refresh(force = false): Promise<string> {
    if (this.inFlight) {
      return this.inFlight;
    }
    if (!force && this.token !== null && this.now() < this.expiresAt) {
      return Promise.resolve(this.token);
    }
    const pending = this.fetchToken().then(
      (token) => {
        this.token = token;
        this.expiresAt = this.now() + this.ttlMs;
        this.refreshes += 1;
        return token;
      },
      (error: unknown) => {
        const message = error instanceof Error ? error.message : "token refresh failed";
        throw new Error(redactSecrets(message, [this.token]));
      }
    );
    this.inFlight = pending;
    const clear = (): void => {
      if (this.inFlight === pending) {
        this.inFlight = null;
      }
    };
    pending.then(clear, clear);
    return pending;
  }

  invalidate(): void {
    this.token = null;
    this.expiresAt = 0;
  }
}

/**
 * Wrap a fetch implementation so that a `401` response triggers one
 * single-flight token refresh and a replay of the original request.
 *
 * The refreshed token is validated as a header value, so a hostile token
 * exchange cannot inject a second header line, and it never appears in an
 * error message.
 */
export function createRefreshingFetch(baseFetch: FetchLike, tokens: TokenRefresher): FetchLike {
  return async (input, init) => {
    const first = await baseFetch(input, init);
    if (first.status !== 401) {
      return first;
    }
    try {
      await first.body?.cancel();
    } catch {
      // The body may already be unusable; the replay does not depend on it.
    }
    let token: string;
    try {
      token = await tokens.refresh(true);
    } catch (error) {
      const message = error instanceof Error ? error.message : "token refresh failed";
      throw new Error(redactSecrets(message, []));
    }
    const headers = new Headers(init?.headers);
    headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
    try {
      return await baseFetch(input, { ...init, headers });
    } catch (error) {
      const message = error instanceof Error ? error.message : "replay failed";
      throw new Error(redactSecrets(message, [token]));
    }
  };
}
