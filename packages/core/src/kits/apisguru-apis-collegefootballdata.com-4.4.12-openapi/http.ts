/**
 * Request engine of the College Football Data SDK: one generic request
 * function with timeout, retry, auth and JSON handling, shared by every
 * endpoint.
 */

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query-string parameter bag. */
export type QueryParams = Record<string, QueryValue>;

/** OAuth-style token source. `refresh` may be called concurrently. */
export interface TokenProvider {
  /** Current token for a scope, or `undefined` when none is cached. */
  getToken(scope: string): string | undefined | Promise<string | undefined>;
  /** Exchange a refresh token for a fresh access token. */
  refresh(scope: string): Promise<string>;
}

/** Constructor options for the client. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as `Authorization: Bearer <key>`. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Upper bound applied to any single backoff delay in milliseconds (default 2000). */
  maxDelayMs?: number;
  /** OAuth-style token source enabling single-flight refresh on 401 (default none). */
  tokens?: TokenProvider;
  /** Scope key used for token lookups and single-flight refresh (default "default"). */
  tokenScope?: string;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

/** Error thrown when every attempt of a request exceeded `timeoutMs`. */
export class TimeoutError extends ApiError {
  readonly timeoutMs: number;

  constructor(message: string, timeoutMs: number) {
    super(message, 408, { timeoutMs });
    this.name = "TimeoutError";
    this.timeoutMs = timeoutMs;
  }
}

/** Resolved transport settings shared by every request. */
export interface TransportConfig {
  readonly baseUrl: string;
  readonly apiKey: string | undefined;
  readonly headers: Readonly<Record<string, string>>;
  readonly timeoutMs: number;
  readonly maxRetries: number;
  readonly baseDelayMs: number;
  readonly maxDelayMs: number;
  readonly tokens: TokenProvider | undefined;
  readonly tokenScope: string;
  readonly fetchFn: FetchLike;
}

const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Normalises the constructor options of the SDK. */
export function resolveTransport(options: ClientOptions, defaultBaseUrl: string): TransportConfig {
  return {
    baseUrl: options.baseUrl ?? defaultBaseUrl,
    apiKey: options.apiKey,
    headers: options.headers ?? {},
    timeoutMs: options.timeoutMs ?? 15_000,
    maxRetries: options.maxRetries ?? 2,
    baseDelayMs: options.baseDelayMs ?? 50,
    maxDelayMs: options.maxDelayMs ?? 2_000,
    tokens: options.tokens,
    tokenScope: options.tokenScope ?? "default",
    fetchFn: options.fetch ?? globalThis.fetch,
  };
}

function safeHeader(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Parse `Retry-After` as delay-seconds or an HTTP date. */
function retryAfterMs(response: Response): number | undefined {
  const raw = response.headers.get("Retry-After");
  if (raw === null || raw.trim() === "") {
    return undefined;
  }
  const seconds = Number(raw);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return seconds * 1000;
  }
  const at = Date.parse(raw);
  if (Number.isFinite(at)) {
    return Math.max(0, at - Date.now());
  }
  return undefined;
}

function parseBody(text: string, ok: boolean): unknown {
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

/** Build a same-origin URL for a known endpoint path. */
export function buildRequestUrl(baseUrl: string, path: string, query?: QueryParams): URL {
  const base = baseUrl.replace(/\/+$/, "");
  const url = new URL(base + (path.startsWith("/") ? path : `/${path}`));
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.origin !== new URL(base).origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }
  return url;
}

/**
 * Base HTTP client: URL construction, timeout, abort forwarding, retry with
 * backoff, JSON decoding and single-flight OAuth refresh.
 */
export class TableClient {
  readonly baseUrl: string;
  private readonly cfg: TransportConfig;
  private readonly tokenCache = new Map<string, string>();
  private readonly flights = new Map<string, Promise<string>>();

  constructor(options: ClientOptions = {}, defaultBaseUrl = "") {
    this.cfg = resolveTransport(options, defaultBaseUrl);
    this.baseUrl = this.cfg.baseUrl;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: QueryParams): URL {
    return buildRequestUrl(this.baseUrl, path, query);
  }

