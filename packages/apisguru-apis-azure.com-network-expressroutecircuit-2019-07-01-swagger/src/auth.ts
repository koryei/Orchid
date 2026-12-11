/**
 * Single-flight OAuth token plumbing shared by the SDK and the MCP server.
 *
 * Azure Active Directory access tokens expire while long-running ARM
 * operations are in flight, so many concurrent requests can observe the same
 * `401` at once. Refreshing once per request would stampede the identity
 * endpoint and rotate the token several times. {@link SingleFlightTokenSource}
 * collapses every concurrent refresh into exactly one in-flight promise.
 */
import type { FetchLike } from "./client";

/** Options accepted by {@link SingleFlightTokenSource}. */
export interface TokenSourceOptions {
  /** Performs the real OAuth refresh and resolves the new access token. */
  readonly refresh: () => Promise<string>;
  /** Token already known at construction time (for example from a cache). */
  readonly initialToken?: string;
}

/** Reject a token that could break out of the Authorization header. */
export function assertSafeToken(token: string): string {
  if (token.length === 0) {
    throw new Error("Token must not be empty");
  }
  if (/[\r\n\u0000]/.test(token)) {
    throw new Error("Invalid CRLF sequence in token value");
  }
  for (const char of token) {
    const code = char.codePointAt(0) ?? 0;
    if (code < 0x20 && code !== 0x09) {
      throw new Error("Invalid control character in token value");
    }
  }
  return token;
}

/**
 * Caches one access token and de-duplicates concurrent refreshes.
 *
 * A caller that arrives while a refresh is running receives the very same
 * promise instead of starting a second refresh. After a successful refresh the
 * token is cached until {@link invalidate} is called.
 */
export class SingleFlightTokenSource {
  private token: string | undefined;
  private inFlight: Promise<string> | undefined;
  private refreshes = 0;
  private readonly refreshFn: () => Promise<string>;

  constructor(options: TokenSourceOptions) {
    this.refreshFn = options.refresh;
    this.token = options.initialToken === undefined ? undefined : assertSafeToken(options.initialToken);
  }

  /** Currently cached token, if one is available. */
  get current(): string | undefined {
    return this.token;
  }

  /** Number of successful refreshes performed so far. */
  get refreshCount(): number {
    return this.refreshes;
  }

  /** True while a refresh is in flight. */
  get pending(): boolean {
    return this.inFlight !== undefined;
  }

  /** Drop the cached token so the next call refreshes it. */
  invalidate(): void {
    this.token = undefined;
  }

  /** Return the cached token or join/start the single in-flight refresh. */
  async getToken(): Promise<string> {
    if (this.token !== undefined) {
      return this.token;
    }
    if (this.inFlight !== undefined) {
      return this.inFlight;
    }
    const attempt = this.refreshFn().then((raw) => {
      const token = assertSafeToken(raw);
      this.token = token;
      this.refreshes += 1;
      return token;
    });
    this.inFlight = attempt;
    try {
      return await attempt;
    } finally {
      if (this.inFlight === attempt) {
        this.inFlight = undefined;
      }
    }
  }

  /**
   * Handle a `401` for `staleToken`: when another caller already rotated the
   * token, reuse it; otherwise invalidate and join the single refresh.
   */
  async refreshAfterUnauthorized(staleToken: string): Promise<string> {
    if (this.token !== undefined && this.token !== staleToken) {
      return this.token;
    }
    this.invalidate();
    return this.getToken();
  }
}

/**
 * Wrap a fetch implementation so it authenticates with `tokens` and retries a
 * `401` exactly once after a single-flight refresh.
 */
export function createAuthorizedFetch(baseFetch: FetchLike, tokens: SingleFlightTokenSource): FetchLike {
  return async (input, init) => {
    const baseInit: RequestInit = init ?? {};
    const token = await tokens.getToken();
    const firstHeaders = new Headers(baseInit.headers);
    firstHeaders.set("Authorization", `Bearer ${token}`);
    const first = await baseFetch(input, { ...baseInit, headers: firstHeaders });
    if (first.status !== 401) {
      return first;
    }
    const refreshed = await tokens.refreshAfterUnauthorized(token);
    const retryHeaders = new Headers(baseInit.headers);
    retryHeaders.set("Authorization", `Bearer ${refreshed}`);
    return baseFetch(input, { ...baseInit, headers: retryHeaders });
  };
}
