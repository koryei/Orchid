/**
 * Single-flight OAuth token handling for the Container Registry SDK.
 *
 * Access tokens expire while requests are in flight, so many concurrent calls
 * can observe the same `401` at once. This module guarantees exactly one
 * refresh per expired token no matter how many callers race for it.
 */
import type { FetchLike } from "./client";

/** Supplies a fresh access token (for example from an Azure AD flow). */
export type TokenProvider = () => Promise<string>;

/** Single-flight access-token cache. */
export class TokenSource {
  private readonly provider: TokenProvider;
  private cached: string | null;
  private pending: Promise<string> | null;
  private invocations: number;

  constructor(provider: TokenProvider) {
    this.provider = provider;
    this.cached = null;
    this.pending = null;
    this.invocations = 0;
  }

  /** Number of provider invocations so far (used by the race tests). */
  get refreshCount(): number {
    return this.invocations;
  }

  /** The cached token, or the single in-flight fetch shared by every caller. */
  get(): Promise<string> {
    if (this.cached !== null) {
      return Promise.resolve(this.cached);
    }
    if (this.pending === null) {
      this.invocations += 1;
      this.pending = this.provider().then(
        (token) => {
          this.cached = token;
          this.pending = null;
          return token;
        },
        (error: unknown) => {
          this.pending = null;
          throw error;
        }
      );
    }
    return this.pending;
  }

  /** Drop `used` only while it is still the cached token, so races cannot stampede. */
  invalidate(used: string | undefined): void {
    if (this.cached !== null && this.cached === used) {
      this.cached = null;
    }
  }

  /** Invalidate one expired token and resolve the replacement, single-flight. */
  async refresh(used: string | undefined): Promise<string> {
    this.invalidate(used);
    return this.get();
  }
}

/** Copy a request init and attach a bearer token without mutating the caller's object. */
const withToken = (init: RequestInit | undefined, token: string): RequestInit => {
  const headers = new Headers(init?.headers);
  headers.set("Authorization", `Bearer ${token}`);
  return { ...init, headers };
};

/**
 * Wrap a fetch implementation so that a `401` refreshes the token once and
 * replays the request. Concurrent 401s share a single provider invocation.
 */
export function authorizedFetch(base: FetchLike, source: TokenSource): FetchLike {
  return async (input, init) => {
    const token = await source.get();
    const first = await base(input, withToken(init, token));
    if (first.status !== 401) {
      return first;
    }
    const refreshed = await source.refresh(token);
    return base(input, withToken(init, refreshed));
  };
}
