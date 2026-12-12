/**
 * Bearer token plumbing for the MGN SDK.
 *
 * AWS credentials expire, so long-running migrations must refresh them. A
 * single in-flight refresh is shared by every concurrent caller: a burst of
 * parallel requests refreshes the token exactly once instead of stampeding the
 * identity endpoint. A rejected refresh is never cached, so a poisoned promise
 * cannot brick the manager for the rest of the process.
 */
import { assertSafeHeader } from "./security";
import { redactSecrets } from "./hardening";
import type { Signer } from "./types";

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
  private generation = 0;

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

  /**
   * Drops the cached token, for example after a `401 Unauthorized` response.
   *
   * Bumping the generation also covers the race where a refresh is already in
   * flight: its result is discarded instead of resurrecting the token that was
   * just invalidated, and the next caller refreshes again.
   */
  invalidate(): void {
    this.generation += 1;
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
    const startedAt = this.generation;
    // The rejection handler clears `inFlight` before the error propagates, so
    // a failed refresh is retried by the next caller instead of being replayed.
    const pending = this.auth.refresh().then(
      (token: string) => {
        this.inFlight = null;
        if (this.generation === startedAt) {
          this.cached = token;
          this.stale = false;
        }
        return token;
      },
      (error: unknown) => {
        this.inFlight = null;
        throw new Error(redactSecrets(error instanceof Error ? error.message : String(error)));
      }
    );
    this.inFlight = pending;
    return pending;
  }
}

/**
 * Builds the `Authorization` header for a bearer token.
 *
 * The token is validated first: a token containing CR/LF would otherwise split
 * the header and inject arbitrary headers into the request.
 */
export function bearerHeader(token: string): Record<string, string> {
  const value = `Bearer ${token}`;
  assertSafeHeader("Authorization", value);
  return { Authorization: value };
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
