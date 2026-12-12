/**
 * Single-flight OAuth bearer-token support for the SDK fetch pipeline.
 *
 * The wrapper caches one token, shares a single in-flight refresh between
 * concurrent callers and only invalidates a token that is still current, so a
 * late `401` for a stale token can never discard a freshly refreshed one.
 */
import type { FetchLike } from "./types";
import { sanitizeHeaderValue } from "./security";

/** Minimal token endpoint the wrapper depends on. */
export interface TokenSource {
  fetchToken(): Promise<string>;
}

/** Options for {@link withOAuth}. */
export interface OAuthOptions {
  readonly tokenSource: TokenSource;
  /** Refresh attempts per request after a `401` (default 1, capped at 3). */
  readonly maxRefreshes?: number;
  /** Authorization scheme, `Bearer` by default. */
  readonly scheme?: string;
}

const MAX_REFRESHES_CAP = 3;
const DEFAULT_MAX_REFRESHES = 1;

/**
 * Wrap a fetch implementation with single-flight bearer-token handling.
 *
 * @example
 * const client = new OrchidClient({ fetch: withOAuth(fetch, { tokenSource }) });
 */
export function withOAuth(baseFetch: FetchLike, options: OAuthOptions): FetchLike {
  const source = options.tokenSource;
  const scheme = options.scheme ?? "Bearer";
  const maxRefreshes = Math.min(
    MAX_REFRESHES_CAP,
    Math.max(0, options.maxRefreshes ?? DEFAULT_MAX_REFRESHES)
  );
  let current: string | null = null;
  let pending: Promise<string> | null = null;

  const getToken = (): Promise<string> => {
    if (current !== null) {
      return Promise.resolve(current);
    }
    const shared = pending;
    if (shared !== null) {
      return shared;
    }
    const created: Promise<string> = source.fetchToken().then(
      (value) => {
        current = value;
        pending = null;
        return value;
      },
      (error: unknown) => {
        pending = null;
        throw error;
      }
    );
    pending = created;
    return created;
  };

  const invalidate = (stale: string): void => {
    if (current === stale) {
      current = null;
    }
  };

  const wrapped: FetchLike = async (input, init) => {
    if (init?.signal?.aborted) {
      throw new DOMException("The operation was aborted.", "AbortError");
    }
    const send = async (token: string): Promise<{ response: Response; token: string }> => {
      const headers = new Headers(init?.headers);
      headers.set("Authorization", `${scheme} ${sanitizeHeaderValue(token)}`);
      const response = await baseFetch(input, { ...init, headers });
      return { response, token };
    };

    let attempt = await send(await getToken());
    let refreshes = 0;
    while (attempt.response.status === 401 && refreshes < maxRefreshes) {
      invalidate(attempt.token);
      refreshes += 1;
      attempt = await send(await getToken());
    }
    return attempt.response;
  };
  return wrapped;
}
