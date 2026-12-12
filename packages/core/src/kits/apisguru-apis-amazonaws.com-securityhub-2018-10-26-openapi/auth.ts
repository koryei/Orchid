/**
 * Single-flight authentication token cache.
 *
 * A naive refresh on every request stampedes the identity provider and, worse,
 * lets concurrent refreshes race so that a slower response overwrites a newer
 * token. {@link TokenCache} collapses concurrent refreshes onto one in-flight
 * promise, caches the result for a bounded TTL, and never lets a token reach an
 * error message.
 *
 * A refresh that was started before {@link TokenCache.invalidate} must not
 * repopulate the cache afterwards, so every refresh carries a generation
 * number and only stores its token when the generation is still current.
 */
import { redactText } from "./guards";

/** Supplies a fresh token when the cache is empty or expired. */
export type TokenProvider = () => Promise<string> | string;

/** Default lifetime of a cached token, in milliseconds. */
export const DEFAULT_TOKEN_TTL_MS = 60_000;

/** Error thrown when a token provider fails or yields an unusable token. */
export class TokenRefreshError extends Error {
  constructor(message: string) {
    super(redactText(message));
    this.name = "TokenRefreshError";
  }
}

/** Characters that may not appear in a token forwarded as a header value. */
const UNSAFE_TOKEN = /[\r\n\0]/;

/** Maximum accepted token length. */
const MAX_TOKEN_LENGTH = 8_192;

/**
 * Caches one token and refreshes it at most once at a time.
 *
 * Concurrent {@link TokenCache.get} calls share the same refresh promise, so
 * `N` parallel requests trigger exactly one provider invocation.
 */
export class TokenCache {
  private readonly provider: TokenProvider;
  private readonly ttlMs: number;
  private token: string | null = null;
  private expiresAt = 0;
  private inflight: Promise<string> | null = null;
  private refreshes = 0;
  private generation = 0;

  constructor(provider: TokenProvider, ttlMs: number = DEFAULT_TOKEN_TTL_MS) {
    this.provider = provider;
    this.ttlMs = ttlMs;
  }

  /** Number of provider invocations performed so far (one per completed refresh). */
  get refreshCount(): number {
    return this.refreshes;
  }

  /** Whether a usable (unexpired) token is currently cached. */
  get hasFreshToken(): boolean {
    return this.token !== null && Date.now() < this.expiresAt;
  }

  /** Drops the cached token so the next {@link TokenCache.get} refreshes it. */
  invalidate(): void {
    this.generation += 1;
    this.token = null;
    this.expiresAt = 0;
    this.inflight = null;
  }

  /** Returns a valid token, refreshing at most once concurrently. */
  async get(): Promise<string> {
    if (this.token !== null && Date.now() < this.expiresAt) {
      return this.token;
    }
    if (this.inflight !== null) {
      return this.inflight;
    }
    const pending = this.refresh(this.generation);
    this.inflight = pending;
    try {
      return await pending;
    } finally {
      if (this.inflight === pending) {
        this.inflight = null;
      }
    }
  }

  private async refresh(generation: number): Promise<string> {
    this.refreshes += 1;
    let issued: string;
    try {
      issued = await this.provider();
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      throw new TokenRefreshError(`token refresh failed: ${reason}`);
    }
    if (typeof issued !== "string" || issued.length === 0 || issued.length > MAX_TOKEN_LENGTH) {
      throw new TokenRefreshError("token refresh returned an unusable token");
    }
    if (UNSAFE_TOKEN.test(issued)) {
      throw new TokenRefreshError("token refresh returned a token with control characters");
    }
    if (generation === this.generation) {
      this.token = issued;
      this.expiresAt = Date.now() + this.ttlMs;
    }
    return issued;
  }
}
