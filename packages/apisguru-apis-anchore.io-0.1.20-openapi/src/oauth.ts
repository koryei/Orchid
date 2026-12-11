/**
 * Single-flight OAuth token management for the Anchore Engine SDK.
 *
 * Anchore deployments rotate JWTs frequently. When several SDK calls observe a
 * `401` at the same time, a naive implementation refreshes the token once per
 * call and races the rotation endpoint against itself. {@link OAuthTokenManager}
 * collapses all concurrent refreshes into one in-flight promise and lets every
 * waiter observe the same result.
 *
 * Failures are scrubbed with {@link redactSecrets} before they are re-thrown, so
 * a rotation error can never echo the credential it was rotating.
 */
import type { FetchLike } from "./client";
import { redactSecrets, sanitizeHeaderValue } from "./security";

/** Source of the current token and the callback that rotates it. */
export interface TokenSource {
  /** Return the token currently known to the caller (may be stale). */
  getToken(): string | undefined | Promise<string | undefined>;
  /** Exchange the refresh credential for a fresh access token. */
  refreshToken(): Promise<string>;
}

/** Returns a resolved `true` marker after the given delay. */
function delay(ms: number): Promise<true> {
  return new Promise((resolve) => {
    setTimeout(() => resolve(true), ms);
  });
}

/** Copy an error while removing credential material from its message. */
function scrub(error: unknown): unknown {
  if (!(error instanceof Error)) {
    return error;
  }
  const message = redactSecrets(error.message);
  if (message === error.message) {
    return error;
  }
  const clean = new Error(message);
  clean.name = error.name;
  return clean;
}

/**
 * Caches the access token and guarantees that at most one refresh is in flight.
 *
 * A failed refresh rejects every waiter and clears the in-flight slot so the
 * next caller can try again instead of being stuck with a rejected promise.
 */
export class OAuthTokenManager {
  private readonly source: TokenSource;
  private token: string | undefined;
  private pending: Promise<string> | null = null;
  private attempts = 0;

  constructor(source: TokenSource) {
    this.source = source;
  }

  /** Number of refresh exchanges actually started (single-flight accounting). */
  get refreshAttempts(): number {
    return this.attempts;
  }

  /** The token currently cached by the manager, if any. */
  get currentToken(): string | undefined {
    return this.token;
  }

  /** Overwrite the cached token (used after an external login or logout). */
  setToken(token: string | undefined): void {
    this.token = token;
  }

  /** Return the cached token, falling back to the token source once. */
  async getToken(): Promise<string | undefined> {
    if (this.token !== undefined) {
      return this.token;
    }
    const token = await this.source.getToken();
    if (typeof token === "string") {
      this.token = token;
    }
    return this.token;
  }

  /** Start (or join) the single in-flight refresh. */
  refresh(): Promise<string> {
    if (this.pending !== null) {
      return this.pending;
    }
    this.attempts += 1;
    const pending = (async (): Promise<string> => {
      try {
        const token = await this.source.refreshToken();
        this.token = token;
        return token;
      } catch (error) {
        throw scrub(error);
      }
    })();
    this.pending = pending;
    const clear = (): void => {
      if (this.pending === pending) {
        this.pending = null;
      }
    };
    pending.then(clear, clear);
    return pending;
  }

  /**
   * Refresh only when `staleToken` is still the cached token.
   *
   * This prevents a request that observed a `401` with an already rotated
   * token from triggering a second, pointless refresh.
   */
  async refreshIfStale(staleToken: string | undefined): Promise<string> {
    if (this.token !== undefined && this.token !== staleToken) {
      return this.token;
    }
    return this.refresh();
  }
}

function withAuthorization(init: RequestInit | undefined, token: string | undefined): RequestInit {
  const headers = new Headers(init?.headers);
  if (token) {
    headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
  }
  headers.set("Accept", "application/json");
  const next: RequestInit = { ...init, headers };
  return next;
}

/**
 * Wrap a fetch implementation so it injects the managed bearer token and
 * transparently retries exactly once after a `401` using a single-flight
 * refresh.
 */
export function createOAuthFetch(manager: OAuthTokenManager, inner: FetchLike = globalThis.fetch): FetchLike {
  return async (input, init) => {
    const token = await manager.getToken();
    const response = await inner(input, withAuthorization(init, token));
    if (response.status !== 401) {
      return response;
    }
    let refreshed: string;
    try {
      refreshed = await manager.refreshIfStale(token);
    } catch (error) {
      throw scrub(error);
    }
    return inner(input, withAuthorization(init, refreshed));
  };
}

/** Resolve after `ms` milliseconds; exported for deterministic backoff tests. */
export { delay as delayMs };
