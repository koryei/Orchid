/**
 * OAuth bearer-token plumbing for the SDK.
 *
 * A {@link TokenProvider} collapses every concurrent token request into a
 * single in-flight refresh (single-flight), so a burst of 401 responses never
 * stampedes the identity endpoint. {@link oauthFetch} wraps a fetch
 * implementation and refreshes exactly once when an upstream call is rejected
 * with 401. Tokens are validated before they reach a header and are never
 * echoed in an error message.
 */

import { SecurityError, redactSecrets, safeHeaderValue } from "./security";

/** Minimal fetch signature used by the OAuth wrapper. */
export type FetchImpl = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Single-flight bearer token source. */
export interface TokenProvider {
  /** Resolve the current token, refreshing at most once concurrently. */
  getToken(): Promise<string>;
  /** Drop the cached token (only when it matches `token`, if given). */
  invalidate(token?: string): void;
  /** Number of refresh calls actually started. */
  readonly refreshCount: number;
}

/** Constructor options for {@link createTokenProvider}. */
export interface TokenProviderOptions {
  /** Performs one real token refresh. */
  refresh: () => Promise<string>;
  /** Token already known at construction time. */
  initialToken?: string;
}

const defaultFetch: FetchImpl = (input, init) => fetch(input, init);

/** Reject a token that could break out of the Authorization header. */
function assertHeaderSafe(token: string): string {
  try {
    return safeHeaderValue("Authorization", token);
  } catch {
    throw new SecurityError("HEADER_INJECTION", "Invalid bearer token");
  }
}

/**
 * Build a single-flight token provider.
 *
 * Concurrent callers share one refresh promise; a rejected refresh clears the
 * in-flight slot so the next caller can try again. Refresh failures are
 * re-thrown with any credential-looking text redacted.
 */
export function createTokenProvider(options: TokenProviderOptions): TokenProvider {
  let token: string | undefined = options.initialToken;
  let inflight: Promise<string> | null = null;
  let refreshCount = 0;

  const getToken = (): Promise<string> => {
    if (token !== undefined) {
      return Promise.resolve(token);
    }
    if (inflight !== null) {
      return inflight;
    }
    refreshCount += 1;
    inflight = options.refresh().then(
      (value: string) => {
        token = assertHeaderSafe(value);
        inflight = null;
        return token;
      },
      (error: unknown) => {
        inflight = null;
        const message = error instanceof Error ? error.message : "token refresh failed";
        throw new SecurityError("TOKEN_REFRESH", redactSecrets(message));
      }
    );
    return inflight;
  };

  return {
    getToken,
    invalidate(value?: string): void {
      if (value !== undefined && value !== token) {
        return;
      }
      token = undefined;
    },
    get refreshCount(): number {
      return refreshCount;
    },
  };
}

/**
 * Wrap a fetch implementation with bearer authentication.
 *
 * On 401 the stale token is invalidated, a fresh token is awaited (shared with
 * every other concurrent 401) and the request is replayed once. Transport
 * failures are re-thrown with credentials redacted.
 */
export function oauthFetch(provider: TokenProvider, baseFetch: FetchImpl = defaultFetch): FetchImpl {
  return async (input, init) => {
    const token = assertHeaderSafe(await provider.getToken());
    const headers = new Headers(init?.headers);
    headers.set("Authorization", `Bearer ${token}`);
    let first: Response;
    try {
      first = await baseFetch(input, { ...init, headers });
    } catch (error) {
      const message = error instanceof Error ? error.message : "request failed";
      throw new Error(redactSecrets(message));
    }
    if (first.status !== 401) {
      return first;
    }
    provider.invalidate(token);
    const refreshed = assertHeaderSafe(await provider.getToken());
    if (refreshed === token) {
      return first;
    }
    try {
      await first.arrayBuffer();
    } catch {
      // the rejected response body is already closed
    }
    headers.set("Authorization", `Bearer ${refreshed}`);
    try {
      return await baseFetch(input, { ...init, headers });
    } catch (error) {
      const message = error instanceof Error ? error.message : "request failed";
      throw new Error(redactSecrets(message));
    }
  };
}
