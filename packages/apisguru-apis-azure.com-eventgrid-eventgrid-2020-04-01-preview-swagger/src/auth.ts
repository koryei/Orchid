/**
 * Single-flight OAuth 2.0 token provider for the Event Grid SDK.
 *
 * Azure returns `401 Unauthorized` when an access token expires, and a fleet
 * of concurrent SDK calls will all observe that failure at once. Refreshing
 * naively would fire one token request per call (thundering herd) and can
 * publish a stale token after a newer refresh. {@link TokenProvider} instead
 * shares one in-flight refresh between all callers, caches the result, and
 * refuses to cache a token whose refresh started before the last
 * {@link TokenProvider.invalidate} call.
 *
 * A token that is empty or contains control characters (a CRLF header
 * injection attempt) is never cached and never handed to a caller.
 */

/** Supplies a fresh access token, e.g. by calling an OAuth token endpoint. */
export type TokenFetcher = () => Promise<string | undefined> | string | undefined;

/** C0/C1 control characters, including CR and LF. */
const CONTROL_CHARS = /[\u0000-\u001f\u007f-\u009f]/;

/**
 * Validates a token before it can be cached or returned. Returns `undefined`
 * for a missing token and throws for one that would inject a header.
 */
function assertSafeToken(token: string | undefined): string | undefined {
  if (token === undefined) {
    return undefined;
  }
  if (token.length === 0 || CONTROL_CHARS.test(token)) {
    throw new Error("Refusing unsafe access token");
  }
  return token;
}

/** Single-flight, generation-guarded access-token cache. */
export class TokenProvider {
  private readonly fetcher: TokenFetcher;
  private cached: string | undefined;
  private pending: Promise<string | undefined> | null = null;
  private generation = 0;
  private refreshes = 0;
  private hits = 0;

  constructor(fetcher: TokenFetcher) {
    this.fetcher = fetcher;
  }

  /** Number of upstream refreshes started (one per single-flight window). */
  get refreshCount(): number {
    return this.refreshes;
  }

  /** Number of times a cached token was served without refreshing. */
  get cacheHitCount(): number {
    return this.hits;
  }

  /** The currently cached token, if any. */
  get token(): string | undefined {
    return this.cached;
  }

  /** Returns the cached token, or joins (or starts) the single in-flight refresh. */
  async get(): Promise<string | undefined> {
    if (this.cached !== undefined) {
      this.hits += 1;
      return this.cached;
    }
    return this.refresh();
  }

  /**
   * Drops the cached token and any in-flight refresh; call this after a
   * `401 Unauthorized`. Later callers start a brand new refresh, and the
   * superseded refresh can no longer publish its token.
   */
  invalidate(): void {
    this.cached = undefined;
    this.pending = null;
    this.generation += 1;
  }

  /**
   * Starts a refresh, or joins the one already in flight. Every concurrent
   * caller receives the exact same promise, so at most one upstream token
   * request is ever outstanding.
   */
  refresh(): Promise<string | undefined> {
    if (this.pending) {
      return this.pending;
    }
    const generation = this.generation;
    this.refreshes += 1;
    const run = (async (): Promise<string | undefined> => {
      try {
        const token = assertSafeToken(await this.fetcher());
        if (generation === this.generation) {
          this.cached = token;
        }
        return token;
      } finally {
        if (generation === this.generation) {
          this.pending = null;
        }
      }
    })();
    this.pending = run;
    return run;
  }

  /** Formats the cached token as an `Authorization` header value. */
  async authorizationHeader(scheme = "Bearer"): Promise<string | undefined> {
    const token = await this.get();
    return token === undefined ? undefined : `${scheme} ${token}`;
  }
}
