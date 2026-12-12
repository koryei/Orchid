/**
 * Concurrent-safe OAuth refresh for the Azure AD bearer flow.
 *
 * Two hostile scenarios are covered:
 *
 * 1. Refresh stampede / race: N concurrent callers that observe an expired
 *    token must trigger exactly one refresh. Every caller awaits the same
 *    in-flight promise; a settled promise is dropped so the next expiry starts
 *    a fresh refresh.
 * 2. Token replay after rotation: a caller that started a request with token A
 *    while a refresh replaced it with token B must retry once with B instead of
 *    re-sending the stale (possibly revoked) A.
 */
import { redactSecrets } from "./security";

/** Supplies a fresh access token. */
export type TokenRefresher = () => Promise<string>;

/** Options for {@link TokenManager}. */
export interface TokenManagerOptions {
  /** Initial access token, if one is already known. */
  accessToken?: string;
  /** Epoch milliseconds at which the initial token expires. */
  expiresAt?: number;
  /** A clock injectable for tests (default `Date.now`). */
  now?: () => number;
  /** Refresh this many milliseconds before the real expiry (default 30000). */
  skewMs?: number;
}

/** Serialised token holder. */
export class TokenManager {
  private token: string | undefined;
  private expiresAt: number;
  private readonly now: () => number;
  private readonly skewMs: number;
  private pending: Promise<string> | null = null;
  private refreshCount = 0;

  constructor(options: TokenManagerOptions = {}) {
    this.token = options.accessToken;
    this.expiresAt = options.expiresAt ?? 0;
    this.now = options.now ?? Date.now;
    this.skewMs = options.skewMs ?? 30_000;
  }

  /** Number of refreshes actually performed (races collapse into one). */
  get refreshes(): number {
    return this.refreshCount;
  }

  /** Current token, if any. */
  get current(): string | undefined {
    return this.token;
  }

  /** True when the token is missing or inside the expiry skew. */
  isExpired(): boolean {
    return this.token === undefined || this.expiresAt - this.skewMs <= this.now();
  }

  /**
   * Return a valid token, refreshing at most once across concurrent callers.
   *
   * A failing refresh clears the in-flight promise so a later caller can retry
   * instead of awaiting a permanently rejected promise.
   */
  async getToken(refresh: TokenRefresher, ttlMs = 3_600_000): Promise<string> {
    if (!this.isExpired() && this.token !== undefined) {
      return this.token;
    }
    if (this.pending === null) {
      this.pending = (async () => {
        const next = await refresh();
        this.token = next;
        this.expiresAt = this.now() + ttlMs;
        this.refreshCount += 1;
        return next;
      })();
      this.pending = this.pending.finally(() => {
        this.pending = null;
      });
    }
    return this.pending;
  }

  /**
   * Run `fn` with the current token and retry once with a refreshed token when
   * `fn` rejects with a 401. The stale token is never replayed after rotation.
   */
  async withToken<T>(
    fn: (token: string) => Promise<T>,
    refresh: TokenRefresher,
    isUnauthorized: (error: unknown) => boolean = defaultUnauthorized,
    ttlMs = 3_600_000
  ): Promise<T> {
    const used = await this.getToken(refresh, ttlMs);
    try {
      return await fn(used);
    } catch (error) {
      if (!isUnauthorized(error)) {
        throw error;
      }
      const rotated = this.token !== used ? this.token : undefined;
      const next = rotated ?? (await this.forceRefresh(refresh, ttlMs));
      if (next === used) {
        throw new Error(redactSecrets("Token refresh did not rotate the access token"));
      }
      return fn(next);
    }
  }

  /** Refresh unconditionally, still collapsing concurrent callers. */
  async forceRefresh(refresh: TokenRefresher, ttlMs = 3_600_000): Promise<string> {
    this.expiresAt = 0;
    return this.getToken(refresh, ttlMs);
  }
}

function defaultUnauthorized(error: unknown): boolean {
  if (error !== null && typeof error === "object" && "status" in error) {
    return (error as { status?: unknown }).status === 401;
  }
  return false;
}

/** Create a {@link TokenManager}. */
export function createTokenManager(options: TokenManagerOptions = {}): TokenManager {
  return new TokenManager(options);
}
