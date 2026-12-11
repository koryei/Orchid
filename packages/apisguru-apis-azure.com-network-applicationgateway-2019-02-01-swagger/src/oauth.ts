/**
 * Single-flight OAuth token refresh for the Application Gateway SDK.
 *
 * ARM hands out short-lived bearer tokens. When many requests in flight hit
 * the same expired token they must share exactly one refresh round-trip
 * instead of stampeding the identity endpoint.
 */
import type { FetchLike } from "./client";

/** Produces a fresh bearer token. */
export type TokenProvider = () => Promise<string>;

/** Cache of the current bearer token with single-flight refresh semantics. */
export class TokenStore {
  private readonly provider: TokenProvider;
  private token: string | undefined;
  private inFlight: Promise<string> | null = null;
  private refreshCount = 0;

  constructor(provider: TokenProvider, initial?: string) {
    this.provider = provider;
    this.token = initial;
  }

  /** The token currently held, if any. */
  get current(): string | undefined {
    return this.token;
  }

  /** Number of provider calls that completed successfully. */
  get refreshes(): number {
    return this.refreshCount;
  }

  /** True while a refresh round-trip is in flight. */
  get pending(): boolean {
    return this.inFlight !== null;
  }

  /** Drop `rejected` when it is still the current token. */
  invalidate(rejected: string | undefined): void {
    if (rejected !== undefined && this.token === rejected) {
      this.token = undefined;
    }
  }

  /**
   * Resolve a usable token. Concurrent callers share one provider call;
   * `force` still joins an in-flight refresh instead of starting a second.
   */
  get(force = false): Promise<string> {
    if (!force && this.token !== undefined) {
      return Promise.resolve(this.token);
    }
    if (this.inFlight !== null) {
      return this.inFlight;
    }
    const pending: Promise<string> = Promise.resolve()
      .then(() => this.provider())
      .then((next) => {
        if (typeof next !== "string" || next.length === 0) {
          throw new Error("Token provider returned an empty token");
        }
        this.token = next;
        this.refreshCount += 1;
        return next;
      })
      .finally(() => {
        if (this.inFlight === pending) {
          this.inFlight = null;
        }
      });
    this.inFlight = pending;
    return pending;
  }

  /**
   * Refresh only when `seen` is still the current token.
   *
   * A late caller that observed a stale token after another request already
   * refreshed reuses the fresh token instead of triggering a second refresh.
   */
  refreshIfStale(seen: string | undefined): Promise<string> {
    if (seen !== undefined && this.token !== undefined && this.token !== seen) {
      return Promise.resolve(this.token);
    }
    return this.get(true);
  }
}

/**
 * Wrap `base` so every request carries a bearer token and a `401` is replayed
 * exactly once with a refreshed token.
 */
export function createOAuthFetch(store: TokenStore, base: FetchLike = globalThis.fetch): FetchLike {
  return async (input, init) => {
    const send = async (token: string): Promise<Response> => {
      const headers = new Headers(init?.headers);
      headers.set("Authorization", `Bearer ${token}`);
      return base(input, { ...init, headers });
    };
    const first = await store.get();
    const response = await send(first);
    if (response.status !== 401) {
      return response;
    }
    store.invalidate(first);
    const replay = await store.refreshIfStale(first);
    if (replay === first) {
      return response;
    }
    return send(replay);
  };
}
