/**
 * Single-flight OAuth token refresher for the IoE² API: concurrent callers
 * share one in-flight refresh so a burst of expired requests can never race
 * several exchanges (and invalidate each other's rotated refresh token).
 */
import type { AuthTokens } from "./types";

/** Options accepted by {@link TokenRefresher}. */
export interface TokenRefresherOptions {
  /** Performs the actual `POST /auth/refresh` exchange. */
  readonly refresh: () => Promise<AuthTokens>;
  /** Called with every newly issued token pair. */
  readonly onTokens?: (tokens: AuthTokens) => void;
  /** Clock used for expiry checks (default `Date.now`). */
  readonly now?: () => number;
  /** Refresh this many milliseconds before the access token expires (default 30000). */
  readonly skewMs?: number;
}

/** Single-flight OAuth token refresher. */
export class TokenRefresher {
  private readonly refreshTokens: () => Promise<AuthTokens>;
  private readonly onTokens: ((tokens: AuthTokens) => void) | undefined;
  private readonly now: () => number;
  private readonly skewMs: number;
  private current: AuthTokens | null = null;
  private pending: Promise<AuthTokens> | null = null;
  private refreshes = 0;

  constructor(options: TokenRefresherOptions) {
    this.refreshTokens = options.refresh;
    this.onTokens = options.onTokens;
    this.now = options.now ?? Date.now;
    this.skewMs = options.skewMs ?? 30_000;
  }

  /** Last token pair received, if any. */
  get tokens(): AuthTokens | null {
    return this.current;
  }

  /** Access token of the last token pair, if any. */
  get accessToken(): string | undefined {
    return this.current?.accessToken;
  }

  /** Number of refresh exchanges actually started. */
  get refreshCount(): number {
    return this.refreshes;
  }

  /** True when no token is cached or the access token is inside the expiry skew. */
  isExpired(): boolean {
    const current = this.current;
    if (current === null) {
      return true;
    }
    const expires = Date.parse(current.accessTokenExpires);
    return Number.isNaN(expires) ? false : expires - this.skewMs <= this.now();
  }

  /** Drop the cached pair so the next {@link get} refreshes. */
  invalidate(): void {
    this.current = null;
  }

  /**
   * Resolve a usable token pair, refreshing when expired (or when `force`).
   * Concurrent calls share a single refresh exchange.
   */
  async get(force: boolean = false): Promise<AuthTokens> {
    const current = this.current;
    if (!force && current !== null && !this.isExpired()) {
      return current;
    }
    const pending = this.pending;
    if (pending !== null) {
      return pending;
    }
    const task = this.runRefresh();
    this.pending = task;
    try {
      return await task;
    } finally {
      if (this.pending === task) {
        this.pending = null;
      }
    }
  }

  private async runRefresh(): Promise<AuthTokens> {
    this.refreshes += 1;
    const tokens = await this.refreshTokens();
    this.current = tokens;
    this.onTokens?.(tokens);
    return tokens;
  }
}
