/**
 * Resilience primitives shared by the SDK client: retry policy with
 * `Retry-After` support, per-attempt timeouts, abort propagation, defensive
 * body parsing and single-flight OAuth token caching.
 *
 * Only Web Standards are used (`fetch`, `Headers`, `AbortController`).
 */

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Per-call options shared by every SDK method. */
export interface RequestOptions {
  /** Caller owned signal; aborting it cancels the call and all of its retries. */
  signal?: AbortSignal;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  /** HTTP status code of the failing response. */
  readonly status: number;
  /** Parsed response body, or the raw text when it is not valid JSON. */
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

/** Error thrown when a single attempt exceeds the configured timeout. */
export class TimeoutError extends Error {
  /** Timeout that was exceeded, in milliseconds. */
  readonly timeoutMs: number;

  constructor(timeoutMs: number) {
    super(`Request timed out after ${timeoutMs}ms`);
    this.name = "TimeoutError";
    this.timeoutMs = timeoutMs;
  }
}

/** Options passed to a {@link TokenProvider}. */
export interface TokenProviderOptions {
  /** True when the service rejected the previously cached token. */
  forceRefresh: boolean;
}

/**
 * Asynchronous source of OAuth bearer tokens.
 *
 * The client calls it at most once per refresh wave: concurrent requests share
 * the same in-flight promise (single-flight), so an expiring token never
 * triggers a refresh stampede.
 */
export type TokenProvider = (options: TokenProviderOptions) => Promise<string>;

/** Single-flight cache around a {@link TokenProvider}. */
export class TokenCache {
  private readonly provider: TokenProvider;
  private token: string | undefined;
  private pending: Promise<string> | undefined;

  constructor(provider: TokenProvider) {
    this.provider = provider;
  }

  /** Cached token, if one was already obtained. */
  get current(): string | undefined {
    return this.token;
  }

  /** Return a token, sharing one in-flight refresh between concurrent callers. */
  async get(forceRefresh = false): Promise<string> {
    if (forceRefresh) {
      this.token = undefined;
    }
    if (this.token !== undefined) {
      return this.token;
    }
    if (this.pending === undefined) {
      this.pending = this.provider({ forceRefresh })
        .then((value) => {
          this.token = value;
          return value;
        })
        .finally(() => {
          this.pending = undefined;
        });
    }
    return this.pending;
  }

  /** Drop the cached token when it is the one the service rejected, then refresh. */
  async refresh(stale: string | undefined): Promise<string> {
    if (this.token === stale) {
      this.token = undefined;
    }
    if (this.token !== undefined) {
      return this.token;
    }
    return this.get(true);
  }
}

/** Statuses that are worth retrying: rate limits and transient outages. */
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Upper bound applied to a server supplied `Retry-After`, in milliseconds. */
const MAX_RETRY_AFTER_MS = 2_000;

/** Reject header values that could smuggle a second header (CRLF injection). */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Parse a `Retry-After` header into milliseconds.
 *
 * Supports both RFC 7231 forms: delta-seconds (`120`) and HTTP-date
 * (`Wed, 21 Oct 2015 07:28:00 GMT`). Returns `undefined` for absent or
 * unparseable values.
 */
export function parseRetryAfter(header: string | null, now: number = Date.now()): number | undefined {
  if (header === null) {
    return undefined;
  }
  const trimmed = header.trim();
  if (trimmed.length === 0) {
    return undefined;
  }
  const seconds = Number(trimmed);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return seconds * 1000;
  }
  const date = Date.parse(trimmed);
  if (Number.isNaN(date)) {
    return undefined;
  }
  return Math.max(0, date - now);
}

/**
 * Parse a response body.
 *
 * Empty bodies (for example a `204 No Content`) yield `undefined`; malformed
 * JSON on a successful response is an error, while malformed JSON on an error
 * response is preserved as raw text so callers can still inspect it.
 */
