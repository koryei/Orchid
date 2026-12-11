/**
 * OAuth access-token management for the Storage Sync SDK.
 *
 * Web Standards only (`fetch`/`Headers`). The token manager is single-flight:
 * concurrent callers share exactly one in-flight refresh request, and a caller
 * that observed an older token generation reuses the token another caller
 * already refreshed instead of starting a second refresh.
 *
 * The refreshing fetch wrapper plugs into {@link OrchidClient} via its `fetch`
 * option, so the SDK keeps its zero-dependency request pipeline while gaining
 * 401-triggered refresh and retry behaviour.
 */
import type { FetchLike } from "./client";

/** Access token plus its optional absolute expiry (epoch milliseconds). */
export interface TokenSet {
  readonly token: string;
  readonly expiresAt?: number;
}

/** Produces a fresh token set. Called at most once per refresh round. */
export type RefreshFn = () => Promise<TokenSet> | TokenSet;

/** Constructor options for {@link TokenManager}. */
export interface TokenManagerOptions {
  initial?: TokenSet;
  refresh: RefreshFn;
  now?: () => number;
  skewMs?: number;
}

const DEFAULT_SKEW_MS = 30_000;

/**
 * Single-flight access-token cache.
 *
 * Guarantees, exercised by the OAuth race suite:
 * - `N` concurrent `get()` calls while a refresh is pending produce `1` refresh.
 * - `renew(seen)` refreshes only when no other caller refreshed after `seen`.
 * - a rejected refresh clears the in-flight slot so the next call retries.
 */
export class TokenManager {
  private current: TokenSet | undefined;
  private generation = 0;
  private inflight: Promise<TokenSet> | undefined;
  private count = 0;
  private readonly refreshFn: RefreshFn;
  private readonly clock: () => number;
  private readonly skew: number;

  constructor(options: TokenManagerOptions) {
    this.current = options.initial;
    this.refreshFn = options.refresh;
    this.clock = options.now ?? Date.now;
    this.skew = options.skewMs ?? DEFAULT_SKEW_MS;
  }

  /** Number of completed refresh rounds (never counts shared waiters). */
  get refreshCount(): number {
    return this.count;
  }

  /** Monotonic generation of the cached token; bumped by every refresh. */
  get tokenGeneration(): number {
    return this.generation;
  }

  /** Cached token, or undefined when none was ever fetched. */
  peek(): string | undefined {
    return this.current?.token;
  }

  /** Token for a new request, refreshing first when absent or expired. */
  async get(): Promise<string> {
    if (this.current && !this.expired(this.current)) {
      return this.current.token;
    }
    const next = await this.refreshOnce();
    return next.token;
  }

  /**
   * Token for a request that was rejected with 401 after seeing `seen`.
   * Reuses a token refreshed by a concurrent caller instead of refreshing again.
   */
  async renew(seen: number): Promise<string> {
    if (this.generation > seen && this.current) {
      return this.current.token;
    }
    const next = await this.refreshOnce();
    return next.token;
  }

  private expired(set: TokenSet): boolean {
    if (set.expiresAt === undefined) {
      return false;
    }
    return this.clock() >= set.expiresAt - this.skew;
  }

  private refreshOnce(): Promise<TokenSet> {
    if (!this.inflight) {
      this.inflight = (async () => {
        try {
          const next = await this.refreshFn();
          if (typeof next.token !== "string" || next.token.length === 0) {
            throw new Error("OAuth refresh returned an empty access token");
          }
          this.current = next;
          this.generation += 1;
          this.count += 1;
          return next;
        } finally {
          this.inflight = undefined;
        }
      })();
    }
    return this.inflight;
  }
}

const CRLF = /[\r\n\u0000]/;

/** Copy request init with a validated bearer Authorization header. */
export function withBearer(init: RequestInit | undefined, token: string): RequestInit {
  if (CRLF.test(token)) {
    throw new Error("Invalid CRLF sequence in header: Authorization");
  }
  const headers = new Headers(init?.headers);
  headers.set("Authorization", `Bearer ${token}`);
  return { ...init, headers };
}

/**
 * Wrap a fetch implementation so every request carries a fresh bearer token
 * and a single 401 triggers at most one shared refresh before one retry.
 */
export function createAuthenticatedFetch(inner: FetchLike, tokens: TokenManager): FetchLike {
  return async (input, init) => {
    const token = await tokens.get();
    const seen = tokens.tokenGeneration;
    const response = await inner(input, withBearer(init, token));
    if (response.status !== 401) {
      return response;
    }
    const renewed = await tokens.renew(seen);
    return inner(input, withBearer(init, renewed));
  };
}
