/**
 * Single-flight OAuth token refresh middleware.
 *
 * The SDK core stays dependency free; this module adds the pieces an
 * authenticated deployment needs: a cached token with an expiry skew, a
 * refresh promise that is shared by every concurrent caller (so N parallel
 * requests trigger exactly one refresh), and a `FetchLike` wrapper that
 * injects the bearer header and invalidates the cache on `401`.
 */
import type { FetchLike } from "./client";
import { sanitizeHeaderValue } from "./security";

/** One OAuth access token with its absolute expiry. */
export interface TokenState {
  readonly accessToken: string;
  /** Epoch milliseconds at which the token stops being valid. */
  readonly expiresAt: number;
  readonly refreshToken?: string;
}

/** Exchanges the previous token (if any) for a new one. */
export type RefreshFn = (previous: TokenState | undefined) => Promise<TokenState>;

/** Minimal contract the middleware needs from a token source. */
export interface TokenProvider {
  getToken(): Promise<string>;
  invalidate?(): void;
}

/** Constructor options for {@link SingleFlightTokenProvider}. */
export interface TokenProviderOptions {
  readonly refresh: RefreshFn;
  readonly initial?: TokenState;
  /** Refresh this many milliseconds before expiry (default 30000). */
  readonly skewMs?: number;
  /** Injectable clock, defaults to `Date.now`. */
  readonly now?: () => number;
}

/** Constructor options for {@link createAuthorizedFetch}. */
export interface AuthorizedFetchOptions {
  /** Header carrying the token, defaults to `Authorization`. */
  readonly header?: string;
  /** Scheme prefix, defaults to `Bearer`. */
  readonly scheme?: string;
  /** Drop the cached token on `401`, defaults to `true`. */
  readonly invalidateOnUnauthorized?: boolean;
  /** Underlying fetch, defaults to `globalThis.fetch`. */
  readonly fetch?: FetchLike;
}

const DEFAULT_SKEW_MS = 30_000;

/**
 * Caches one token and collapses concurrent refreshes into a single call.
 *
 * `invalidate()` marks the cached token unusable but keeps it as the
 * `previous` argument of the next refresh, so a refresh-token grant still
 * receives the token that was just rejected.
 *
 * @example
 * const provider = new SingleFlightTokenProvider({ refresh: (prev) => exchange(prev) });
 * const client = new OrchidClient({ fetch: createAuthorizedFetch(provider) });
 */
export class SingleFlightTokenProvider implements TokenProvider {
  private state: TokenState | undefined;
  private lastKnown: TokenState | undefined;
  private inflight: Promise<TokenState> | undefined;
  private readonly refreshFn: RefreshFn;
  private readonly skewMs: number;
  private readonly clock: () => number;

  constructor(options: TokenProviderOptions) {
    this.refreshFn = options.refresh;
    this.state = options.initial;
    this.lastKnown = options.initial;
    this.skewMs = options.skewMs ?? DEFAULT_SKEW_MS;
    this.clock = options.now ?? Date.now;
  }

  /** True when a cached token exists and is outside the refresh skew. */
  isFresh(): boolean {
    const current = this.state;
    return current !== undefined && current.expiresAt - this.skewMs > this.clock();
  }

  /** Cached token, or the result of the shared in-flight refresh. */
  async getToken(): Promise<string> {
    if (this.isFresh()) {
      const current = this.state;
      if (current !== undefined) {
        return current.accessToken;
      }
    }
    const next = await this.refreshOnce();
    return next.accessToken;
  }

  /** Forget the cached token; the next `getToken` refreshes again. */
  invalidate(): void {
    this.state = undefined;
  }

  /** The one refresh promise shared by every concurrent caller. */
  private refreshOnce(): Promise<TokenState> {
    const running = this.inflight;
    if (running !== undefined) {
      return running;
    }
    const previous = this.state ?? this.lastKnown;
    this.state = undefined;
    const pending = this.refreshFn(previous).then(
      (next: TokenState): TokenState => {
        this.state = next;
        this.lastKnown = next;
        this.inflight = undefined;
        return next;
      },
      (error: unknown): never => {
        this.inflight = undefined;
        throw error;
      }
    );
    this.inflight = pending;
    return pending;
  }
}

/**
 * Wrap a fetch implementation so every request carries the current bearer
 * token and a `401` drops the cached token for the next call.
 */
export function createAuthorizedFetch(provider: TokenProvider, options: AuthorizedFetchOptions = {}): FetchLike {
  const header = options.header ?? "Authorization";
  const scheme = options.scheme ?? "Bearer";
  const invalidateOnUnauthorized = options.invalidateOnUnauthorized ?? true;
  const inner: FetchLike = options.fetch ?? ((input, init) => globalThis.fetch(input, init));

  return async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const token = await provider.getToken();
    const headers = new Headers(init?.headers);
    headers.set(header, sanitizeHeaderValue(`${scheme} ${token}`));
    const request: RequestInit = { ...init, headers };
    const response = await inner(input, request);
    if (response.status === 401 && invalidateOnUnauthorized) {
      provider.invalidate?.();
    }
    return response;
  };
}
