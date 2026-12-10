/**
 * Single-flight bearer-token refresh for Global Accelerator clients that are
 * fronted by an OAuth-style token endpoint.
 *
 * A burst of concurrent requests that find the cached token expired shares one
 * refresh promise, so exactly one token exchange happens per expiry window.
 */
import { assertSafeHeader, redactSecrets } from "./security";

/** A bearer token together with its absolute expiry time (epoch milliseconds). */
export interface AccessToken {
  readonly value: string;
  readonly expiresAt: number;
}

/** Fetches a fresh access token, e.g. from an OAuth client-credentials endpoint. */
export interface AccessTokenProvider {
  fetchToken(): Promise<AccessToken>;
}

/** Minimal token interface consumed by {@link createAuthenticatedFetch}. */
export interface AuthTokenSource {
  getToken(): Promise<string>;
  invalidate(token: string): void;
}

/** Options for {@link SingleFlightTokenSource}. */
export interface SingleFlightTokenSourceOptions {
  /** Clock used for expiry checks; defaults to `Date.now`. */
  now?: () => number;
  /** Refresh this many milliseconds before the token really expires. */
  expirySkewMs?: number;
}

/**
 * Caches one access token and collapses concurrent refreshes into a single
 * in-flight exchange.
 */
export class SingleFlightTokenSource implements AuthTokenSource {
  private readonly provider: AccessTokenProvider;
  private readonly now: () => number;
  private readonly expirySkewMs: number;
  private current: AccessToken | null = null;
  private inflight: Promise<AccessToken> | null = null;
  private refreshes = 0;

  constructor(provider: AccessTokenProvider, options: SingleFlightTokenSourceOptions = {}) {
    this.provider = provider;
    this.now = options.now ?? (() => Date.now());
    this.expirySkewMs = options.expirySkewMs ?? 30_000;
  }

  /** Number of completed token exchanges; concurrent callers share one. */
  get refreshCount(): number {
    return this.refreshes;
  }

  /** Resolves a valid bearer token, refreshing at most once concurrently. */
  async getToken(): Promise<string> {
    const token = await this.acquire();
    return token.value;
  }

  /** Drops `token` from the cache so the next caller refreshes. */
  invalidate(token: string): void {
    if (this.current !== null && this.current.value === token) {
      this.current = null;
    }
  }

  private acquire(): Promise<AccessToken> {
    const cached = this.current;
    if (cached !== null && cached.expiresAt - this.expirySkewMs > this.now()) {
      return Promise.resolve(cached);
    }
    if (this.inflight !== null) {
      return this.inflight;
    }
    const pending = this.provider.fetchToken().then((token) => {
      this.current = token;
      this.refreshes += 1;
      return token;
    });
    this.inflight = pending;
    pending.then(
      () => {
        this.inflight = null;
      },
      () => {
        this.inflight = null;
      }
    );
    return pending;
  }
}

function bearerHeader(token: string): string {
  assertSafeHeader("Authorization", token);
  return `Bearer ${token}`;
}

/**
 * Wraps a fetch implementation so every request carries
 * `Authorization: Bearer <token>`.
 *
 * A 401 response invalidates the used token and retries the request once with a
 * freshly refreshed token, which keeps concurrent callers on a single exchange.
 * Tokens never appear in thrown error messages: transport failures are
 * re-thrown with the credential redacted.
 */
export function createAuthenticatedFetch(
  source: AuthTokenSource,
  baseFetch: typeof globalThis.fetch = globalThis.fetch
): typeof globalThis.fetch {
  const authenticated = async (
    input: string | URL | Request,
    init?: RequestInit
  ): Promise<Response> => {
    const token = await source.getToken();
    const headers = new Headers(init?.headers);
    headers.set("Authorization", bearerHeader(token));
    let response: Response;
    try {
      response = await baseFetch(input, { ...init, headers });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(`Authenticated request failed: ${redactSecrets(message)}`);
    }
    if (response.status !== 401) {
      return response;
    }
    source.invalidate(token);
    const refreshed = await source.getToken();
    const retryHeaders = new Headers(init?.headers);
    retryHeaders.set("Authorization", bearerHeader(refreshed));
    try {
      return await baseFetch(input, { ...init, headers: retryHeaders });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(`Authenticated request failed: ${redactSecrets(message)}`);
    }
  };
  return authenticated as typeof globalThis.fetch;
}
