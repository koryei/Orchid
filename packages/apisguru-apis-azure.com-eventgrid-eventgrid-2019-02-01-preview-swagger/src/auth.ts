/**
 * Single-flight bearer-token source shared by the SDK client and the MCP server.
 *
 * Every caller that needs a token while a refresh is already in flight awaits
 * the same promise, so an OAuth refresh race can never issue more than one
 * refresh request nor hand out two different token generations.
 */

/** Anything that can hand out a bearer token on demand. */
export interface TokenSource {
  getToken(): Promise<string>;
}

/** Options accepted by {@link RefreshingTokenSource}. */
export interface RefreshingTokenOptions {
  /** Token already known to be valid; skips the first refresh. */
  initialToken?: string;
  /** Performs the OAuth refresh; invoked at most once per in-flight flight. */
  refresh: () => Promise<string>;
}

/** Single-flight token cache with explicit invalidation. */
export class RefreshingTokenSource implements TokenSource {
  private token: string | undefined;
  private inflight: Promise<string> | undefined;
  private readonly refresh: () => Promise<string>;

  constructor(options: RefreshingTokenOptions) {
    this.token = options.initialToken;
    this.refresh = options.refresh;
  }

  /** Cached token, or the single shared refresh that every caller awaits. */
  getToken(): Promise<string> {
    if (this.token !== undefined) {
      return Promise.resolve(this.token);
    }
    if (this.inflight === undefined) {
      this.inflight = this.refresh()
        .then((token: string) => {
          this.token = token;
          return token;
        })
        .finally(() => {
          this.inflight = undefined;
        });
    }
    return this.inflight;
  }

  /** Drop the cached token so the next caller refreshes again. */
  invalidate(used?: string): void {
    if (used === undefined || used === this.token) {
      this.token = undefined;
    }
  }

  /** Install a token obtained elsewhere (for example after an OAuth callback). */
  setToken(token: string): void {
    this.token = token;
  }
}
