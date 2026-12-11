/**
 * Zero-dependency OAuth2 bearer-token handling for the Resource Management SDK.
 *
 * Azure AAD access tokens expire while many requests are in flight, so the
 * token source de-duplicates concurrent refreshes into a single network call
 * (single flight) and every waiter receives the same freshly minted token.
 */
import type { FetchLike } from "./client";

/** Options accepted by {@link SingleFlightTokenSource}. */
export interface TokenSourceOptions {
  /** Obtains a brand new access token from the authorization server. */
  readonly refresh: () => Promise<string>;
  /** A previously issued token that is still considered valid. */
  readonly initialToken?: string;
}

const MAX_TOKEN_LENGTH = 8192;

/** Reject tokens that could smuggle header content or blow up a header value. */
function assertUsableToken(value: string): string {
  if (value.length === 0 || value.length > MAX_TOKEN_LENGTH) {
    throw new Error("Invalid access token");
  }
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid access token");
  }
  return value;
}

/** Remove every occurrence of `secret` from `message`. */
function redact(message: string, secret: string | undefined): string {
  if (secret === undefined || secret.length === 0) {
    return message;
  }
  return message.split(secret).join("[redacted]");
}

/** Caches one access token and collapses concurrent refreshes into one call. */
export class SingleFlightTokenSource {
  private readonly refreshFn: () => Promise<string>;
  private token: string | undefined;
  private inFlight: Promise<string> | null = null;
  private refreshCount = 0;

  constructor(options: TokenSourceOptions) {
    this.refreshFn = options.refresh;
    this.token = options.initialToken;
  }

  /** Number of times the authorization server was actually contacted. */
  get refreshes(): number {
    return this.refreshCount;
  }

  /** The token currently cached, if any. */
  current(): string | undefined {
    return this.token;
  }

  /**
   * Drop a token so the next {@link getToken} refreshes it.
   *
   * When a stale token is supplied it is only dropped if it is still the
   * cached one, so a concurrent request that already refreshed cannot be
   * invalidated by a slower request holding the old value.
   */
  invalidate(stale?: string): void {
    if (stale === undefined || this.token === stale) {
      this.token = undefined;
    }
  }

  /** Resolve a valid token, sharing one pending refresh between all callers. */
  getToken(): Promise<string> {
    const cached = this.token;
    if (cached !== undefined) {
      return Promise.resolve(cached);
    }
    const pending = this.inFlight;
    if (pending !== null) {
      return pending;
    }
    this.refreshCount += 1;
    const started = this.refreshFn().then(
      (value: string) => {
        this.inFlight = null;
        const usable = assertUsableToken(value);
        this.token = usable;
        return usable;
      },
      (error: unknown) => {
        this.inFlight = null;
        const raw = error instanceof Error ? error.message : "Authorization refresh failed";
        throw new Error(redact(raw, this.token));
      }
    );
    this.inFlight = started;
    return started;
  }
}

/** Options accepted by {@link createOAuthFetch}. */
export interface OAuthFetchOptions {
  /** Shared token source used for every request. */
  readonly tokenSource: SingleFlightTokenSource;
  /** Underlying fetch implementation (defaults to `globalThis.fetch`). */
  readonly fetch?: FetchLike;
  /** How many times one request may refresh and replay after a 401 (default 1). */
  readonly maxRefreshAttempts?: number;
}

/** Fetch implementation that attaches a bearer token and replays 401 responses. */
export interface OAuthFetch extends FetchLike {
  /** The token source backing this fetch implementation. */
  readonly tokenSource: SingleFlightTokenSource;
}

/**
 * Wrap a fetch implementation with bearer-token injection and single-flight
 * refresh on `401 Unauthorized`.
 */
export function createOAuthFetch(options: OAuthFetchOptions): OAuthFetch {
  const innerFetch: FetchLike = options.fetch ?? globalThis.fetch;
  const maxRefreshAttempts = options.maxRefreshAttempts ?? 1;

  const run: FetchLike = async (input, init) => {
    let refreshed = 0;
    for (;;) {
      const token = await options.tokenSource.getToken();
      assertUsableToken(token);
      const headers = new Headers(init?.headers);
      headers.set("Authorization", `Bearer ${token}`);
      const response = await innerFetch(input, { ...init, headers });
      if (response.status !== 401 || refreshed >= maxRefreshAttempts) {
        return response;
      }
      refreshed += 1;
      options.tokenSource.invalidate(token);
    }
  };

  return Object.assign(run, { tokenSource: options.tokenSource });
}
