/**
 * Single-flight OAuth token refresher.
 *
 * Concurrent callers share one in-flight refresh request, so a burst of 401s
 * can never start a refresh race that rotates the token several times or
 * resurrects an already replaced token.
 */

/** Options accepted by {@link TokenRefresher}. */
export interface TokenRefresherOptions {
  /** Exchanges the current token for a fresh one. */
  readonly refresh: (current: string) => Promise<string>;
  /** Token already known to the caller. */
  readonly initialToken?: string;
}

/** Message used for every refresh failure: it never contains a token. */
const REFRESH_FAILED = "Token refresh failed";

/** Coalesces concurrent refreshes into exactly one request. */
export class TokenRefresher {
  private readonly refreshFn: (current: string) => Promise<string>;
  private token: string;
  private inFlight: Promise<string> | null = null;
  private completed = 0;

  constructor(options: TokenRefresherOptions) {
    this.refreshFn = options.refresh;
    this.token = options.initialToken ?? "";
  }

  /** The most recently accepted token. */
  get current(): string {
    return this.token;
  }

  /** How many refresh requests actually reached the provider. */
  get refreshCount(): number {
    return this.completed;
  }

  /** True while a refresh request is running. */
  get pending(): boolean {
    return this.inFlight !== null;
  }

  /** Refresh the token, joining an in-flight refresh when one exists. */
  refresh(): Promise<string> {
    const existing = this.inFlight;
    if (existing) {
      return existing;
    }
    const startedFrom = this.token;
    const task = Promise.resolve()
      .then(() => this.execute(startedFrom))
      .finally(() => {
        if (this.inFlight === task) {
          this.inFlight = null;
        }
      });
    this.inFlight = task;
    return task;
  }

  private async execute(startedFrom: string): Promise<string> {
    try {
      const next = await this.refreshFn(startedFrom);
      if (typeof next !== "string" || next.length === 0) {
        throw new Error(REFRESH_FAILED);
      }
      // A token rotated by a concurrent refresh always wins over this result.
      if (this.token !== startedFrom) {
        return this.token;
      }
      this.token = next;
      this.completed += 1;
      return next;
    } catch {
      throw new Error(REFRESH_FAILED);
    }
  }
}

/** Convenience factory mirroring `new TokenRefresher(options)`. */
export function createTokenRefresher(options: TokenRefresherOptions): TokenRefresher {
  return new TokenRefresher(options);
}
