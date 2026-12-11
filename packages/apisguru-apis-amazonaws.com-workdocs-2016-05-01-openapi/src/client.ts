import { SDK_ENDPOINTS, type HttpMethod, type SdkEndpoint } from "./endpoints";

/** Construction options for {@link OrchidClient}. */
export interface ClientOptions {
  /** Base URL of the WorkDocs endpoint, e.g. `https://workdocs.us-east-1.amazonaws.com`. */
  readonly baseUrl?: string;
  /** WorkDocs authentication token sent as the `Authentication` header. */
  readonly authentication?: string;
  /** Extra headers merged into every request (e.g. SigV4 headers). */
  readonly headers?: Readonly<Record<string, string>>;
  /** Injectable fetch implementation; defaults to the global `fetch`. */
  readonly fetch?: typeof fetch;
  /** Per-request timeout in milliseconds; 0 disables the timeout. */
  readonly timeoutMs?: number;
  /** Retry policy for transient failures (429/5xx). */
  readonly retry?: RetryOptions;
}

/** Bounded exponential backoff policy for transient HTTP failures. */
export interface RetryOptions {
  /** Maximum attempts including the first one. */
  readonly attempts?: number;
  /** Base delay in milliseconds. */
  readonly baseDelayMs?: number;
  /** Upper bound for a single delay in milliseconds. */
  readonly maxDelayMs?: number;
  /** Multiplier applied per attempt. */
  readonly factor?: number;
}

/** Values substituted into `{Placeholder}` path segments and appended as query values. */
export type PathParams = Readonly<Record<string, string | number>>;

/** Query string values; arrays are repeated and `undefined` entries are skipped. */
export type QueryParams = Readonly<Record<string, string | number | boolean | readonly (string | number)[] | undefined>>;

/** Everything a single call may carry. */
export interface RequestOptions {
  /** Values for the `{Placeholder}` segments of the path. */
  readonly pathParams?: PathParams;
  /** Query string parameters. */
  readonly query?: QueryParams;
  /** JSON request body. */
  readonly body?: unknown;
  /** Extra headers for this call only. */
  readonly headers?: Readonly<Record<string, string>>;
  /** Abort signal cancelling this call. */
  readonly signal?: AbortSignal;
}

/** Parsed HTTP response returned by the generic request function. */
export interface ApiResponse<T = unknown> {
  /** HTTP status code. */
  readonly status: number;
  /** Response headers. */
  readonly headers: Headers;
  /** Parsed JSON body, raw text body, or `undefined` for empty responses. */
  readonly data: T;
}

/** Error raised for non-2xx responses and exhausted retries. */
export class ApiError extends Error {
  /** HTTP status code (0 when the failure was transport-level). */
  readonly status: number;
  /** Parsed error payload, when the server returned one. */
  readonly details: unknown;

  constructor(message: string, status: number, details: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

const DEFAULT_BASE_URL = "https://workdocs.us-east-1.amazonaws.com";
const DEFAULT_ATTEMPTS = 3;
const DEFAULT_BASE_DELAY_MS = 100;
const DEFAULT_MAX_DELAY_MS = 2_000;
const DEFAULT_FACTOR = 2;
const RETRYABLE_STATUS = new Set([408, 425, 429, 500, 502, 503, 504]);

/** Substitute `{Placeholder}` segments, rejecting any unresolved or unsafe values. */
export function buildPath(template: string, pathParams: PathParams = {}): string {
  const filled = template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams[name];
    if (value === undefined || value === null || `${value}`.length === 0) {
      throw new ApiError(`Missing path parameter "${name}" for ${template}`, 0, { parameter: name });
    }
    return encodeURIComponent(String(value));
  });
  const hashIndex = filled.indexOf("#");
  return hashIndex < 0 ? filled : filled.slice(0, hashIndex);
}

/** Serialise query parameters, repeating arrays and skipping `undefined`. */
export function buildQuery(query: QueryParams = {}): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined) continue;
    if (Array.isArray(value)) {
      for (const entry of value) search.append(key, String(entry));
    } else {
      search.append(key, String(value));
    }
  }
  const serialised = search.toString();
  return serialised.length > 0 ? `?${serialised}` : "";
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function retryAfterMs(headers: Headers): number | undefined {
  const raw = headers.get("retry-after");
  if (!raw) return undefined;
  const seconds = Number(raw);
  if (Number.isFinite(seconds) && seconds >= 0) return seconds * 1_000;
  const date = Date.parse(raw);
  return Number.isFinite(date) ? Math.max(0, date - Date.now()) : undefined;
}

async function parseBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

/**
 * Zero-dependency Amazon WorkDocs SDK client built on `fetch`, `URL`,
 * `Headers` and `AbortController` only.
 */
