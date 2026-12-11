/**
 * OAuth-style token refresh and retry-header normalisation layered on top of
 * the zero-dependency SDK client.
 *
 * The provider collapses every concurrent refresh into a single in-flight
 * promise (single-flight), so a burst of 401 responses triggers exactly one
 * token request. The fetch wrapper swaps the refreshed token into the
 * outgoing headers and retries the request at most `maxAuthRetries` times.
 */
import { OrchidClient, type ClientOptions, type FetchLike } from "./client";
import { SecurityError } from "./security";

/** Callback returning a freshly minted REST API token. */
export type TokenRefresh = () => Promise<string>;

/** Options accepted by {@link ResilientClient}. */
export interface AuthClientOptions extends ClientOptions {
  /** Obtains a new token after a 401 response. */
  refreshToken?: TokenRefresh;
  /** Retries after a token refresh (default 1). */
  maxAuthRetries?: number;
}

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/**
 * Parse a `Retry-After` header value.
 *
 * Accepts both forms allowed by RFC 9110: a non-negative number of seconds and
 * an HTTP-date. Returns milliseconds, or `null` when the header is absent or
 * cannot be parsed.
 */
export function parseRetryAfter(header: string | null, now: number = Date.now()): number | null {
  if (header === null) {
    return null;
  }
  const text = header.trim();
  if (text.length === 0) {
    return null;
  }
  const seconds = Number(text);
  if (Number.isFinite(seconds)) {
    return seconds >= 0 ? Math.round(seconds * 1000) : null;
  }
  const timestamp = Date.parse(text);
  if (Number.isNaN(timestamp)) {
    return null;
  }
  return Math.max(0, timestamp - now);
}

/**
 * Rewrite an HTTP-date `Retry-After` header into delta-seconds so the SDK's
 * retry loop can honour it (the loop only understands numeric values).
 */
export function normalizeRetryAfter(response: Response, now: number = Date.now()): Response {
  if (!RETRYABLE_STATUS.has(response.status)) {
    return response;
  }
  const raw = response.headers.get("Retry-After");
  const delayMs = parseRetryAfter(raw, now);
  if (raw === null || delayMs === null) {
    return response;
  }
  if (Number.isFinite(Number(raw.trim()))) {
    return response;
  }
  const headers = new Headers(response.headers);
  headers.set("Retry-After", String(Math.ceil(delayMs / 1000)));
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

/**
 * Single-flight token holder.
 *
 * Concurrent callers of {@link SingleFlightTokenProvider.refresh} share one
 * refresh promise; a failed refresh clears the in-flight slot so a later call
 * can try again, and an empty token is rejected rather than cached.
 */
export class SingleFlightTokenProvider {
  private readonly refreshFn: TokenRefresh | undefined;
  private current: string | undefined;
  private inflight: Promise<string> | null = null;
  private refreshCount = 0;
  private failureCount = 0;

  constructor(refreshFn?: TokenRefresh, initialToken?: string) {
    this.refreshFn = refreshFn;
    this.current = initialToken;
  }

  /** Latest known token. */
  get token(): string | undefined {
    return this.current;
  }

  /** Number of refresh calls actually started. */
  get refreshes(): number {
    return this.refreshCount;
  }

  /** Number of failed refresh attempts. */
  get failures(): number {
    return this.failureCount;
  }

  /** True while a refresh is in flight. */
  get pending(): boolean {
    return this.inflight !== null;
  }

  /** True when a refresh callback was configured. */
  get canRefresh(): boolean {
    return this.refreshFn !== undefined;
  }

  /** Refresh the token, joining an in-flight refresh when one exists. */
  refresh(): Promise<string> {
    const existing = this.inflight;
    if (existing !== null) {
      return existing;
    }
    const fn = this.refreshFn;
    if (fn === undefined) {
      return Promise.reject(new SecurityError("No token refresh function configured"));
    }
    const pending = (async (): Promise<string> => {
      this.refreshCount += 1;
      try {
        const next = await fn();
        if (typeof next !== "string" || next.length === 0) {
          throw new SecurityError("Token refresh returned an empty token");
        }
        this.current = next;
        return next;
      } catch (error) {
        this.failureCount += 1;
        throw error;
      }
    })();
    this.inflight = pending;
    const clear = (): void => {
      if (this.inflight === pending) {
        this.inflight = null;
      }
    };
    pending.then(clear, clear);
    return pending;
  }
}

/**
 * Wrap a fetch implementation with token refresh on 401 and `Retry-After`
 * normalisation for retryable responses.
 */
export function withTokenRefresh(
  fetchFn: FetchLike,
  provider: SingleFlightTokenProvider,
  maxAuthRetries = 1
): FetchLike {
  return async (input, init) => {
    let authRetries = 0;
    for (;;) {
      const headers = new Headers(init?.headers);
      const token = provider.token;
      if (token !== undefined) {
        headers.set("token", token);
      }
      const response = normalizeRetryAfter(await fetchFn(input, { ...init, headers }));
      if (response.status !== 401 || authRetries >= maxAuthRetries || !provider.canRefresh) {
        return response;
      }
      authRetries += 1;
      await response.body?.cancel();
      await provider.refresh();
    }
  };
}

/**
 * SDK client that transparently refreshes an expired token.
 *
 * @example
 * const client = new ResilientClient({
 *   token: "stale",
 *   refreshToken: () => fetchNewToken(),
 * });
 */
export class ResilientClient extends OrchidClient {
  /** Token provider shared by every request made through this client. */
  readonly tokens: SingleFlightTokenProvider;

  constructor(options: AuthClientOptions = {}) {
    const provider = new SingleFlightTokenProvider(options.refreshToken, options.token);
    const baseFetch = options.fetch ?? globalThis.fetch;
    const wrapped = withTokenRefresh(baseFetch, provider, options.maxAuthRetries ?? 1);
    super({ ...options, token: provider.token, fetch: wrapped });
    this.tokens = provider;
  }
}

/** Convenience factory mirroring `new ResilientClient(options)`. */
export function createResilientClient(options: AuthClientOptions = {}): ResilientClient {
  return new ResilientClient(options);
}
