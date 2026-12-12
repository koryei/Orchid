/**
 * Single-flight OAuth token management for the Azure Consumption SDK.
 *
 * Concurrent callers that observe an expired token share one in-flight refresh
 * promise, so a burst of parallel requests performs exactly one refresh call.
 */

import { scrubHeaderValue } from "./security";

/** Supplies a bearer token, possibly refreshing it when it has expired. */
export type TokenProvider = () => string | Promise<string> | null | undefined;

/** Options accepted by the OAuth token helpers. */
export interface TokenRefreshOptions {
  /** Fetches a fresh bearer token (one network call per single-flight refresh). */
  refresh: () => Promise<string>;
  /** Milliseconds subtracted from the expiry to refresh early (default 60000). */
  expirySkewMs?: number;
  /** Clock injection used by tests (default `Date.now`). */
  now?: () => number;
}

/** Error raised when a refreshed OAuth token cannot be obtained. */
export class TokenRefreshError extends Error {
  readonly cause: unknown;

  constructor(message: string, cause: unknown) {
    super(message);
    this.name = "TokenRefreshError";
    this.cause = cause;
  }
}

/**
 * Single-flight cache around a token refresh callback.
 *
 * Concurrent callers that observe an expired token share one in-flight
 * refresh promise, so a burst of parallel requests performs exactly one
 * refresh call. A rejected refresh is not cached: the next caller retries.
 * Tokens are scrubbed of CRLF before they are ever stored or reused.
 */
export class OAuthTokenManager {
  private token: string | undefined;
  private expiresAt = 0;
  private pending: Promise<string> | undefined;
  private refreshCount = 0;
  private readonly refreshFn: () => Promise<string>;
  private readonly expirySkewMs: number;
  private readonly ttlMs: number;
  private readonly now: () => number;

  constructor(options: TokenRefreshOptions & { ttlMs?: number }) {
    this.refreshFn = options.refresh;
    this.expirySkewMs = options.expirySkewMs ?? 60_000;
    this.ttlMs = options.ttlMs ?? 600_000;
    this.now = options.now ?? Date.now;
  }

  /** Number of refresh calls actually performed (one per single-flight burst). */
  get refreshCalls(): number {
    return this.refreshCount;
  }

  /** Seed a token without calling the refresh callback. */
  seed(token: string, expiresInMs: number): void {
    this.token = scrubHeaderValue(token);
    this.expiresAt = this.now() + expiresInMs;
  }

  /** True when the cached token is missing or inside the expiry skew window. */
  get expired(): boolean {
    return this.token === undefined || this.expiresAt - this.expirySkewMs <= this.now();
  }

  /** Returns a valid token, sharing one refresh across concurrent callers. */
  async getToken(): Promise<string> {
    const cached = this.token;
    if (!this.expired && cached !== undefined) {
      return cached;
    }
    if (this.pending === undefined) {
      this.pending = this.refresh();
    }
    return this.pending;
  }

  private refresh(): Promise<string> {
    this.refreshCount += 1;
    return this.refreshFn().then(
      (token) => {
        const clean = scrubHeaderValue(token);
        if (clean.length === 0) {
          this.pending = undefined;
          throw new TokenRefreshError("OAuth token refresh returned an empty token", undefined);
        }
        this.token = clean;
        this.expiresAt = this.now() + this.ttlMs;
        this.pending = undefined;
        return clean;
      },
      (error: unknown) => {
        this.pending = undefined;
        throw new TokenRefreshError("OAuth token refresh failed", error);
      }
    );
  }
}

/** Adapt a sync or async token supplier into the async refresher OAuth needs. */
export function tokenRefresher(provider: TokenProvider): () => Promise<string> {
  return async () => {
    const token = await provider();
    if (token === undefined || token === null || token.length === 0) {
      throw new Error("Token provider returned an empty token");
    }
    return token;
  };
}
