/**
 * Single-flight OAuth token source for the Azure IoT Hub SDK.
 *
 * Azure AD issues short-lived bearer tokens. When many SDK calls run in
 * parallel and the cached token expires, a naive implementation mints one
 * token per caller, which trips the identity provider's throttling and can
 * hand out tokens that are already superseded. This source guarantees at most
 * one refresh is in flight: every concurrent caller awaits the same promise.
 */

export interface TokenSource {
  /** Resolves a bearer token, refreshing at most once for concurrent callers. */
  getToken(): Promise<string>;
  /**
   * Drops the cached token. When `expected` is given the cache is only cleared
   * if it still holds that exact token, so a stale 401 cannot discard a token
   * that another request just refreshed.
   */
  invalidate(expected?: string): void;
}

export interface SingleFlightTokenOptions {
  /** Lifetime of a minted token in milliseconds. Zero or less means no expiry. */
  ttlMs?: number;
  /** Injected clock so expiry behaviour is deterministic in tests. */
  now?: () => number;
  /** Called once per failed refresh, after the shared promise has settled. */
  onRefreshError?: (error: unknown) => void;
}

export class SingleFlightTokenSource implements TokenSource {
  private readonly refresh: () => Promise<string>;
  private readonly ttlMs: number;
  private readonly now: () => number;
  private readonly onRefreshError: ((error: unknown) => void) | undefined;

  private cached: string | null = null;
  private expiresAt = 0;
  private inflight: Promise<string> | null = null;
  private refreshes = 0;
  private shared = 0;
  private failures = 0;

  constructor(refresh: () => Promise<string>, options: SingleFlightTokenOptions = {}) {
    this.refresh = refresh;
    this.ttlMs = options.ttlMs ?? 0;
    this.now = options.now ?? Date.now;
    this.onRefreshError = options.onRefreshError;
  }

  /** How many times the upstream refresh function was actually invoked. */
  get refreshCount(): number {
    return this.refreshes;
  }

  /** How many callers joined an in-flight refresh instead of starting one. */
  get sharedCount(): number {
    return this.shared;
  }

  /** How many refreshes rejected. */
  get failureCount(): number {
    return this.failures;
  }

  /** True while a refresh is awaiting the identity provider. */
  get refreshing(): boolean {
    return this.inflight !== null;
  }

  private fresh(): boolean {
    if (this.cached === null) return false;
    return this.ttlMs <= 0 || this.now() < this.expiresAt;
  }

  invalidate(expected?: string): void {
    if (expected !== undefined && this.cached !== null && this.cached !== expected) {
      return;
    }
    this.cached = null;
    this.expiresAt = 0;
  }

  getToken(): Promise<string> {
    if (this.fresh() && this.cached !== null) {
      return Promise.resolve(this.cached);
    }
    if (this.inflight !== null) {
      this.shared++;
      return this.inflight;
    }
    const pending = (async (): Promise<string> => {
      this.refreshes++;
      try {
        const token = await this.refresh();
        this.cached = token;
        this.expiresAt = this.ttlMs > 0 ? this.now() + this.ttlMs : Number.POSITIVE_INFINITY;
        return token;
      } catch (error) {
        this.failures++;
        this.cached = null;
        this.expiresAt = 0;
        this.onRefreshError?.(error);
        throw error;
      } finally {
        this.inflight = null;
      }
    })();
    this.inflight = pending;
    return pending;
  }
}
