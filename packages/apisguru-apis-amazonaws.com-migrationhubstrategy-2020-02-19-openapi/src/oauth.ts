/**
 * Single-flight OAuth token refresh.
 *
 * Concurrent requests that need a token share one in-flight refresh instead of
 * stampeding the identity provider (the classic OAuth refresh race). Tokens are
 * validated before use and are never echoed in an error message.
 */
import { assertSafeToken } from "./guard";

/** Supplies a bearer token, refreshing it when it is missing or expired. */
export type TokenProvider = () => Promise<string | undefined>;

/** Options for {@link withSingleFlightToken}. */
export interface TokenFetchOptions {
  /** Header that receives the token. Defaults to `authorization`. */
  header?: string;
  /** Prefix prepended to the token. Defaults to `Bearer `. */
  scheme?: string;
}

/**
 * Wraps a fetch implementation so every request carries a bearer token that is
 * refreshed at most once at a time.
 *
 * A request whose signal is already aborted is rejected before any network
 * call, and a token carrying control characters is refused.
 */
export function withSingleFlightToken(
  baseFetch: typeof globalThis.fetch,
  provider: TokenProvider,
  options: TokenFetchOptions = {}
): typeof globalThis.fetch {
  const header = options.header ?? "authorization";
  const scheme = options.scheme ?? "Bearer ";
  let inFlight: Promise<string | undefined> | null = null;

  const refresh = (): Promise<string | undefined> => {
    if (inFlight !== null) {
      return inFlight;
    }
    const pending = Promise.resolve().then(provider);
    inFlight = pending;
    const clear = (): void => {
      inFlight = null;
    };
    pending.then(clear, clear);
    return pending;
  };

  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    if (init?.signal?.aborted === true) {
      throw new DOMException("The operation was aborted.", "AbortError");
    }
    const token = await refresh();
    const headers = new Headers(init?.headers);
    if (token !== undefined && token.length > 0) {
      headers.set(header, `${scheme}${assertSafeToken(token)}`);
    }
    return baseFetch(input, { ...init, headers });
  };

  return impl as typeof globalThis.fetch;
}
