/**
 * Zero-dependency TypeScript SDK for the Twilio SendGrid v3 Web API
 * (`apisguru-apis-sendgrid.com-1.0.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Chaos-hardened: abortable backoff, Retry-After (seconds or HTTP-date),
 * single-flight OAuth token refresh, path-traversal and CRLF guards.
 */
import endpointRows from "./endpoints.json";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document (334 operations). */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = endpointRows.map((row) => ({
  method: row[0] ?? "",
  path: row[1] ?? "",
  operationId: row[2] ?? "",
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path or body parameter. */
export type ParamValue = string | number | boolean | null | undefined;

/** Per-request input: path params, query params, JSON body and transport controls. */
export interface RequestInput {
  /** Values substituted into `{placeholder}` segments of the endpoint path. */
  path?: Record<string, ParamValue>;
  /** Query-string parameters (undefined/null values are dropped). */
  query?: Record<string, QueryValue>;
  /** JSON request body. */
  body?: unknown;
  /** Additional per-call headers. */
  headers?: Record<string, string>;
  /** Caller cancellation signal. */
  signal?: AbortSignal;
}

/** Parsed HTTP response returned by {@link OrchidClient.request}. */
export interface ApiResponse<T = unknown> {
  readonly status: number;
  readonly headers: Headers;
  readonly data: T;
}

/** Single-flight OAuth token source. `refresh` must be safe to call concurrently. */
export interface OAuthOptions {
  /** Fetch a fresh access token. Concurrent callers share one invocation. */
  refresh: () => Promise<string>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Static bearer token used for the `Authorization` header. */
  apiKey?: string;
  /** OAuth token source, used when no static `apiKey` is configured. */
  oauth?: OAuthOptions;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 100). */
  baseDelayMs?: number;
  /** Upper bound for any single backoff delay in milliseconds (default 2000). */
  maxDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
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

/** Error thrown when a request exceeds its per-attempt timeout. */
export class TimeoutError extends Error {
  readonly timeoutMs: number;

  constructor(timeoutMs: number) {
    super(`Request timed out after ${timeoutMs}ms`);
    this.name = "TimeoutError";
    this.timeoutMs = timeoutMs;
  }
}

const DEFAULT_BASE_URL = "http://api.sendgrid.com/v3";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const HTTP_METHODS = new Set(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"]);

function abortError(): Error {
  const error = new Error("The operation was aborted");
  error.name = "AbortError";
  return error;
}

/** Header values must never smuggle CR/LF sequences. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Substitute `{name}` segments and percent-encode every provided value. */
export function fillPath(template: string, params: Record<string, ParamValue> = {}): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = Object.hasOwn(params, key) ? params[key] : undefined;
    if (value === undefined || value === null) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeURIComponent(String(value));
  });
}

function parseBody(text: string, contentType: string, ok: boolean): unknown {
  if (text.trim().length === 0) {
    return undefined;
  }
  if (!contentType.includes("json") && !/^[[{]/.test(text.trim())) {
    return text;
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

/**
 * Typed client for the Twilio SendGrid v3 Web API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.SENDGRID_API_KEY });
 * const { data } = await client.get("/api_keys");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly oauth: OAuthOptions | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;
  private readonly fetchFn: FetchLike;
  private token: string | null = null;
  private pendingToken: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.oauth = options.oauth;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 100;
    this.maxDelayMs = options.maxDelayMs ?? 2_000;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Look up an OpenAPI operation by operationId. */
  endpoint(operationId: string): EndpointSpec | undefined {
    return SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const originUrl = new URL(base);
    if (originUrl.protocol !== "https:" && originUrl.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${originUrl.protocol}`);
    }
    const url = new URL(`${base}${relative}`);
    if (url.origin !== originUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const basePath = originUrl.pathname.replace(/\/+$/, "");
    if (basePath !== "" && url.pathname !== basePath && !url.pathname.startsWith(`${basePath}/`)) {
      throw new Error("Path traversal outside API base path blocked");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Execute any OpenAPI operation by HTTP method and templated path. */
  async request<T = unknown>(method: string, path: string, input: RequestInput = {}): Promise<ApiResponse<T>> {
    const upper = method.toUpperCase();
    if (!HTTP_METHODS.has(upper)) {
      throw new Error(`Unsupported HTTP method: ${method}`);
    }
    const url = this.buildUrl(fillPath(path, input.path), input.query);
    const callerSignal = input.signal;
    if (callerSignal?.aborted) {
      throw abortError();
    }

    let attempt = 0;
    let authRetries = this.oauth ? 1 : 0;
    let lastError: unknown = null;
    while (true) {
      if (callerSignal?.aborted) {
        throw abortError();
      }
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      callerSignal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = await this.buildHeaders(input);
        const init: RequestInit = { method: upper, headers, signal: controller.signal };
        if (input.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(input.body);
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const data = parseBody(text, response.headers.get("Content-Type") ?? "", response.ok);
        if (response.ok) {
          return { status: response.status, headers: response.headers, data: data as T };
        }
        if (response.status === 401 && authRetries > 0) {
          authRetries -= 1;
          this.invalidateToken();
          continue;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const delay = this.retryDelay(response, attempt);
          attempt += 1;
          await this.sleep(delay, callerSignal);
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${upper} ${url.pathname}`, response.status, data);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (callerSignal?.aborted) {
          throw abortError();
        }
        lastError = timedOut ? new TimeoutError(this.timeoutMs) : error;
        if (attempt < this.maxRetries) {
          attempt += 1;
          await this.sleep(this.backoff(attempt), callerSignal);
          continue;
        }
        throw lastError;
      } finally {
        clearTimeout(timer);
        callerSignal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  /** Shorthand for a GET request. */
  get<T = unknown>(path: string, input: RequestInput = {}): Promise<ApiResponse<T>> {
    return this.request<T>("GET", path, input);
  }

  /** Shorthand for a POST request. */
  post<T = unknown>(path: string, input: RequestInput = {}): Promise<ApiResponse<T>> {
    return this.request<T>("POST", path, input);
  }

  /** Shorthand for a PUT request. */
  put<T = unknown>(path: string, input: RequestInput = {}): Promise<ApiResponse<T>> {
    return this.request<T>("PUT", path, input);
  }

  /** Shorthand for a PATCH request. */
  patch<T = unknown>(path: string, input: RequestInput = {}): Promise<ApiResponse<T>> {
    return this.request<T>("PATCH", path, input);
  }

  /** Shorthand for a DELETE request. */
  delete<T = unknown>(path: string, input: RequestInput = {}): Promise<ApiResponse<T>> {
    return this.request<T>("DELETE", path, input);
  }

  private async buildHeaders(input: RequestInput): Promise<Headers> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    for (const [key, value] of Object.entries(input.headers ?? {})) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    if (!headers.has("Authorization")) {
      const token = await this.accessToken();
      if (token !== null) {
        headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
      }
    }
    headers.set("Accept", "application/json");
    return headers;
  }

  /** Single-flight token acquisition: concurrent callers share one refresh. */
  private accessToken(): Promise<string | null> {
    if (this.apiKey !== undefined) {
      return Promise.resolve(this.apiKey);
    }
    if (this.oauth === undefined) {
      return Promise.resolve(null);
    }
    if (this.token !== null) {
      return Promise.resolve(this.token);
    }
    if (this.pendingToken === null) {
      const oauth = this.oauth;
      this.pendingToken = oauth.refresh().then(
        (token) => {
          this.token = token;
          this.pendingToken = null;
          return token;
        },
        (error: unknown) => {
          this.pendingToken = null;
          throw error;
        }
      );
    }
    return this.pendingToken;
  }

  private invalidateToken(): void {
    this.token = null;
  }

  private backoff(attempt: number): number {
    return Math.min(this.baseDelayMs * attempt, this.maxDelayMs);
  }

  private retryDelay(response: Response, attempt: number): number {
    const raw = response.headers.get("Retry-After");
    if (raw !== null && raw.trim() !== "") {
      const seconds = Number(raw);
      if (Number.isFinite(seconds) && seconds >= 0) {
        return Math.min(seconds * 1000, this.maxDelayMs);
      }
      const date = Date.parse(raw);
      if (Number.isFinite(date)) {
        return Math.min(Math.max(date - Date.now(), 0), this.maxDelayMs);
      }
    }
    return this.backoff(attempt + 1);
  }

  /** Backoff sleep that resolves early when the caller aborts. */
  private sleep(ms: number, signal?: AbortSignal): Promise<void> {
    return new Promise<void>((resolve) => {
      if (ms <= 0 || signal?.aborted) {
        resolve();
        return;
      }
      const onAbort = (): void => {
        clearTimeout(timer);
        resolve();
      };
      const timer = setTimeout(() => {
        signal?.removeEventListener("abort", onAbort);
        resolve();
      }, ms);
      signal?.addEventListener("abort", onAbort, { once: true });
    });
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
