/**
 * Single-flight credential refresh for the Adafruit IO SDK.
 *
 * Adafruit IO authenticates requests with an `X-AIO-Key` credential. Rotating
 * that credential (or exchanging a short lived OAuth token) must never fan out
 * into a refresh stampede when many requests observe an expired key at the same
 * time, so {@link createSingleFlightTokenStore} collapses concurrent refreshes
 * into one provider call and {@link withAuthRefresh} retries a request exactly
 * once with the refreshed credential.
 *
 * The credential is treated as a secret: it is validated before being placed in
 * a header, and it is redacted from every error that leaves this module.
 */
import type { FetchLike } from "./client";
import { assertSafeHeaderName, assertSafeHeaderValue, redactSecrets } from "./security";

/** Credential cache with single-flight refresh semantics. */
export interface TokenStore {
  /** Current cached credential, if one has been resolved. */
  peek(): string | undefined;
  /** Drop the cached credential so the next {@link TokenStore.get} refreshes. */
  invalidate(): void;
  /** Cached credential, refreshing it when absent. */
  get(): Promise<string>;
  /** Refresh the credential, sharing one in-flight provider call. */
  refresh(): Promise<string>;
}

/**
 * Build a token store whose concurrent `refresh()` calls share a single
 * provider invocation. A rejected refresh clears the in-flight slot so a later
 * call can try again instead of replaying the failure forever.
 */
export function createSingleFlightTokenStore(provider: () => Promise<string>): TokenStore {
  let current: string | undefined;
  let inflight: Promise<string> | null = null;

  const store: TokenStore = {
    peek: () => current,
    invalidate: () => {
      current = undefined;
    },
    get: () => (current !== undefined ? Promise.resolve(current) : store.refresh()),
    refresh: () => {
      const running = inflight;
      if (running !== null) {
        return running;
      }
      const pending = Promise.resolve()
        .then(() => provider())
        .then(
          (token) => {
            current = token;
            inflight = null;
            return token;
          },
          (error: unknown) => {
            inflight = null;
            const message = error instanceof Error ? error.message : "token refresh failed";
            throw new Error(redactSecrets(message, [current]));
          }
        );
      inflight = pending;
      return pending;
    },
  };
  return store;
}

/** Options for {@link withAuthRefresh}. */
export interface AuthRefreshOptions {
  /** Header carrying the credential (default `X-AIO-Key`). */
  headerName?: string;
  /** Predicate deciding whether a response means the credential is stale. */
  shouldRefresh?: (response: Response) => boolean;
  /** Maximum refresh-and-retry rounds per request (default 1). */
  maxRefreshAttempts?: number;
}

/**
 * Wrap a fetch implementation so requests carry the stored credential and are
 * replayed once after a single-flight refresh when the credential is rejected.
 */
export function withAuthRefresh(
  base: FetchLike,
  store: TokenStore,
  options: AuthRefreshOptions = {}
): FetchLike {
  const headerName = assertSafeHeaderName(options.headerName ?? "X-AIO-Key");
  const shouldRefresh = options.shouldRefresh ?? ((response: Response) => response.status === 401);
  const maxRefreshAttempts = options.maxRefreshAttempts ?? 1;

  const send = async (
    input: string | URL | Request,
    init: RequestInit | undefined,
    token: string
  ): Promise<Response> => {
    const headers = new Headers(init?.headers);
    headers.set(headerName, assertSafeHeaderValue(headerName, token));
    return base(input, { ...init, headers });
  };

  return async (input, init) => {
    let token = await store.get();
    let response: Response;
    try {
      response = await send(input, init, token);
    } catch (error) {
      const message = error instanceof Error ? error.message : "request failed";
      throw new Error(redactSecrets(message, [token]));
    }
    let attempt = 0;
    while (shouldRefresh(response) && attempt < maxRefreshAttempts) {
      attempt += 1;
      if (store.peek() === token) {
        store.invalidate();
      }
      const stale = token;
      token = await store.get();
      try {
        response = await send(input, init, token);
      } catch (error) {
        const message = error instanceof Error ? error.message : "request failed";
        throw new Error(redactSecrets(message, [stale, token]));
      }
    }
    return response;
  };
}
