/**
 * Single-flight OAuth style bearer token management.
 *
 * Concurrent callers that need a token share exactly one in-flight refresh, so
 * a burst of 401 responses can never stampede the token endpoint.
 */
import { assertSafeToken, redactSecrets } from "./security";

/** A freshly minted access token and its optional lifetime. */
export interface TokenSet {
  accessToken: string;
  expiresInSeconds?: number;
}

/** Source of new access tokens (the token endpoint). */
export interface TokenProvider {
  fetchToken(): Promise<TokenSet>;
}

/** Options for {@link TokenManager}. */
export interface TokenManagerOptions {
  clock?: () => number;
  expirySkewMs?: number;
}

const DEFAULT_SKEW_MS = 30_000;

/** Caches a bearer token and coalesces concurrent refreshes into one request. */
export class TokenManager {
  private readonly provider: TokenProvider;
  private readonly clock: () => number;
  private readonly expirySkewMs: number;
  private token: string | null = null;
  private expiresAt = 0;
  private inflight: Promise<string> | null = null;
  private tokenFetches = 0;

  constructor(provider: TokenProvider, options: TokenManagerOptions = {}) {
    this.provider = provider;
    this.clock = options.clock ?? Date.now;
    this.expirySkewMs = options.expirySkewMs ?? DEFAULT_SKEW_MS;
  }

  /** Number of times the token endpoint was actually called. */
  get fetchCount(): number {
    return this.tokenFetches;
  }

  /** Returns a valid token, refreshing only when the cached one is unusable. */
  async getToken(): Promise<string> {
    if (this.token !== null && this.clock() < this.expiresAt) {
      return this.token;
    }
    return this.refresh();
  }

  /** Starts (or joins) the single in-flight refresh. */
  refresh(): Promise<string> {
    if (this.inflight === null) {
      const pending = this.load();
      this.inflight = pending;
      const settle = (): void => {
        if (this.inflight === pending) {
          this.inflight = null;
        }
      };
      pending.then(settle, settle);
    }
    return this.inflight;
  }

  /**
   * Discards `token` (e.g. after a 401) so the next call refreshes.
   *
   * A stale value is ignored, so an attacker replaying an old token cannot
   * force a refresh storm.
   */
  invalidate(token: string): void {
    if (this.token !== null && this.token === token) {
      this.token = null;
      this.expiresAt = 0;
    }
  }

  /** Redacted view of the cached token, safe to log. */
  describe(): string {
    return this.token === null ? "no token" : redactSecrets(`Bearer ${this.token}`);
  }

  private async load(): Promise<string> {
    this.tokenFetches += 1;
    const set = await this.provider.fetchToken();
    assertSafeToken(set.accessToken);
    this.token = set.accessToken;
    this.expiresAt =
      set.expiresInSeconds === undefined
        ? Number.POSITIVE_INFINITY
        : this.clock() + set.expiresInSeconds * 1000 - this.expirySkewMs;
    return set.accessToken;
  }
}
