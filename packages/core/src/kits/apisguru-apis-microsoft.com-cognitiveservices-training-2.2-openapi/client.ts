/**
 * Shared request pipeline of the Training SDK: configuration, headers,
 * credentials, timeouts, aborts and retry with backoff.
 */
import {
  API_KEY_HEADER,
  DEFAULT_BASE_URL,
  RETRYABLE_STATUS,
  ApiError,
  backoffDelay,
  encodeBody,
  parseBody,
  resolveUrl,
  retryDelay,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sleep,
} from "./transport";
import type { FetchLike, PathValue, QueryValue, RequestBody } from "./types";

/** Constructor options for the Training client. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Value of the required `Training-Key` header. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504, timeouts and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Upper bound for any single retry delay in milliseconds (default 2000). */
  maxDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
  /**
   * Async credential provider. Concurrent requests share a single in-flight
   * refresh (single flight), and a `401` invalidates the cached credential.
   */
  tokenProvider?: () => Promise<string>;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Request pipeline shared by every operation of the Training API. */
export class TrainingClientBase {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly tokenProvider: (() => Promise<string>) | undefined;
  private tokenFlight: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    const headers: Record<string, string> = { ...(options.headers ?? {}) };
    if (options.apiKey) {
      headers[API_KEY_HEADER] = options.apiKey;
    }
    this.headers = headers;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxDelayMs = options.maxDelayMs ?? 2_000;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.tokenProvider = options.tokenProvider;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query?: Record<string, QueryValue>
  ): URL {
    return resolveUrl(this.baseUrl, path, pathParams, query);
  }

  /** Drops the cached credential so the next request refreshes it. */
  invalidateToken(): void {
    this.tokenFlight = null;
  }

  /** Single-flight credential resolution shared by concurrent requests. */
  private async credential(): Promise<string | undefined> {
    const provider = this.tokenProvider;
    if (!provider) {
      return this.headers[API_KEY_HEADER];
    }
    if (this.tokenFlight === null) {
      const pending = provider().catch((error: unknown) => {
        this.tokenFlight = null;
        throw error;
      });
      this.tokenFlight = pending;
    }
    return this.tokenFlight;
  }

  /**
   * Runs one endpoint: builds the URL, sends the request and retries failures.
   *
   * The URL is built inside the returned promise so an unsafe path parameter
   * rejects the call instead of throwing synchronously.
   */
  protected async call<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue> = {},
    query?: Record<string, QueryValue>,
    body?: RequestBody,
    options: RequestOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
    return this.send<T>(url, method, path, body, options);
  }

  /** Performs one logical request with retries, timeouts and abort forwarding. */
  private async send<T>(
    url: URL,
    method: string,
    path: string,
    body: RequestBody | undefined,
    options: RequestOptions
  ): Promise<T> {
    for (let attempt = 0; ; attempt += 1) {
      const canRetry = attempt < this.maxRetries;
      if (options.signal?.aborted) {
        throw new Error("Request aborted");
      }
      const controller = new AbortController();
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        const token = await this.credential();
        if (token) {
          headers.set(API_KEY_HEADER, sanitizeHeaderValue(token));
        }
        headers.set("Accept", "application/json");
        const payload = encodeBody(body, headers);
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (response.status === 401) {
          this.invalidateToken();
        }
        if (RETRYABLE_STATUS.has(response.status) && canRetry) {
          await sleep(this.retryDelay(response, attempt), options.signal);
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (options.signal?.aborted) {
          throw new Error("Request aborted");
        }
        const timedOut = controller.signal.aborted;
        if (canRetry) {
          await sleep(this.backoff(attempt), options.signal);
          continue;
        }
        if (timedOut) {
          throw new Error(`Request timed out after ${this.timeoutMs}ms: ${method} ${path}`);
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  private retryDelay(response: Response, attempt: number): number {
    return retryDelay(response, attempt, this.baseDelayMs, this.maxDelayMs);
  }

  private backoff(attempt: number): number {
    return Math.min(backoffDelay(attempt, this.baseDelayMs), this.maxDelayMs);
  }
}