  /** Dispatch an arbitrary operation by method and path. */
  call<T>(method: string, path: string, query?: QueryParams, options: RequestOptions = {}): Promise<T> {
    return this.request<T>(method, path, query ?? {}, options);
  }

  /** Refresh the OAuth token for this client's scope with single-flight semantics. */
  refreshToken(): Promise<string> {
    const provider = this.cfg.tokens;
    const scope = this.cfg.tokenScope;
    const inFlight = this.flights.get(scope);
    if (inFlight) {
      return inFlight;
    }
    if (!provider) {
      return Promise.reject(new Error("No token provider configured"));
    }
    const flight = provider.refresh(scope).then(
      (token) => {
        this.tokenCache.set(scope, token);
        this.flights.delete(scope);
        return token;
      },
      (error: unknown) => {
        this.flights.delete(scope);
        throw error;
      }
    );
    this.flights.set(scope, flight);
    return flight;
  }

  private async currentToken(): Promise<string | undefined> {
    const provider = this.cfg.tokens;
    if (!provider) {
      return undefined;
    }
    const scope = this.cfg.tokenScope;
    const cached = this.tokenCache.get(scope);
    if (cached !== undefined) {
      return cached;
    }
    const token = await provider.getToken(scope);
    if (token !== undefined) {
      this.tokenCache.set(scope, token);
    }
    return token;
  }

  private async attempt(
    method: string,
    path: string,
    url: URL,
    token: string | undefined,
    options: RequestOptions
  ): Promise<Response> {
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, this.cfg.timeoutMs);
    const forwardAbort = (): void => controller.abort();
    options.signal?.addEventListener("abort", forwardAbort, { once: true });
    if (options.signal?.aborted) {
      controller.abort();
    }
    try {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.cfg.headers)) {
        headers.set(key, safeHeader(value));
      }
      headers.set("Accept", "application/json");
      const bearer = token ?? this.cfg.apiKey;
      if (bearer !== undefined && bearer.length > 0) {
        headers.set("Authorization", safeHeader(`Bearer ${bearer}`));
      }
      return await this.cfg.fetchFn(url, { method, headers, signal: controller.signal });
    } catch (error) {
      if (timedOut) {
        throw new TimeoutError(
          `Request timed out after ${this.cfg.timeoutMs}ms for ${method} ${path}`,
          this.cfg.timeoutMs
        );
      }
      throw error;
    } finally {
      clearTimeout(timer);
      options.signal?.removeEventListener("abort", forwardAbort);
    }
  }

  private async request<T>(
    method: string,
    path: string,
    query: QueryParams,
    options: RequestOptions
  ): Promise<T> {
    if (options.signal?.aborted) {
      throw new Error(`Request aborted before dispatch for ${method} ${path}`);
    }
    const url = this.buildUrl(path, query);
    let attempt = 0;
    let refreshed = false;

    for (;;) {
      const token = await this.currentToken();
      let response: Response;
      try {
        response = await this.attempt(method, path, url, token, options);
      } catch (error) {
        const canRetry = attempt < this.cfg.maxRetries && options.signal?.aborted !== true;
        if (canRetry) {
          attempt += 1;
          await sleep(Math.min(this.cfg.baseDelayMs * attempt, this.cfg.maxDelayMs));
          continue;
        }
        throw error;
      }

      let text: string;
      try {
        text = await response.text();
      } catch (error) {
        if (attempt < this.cfg.maxRetries) {
          attempt += 1;
          await sleep(Math.min(this.cfg.baseDelayMs * attempt, this.cfg.maxDelayMs));
          continue;
        }
        throw error;
      }

      if (response.ok) {
        return parseBody(text, true) as T;
      }

      const body = parseBody(text, false);
      if (response.status === 401 && this.cfg.tokens && !refreshed) {
        refreshed = true;
        await this.refreshToken();
        continue;
      }
      if (RETRYABLE_STATUS.has(response.status) && attempt < this.cfg.maxRetries) {
        attempt += 1;
        const wait = retryAfterMs(response) ?? this.cfg.baseDelayMs * attempt;
        await sleep(Math.min(wait, this.cfg.maxDelayMs));
        continue;
      }
      throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, body);
    }
  }
}