export class OrchidClient {
  /** Normalised base URL without a trailing slash. */
  readonly baseUrl: string;
  /** Authentication header value, when configured. */
  readonly authentication: string | undefined;
  /** Static headers applied to every request. */
  readonly defaultHeaders: Readonly<Record<string, string>>;
  /** Retry policy in force for this client. */
  readonly retry: Required<RetryOptions>;
  private readonly fetchImpl: typeof fetch;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.authentication = options.authentication;
    this.defaultHeaders = options.headers ?? {};
    this.fetchImpl = options.fetch ?? globalThis.fetch.bind(globalThis);
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.retry = {
      attempts: options.retry?.attempts ?? DEFAULT_ATTEMPTS,
      baseDelayMs: options.retry?.baseDelayMs ?? DEFAULT_BASE_DELAY_MS,
      maxDelayMs: options.retry?.maxDelayMs ?? DEFAULT_MAX_DELAY_MS,
      factor: options.retry?.factor ?? DEFAULT_FACTOR,
    };
  }

  /** Build the absolute URL for an endpoint, including query parameters. */
  buildUrl(path: string, pathParams: PathParams = {}, query: QueryParams = {}): string {
    return `${this.baseUrl}${buildPath(path, pathParams)}${buildQuery(query)}`;
  }

  /**
   * The one generic request function: every endpoint is executed through it.
   * Retries idempotent-safe transient failures with exponential backoff and
   * honours `Retry-After`.
   */
  async request<T = unknown>(
    method: HttpMethod,
    path: string,
    options: RequestOptions = {}
  ): Promise<ApiResponse<T>> {
    const url = this.buildUrl(path, options.pathParams ?? {}, options.query ?? {});
    const headers = new Headers({ accept: "application/json", ...this.defaultHeaders, ...options.headers });
    if (this.authentication !== undefined) headers.set("authentication", this.authentication);
    const hasBody = options.body !== undefined;
    if (hasBody) headers.set("content-type", "application/json");

    const attempts = Math.max(1, this.retry.attempts);
    let lastError: ApiError | undefined;

    for (let attempt = 1; attempt <= attempts; attempt++) {
      const controller = new AbortController();
      const timer =
        this.timeoutMs > 0 ? setTimeout(() => controller.abort(new Error("Request timed out")), this.timeoutMs) : undefined;
      const onAbort = (): void => controller.abort(options.signal?.reason);
      if (options.signal) {
        if (options.signal.aborted) onAbort();
        else options.signal.addEventListener("abort", onAbort, { once: true });
      }
      try {
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: hasBody ? JSON.stringify(options.body) : undefined,
          signal: controller.signal,
        });
        const data = await parseBody(response);
        if (response.ok) return { status: response.status, headers: response.headers, data: data as T };
        const error = new ApiError(
          `${method} ${path} failed with ${response.status}`,
          response.status,
          data
        );
        if (!RETRYABLE_STATUS.has(response.status) || attempt === attempts) throw error;
        lastError = error;
        const retryAfter = retryAfterMs(response.headers);
        const backoff = Math.min(
          this.retry.maxDelayMs,
          this.retry.baseDelayMs * this.retry.factor ** (attempt - 1)
        );
        await sleep(retryAfter ?? backoff);
      } catch (error) {
        if (error instanceof ApiError) {
          if (error.status > 0) throw error;
          lastError = error;
        } else {
          const message = error instanceof Error ? error.message : "Network request failed";
          lastError = new ApiError(message, 0, { cause: message });
        }
        if (attempt === attempts) throw lastError;
        const backoff = Math.min(
          this.retry.maxDelayMs,
          this.retry.baseDelayMs * this.retry.factor ** (attempt - 1)
        );
        await sleep(backoff);
      } finally {
        if (timer !== undefined) clearTimeout(timer);
        options.signal?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError ?? new ApiError(`${method} ${path} failed`, 0, undefined);
  }

  /** Find a table row by operationId and execute it. */
  async callOperation<T = unknown>(operationId: string, options: RequestOptions = {}): Promise<ApiResponse<T>> {
    const endpoint: SdkEndpoint | undefined = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!endpoint) throw new ApiError(`Unknown operation "${operationId}"`, 0, { operationId });
    return this.request<T>(endpoint.method, endpoint.path, options);
  }

  /** Create one bound method per OpenAPI operation, keyed by operationId. */
  operations(): Record<string, <T = unknown>(options?: RequestOptions) => Promise<ApiResponse<T>>> {
    const bound: Record<string, <T = unknown>(options?: RequestOptions) => Promise<ApiResponse<T>>> = {};
    for (const endpoint of SDK_ENDPOINTS) {
      bound[endpoint.operationId] = <T = unknown>(options: RequestOptions = {}) =>
        this.request<T>(endpoint.method, endpoint.path, options);
    }
    return bound;
  }
}

export { SDK_ENDPOINTS };
export type { SdkEndpoint, HttpMethod };