export function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/** Abort-aware delay used between retry attempts. */
export function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error("The operation was aborted"));
      return;
    }
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(new Error("The operation was aborted"));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/** Construction options of an {@link HttpTransport}. */
export interface TransportOptions {
  /** Fetch implementation, defaults to `globalThis.fetch` at call time. */
  fetch?: FetchLike;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504, timeouts and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Static bearer token. */
  accessToken?: string;
  /** OAuth token source; enables single-flight refresh after a 401. */
  tokenProvider?: TokenProvider;
}

interface AttemptState {
  timedOut: boolean;
}

/**
 * Retrying HTTP transport: honours `Retry-After`, caps the number of retries,
 * never retries a caller abort, and refreshes OAuth tokens exactly once per
 * rejected token.
 */
export class HttpTransport {
  private readonly fetchOption: FetchLike | undefined;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly accessToken: string | undefined;
  private readonly tokens: TokenCache | undefined;

  constructor(options: TransportOptions = {}) {
    this.fetchOption = options.fetch;
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.headers = options.headers ?? {};
    this.accessToken = options.accessToken;
    this.tokens = options.tokenProvider ? new TokenCache(options.tokenProvider) : undefined;
  }

  /** True when a rejected bearer token can be refreshed and retried. */
  get canRefresh(): boolean {
    return this.tokens !== undefined;
  }

  /** Cached OAuth token, when a provider is configured and already resolved. */
  get currentToken(): string | undefined {
    return this.tokens?.current ?? this.accessToken;
  }

  /** Resolve the bearer token for the next attempt. */
  async token(): Promise<string | undefined> {
    if (this.tokens) {
      return this.tokens.get();
    }
    return this.accessToken;
  }

  /** Perform one logical request, retrying transient failures. */
  async request<T>(method: string, url: URL, body: unknown, options: RequestOptions = {}): Promise<T> {
    const signal = options.signal;
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const label = `${method} ${url.pathname}`;
    let attempt = 0;
    let authRetried = false;

    for (;;) {
      if (signal?.aborted) {
        throw new Error("The operation was aborted");
      }
      const token = await this.token();
      const state: AttemptState = { timedOut: false };
      let response: Response;
      let text: string;
      try {
        const headers = this.buildHeaders(payload !== undefined, token);
        const result = await this.execute(url, { method, headers, body: payload }, signal, state);
        response = result.response;
        text = result.text;
      } catch (error) {
        if (signal?.aborted) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          attempt += 1;
          await sleep(this.baseDelayMs * attempt, signal);
          continue;
        }
        if (state.timedOut) {
          throw new TimeoutError(this.timeoutMs);
        }
        throw error;
      }

      const parsed = parseBody(text, response.ok);
      if (response.ok) {
        return parsed as T;
      }
      if (response.status === 401 && !authRetried && this.tokens) {
        authRetried = true;
        await this.tokens.refresh(token);
        continue;
      }
      if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
        const delay = this.retryDelay(response, attempt);
        attempt += 1;
        await sleep(delay, signal);
        continue;
      }
      throw new ApiError(`HTTP ${response.status} for ${label}`, response.status, parsed);
    }
  }

  private buildHeaders(hasBody: boolean, token: string | undefined): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    headers.set("Accept", "application/json");
    if (hasBody) {
      headers.set("Content-Type", "application/json");
    }
    if (token !== undefined && token.length > 0) {
      headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
    }
    return headers;
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = parseRetryAfter(response.headers.get("Retry-After"));
    if (retryAfter !== undefined) {
      return Math.min(retryAfter, MAX_RETRY_AFTER_MS);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  private async execute(
    url: URL,
    init: RequestInit,
    signal: AbortSignal | undefined,
    state: AttemptState
  ): Promise<{ response: Response; text: string }> {
    const fetchFn: FetchLike = this.fetchOption ?? globalThis.fetch;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      state.timedOut = true;
      controller.abort();
    }, this.timeoutMs);
    const forwardAbort = (): void => controller.abort();
    signal?.addEventListener("abort", forwardAbort, { once: true });
    try {
      const response = await fetchFn(url, { ...init, signal: controller.signal });
      const text = await response.text();
      return { response, text };
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", forwardAbort);
    }
  }
}
