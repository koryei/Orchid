import type { FetchLike } from "./client";
import { MAX_SEGMENT_LENGTH, assertSafeHeader, redactSecret } from "./security";

/** Context handed to a token provider for every token request. */
export interface TokenRequest {
  readonly forceRefresh: boolean;
}

/** Supplies bearer tokens, typically from an OAuth 2.0 token endpoint. */
export type TokenProvider = (request: TokenRequest) => Promise<string>;

/** Options for {@link SingleFlightTokenSource}. */
export interface TokenSourceOptions {
  readonly initialToken?: string;
}

/**
 * Caches a bearer token and collapses every concurrent request for a new token
 * into exactly one in-flight provider call (single-flight).
 *
 * Without this, N concurrent 401 responses would trigger N token refreshes and
 * an OAuth refresh mutex race: the last writer wins and earlier callers carry
 * already-revoked tokens.
 */
export class SingleFlightTokenSource {
  private readonly provider: TokenProvider;
  private token: string | undefined;
  private inFlight: Promise<string> | null = null;
  private calls = 0;

  constructor(provider: TokenProvider, options: TokenSourceOptions = {}) {
    this.provider = provider;
    this.token = options.initialToken;
  }

  /** Number of provider invocations performed so far. */
  get providerCalls(): number {
    return this.calls;
  }

  /** Cached token without triggering a provider call. */
  peek(): string | undefined {
    return this.token;
  }

  /** Return the cached token, loading it once when absent. */
  async get(): Promise<string> {
    if (this.token !== undefined) {
      return this.token;
    }
    return this.load(false);
  }

  /** Force a refresh, sharing any refresh already in flight. */
  async refresh(): Promise<string> {
    return this.load(true);
  }

  /**
   * Refresh only when `usedToken` is still the cached token.
   *
   * When another caller already rotated the token, the fresh cached value is
   * returned instead of starting a second refresh.
   */
  async refreshIfCurrent(usedToken: string | undefined): Promise<string> {
    if (usedToken !== undefined && this.token !== undefined && this.token !== usedToken) {
      return this.token;
    }
    return this.refresh();
  }

  private load(forceRefresh: boolean): Promise<string> {
    if (this.inFlight) {
      return this.inFlight;
    }
    this.calls += 1;
    const pending = this.provider({ forceRefresh })
      .then((token) => {
        if (typeof token !== "string" || token.length === 0) {
          throw new Error("Token provider returned an empty credential");
        }
        this.token = token;
        return token;
      })
      .catch((error: unknown) => {
        const message = error instanceof Error ? error.message : "Token provider failed";
        throw new Error(redactSecret(message, this.token));
      })
      .finally(() => {
        this.inFlight = null;
      });
    this.inFlight = pending;
    return pending;
  }
}

/** Options for {@link createAuthFetch}. */
export interface AuthFetchOptions {
  /** Header carrying the credential (default `Authorization`). */
  readonly headerName?: string;
  /** Scheme prefix (default `Bearer`, pass an empty string for raw tokens). */
  readonly scheme?: string;
}

function withCredential(
  init: RequestInit | undefined,
  headerName: string,
  value: string
): RequestInit {
  assertSafeHeader(headerName, value);
  const headers = new Headers(init?.headers);
  headers.set(headerName, value);
  return { ...init, headers };
}

/**
 * Wrap a fetch implementation with automatic bearer auth plus a single-flight
 * OAuth refresh on `401 Unauthorized`.
 *
 * The wrapped fetch retries the request exactly once after a successful
 * refresh; a second 401 is returned to the caller untouched, so a revoked
 * credential can never cause an infinite refresh loop.
 */
export function createAuthFetch(
  base: FetchLike,
  tokens: SingleFlightTokenSource,
  options: AuthFetchOptions = {}
): FetchLike {
  const headerName = options.headerName ?? "Authorization";
  if (headerName.length > MAX_SEGMENT_LENGTH) {
    throw new Error("Invalid auth header name");
  }
  const scheme = options.scheme ?? "Bearer";
  const credential = (token: string): string => (scheme.length > 0 ? `${scheme} ${token}` : token);

  return async (input, init) => {
    const token = await tokens.get();
    const response = await base(input, withCredential(init, headerName, credential(token)));
    if (response.status !== 401) {
      return response;
    }
    const refreshed = await tokens.refreshIfCurrent(token);
    return base(input, withCredential(init, headerName, credential(refreshed)));
  };
}
