/**
 * Single-flight bearer token source for OAuth style credential refresh.
 *
 * Many concurrent SDK calls can notice an expired token at the same time. This
 * helper collapses all of those callers onto exactly one refresh request, so a
 * flaky identity provider is never stampeded and every caller observes the same
 * token value.
 */

/** Async function producing a fresh bearer token. */
export type TokenFetcher = () => Promise<string>;

/** Observability hook invoked after a successful refresh. */
export interface TokenSourceOptions {
  /** Called once per successful refresh with the new token. */
  onRefresh?: (token: string) => void;
}

/**
 * Shares one in-flight refresh across every concurrent caller.
 *
 * A rejected refresh is never cached: the next caller starts a new flight.
 */
export class SingleFlightTokenSource {
  private readonly fetcher: TokenFetcher;
  private readonly onRefresh: ((token: string) => void) | undefined;
  private pending: Promise<string> | undefined;
  private current: string | undefined;
  private flights = 0;

  constructor(fetcher: TokenFetcher, options: TokenSourceOptions = {}) {
    this.fetcher = fetcher;
    this.onRefresh = options.onRefresh;
  }

  /** Number of refresh flights actually started (never more than one at a time). */
  get refreshCount(): number {
    return this.flights;
  }

  /** Whether a refresh is currently in flight. */
  get isRefreshing(): boolean {
    return this.pending !== undefined;
  }

  /** Last successfully fetched token, if any. */
  get cached(): string | undefined {
    return this.current;
  }

  /** Drops the cached token so the next call refreshes again. */
  invalidate(): void {
    this.current = undefined;
  }

  /** Returns a usable token, joining an in-flight refresh when one exists. */
  async get(): Promise<string> {
    if (this.current !== undefined && this.pending === undefined) {
      return this.current;
    }
    this.pending = this.pending ?? this.start();
    return this.pending;
  }

  private start(): Promise<string> {
    this.flights += 1;
    const flight: Promise<string> = this.fetcher()
      .then((token) => {
        if (token.length === 0) {
          throw new Error("Token provider returned an empty token");
        }
        this.current = token;
        this.onRefresh?.(token);
        return token;
      })
      .finally(() => {
        if (this.pending === flight) {
          this.pending = undefined;
        }
      });
    return flight;
  }
}

/** Convenience factory mirroring `new SingleFlightTokenSource(fetcher)`. */
export function createTokenSource(
  fetcher: TokenFetcher,
  options: TokenSourceOptions = {}
): SingleFlightTokenSource {
  return new SingleFlightTokenSource(fetcher, options);
}
