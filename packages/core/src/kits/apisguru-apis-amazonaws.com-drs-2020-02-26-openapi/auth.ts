/**
 * Single-flight OAuth token refresh used by long running SDK clients.
 *
 * Many concurrent requests must never trigger many concurrent refreshes: the
 * first caller performs the refresh and every other caller awaits the same
 * in-flight promise. A refresh that completes after `invalidate()` is
 * discarded (generation counter) so a stale token can never be resurrected
 * over a newer one, and token material is never interpolated into errors.
 */
import { isControlFree, redactSecrets } from "./guards";

/** A freshly minted OAuth access token. */
export interface OAuthToken {
  accessToken: string;
  expiresInSeconds: number;
}

/** Anything that can hand out a bearer token. */
export interface TokenProvider {
  getToken(): Promise<string>;
}

/** Configuration for {@link SingleFlightTokenProvider}. */
export interface TokenProviderOptions {
  /** Performs the actual token request. */
  fetchToken: () => Promise<OAuthToken>;
  /** Clock used for expiry checks, defaults to `Date.now`. */
  now?: () => number;
  /** Refresh this many milliseconds before the token really expires. */
  refreshSkewMs?: number;
}

interface CachedToken {
  value: string;
  expiresAt: number;
  lifetimeMs: number;
}

/** Error raised when the token endpoint returns an unusable token. */
export class TokenError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TokenError";
  }
}

function assertUsableToken(token: OAuthToken): OAuthToken {
  if (typeof token.accessToken !== "string" || token.accessToken.length === 0) {
    throw new TokenError("Token endpoint returned an empty access token");
  }
  if (!isControlFree(token.accessToken)) {
    throw new TokenError("Token endpoint returned an access token with control characters");
  }
  if (!Number.isFinite(token.expiresInSeconds) || token.expiresInSeconds <= 0) {
    throw new TokenError("Token endpoint returned a non-positive lifetime");
  }
  return token;
}

/**
 * Caches one access token and collapses concurrent refreshes into a single
 * upstream token request.
 *
 * The refresh skew is clamped to half of the token lifetime so a short lived
 * token is still reused instead of being refreshed on every single call.
 */
export class SingleFlightTokenProvider implements TokenProvider {
  private readonly fetchToken: () => Promise<OAuthToken>;
  private readonly now: () => number;
  private readonly skewMs: number;
  private cached: CachedToken | null = null;
  private inflight: Promise<string> | null = null;
  private refreshCount = 0;
  private generation = 0;

  constructor(options: TokenProviderOptions) {
    this.fetchToken = options.fetchToken;
    this.now = options.now ?? Date.now;
    this.skewMs = Math.max(0, options.refreshSkewMs ?? 30_000);
  }

  /** Number of completed token refreshes, useful for assertions. */
  get refreshes(): number {
    return this.refreshCount;
  }

  /** Whether the cached token is still usable at the current clock value. */
  private isFresh(cached: CachedToken): boolean {
    const skew = Math.min(this.skewMs, Math.max(0, cached.lifetimeMs / 2));
    return cached.expiresAt - skew > this.now();
  }

  /** Resolves a valid access token, refreshing at most once at a time. */
  getToken(): Promise<string> {
    const cached = this.cached;
    if (cached !== null && this.isFresh(cached)) {
      return Promise.resolve(cached.value);
    }
    const inflight = this.inflight;
    if (inflight !== null) {
      return inflight;
    }
    const generation = this.generation;
    const pending = this.fetchToken()
      .then((raw) => {
        const token = assertUsableToken(raw);
        if (generation === this.generation) {
          this.refreshCount += 1;
          const lifetimeMs = token.expiresInSeconds * 1000;
          this.cached = {
            value: token.accessToken,
            expiresAt: this.now() + lifetimeMs,
            lifetimeMs,
          };
        }
        return token.accessToken;
      })
      .catch((error: unknown) => {
        const message = error instanceof Error ? error.message : String(error);
        throw new TokenError(redactSecrets(`Token refresh failed: ${message}`));
      })
      .finally(() => {
        this.inflight = null;
      });
    this.inflight = pending;
    return pending;
  }

  /** Drops the cached token so the next call refreshes. */
  invalidate(): void {
    this.cached = null;
    this.generation += 1;
  }
}
