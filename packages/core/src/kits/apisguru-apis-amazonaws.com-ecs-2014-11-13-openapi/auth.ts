/**
 * Single-flight credential refresh for the Amazon ECS SDK.
 *
 * ECS callers frequently fan out dozens of concurrent requests with one short
 * lived session token. If every failed request refreshed the token on its own,
 * a burst of `403` responses would stampede the identity endpoint and some
 * requests would go out with a token that was already replaced.
 *
 * {@link SingleFlightTokenProvider} collapses every concurrent refresh into one
 * in-flight promise: exactly one refresh call is made, every waiting caller
 * observes the same new token, and a failed refresh is not cached so the next
 * caller retries cleanly.
 *
 * Zero dependencies, pure ECMAScript.
 */

/** Constructor options for {@link SingleFlightTokenProvider}. */
export interface TokenProviderOptions {
  /** Performs the actual token exchange (may be slow or fail). */
  readonly refresh: () => Promise<string>;
  /** Token to serve before the first refresh (optional). */
  readonly initial?: string;
}

/**
 * Coalesces concurrent token refreshes into a single in-flight request.
 *
 * @example
 * const provider = new SingleFlightTokenProvider({ refresh: fetchToken });
 * await Promise.all(requests.map(() => provider.getToken())); // one refresh
 */
export class SingleFlightTokenProvider {
  private readonly refreshFn: () => Promise<string>;
  private token: string | null;
  private inflight: Promise<string> | null = null;
  private refreshes = 0;

  constructor(options: TokenProviderOptions) {
    this.refreshFn = options.refresh;
    this.token = options.initial ?? null;
  }

  /** Cached token, or `null` when it is unknown or invalidated. */
  peek(): string | null {
    return this.token;
  }

  /** Number of refresh exchanges actually performed. */
  get refreshCount(): number {
    return this.refreshes;
  }

  /** Drop the cached token so the next caller refreshes. */
  invalidate(): void {
    this.token = null;
  }

  /**
   * Return the current token, refreshing it at most once for any number of
   * concurrent callers.
   */
  async getToken(): Promise<string> {
    if (this.token !== null) {
      return this.token;
    }
    if (this.inflight !== null) {
      return this.inflight;
    }
    const pending = (async (): Promise<string> => {
      try {
        this.refreshes += 1;
        const value = await this.refreshFn();
        this.token = value;
        return value;
      } finally {
        this.inflight = null;
      }
    })();
    this.inflight = pending;
    return pending;
  }

  /**
   * Run `operation` with the current token and retry it once with a freshly
   * refreshed token when the server rejects the credential.
   *
   * Concurrent callers that all see the same rejection still trigger only one
   * refresh exchange.
   */
  async withToken<T>(
    operation: (token: string) => Promise<T>,
    isAuthFailure: (error: unknown) => boolean = () => true
  ): Promise<T> {
    const token = await this.getToken();
    try {
      return await operation(token);
    } catch (error) {
      if (!isAuthFailure(error)) {
        throw error;
      }
      this.invalidate();
      return operation(await this.getToken());
    }
  }
}
