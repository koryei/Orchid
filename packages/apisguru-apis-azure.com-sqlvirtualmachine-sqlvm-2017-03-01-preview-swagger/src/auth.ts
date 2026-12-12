/**
 * Bearer-token fetch wrapper with single-flight OAuth refresh.
 *
 * Azure AD access tokens expire while dozens of requests are in flight. If each
 * request refreshed the token on its own the SDK would stampede the identity
 * endpoint and could leak stale tokens. This wrapper guarantees that concurrent
 * `401` responses share exactly one refresh promise, that a refresh which
 * resolves to an empty or CRLF-carrying token is refused, and that no error
 * message ever contains the token itself.
 *
 * Uses only Web Standards: `fetch`, `Headers`, `RequestInit`.
 */
import type { FetchLike } from "./client";
import { bearerToken, errorMessage, headerToken, redactSecrets } from "./security";

/** Options accepted by {@link createAuthenticatedFetch}. */
export interface AuthFetchOptions {
  /** Initial bearer token. */
  accessToken: string;
  /** Obtains a fresh bearer token; called at most once per concurrent 401 burst. */
  refreshToken?: () => Promise<string>;
  /** Underlying fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
  /** Header used for the bearer token (default `Authorization`). */
  headerName?: string;
}

/** Fetch wrapper returned by {@link createAuthenticatedFetch}. */
export interface AuthenticatedFetch {
  /** Fetch implementation that injects and refreshes the bearer token. */
  readonly fetch: FetchLike;
  /** Currently active bearer token. */
  readonly token: string;
  /** Number of refreshes actually started (joined callers are not counted). */
  readonly refreshCount: number;
  /** Force a (single-flight) token refresh. */
  refresh(): Promise<string>;
}

/**
 * Wrap a fetch implementation so every request carries a bearer token and a
 * single `401` triggers one shared refresh followed by one retry.
 */
export function createAuthenticatedFetch(options: AuthFetchOptions): AuthenticatedFetch {
  const baseFetch = options.fetch ?? globalThis.fetch;
  const headerName = options.headerName ?? "Authorization";
  headerToken(headerName, "x");
  let token = bearerToken(options.accessToken);
  let inFlight: Promise<string> | null = null;
  let refreshCount = 0;

  const knownSecrets = (): readonly string[] => [token, options.accessToken];

  const refresh = (): Promise<string> => {
    const handler = options.refreshToken;
    if (handler === undefined) {
      return Promise.reject(new Error("No token refresh handler configured"));
    }
    if (inFlight === null) {
      refreshCount += 1;
      inFlight = handler()
        .then((next) => {
          const accepted = bearerToken(next);
          token = accepted;
          return accepted;
        })
        .catch((error: unknown) => {
          throw new Error(`Token refresh failed: ${redactSecrets(errorMessage(error), knownSecrets())}`);
        })
        .finally(() => {
          inFlight = null;
        });
    }
    return inFlight;
  };

  const withToken = (init: RequestInit | undefined, value: string): RequestInit => {
    const headers = new Headers(init?.headers);
    headers.set(headerName, `Bearer ${bearerToken(value)}`);
    return { ...init, headers };
  };

  const fetchImpl: FetchLike = async (input, init) => {
    const response = await baseFetch(input, withToken(init, token));
    if (response.status !== 401 || options.refreshToken === undefined) {
      return response;
    }
    const next = await refresh();
    return baseFetch(input, withToken(init, next));
  };

  return {
    fetch: fetchImpl,
    get token(): string {
      return token;
    },
    get refreshCount(): number {
      return refreshCount;
    },
    refresh,
  };
}
