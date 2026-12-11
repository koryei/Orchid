/**
 * Single-flight OAuth bearer-token plumbing for the Model Management SDK.
 *
 * Everything here is zero-dependency and built on Web Standards only
 * (`Headers`, `fetch`, `AbortSignal`), so it composes with {@link OrchidClient}
 * through the client's injectable `fetch` option:
 *
 * @example
 * const auth = createAuthenticatedFetch({ provider: oauthProvider });
 * const client = new OrchidClient({ fetch: auth, subscriptionId: "sub" });
 */
import { SecurityError, assertHeaderSafe, redact, type FetchLike } from "./client";

/** Context passed to a {@link TokenProvider} whenever a token is needed. */
export interface TokenRequestContext {
  /** `true` when the previously used token was rejected (HTTP 401). */
  readonly forceRefresh: boolean;
}

/** Supplies OAuth access tokens for outgoing requests. */
export interface TokenProvider {
  getToken(context: TokenRequestContext): Promise<string>;
}

/** Options accepted by {@link SingleFlightTokenSource}. */
export interface TokenSourceOptions {
  /** Milliseconds a token is considered fresh (default 60000). */
  ttlMs?: number;
  /** Clock injection, used for deterministic expiry tests (default `Date.now`). */
  now?: () => number;
}

/** A cached token together with the instant it stops being fresh. */
interface CachedToken {
  token: string;
  expiresAt: number;
}

/** Refuse a token that could break out of the Authorization header. */
function assertUsableToken(token: string): string {
  if (typeof token !== "string" || token.trim() === "") {
    throw new SecurityError("Token provider returned an empty token");
  }
  assertHeaderSafe(token, "access token");
  return token;
}

/**
 * Caches one bearer token and collapses concurrent refreshes into a single
 * in-flight provider call, so a burst of 401 responses triggers exactly one
 * OAuth refresh instead of one per request.
 */
export class SingleFlightTokenSource {
  private readonly provider: TokenProvider;
  private readonly ttlMs: number;
  private readonly now: () => number;
  private cached: CachedToken | null = null;
  private pending: Promise<string> | null = null;
  private refreshCount = 0;

  constructor(provider: TokenProvider, options: TokenSourceOptions = {}) {
    this.provider = provider;
    this.ttlMs = options.ttlMs ?? 60_000;
    this.now = options.now ?? Date.now;
  }

  /** Number of completed provider refreshes (concurrent callers share one). */
  get refreshes(): number {
    return this.refreshCount;
  }

  /** Drop the cached token so the next acquire refreshes it. */
  invalidate(): void {
    this.cached = null;
  }

  /**
   * Return a usable token.
   *
   * @param rejectedToken token that the server just refused; when the cache
   *   already holds a different token that one is returned instead of
   *   triggering another refresh.
   */
  async acquire(rejectedToken?: string): Promise<string> {
    const cached = this.cached;
    if (cached && cached.token !== rejectedToken && this.now() < cached.expiresAt) {
      return cached.token;
    }
    if (this.pending) {
      return this.pending;
    }
    const task = this.refresh(rejectedToken !== undefined);
    this.pending = task;
    try {
      return await task;
    } finally {
      if (this.pending === task) {
        this.pending = null;
      }
    }
  }

  private async refresh(force: boolean): Promise<string> {
    let raw: string;
    try {
      raw = await this.provider.getToken({ forceRefresh: force });
    } catch (error) {
      const message = error instanceof Error ? error.message : "token refresh failed";
      throw new Error(redact(message));
    }
    const token = assertUsableToken(raw);
    this.refreshCount += 1;
    this.cached = { token, expiresAt: this.now() + this.ttlMs };
    return token;
  }
}

/** Options accepted by {@link createAuthenticatedFetch}. */
export interface AuthenticatedFetchOptions extends TokenSourceOptions {
  /** Token provider (client credentials, refresh token, device code, ...). */
  provider: TokenProvider;
  /** Transport to wrap (default `globalThis.fetch`). */
  fetch?: FetchLike;
  /** Forced refresh + retry cycles allowed per request (default 1). */
  maxAuthRetries?: number;
}

/** A {@link FetchLike} that also exposes the token source it drives. */
export type AuthenticatedFetch = FetchLike & { readonly tokens: SingleFlightTokenSource };

/**
 * Wrap a transport so every request carries `Authorization: Bearer <token>`
 * and a 401 response triggers one single-flight refresh followed by a retry.
 *
 * Tokens are never placed in an error message: failures are reported with the
 * token value redacted.
 */
export function createAuthenticatedFetch(options: AuthenticatedFetchOptions): AuthenticatedFetch {
  const transport = options.fetch ?? globalThis.fetch;
  const tokens = new SingleFlightTokenSource(options.provider, options);
  const maxAuthRetries = options.maxAuthRetries ?? 1;

  const authenticated: FetchLike = async (input, init) => {
    let attempt = 0;
    let rejected: string | undefined;
    while (true) {
      const token = await tokens.acquire(rejected);
      const headers = new Headers(init?.headers);
      headers.set("Authorization", `Bearer ${assertHeaderSafe(token, "access token")}`);
      const response = await transport(input, { ...init, headers });
      if (response.status !== 401 || attempt >= maxAuthRetries) {
        return response;
      }
      if (response.body) {
        await response.body.cancel().catch(() => undefined);
      }
      rejected = token;
      attempt += 1;
    }
  };

  return Object.assign(authenticated, { tokens });
}
