/**
 * Single-flight OAuth token holder.
 *
 * Concurrent callers that observe an expired token share ONE in-flight refresh
 * promise, so a burst of parallel requests can never fire a refresh storm or
 * hand out a half-rotated token. Failed refreshes clear the shared promise so a
 * later call can retry, and the previous token is discarded on failure so it can
 * never leak back to a caller.
 */

/** Anything the transport can ask for a bearer token. */
export interface TokenProvider {
  getToken(): Promise<string | undefined>;
}

/** Constructor options for {@link TokenSource}. */
export interface TokenSourceOptions {
  /** Static bearer token, used until {@link TokenSourceOptions.refresh} rotates it. */
  token?: string;
  /** Refresh callback returning a fresh bearer token. */
  refresh?: () => Promise<string>;
  /** Milliseconds a token stays valid (default 300000). */
  ttlMs?: number;
  /** Injectable clock for deterministic tests. */
  now?: () => number;
}

/** Concurrency-safe bearer token cache with a single-flight refresh mutex. */
export class TokenSource implements TokenProvider {
  private token: string | undefined;
  private expiresAt: number;
  private readonly refreshFn: (() => Promise<string>) | undefined;
  private readonly ttlMs: number;
  private readonly now: () => number;
  private inflight: Promise<string> | undefined;
  private refreshCount = 0;

  constructor(options: TokenSourceOptions = {}) {
    this.token = options.token;
    this.refreshFn = options.refresh;
    this.ttlMs = options.ttlMs ?? 300_000;
    this.now = options.now ?? (() => Date.now());
    this.expiresAt = this.token === undefined ? 0 : this.now() + this.ttlMs;
  }

  /** Number of refreshes actually performed (never more than one per rotation). */
  get refreshes(): number {
    return this.refreshCount;
  }

  /** Current cached token without triggering a refresh. */
  peek(): string | undefined {
    return this.token;
  }

  async getToken(): Promise<string | undefined> {
    if (this.token !== undefined && this.now() < this.expiresAt) {
      return this.token;
    }
    if (this.refreshFn === undefined) {
      return this.token;
    }
    if (this.inflight !== undefined) {
      return this.inflight;
    }
    const pending = this.refreshFn().then(
      (fresh) => {
        this.token = fresh;
        this.expiresAt = this.now() + this.ttlMs;
        this.refreshCount += 1;
        this.inflight = undefined;
        return fresh;
      },
      (error: unknown) => {
        this.token = undefined;
        this.expiresAt = 0;
        this.inflight = undefined;
        throw error;
      }
    );
    this.inflight = pending;
    return pending;
  }
}
