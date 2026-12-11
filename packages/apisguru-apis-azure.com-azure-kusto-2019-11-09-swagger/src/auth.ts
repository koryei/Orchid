/**
 * Single-flight OAuth token provider for the Kusto SDK.
 *
 * A burst of concurrent requests must never race to exchange the same refresh
 * token: every caller that arrives while a refresh is in flight joins the same
 * promise, and only one token exchange happens. Failures reject every waiter,
 * are scrubbed of credential fragments and clear the in-flight slot so the
 * next caller can retry.
 */

import { redactWith } from "./guard";

/** Token payload returned by an OAuth token endpoint. */
export interface TokenSet {
  readonly accessToken: string;
  readonly tokenType?: string;
  readonly expiresInSeconds?: number;
}

/** Context handed to the token fetcher. */
export interface TokenRequestContext {
  /** Token that was cached before this exchange, if any. */
  readonly previousToken?: string;
  /** Monotonic exchange counter (1 for the first exchange). */
  readonly exchange: number;
}

/** Performs one real token exchange against the OAuth endpoint. */
export type TokenFetcher = (context: TokenRequestContext) => Promise<TokenSet>;

/** Options for {@link SingleFlightTokenProvider}. */
export interface TokenProviderOptions {
  /** Clock used for expiry checks (default `Date.now`, injectable in tests). */
  readonly now?: () => number;
  /** Refresh this many milliseconds before the token actually expires (default 60000). */
  readonly skewMs?: number;
  /** TTL used when the token endpoint omits `expires_in` (default 3600 seconds). */
  readonly defaultTtlSeconds?: number;
}

const MAX_TOKEN_LENGTH = 8192;
const TOKEN_CHARS = /^[A-Za-z0-9._~+/=-]+$/;
const SCHEME_CHARS = /^[A-Za-z]+$/;

/** Validate an access token before it is ever placed in a header. */
function assertUsableToken(raw: string): string {
  if (typeof raw !== "string" || raw.length === 0) {
    throw new Error("Token endpoint returned an empty access token");
  }
  if (raw.length > MAX_TOKEN_LENGTH) {
    throw new Error("Token endpoint returned an oversized access token");
  }
  if (!TOKEN_CHARS.test(raw)) {
    throw new Error("Token endpoint returned a malformed access token");
  }
  return raw;
}

/** Caches an OAuth token and collapses concurrent refreshes into one exchange. */
export class SingleFlightTokenProvider {
  private readonly fetcher: TokenFetcher;
  private readonly now: () => number;
  private readonly skewMs: number;
  private readonly defaultTtlSeconds: number;
  private current: TokenSet | undefined;
  private expiresAt = 0;
  private inflight: Promise<TokenSet> | undefined;
  private exchanges = 0;

  constructor(fetcher: TokenFetcher, options: TokenProviderOptions = {}) {
    this.fetcher = fetcher;
    this.now = options.now ?? Date.now;
    this.skewMs = options.skewMs ?? 60_000;
    this.defaultTtlSeconds = options.defaultTtlSeconds ?? 3600;
  }

  /** Number of real token exchanges performed so far. */
  get exchangeCount(): number {
    return this.exchanges;
  }

  /** Currently cached access token, if any. */
  get cachedToken(): string | undefined {
    return this.current?.accessToken;
  }

  /** True while a refresh is in flight. */
  get isRefreshing(): boolean {
    return this.inflight !== undefined;
  }

  /** Drop the cached token so the next call performs a fresh exchange. */
  invalidate(): void {
    this.current = undefined;
    this.expiresAt = 0;
  }

  /**
   * Resolve an access token, refreshing at most once for all concurrent callers.
   *
   * @param joinOnly when true an existing in-flight refresh is joined instead of
   *   starting a new one after invalidation.
   */
  async getToken(joinOnly = false): Promise<string> {
    if (!joinOnly && this.isFresh()) {
      return this.requireCurrent().accessToken;
    }
    const pending = this.ensureRefresh();
    return (await pending).accessToken;
  }

  /** Resolve an `Authorization` header value (`Bearer <token>`). */
  async getAuthHeader(): Promise<string> {
    const token = await this.getToken();
    const scheme = this.current?.tokenType ?? "Bearer";
    if (!SCHEME_CHARS.test(scheme)) {
      throw new Error("Token endpoint returned a malformed token type");
    }
    return `${scheme} ${token}`;
  }

  /** Force a refresh, joining any exchange that is already running. */
  async refresh(): Promise<string> {
    if (!this.inflight) {
      this.invalidate();
    }
    return this.getToken(true);
  }

  private isFresh(): boolean {
    return this.current !== undefined && this.now() < this.expiresAt - this.skewMs;
  }

  private requireCurrent(): TokenSet {
    if (!this.current) {
      throw new Error("No cached token");
    }
    return this.current;
  }

  private ensureRefresh(): Promise<TokenSet> {
    if (this.inflight) {
      return this.inflight;
    }
    const previousToken = this.current?.accessToken;
    const pending = this.exchange(previousToken);
    this.inflight = pending;
    const clear = (): void => {
      if (this.inflight === pending) {
        this.inflight = undefined;
      }
    };
    pending.then(clear, clear);
    return pending;
  }

  private async exchange(previousToken: string | undefined): Promise<TokenSet> {
    this.exchanges += 1;
    let token: TokenSet;
    try {
      token = await this.fetcher({ previousToken, exchange: this.exchanges });
    } catch (error) {
      if (error instanceof Error) {
        error.message = redactWith(error.message, previousToken);
      }
      throw error;
    }
    const accessToken = assertUsableToken(token.accessToken);
    const ttlSeconds = token.expiresInSeconds ?? this.defaultTtlSeconds;
    this.current = { ...token, accessToken };
    this.expiresAt = this.now() + ttlSeconds * 1000;
    return this.current;
  }
}

/** Convenience factory mirroring `new SingleFlightTokenProvider(fetcher, options)`. */
export function createTokenProvider(
  fetcher: TokenFetcher,
  options: TokenProviderOptions = {}
): SingleFlightTokenProvider {
  return new SingleFlightTokenProvider(fetcher, options);
}
