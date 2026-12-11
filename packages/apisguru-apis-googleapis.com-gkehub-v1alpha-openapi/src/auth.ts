/**
 * OAuth token plumbing.
 *
 * {@link SingleFlightTokens} guarantees that concurrent requests which all see
 * a `401` share exactly one refresh call: the first caller starts the refresh,
 * every other caller awaits the same promise.
 */

export interface TokenSource {
  /** Returns the currently cached token, if any. */
  token(): string | undefined;
  /** Obtains a fresh token; may be slow and may reject. */
  refresh(): Promise<string>;
}

export class SingleFlightTokens {
  private readonly source: TokenSource;
  private pending: Promise<string> | null = null;
  private latest: string | undefined;

  constructor(source: TokenSource) {
    this.source = source;
  }

  /** Current token, preferring the most recently refreshed value. */
  current(): string | undefined {
    return this.latest ?? this.source.token();
  }

  /** Returns the current token, or joins an in-flight refresh. */
  get(): Promise<string | undefined> {
    if (this.pending !== null) return this.pending;
    return Promise.resolve(this.current());
  }

  /** Starts (or joins) a single refresh round-trip. */
  refresh(): Promise<string> {
    if (this.pending !== null) return this.pending;
    const pending = this.source.refresh().then((token) => {
      this.latest = token;
      return token;
    });
    const clear = (): void => {
      if (this.pending === pending) this.pending = null;
    };
    pending.then(clear, clear);
    this.pending = pending;
    return pending;
  }
}
