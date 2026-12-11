/**
 * OAuth token refresh support for the PocketSmith SDK.
 *
 * Wraps any {@link FetchLike} so that a `401 Unauthorized` response triggers a
 * single token refresh that is shared by every concurrent request. All callers
 * waiting on the same refresh receive the same token promise, which prevents the
 * classic thundering-herd of parallel refresh calls (and the token races they
 * cause) when many requests fail at once.
 *
 * A refreshed token is validated before it is written into a header, and the
 * value itself is never placed in an error message.
 */
import { PocketSmithClient, type ClientConfig, type FetchLike } from "./client.js";
import { assertSafeHeader } from "./core.js";

/** Produces a fresh access token. */
export type TokenRefresh = () => Promise<string>;

/**
 * Collapses concurrent invocations of `task` into a single in-flight promise.
 * Once the promise settles a later invocation starts a new run.
 */
export function createSingleFlight<T>(task: () => Promise<T>): () => Promise<T> {
  let pending: Promise<T> | null = null;
  return function run(): Promise<T> {
    if (pending !== null) return pending;
    const next: Promise<T> = task().finally(() => {
      if (pending === next) pending = null;
    });
    pending = next;
    return next;
  };
}

export interface RefreshOptions {
  readonly headerName?: string;
  readonly scheme?: string;
}

async function discard(response: Response): Promise<void> {
  if (!response.body) return;
  try {
    await response.body.cancel();
  } catch {
    // The body is already consumed or locked; there is nothing to release.
  }
}

/**
 * Returns a fetch implementation that refreshes the bearer token once on a 401
 * and replays the original request with the new token.
 */
export function createRefreshFetch(
  base: FetchLike,
  refresh: TokenRefresh,
  options: RefreshOptions = {}
): FetchLike {
  const single = createSingleFlight(refresh);
  const headerName = options.headerName ?? "authorization";
  const scheme = options.scheme ?? "Bearer";
  assertSafeHeader(headerName, "");
  return async (input, init) => {
    const first = await base(input, init);
    if (first.status !== 401) return first;
    const token = await single();
    if (!token) return first;
    const value = `${scheme} ${token}`.trim();
    assertSafeHeader(headerName, value);
    await discard(first);
    const headers = new Headers(init?.headers);
    headers.set(headerName, value);
    return base(input, { ...init, headers });
  };
}

export interface RefreshingClientConfig extends ClientConfig {
  readonly refreshToken: TokenRefresh;
}

/** Builds a client whose requests transparently refresh the token on a 401. */
export function createRefreshingClient(config: RefreshingClientConfig): PocketSmithClient {
  const { refreshToken, ...rest } = config;
  const base: FetchLike = rest.fetch ?? ((input, init) => globalThis.fetch(input, init));
  return new PocketSmithClient({ ...rest, fetch: createRefreshFetch(base, refreshToken) });
}
