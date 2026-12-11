/**
 * Single-flight OAuth token refresh for the Things Graph SDK.
 *
 * AWS IoT Things Graph accepts SigV4 headers, but many deployments front the
 * service with an OAuth gateway. When several in-flight requests receive a 401
 * at the same time they must all wait on exactly one refresh call, otherwise a
 * refresh storm invalidates the freshly minted token over and over.
 *
 * Nothing here imports the client, so the manager stays usable on its own and
 * `createOAuthFetch` can be handed to `ThingsGraphClient` through its `fetch`
 * configuration option.
 *
 * Hostile input is neutralised here too: a header name carrying separators or
 * a token carrying CRLF is refused before it can be written into a request,
 * and token material never appears in a thrown error message.
 */
import { assertHeaderSafe, redactSecrets } from "./hardening";

/** Options accepted by {@link OAuthTokenManager}. */
export interface OAuthTokenManagerOptions {
  /** Performs the network refresh and resolves the new access token. */
  refresh: (signal?: AbortSignal) => Promise<string>;
  /** Lifetime of a freshly minted token in milliseconds. Defaults to 60000. */
  ttlMs?: number;
  /** Refresh this many milliseconds before the token actually expires. */
  expiresSkewMs?: number;
  /** Clock used for expiry checks; injectable for deterministic tests. */
  now?: () => number;
  /** Signal forwarded to the refresh implementation. */
  signal?: AbortSignal;
}

/** Options accepted by {@link createOAuthFetch}. */
export interface OAuthFetchOptions {
  /** Token cache that performs the single-flight refresh. */
  tokens: OAuthTokenManager;
  /** Transport to wrap; defaults to the global fetch. */
  fetch?: typeof globalThis.fetch;
  /** Header carrying the credential. Defaults to `Authorization`. */
  headerName?: string;
  /** Prefix placed before the token. Defaults to `Bearer `. */
  scheme?: string;
  /** How many times one request may refresh after a 401. Defaults to 1. */
  maxAuthRetries?: number;
}

/**
 * Caches one OAuth access token and de-duplicates concurrent refreshes.
 *
 * `getToken()` returns the cached token while it is fresh, otherwise it starts
 * a refresh. Every caller that arrives while that refresh is in flight joins
 * the same promise, so a burst of 401 responses triggers exactly one refresh.
 */
export class OAuthTokenManager {
  private readonly refreshImpl: (signal?: AbortSignal) => Promise<string>;
  private readonly ttlMs: number;
  private readonly skewMs: number;
  private readonly now: () => number;
  private readonly signal: AbortSignal | undefined;
  private token: string | null = null;
  private expiresAt = 0;
  private inflight: Promise<string> | null = null;
  private refreshCount = 0;

  constructor(options: OAuthTokenManagerOptions) {
    this.refreshImpl = options.refresh;
    this.ttlMs = options.ttlMs ?? 60_000;
    this.skewMs = options.expiresSkewMs ?? 0;
    this.now = options.now ?? Date.now;
    this.signal = options.signal;
  }

  /** Number of refresh calls actually performed. */
  get refreshes(): number {
    return this.refreshCount;
  }

  /** Whether a refresh is currently in flight. */
  get refreshing(): boolean {
    return this.inflight !== null;
  }

  /** The cached token without triggering a refresh, or `null`. */
  peek(): string | null {
    return this.token;
  }

  /**
   * Drops the cached token. When `token` is given the cache is only cleared if
   * it still holds that exact token, so a late 401 for an already-replaced
   * token cannot discard the new one.
   */
  invalidate(token?: string): boolean {
    if (token !== undefined && this.token !== token) {
      return false;
    }
    const had = this.token !== null;
    this.token = null;
    this.expiresAt = 0;
    return had;
  }

  /** Resolves a usable access token, refreshing it at most once at a time. */
  getToken(options: { force?: boolean } = {}): Promise<string> {
    const force = options.force === true;
    if (!force && this.token !== null && this.now() + this.skewMs < this.expiresAt) {
      return Promise.resolve(this.token);
    }
    if (this.inflight !== null) {
      return this.inflight;
    }
    const pending = this.runRefresh();
    this.inflight = pending.finally(() => {
      this.inflight = null;
    });
    return this.inflight;
  }

  private async runRefresh(): Promise<string> {
    this.refreshCount += 1;
    let token: string;
    try {
      token = await this.refreshImpl(this.signal);
    } catch (error) {
      throw new Error(
        redactSecrets(
          error instanceof Error ? error.message : "OAuth refresh failed",
          this.token === null ? [] : [this.token]
        )
      );
    }
    assertHeaderSafe("Authorization", token);
    this.token = token;
    this.expiresAt = this.now() + this.ttlMs;
    return token;
  }
}

/**
 * Wraps a fetch implementation so every request carries a fresh OAuth token.
 *
 * A 401 invalidates exactly the token that was used, awaits the shared refresh
 * and replays the request once with the new credential. Because the refresh is
 * single-flight, N concurrent 401s cost exactly one refresh call.
 */
export function createOAuthFetch(options: OAuthFetchOptions): typeof globalThis.fetch {
  const tokens = options.tokens;
  const baseFetch = options.fetch ?? globalThis.fetch;
  const headerName = options.headerName ?? "Authorization";
  const scheme = options.scheme ?? "Bearer ";
  const maxAuthRetries = options.maxAuthRetries ?? 1;
  assertHeaderSafe(headerName, scheme);

  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    let attempt = 0;
    for (;;) {
      const token = await tokens.getToken();
      assertHeaderSafe(headerName, `${scheme}${token}`);
      const headers = new Headers(
        init?.headers ?? (input instanceof Request ? input.headers : undefined)
      );
      headers.set(headerName, `${scheme}${token}`);
      const response =
        input instanceof Request
          ? await baseFetch(new Request(input.clone(), { headers }))
          : await baseFetch(input, { ...init, headers });
      if (response.status !== 401 || attempt >= maxAuthRetries) {
        return response;
      }
      attempt += 1;
      tokens.invalidate(token);
      if (response.body !== null) {
        await response.body.cancel().catch(() => undefined);
      }
    }
  };

  return impl as typeof globalThis.fetch;
}
