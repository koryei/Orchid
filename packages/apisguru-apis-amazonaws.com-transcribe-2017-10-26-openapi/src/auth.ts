/**
 * Single-flight OAuth token cache and authorized fetch wrapper.
 *
 * Transcribe credentials expire quickly. When many requests run concurrently
 * and the token has expired, every one of them must join a single refresh
 * round-trip instead of stampeding the identity provider.
 *
 * Header names and values are validated before use (CRLF injection) and every
 * token seen by the wrapper is redacted from error messages, so a failing
 * identity provider can never leak credentials into a log.
 */
import { redactSecrets, sanitizeHeader } from "./guard";

/** Supplies bearer-like credentials for outgoing requests. */
export interface TokenSource {
  getToken(): Promise<string>;
  /** Drops a cached token; when `stale` is given, only that exact token. */
  invalidate?(stale?: string): void;
}

/** Options accepted by {@link withAuth}. */
export interface AuthOptions {
  headerName?: string;
  format?: (token: string) => string;
  retryOnUnauthorized?: boolean;
}

/**
 * Caches one token and collapses concurrent refreshes into a single promise.
 *
 * A rejected refresh clears the in-flight slot, so the next caller retries
 * instead of being handed the same rejected promise forever.
 */
export class SingleFlightTokenSource implements TokenSource {
  private readonly refresh: () => Promise<string>;
  private inflight: Promise<string> | null = null;
  private cached: string | null = null;

  constructor(refresh: () => Promise<string>) {
    this.refresh = refresh;
  }

  /** True while a refresh round-trip is still running. */
  get pending(): boolean {
    return this.inflight !== null;
  }

  getToken(): Promise<string> {
    const cached = this.cached;
    if (cached !== null) {
      return Promise.resolve(cached);
    }
    if (this.inflight === null) {
      this.inflight = this.refresh().then(
        (token: string) => {
          this.cached = token;
          this.inflight = null;
          return token;
        },
        (error: unknown) => {
          this.inflight = null;
          throw error;
        }
      );
    }
    return this.inflight;
  }

  /**
   * Drops the cached token so the next caller refreshes it again. Passing the
   * rejected token avoids throwing away a newer token refreshed meanwhile by
   * another concurrent caller.
   */
  invalidate(stale?: string): void {
    if (stale === undefined || this.cached === stale) {
      this.cached = null;
    }
  }
}

/**
 * Wraps `base` so every request carries the current token and a single 401
 * triggers one refresh followed by one replay of the same request.
 */
export function withAuth(
  base: typeof globalThis.fetch,
  source: TokenSource,
  options: AuthOptions = {}
): typeof globalThis.fetch {
  const headerName = options.headerName ?? "Authorization";
  sanitizeHeader(headerName, "");
  const format = options.format ?? ((token: string): string => `Bearer ${token}`);
  const retryOnUnauthorized = options.retryOnUnauthorized ?? true;
  const seen: string[] = [];
  const remember = (token: string): void => {
    if (token.length >= 4 && !seen.includes(token)) {
      seen.push(token);
    }
  };
  const scrub = (error: unknown): Error => {
    const message = error instanceof Error ? error.message : String(error);
    return new Error(redactSecrets(message, seen));
  };
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const send = async (token: string): Promise<Response> => {
      remember(token);
      const headers = new Headers(init?.headers);
      headers.set(headerName, sanitizeHeader(headerName, format(token)));
      try {
        return await base(input, { ...init, headers });
      } catch (error) {
        throw scrub(error);
      }
    };
    let used: string;
    try {
      used = await source.getToken();
    } catch {
      throw new Error("Token refresh failed");
    }
    const first = await send(used);
    if (first.status !== 401 || !retryOnUnauthorized) {
      return first;
    }
    source.invalidate?.(used);
    let refreshed: string;
    try {
      refreshed = await source.getToken();
    } catch {
      throw new Error("Token refresh failed");
    }
    return send(refreshed);
  };
  return impl as typeof globalThis.fetch;
}
