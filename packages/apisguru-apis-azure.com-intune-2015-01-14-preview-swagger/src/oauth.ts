import type { TokenProvider } from "./client";

/** A freshly minted access token plus its lifetime. */
export interface TokenSet {
  readonly accessToken: string;
  /** Lifetime in milliseconds; defaults to the provider TTL. */
  readonly expiresInMs?: number;
}

/** Constructor options for {@link OAuthTokenProvider}. */
export interface OAuthTokenProviderOptions {
  /** Performs the actual OAuth refresh (network call to the identity provider). */
  refresh: () => Promise<TokenSet>;
  /** Clock, injectable for deterministic expiry tests. */
  now?: () => number;
  /** Refresh this many milliseconds before real expiry (default 5000). */
  skewMs?: number;
  /** Lifetime applied when the token set omits `expiresInMs` (default 60000). */
  defaultTtlMs?: number;
  /** Upper bound for one refresh round trip (default 10000). */
  refreshTimeoutMs?: number;
}

/**
 * Single-flight OAuth bearer-token provider.
 *
 * Concurrent callers share exactly one in-flight refresh: the refresh promise is
 * memoised until it settles, so a burst of requests can never stampede the
 * identity provider. A rejected refresh clears the slot so the next caller can
 * retry, and {@link invalidate} drops a token the service rejected.
 */
export class OAuthTokenProvider implements TokenProvider {
  private readonly refreshFn: () => Promise<TokenSet>;
  private readonly now: () => number;
  private readonly skewMs: number;
  private readonly defaultTtlMs: number;
  private readonly refreshTimeoutMs: number;
  private token: string | null = null;
  private expiresAt = 0;
  private inflight: Promise<string> | null = null;
  private refreshCount = 0;

  constructor(options: OAuthTokenProviderOptions) {
    this.refreshFn = options.refresh;
    this.now = options.now ?? Date.now;
    this.skewMs = options.skewMs ?? 5_000;
    this.defaultTtlMs = options.defaultTtlMs ?? 60_000;
    this.refreshTimeoutMs = options.refreshTimeoutMs ?? 10_000;
  }

  /** Number of refresh round trips actually performed (single-flight proof). */
  get refreshes(): number {
    return this.refreshCount;
  }

  /** True while a refresh is in flight. */
  get refreshing(): boolean {
    return this.inflight !== null;
  }

  /** Return a valid token, refreshing at most once for concurrent callers. */
  async getToken(): Promise<string> {
    const cached = this.token;
    if (cached !== null && this.now() < this.expiresAt - this.skewMs) {
      return cached;
    }
    const pending = this.inflight;
    if (pending !== null) {
      return pending;
    }
    const started = this.refreshOnce().finally(() => {
      this.inflight = null;
    });
    this.inflight = started;
    return started;
  }

  /** Drop `token` (or the cached token) after a 401 so the next call refreshes. */
  invalidate(token: string): void {
    if (this.token !== null && this.token === token) {
      this.token = null;
      this.expiresAt = 0;
    }
  }

  private async refreshOnce(): Promise<string> {
    this.refreshCount += 1;
    const result = await this.withTimeout(this.refreshFn());
    this.token = result.accessToken;
    this.expiresAt = this.now() + (result.expiresInMs ?? this.defaultTtlMs);
    return result.accessToken;
  }

  private withTimeout(refresh: Promise<TokenSet>): Promise<TokenSet> {
    if (this.refreshTimeoutMs <= 0) {
      return refresh;
    }
    return new Promise<TokenSet>((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error(`OAuth token refresh timed out after ${this.refreshTimeoutMs}ms`));
      }, this.refreshTimeoutMs);
      refresh.then(
        (value) => {
          clearTimeout(timer);
          resolve(value);
        },
        (error: unknown) => {
          clearTimeout(timer);
          reject(error instanceof Error ? error : new Error(String(error)));
        }
      );
    });
  }
}
