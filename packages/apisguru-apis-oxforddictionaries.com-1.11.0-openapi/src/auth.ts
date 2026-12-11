/**
 * Single-flight OAuth token refresh helper.
 *
 * When many concurrent requests discover that the bearer token expired they
 * must NOT each start their own refresh: the refresh endpoint rotates the
 * refresh token, so a race burns the token and every loser gets an error. This
 * helper collapses all concurrent callers onto one in-flight refresh promise
 * and only starts a new refresh once the previous one settled.
 */
import { sanitizeAccessToken } from "./security";

/** A bearer token with its expiry. */
export interface TokenSet {
  readonly accessToken: string;
  /** Epoch milliseconds at which the token stops being usable. */
  readonly expiresAt: number;
  readonly refreshToken?: string;
}

/** Options of {@link RefreshingAuth}. */
export interface RefreshingAuthOptions {
  /** Token known up front (optional). */
  initial?: TokenSet;
  /** Performs the refresh; receives the last known refresh token. */
  refresh: (refreshToken: string | undefined) => Promise<TokenSet>;
  /** Clock, defaults to `Date.now` (injectable for tests). */
  now?: () => number;
  /** Refresh this many milliseconds before the real expiry (default 30000). */
  skewMs?: number;
  /** Retries after a failed refresh (default 1). */
  maxRefreshRetries?: number;
  /** Delay between refresh retries in milliseconds (default 10). */
  retryDelayMs?: number;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Accept a refreshed token set only if the token is well formed. */
function validateTokenSet(value: TokenSet): TokenSet {
  if (typeof value.expiresAt !== "number" || !Number.isFinite(value.expiresAt)) {
    throw new Error("Malformed token expiry");
  }
  sanitizeAccessToken(value.accessToken);
  return value;
}

/** Concurrent, single-flight bearer token holder. */
export class RefreshingAuth {
  private current: TokenSet | undefined;
  private inflight: Promise<TokenSet> | undefined;
  private readonly refreshFn: (refreshToken: string | undefined) => Promise<TokenSet>;
  private readonly now: () => number;
  private readonly skewMs: number;
  private readonly maxRefreshRetries: number;
  private readonly retryDelayMs: number;

  /** Number of refreshes actually executed (one per settled refresh flight). */
  refreshCount = 0;

  constructor(options: RefreshingAuthOptions) {
    this.current = options.initial === undefined ? undefined : validateTokenSet(options.initial);
    this.refreshFn = options.refresh;
    this.now = options.now ?? Date.now;
    this.skewMs = options.skewMs ?? 30_000;
    this.maxRefreshRetries = options.maxRefreshRetries ?? 1;
    this.retryDelayMs = options.retryDelayMs ?? 10;
  }

  /** Currently held token set, if any. */
  get token(): TokenSet | undefined {
    return this.current;
  }

  /** Drop the current token so the next {@link getToken} refreshes. */
  invalidate(): void {
    this.current = undefined;
  }

  private isFresh(token: TokenSet | undefined): boolean {
    return token !== undefined && token.expiresAt - this.skewMs > this.now();
  }

  /** Resolve a usable bearer token, refreshing at most once concurrently. */
  async getToken(): Promise<string> {
    if (this.isFresh(this.current)) {
      return (this.current as TokenSet).accessToken;
    }
    const pending = this.inflight;
    if (pending !== undefined) {
      return (await pending).accessToken;
    }
    const flight = this.refreshWithRetry();
    this.inflight = flight;
    try {
      return (await flight).accessToken;
    } finally {
      if (this.inflight === flight) {
        this.inflight = undefined;
      }
    }
  }

  private async refreshWithRetry(): Promise<TokenSet> {
    let lastError: unknown;
    for (let attempt = 0; attempt <= this.maxRefreshRetries; attempt += 1) {
      if (attempt > 0) {
        await sleep(this.retryDelayMs * attempt);
      }
      try {
        const refreshed = validateTokenSet(await this.refreshFn(this.current?.refreshToken));
        this.refreshCount += 1;
        this.current = refreshed;
        return refreshed;
      } catch (error) {
        lastError = error;
      }
    }
    throw lastError instanceof Error ? lastError : new Error(String(lastError));
  }
}

/** Build a token provider suitable for `ClientOptions.accessToken`. */
export function tokenProvider(auth: RefreshingAuth): () => Promise<string> {
  return () => auth.getToken();
}
