/**
 * Single-flight credential handling for the Custom Vision Training SDK.
 *
 * The Training API authenticates with a static `Training-Key`, but deployments
 * commonly front it with an OAuth gateway. {@link createTokenSource} makes sure
 * a burst of concurrent requests triggers exactly one refresh, and
 * {@link createAuthFetch} applies the token to every request, refreshing once
 * and replaying the request when the gateway answers `401`.
 */
import type { FetchLike } from "./client";

/** Cached credential source shared by every request of a client. */
export interface TokenSource {
  /** Current token, refreshing at most once for all concurrent callers. */
  get(): Promise<string>;
  /** Drop the cached token (optionally only when it still matches `stale`). */
  invalidate(stale?: string): void;
}

/** Options of {@link createTokenSource}. */
export interface TokenSourceOptions {
  /** Performs the actual refresh (network call, vault read, ...). */
  readonly fetchToken: () => Promise<string>;
  /** Clock used for expiry checks (defaults to `Date.now`). */
  readonly now?: () => number;
  /** Lifetime in milliseconds; `0` (default) keeps the token until invalidated. */
  readonly ttlMs?: number;
}

/** Options of {@link createAuthFetch}. */
export interface AuthFetchOptions {
  /** Header carrying the credential (defaults to `Training-Key`). */
  readonly headerName?: string;
}

const CRLF = /[\r\n]/;

/** Build a cache + single-flight wrapper around an async credential refresh. */
export function createTokenSource(options: TokenSourceOptions): TokenSource {
  const now = options.now ?? Date.now;
  const ttlMs = options.ttlMs ?? 0;
  let token: string | undefined;
  let expiresAt = 0;
  let pending: Promise<string> | null = null;
  let generation = 0;

  const fresh = (): boolean => token !== undefined && (ttlMs === 0 || now() < expiresAt);

  return {
    get: (): Promise<string> => {
      if (fresh() && token !== undefined) {
        return Promise.resolve(token);
      }
      if (pending === null) {
        const startedAt = generation;
        const started = options.fetchToken();
        pending = started.then(
          (value) => {
            pending = null;
            if (startedAt === generation) {
              token = value;
              expiresAt = now() + ttlMs;
            }
            return value;
          },
          (error: unknown) => {
            pending = null;
            token = undefined;
            expiresAt = 0;
            throw error;
          }
        );
      }
      return pending;
    },
    invalidate: (stale?: string): void => {
      if (stale === undefined || stale === token) {
        generation += 1;
        token = undefined;
        expiresAt = 0;
      }
    },
  };
}

/**
 * Wrap a fetch implementation so every request carries a fresh credential.
 *
 * A `401` answer invalidates the token, joins (or starts) one shared refresh and
 * replays the request exactly once with the new token.
 */
export function createAuthFetch(
  tokens: TokenSource,
  baseFetch: FetchLike,
  options: AuthFetchOptions = {}
): FetchLike {
  const headerName = options.headerName ?? "Training-Key";

  const send = (
    input: string | URL | Request,
    init: RequestInit | undefined,
    token: string
  ): Promise<Response> => {
    if (CRLF.test(token)) {
      return Promise.reject(new Error("Invalid CRLF sequence in token"));
    }
    const seed = init?.headers ?? (input instanceof Request ? input.headers : undefined);
    const headers = new Headers(seed);
    headers.set(headerName, token);
    return baseFetch(input, { ...init, headers });
  };

  return async (input, init) => {
    const replayable = input instanceof Request ? input.clone() : input;
    const token = await tokens.get();
    const response = await send(input, init, token);
    if (response.status !== 401) {
      return response;
    }
    tokens.invalidate(token);
    const refreshed = await tokens.get();
    return send(replayable, init, refreshed);
  };
}
