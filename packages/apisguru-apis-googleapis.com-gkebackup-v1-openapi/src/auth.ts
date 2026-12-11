/**
 * Access-token providers for the OAuth client.
 *
 * `OAuthTokenProvider` implements a single-flight refresh: concurrent callers
 * share one in-flight refresh, so a burst of requests never mints duplicate
 * tokens, and a failed refresh is neither cached nor leaked into an error.
 */
import { redact, type TokenSource } from "./client";

/** Alias of the token source the client expects. */
export type TokenProvider = TokenSource;

/** Options for {@link OAuthTokenProvider}. */
export interface OAuthProviderOptions {
  /** Exchanges the refresh token for a fresh access token. */
  refresh: () => Promise<string>;
  /** Token lifetime in milliseconds; a cached token is reused until it expires. */
  expiresInMs?: number;
  /** Injectable clock (default `Date.now`). */
  now?: () => number;
}

/** Single-flight OAuth refresh provider. */
export class OAuthTokenProvider implements TokenSource {
  private readonly refreshFn: () => Promise<string>;
  private readonly expiresInMs: number;
  private readonly now: () => number;
  private token: string | undefined;
  private expiresAt = 0;
  private inflight: Promise<string> | undefined;
  private refreshes = 0;

  constructor(options: OAuthProviderOptions) {
    this.refreshFn = options.refresh;
    this.expiresInMs = options.expiresInMs ?? 3_600_000;
    this.now = options.now ?? Date.now;
  }

  /** Number of refreshes actually performed (used by race assertions). */
  get refreshCount(): number {
    return this.refreshes;
  }

  /** Returns a valid token, refreshing at most once for concurrent callers. */
  async getToken(): Promise<string> {
    if (this.token !== undefined && this.now() < this.expiresAt) {
      return this.token;
    }
    if (this.inflight !== undefined) {
      return this.inflight;
    }
    const pending = (async (): Promise<string> => {
      this.refreshes += 1;
      let fresh: string;
      try {
        fresh = await this.refreshFn();
      } catch (error) {
        const message = redact(error instanceof Error ? error.message : "token refresh failed");
        throw new Error(`OAuth refresh failed: ${message}`);
      }
      if (typeof fresh !== "string" || fresh.length === 0) {
        throw new Error("OAuth refresh failed: empty token");
      }
      this.token = fresh;
      this.expiresAt = this.now() + this.expiresInMs;
      return fresh;
    })();
    this.inflight = pending;
    try {
      return await pending;
    } finally {
      this.inflight = undefined;
    }
  }

  /** Drops the cached token, forcing the next call to refresh. */
  invalidate(): void {
    this.token = undefined;
    this.expiresAt = 0;
  }
}

/** Wrap a static token as a provider. */
export function staticTokenProvider(token: string): TokenSource {
  return {
    getToken: async () => token,
  };
}
