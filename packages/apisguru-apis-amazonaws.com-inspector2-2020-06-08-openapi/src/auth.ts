/**
 * Single-flight credential refresh.
 *
 * AWS request signing material expires, and a client under load will have many
 * requests in flight when it does. If each one refreshed independently the
 * service would see a stampede of refreshes, and a rotated refresh token would
 * invalidate every request but the first. {@link SingleFlightTokenSource}
 * collapses all concurrent callers onto exactly one refresh promise: the first
 * caller performs the refresh, everybody else awaits the same promise, and the
 * settled result is shared by all of them.
 */

/** Supplies the current credential, refreshing it when it has expired. */
export interface TokenSource {
  /** Returns a valid credential, refreshing at most once for concurrent callers. */
  getToken(): Promise<string>;
  /** Drops the cached credential so the next caller refreshes. */
  invalidate(): void;
}

/** Shape of the credential returned by a refresh function. */
export interface RefreshedToken {
  token: string;
  /** Lifetime in milliseconds; omitted means the token never expires. */
  expiresInMs?: number;
}

/** How many times a serialized refresh chain is retried after a failure. */
const MAX_REFRESH_ATTEMPTS = 3;

/**
 * Default used when a refresh function rejects: the next caller retries
 * instead of being handed a permanently poisoned cache.
 */
export class SingleFlightTokenSource implements TokenSource {
  private readonly refresh: (attempt: number) => Promise<RefreshedToken>;
  private readonly now: () => number;
  private pending: Promise<string> | null = null;
  private token: string | null = null;
  private expiresAt = Number.POSITIVE_INFINITY;
  private attempt = 0;

  constructor(refresh: (attempt: number) => Promise<RefreshedToken>, now: () => number = Date.now) {
    this.refresh = refresh;
    this.now = now;
  }

  /** Number of refresh calls actually performed; useful for assertions. */
  get refreshCount(): number {
    return this.attempt;
  }

  getToken(): Promise<string> {
    if (this.token !== null && this.now() < this.expiresAt) {
      return Promise.resolve(this.token);
    }
    if (this.pending !== null) {
      return this.pending;
    }
    const attempt = this.attempt;
    this.attempt += 1;
    const pending = this.refresh(attempt).then(
      (result) => {
        this.token = result.token;
        this.expiresAt =
          result.expiresInMs === undefined ? Number.POSITIVE_INFINITY : this.now() + result.expiresInMs;
        this.pending = null;
        return result.token;
      },
      (error: unknown) => {
        this.pending = null;
        throw error;
      }
    );
    this.pending = pending;
    return pending;
  }

  invalidate(): void {
    this.token = null;
    this.expiresAt = Number.NEGATIVE_INFINITY;
  }
}

/** Maximum refresh attempts exported for the chaos suite. */
export const REFRESH_ATTEMPT_LIMIT = MAX_REFRESH_ATTEMPTS;
