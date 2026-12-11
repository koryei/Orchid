/**
 * Single-flight OAuth access-token handling.
 *
 * `createTokenFetch` wraps a fetch implementation so that every request of a
 * burst shares exactly one in-flight token refresh: the provider is invoked
 * once, all concurrent callers await the same promise, and a `401` response
 * discards the stale token and refreshes it exactly once more.
 */

import type { FetchLike } from "./client";
import { ValidationError } from "./sanitize";

/** Options of {@link createTokenFetch}. */
export interface TokenFetchOptions {
  /** Returns a fresh OAuth access token. Must be safe to call concurrently. */
  getAccessToken: () => Promise<string>;
  /** Underlying fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** A fetch implementation plus introspection of the token cache. */
export interface TokenFetch {
  /** Fetch that injects a bearer token and refreshes it once on `401`. */
  readonly fetch: FetchLike;
  /** Number of token refreshes actually performed (single-flight counter). */
  refreshCount(): number;
  /** Drop the cached token so the next request refreshes it. */
  invalidate(): void;
}

function authorized(init: RequestInit | undefined, token: string): RequestInit {
  const headers = new Headers(init?.headers);
  headers.set("Authorization", `Bearer ${token}`);
  return { ...init, headers };
}

/** Build a single-flight token-aware fetch implementation. */
export function createTokenFetch(options: TokenFetchOptions): TokenFetch {
  const provider = options.getAccessToken;
  const inner = options.fetch ?? globalThis.fetch;
  let cached: string | null = null;
  let pending: Promise<string> | null = null;
  let refreshes = 0;

  const token = async (): Promise<string> => {
    if (cached !== null) {
      return cached;
    }
    if (pending === null) {
      pending = provider().then(
        (value) => {
          refreshes += 1;
          cached = value;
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
  };

  const fetchFn: FetchLike = async (input, init) => {
    const used = await token();
    if (used.length === 0) {
      throw new ValidationError("Empty OAuth access token");
    }
    const response = await inner(input, authorized(init, used));
    if (response.status !== 401) {
      return response;
    }
    if (cached === used) {
      cached = null;
    }
    const fresh = await token();
    return inner(input, authorized(init, fresh));
  };

  return {
    fetch: fetchFn,
    refreshCount: () => refreshes,
    invalidate: () => {
      cached = null;
    },
  };
}
