/**
 * Single-flight bearer-token management for the SDK.
 *
 * Concurrent requests never trigger more than one token refresh: every caller
 * awaiting a refresh shares the same promise. A token the service rejects is
 * discarded only when it is still the cached one, so a late 401 from an old
 * request cannot throw away a freshly refreshed token.
 */

/** Supplies bearer tokens, refreshing them on demand. */
export interface TokenProvider {
  /** Returns a valid access token, refreshing it when needed. */
  getToken(): Promise<string>;
  /** Called when a token has been rejected so the provider can discard it. */
  invalidate?(token: string): void;
}

/** Options for {@link AuthFetch}. */
export interface AuthFetchOptions {
  /** Underlying fetch implementation; defaults to the global one. */
  fetch?: typeof globalThis.fetch;
  /** Header carrying the token; defaults to `Authorization`. */
  header?: string;
  /** Scheme prefixing the token; defaults to `Bearer`. */
  scheme?: string;
}

/**
 * Fetch wrapper that injects a bearer token, collapses concurrent refreshes
 * into one in-flight promise, and replays a request once after a 401.
 *
 * Replay is only attempted for requests without a body or with a string body,
 * because a stream body cannot be sent twice.
 */
export class AuthFetch {
  private readonly provider: TokenProvider;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly header: string;
  private readonly scheme: string;
  private pending: Promise<string> | null = null;
  private value: string | null = null;

  constructor(provider: TokenProvider, options: AuthFetchOptions = {}) {
    this.provider = provider;
    this.fetchImpl = options.fetch ?? globalThis.fetch;
    this.header = options.header ?? "Authorization";
    this.scheme = options.scheme ?? "Bearer";
  }

  /** The token currently cached, if any. */
  get cachedToken(): string | null {
    return this.value;
  }

  /** Returns the cached token, refreshing it at most once concurrently. */
  token(): Promise<string> {
    if (this.pending === null) {
      this.pending = this.provider.getToken().then(
        (token) => {
          this.value = token;
          return token;
        },
        (error: unknown) => {
          this.pending = null;
          throw error;
        }
      );
    }
    return this.pending;
  }

  /** Drops `token` when it is still the cached token, then notifies the provider. */
  invalidate(token: string): void {
    if (this.value !== token) {
      return;
    }
    this.value = null;
    this.pending = null;
    this.provider.invalidate?.(token);
  }

  /** Fetch implementation with token injection and single-flight 401 replay. */
  readonly fetch: typeof globalThis.fetch = (async (
    input: string | URL | Request,
    init?: RequestInit
  ): Promise<Response> => {
    const token = await this.token();
    const response = await this.fetchImpl(input, this.withAuth(init, token));
    if (response.status !== 401) {
      return response;
    }
    this.invalidate(token);
    const body = init?.body;
    if (body !== undefined && body !== null && typeof body !== "string") {
      return response;
    }
    const refreshed = await this.token();
    return this.fetchImpl(input, this.withAuth(init, refreshed));
  }) as unknown as typeof globalThis.fetch;

  private withAuth(init: RequestInit | undefined, token: string): RequestInit {
    const headers = new Headers(init?.headers);
    headers.set(this.header, `${this.scheme} ${token}`);
    return { ...init, headers };
  }
}
