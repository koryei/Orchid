/**
 * OAuth bearer-token refresh helpers for the Remediations SDK.
 *
 * The Azure management API hands out short lived tokens, so a busy client can
 * see dozens of concurrent 401 responses at once. Refreshing per response would
 * stampede the identity endpoint; {@link SingleFlightTokenProvider} collapses
 * every concurrent caller onto one in-flight exchange and
 * {@link withTokenRefresh} replays a rejected request exactly once with the
 * refreshed token.
 */
import type { FetchLike } from "./client";

/** Supplies, and when needed refreshes, the OAuth bearer token. */
export interface TokenProvider {
  /** Resolve a usable bearer token, refreshing at most once across concurrent callers. */
  getToken(): Promise<string>;
  /** Drop the cached token after the API rejected it with `401`. */
  invalidate?(): void;
}

/** Performs the real token exchange (client credentials, refresh token, MSI, ...). */
export type TokenExchange = () => Promise<string>;

/**
 * Single-flight token cache: the first caller runs the exchange, every
 * concurrent caller awaits the same promise, and later callers reuse the
 * cached token until {@link invalidate} is called.
 */
export class SingleFlightTokenProvider implements TokenProvider {
  private readonly exchange: TokenExchange;
  private cached: string | undefined;
  private inFlight: Promise<string> | null = null;
  private refreshCount = 0;

  constructor(exchange: TokenExchange) {
    this.exchange = exchange;
  }

  /** Number of exchanges actually started (concurrent callers share one). */
  get refreshes(): number {
    return this.refreshCount;
  }

  getToken(): Promise<string> {
    if (this.cached !== undefined) {
      return Promise.resolve(this.cached);
    }
    if (this.inFlight !== null) {
      return this.inFlight;
    }
    this.refreshCount += 1;
    const pending = this.exchange().then(
      (token) => {
        this.cached = token;
        this.inFlight = null;
        return token;
      },
      (error: unknown) => {
        this.inFlight = null;
        throw error;
      }
    );
    this.inFlight = pending;
    return pending;
  }

  invalidate(): void {
    this.cached = undefined;
  }
}

/**
 * Wrap a fetch implementation so every request carries the current bearer
 * token and a single `401` is transparently retried with a refreshed one.
 *
 * @param inner    transport that actually performs the HTTP request.
 * @param provider token source, usually a {@link SingleFlightTokenProvider}.
 */
export function withTokenRefresh(inner: FetchLike, provider: TokenProvider): FetchLike {
  const authorized = (input: string | URL | Request, init: RequestInit | undefined, token: string): Promise<Response> => {
    const headers = new Headers(init?.headers);
    headers.set("Authorization", `Bearer ${token}`);
    return inner(input, { ...init, headers });
  };
  return async (input, init) => {
    const response = await authorized(input, init, await provider.getToken());
    if (response.status !== 401) {
      return response;
    }
    provider.invalidate?.();
    return authorized(input, init, await provider.getToken());
  };
}
