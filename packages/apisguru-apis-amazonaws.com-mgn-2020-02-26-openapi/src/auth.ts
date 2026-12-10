/**
 * Bearer token plumbing for the MGN SDK.
 *
 * AWS credentials expire, so long-running migrations must refresh them. A
 * single in-flight refresh is shared by every concurrent caller: a burst of
 * parallel requests refreshes the token exactly once instead of stampeding the
 * identity endpoint.
 */
import type { Signer } from "./client";

/** Supplies the cached token and obtains fresh ones. */
export interface TokenAuth {
  /** Returns the cached token, or `undefined` when it must be refreshed. */
  token: () => string | undefined;
  /** Obtains a fresh token. May be called concurrently; callers share one call. */
  refresh: () => Promise<string>;
}

/** Anything that can hand out a bearer token and drop a stale one. */
export interface TokenProvider {
  getToken: () => Promise<string>;
  invalidate: () => void;
}

/**
 * Single-flight bearer token cache.
 *
 * `getToken` returns the cached token while it is valid, and otherwise joins
 * (or starts) exactly one refresh. A rejected refresh is never cached, so the
 * next caller retries instead of inheriting a poisoned promise.
 */
export class TokenManager implements TokenProvider {
  private readonly auth: TokenAuth;
  private cached: string | undefined;
  private stale: boolean;
  private inFlight: Promise<string> | null = null;

  constructor(auth: TokenAuth) {
    this.auth = auth;
    const initial = auth.token();
    this.cached = initial;
    this.stale = initial === undefined || initial === "";
  }

  /** Returns a usable token, refreshing at most once across concurrent callers. */
  async getToken(): Promise<string> {
    if (!this.stale && this.cached !== undefined) {
      return this.cached;
    }
    return this.refreshShared();
  }

  /** Drops the cached token, for example after a `401 Unauthorized` response. */
  invalidate(): void {
    this.cached = undefined;
    this.stale = true;
  }

  /** Number of refreshes currently in flight (0 or 1). */
  get pendingRefreshes(): number {
    return this.inFlight === null ? 0 : 1;
  }

  private refreshShared(): Promise<string> {
    const existing = this.inFlight;
    if (existing !== null) {
      return existing;
    }
    const pending = this.auth.refresh().then(
      (token: string) => {
        this.cached = token;
        this.stale = false;
        if (this.inFlight === pending) {
          this.inFlight = null;
        }
        return token;
      },
      (error: unknown) => {
        if (this.inFlight === pending) {
          this.inFlight = null;
        }
        throw error;
      }
    );
    this.inFlight = pending;
    return pending;
  }
}

/** Builds the `Authorization` header for a bearer token. */
export function bearerHeader(token: string): Record<string, string> {
  return { Authorization: `Bearer ${token}` };
}

/**
 * Adapts a {@link TokenManager} to the SDK's {@link Signer} hook so every
 * request carries a single-flight refreshed bearer token.
 */
export function bearerSigner(manager: TokenManager): Signer {
  return async (): Promise<Record<string, string>> => bearerHeader(await manager.getToken());
}

/** Creates a {@link TokenManager} for the given auth source. */
export function createTokenManager(auth: TokenAuth): TokenManager {
  return new TokenManager(auth);
}
