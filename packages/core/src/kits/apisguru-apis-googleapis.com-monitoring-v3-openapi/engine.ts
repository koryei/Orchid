/**
 * Zero-dependency request engine for the Google Cloud Monitoring API v3.
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation funnels through one generic {@link MonitoringClient.call}, so
 * the endpoint surface is data (see `routes.ts`) rather than code.
 */
import { aborted, assertPath, cleanJson, headerValue, parseBody, parseRetryAfter, redact, sleep } from "./guards";
import {
  ApiError,
  TimeoutError,
  type ClientOptions,
  type FetchLike,
  type JsonObject,
  type Params,
  type QueryValue,
  type RequestOptions,
} from "./types";

export {
  ApiError,
  TimeoutError,
  type AccessTokenProvider,
  type ClientOptions,
  type EndpointSpec,
  type FetchLike,
  type JsonObject,
  type JsonValue,
  type Params,
  type QueryValue,
  type RequestOptions,
} from "./types";
export { SDK_ENDPOINTS, parseRow } from "./routes";
export { parseRetryAfter } from "./guards";

const DEFAULT_BASE_URL = "https://monitoring.googleapis.com";
const RETRYABLE = new Set([429, 502, 503, 504]);

/** Typed client for the Google Cloud Monitoring API v3. */
export class MonitoringClient {
  readonly baseUrl: string;
  private token: string | undefined;
  private readonly provider: ClientOptions["accessTokenProvider"];
  private inflight: Promise<string> | null = null;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxRetryAfterMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.accessToken;
    this.provider = options.accessTokenProvider;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxRetryAfterMs = options.maxRetryAfterMs ?? 2_000;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Number of token refreshes currently in flight (0 or 1). */
  get pendingRefreshes(): number {
    return this.inflight === null ? 0 : 1;
  }

  /** Drop the cached token so the next request refreshes it. */
  invalidateAccessToken(): void {
    this.token = undefined;
  }

  /** Resolve the bearer token, collapsing concurrent callers onto one refresh. */
  async getAccessToken(): Promise<string | undefined> {
    if (this.token !== undefined) {
      return this.token;
    }
    if (this.provider === undefined) {
      return undefined;
    }
    if (this.inflight === null) {
      const provider = this.provider;
      const pending = (async (): Promise<string> => provider())();
      this.inflight = pending;
      try {
        const token = await pending;
        this.token = token;
        return token;
      } finally {
        if (this.inflight === pending) {
          this.inflight = null;
        }
      }
    }
    return this.inflight;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    assertPath(relative);
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (Array.isArray(value)) {
        for (const entry of value) {
          url.searchParams.append(key, entry);
        }
      } else {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Generic request function: every operation funnels through here. */
  async call<T>(
    method: string,
    path: string,
    params: Params = {},
    body?: JsonObject,
    options: RequestOptions = {}
  ): Promise<T> {
    const query: Record<string, QueryValue> = { ...params, ...options.query };
    if (this.apiKey !== undefined) {
      query.key = this.apiKey;
    }
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(cleanJson(body));
    const { signal } = options;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (aborted(signal)) {
        throw new TimeoutError(this.timeoutMs);
      }
      const token = await this.getAccessToken();
      if (aborted(signal)) {
        throw new Error("Request aborted by caller");
      }
      const controller = new AbortController();
      const state = { timedOut: false };
      const timer = setTimeout(() => {
        state.timedOut = true;
        controller.abort();
      }, this.timeoutMs);
      const forward = (): void => controller.abort();
      signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, headerValue(value));
        }
        headers.set("Accept", "application/json");
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${headerValue(token)}`);
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return parsed as T;
        }
        const message = redact(`HTTP ${response.status} for ${method} ${path}`, [token, this.apiKey]);
        if (response.status === 401 && this.provider !== undefined && attempt < this.maxRetries) {
          this.invalidateAccessToken();
          continue;
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          const after = parseRetryAfter(response.headers.get("Retry-After"));
          await sleep(after !== null && after > 0 ? Math.min(after, this.maxRetryAfterMs) : this.backoff(attempt));
          continue;
        }
        throw new ApiError(message, response.status, cleanJson(parsed));
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (state.timedOut) {
          throw new TimeoutError(this.timeoutMs);
        }
        if (aborted(signal)) {
          throw error instanceof Error ? error : new Error("Request aborted by caller");
        }
        const message = error instanceof Error ? error.message : "Request failed";
        lastError = new Error(redact(message, [token, this.apiKey]));
        if (attempt < this.maxRetries) {
          await sleep(this.backoff(attempt));
          continue;
        }
        throw lastError;
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forward);
      }
    }
    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private backoff(attempt: number): number {
    return Math.min(this.baseDelayMs * 2 ** attempt, this.maxRetryAfterMs);
  }
}

/** Convenience factory mirroring `new MonitoringClient(options)`. */
export function createClient(options: ClientOptions = {}): MonitoringClient {
  return new MonitoringClient(options);
}
