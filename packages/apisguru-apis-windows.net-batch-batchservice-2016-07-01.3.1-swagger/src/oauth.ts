/**
 * Single-flight OAuth credential source.
 *
 * Azure Batch uses AAD bearer tokens that expire during long runs, so a client
 * holding N concurrent requests can easily hit N simultaneous `401` responses.
 * Refreshing once per response would stampede the identity endpoint, rotate the
 * token N times and let requests built with an old token race a newer one.
 *
 * {@link TokenSource} solves that:
 *
 * - **Single flight** — concurrent {@link TokenSource.resolve} calls share one
 *   in-flight refresh promise, so the refresher runs exactly once.
 * - **Stale-safe invalidation** — {@link TokenSource.invalidate} only clears the
 *   credential when the caller passes the token it actually used, so a late
 *   `401` for an already rotated token cannot throw away the fresh one.
 * - **Shared failure** — if the refresh rejects, every waiter rejects with the
 *   same error and the next call is free to try again.
 * - **No leakage** — the credential never serializes; `String(source)`,
 *   `${source}` and `JSON.stringify(source)` all yield `[REDACTED]`.
 */

/** Produces a new credential; may be asynchronous. */
export type TokenRefresher = () => string | Promise<string>;

/** Constructor input for {@link TokenSource}. */
export interface TokenSourceOptions {
  /** Credential already in hand, if any. */
  readonly initial?: string;
  /** Refresher used when the credential is missing or invalidated. */
  readonly refresh?: TokenRefresher;
}

/** Credential holder with single-flight refresh semantics. */
export class TokenSource {
  readonly #refresh: TokenRefresher | undefined;
  #current: string | undefined;
  #pending: Promise<string | undefined> | undefined;
  #refreshes = 0;

  constructor(options: TokenSourceOptions = {}) {
    const initial = options.initial;
    this.#current = initial === undefined || initial.length === 0 ? undefined : initial;
    this.#refresh = options.refresh;
  }

  /** The credential currently in hand (never serialized by accident). */
  get(): string | undefined {
    return this.#current;
  }

  /** Number of refresher invocations that actually ran. */
  get refreshes(): number {
    return this.#refreshes;
  }

  /** Whether a refresher was configured. */
  canRefresh(): boolean {
    return this.#refresh !== undefined;
  }

  /**
   * Drop the credential.
   *
   * When `stale` is given the credential is only dropped if it is still the
   * current one, so a `401` for an already rotated token is a no-op.
   */
  invalidate(stale?: string): void {
    if (stale !== undefined && this.#current !== undefined && this.#current !== stale) {
      return;
    }
    this.#current = undefined;
  }

  /** Resolve the credential, refreshing at most once for concurrent callers. */
  async resolve(): Promise<string | undefined> {
    if (this.#current !== undefined || this.#refresh === undefined) {
      return this.#current;
    }
    if (this.#pending === undefined) {
      const refresh = this.#refresh;
      this.#pending = (async (): Promise<string | undefined> => {
        try {
          this.#refreshes += 1;
          const next = await refresh();
          this.#current = next.length === 0 ? undefined : next;
          return this.#current;
        } finally {
          this.#pending = undefined;
        }
      })();
    }
    return this.#pending;
  }

  /** Always redacted. */
  toString(): string {
    return "[REDACTED]";
  }

  /** Always redacted, so `JSON.stringify` cannot leak the credential. */
  toJSON(): string {
    return "[REDACTED]";
  }
}

/** Convenience factory mirroring `new TokenSource(options)`. */
export function createTokenSource(options: TokenSourceOptions = {}): TokenSource {
  return new TokenSource(options);
}
