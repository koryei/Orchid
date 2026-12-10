/**
 * Zero-dependency TypeScript SDK for the eBay Analytics API
 * (`apisguru-apis-ebay.com-developer-analytics-v1_beta.0.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/rate_limit/", operationId: "getRateLimits" },
  { method: "GET", path: "/user_rate_limit/", operationId: "getUserRateLimits" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** API context filter accepted by the rate-limit methods. */
export type ApiContext = "buy" | "sell" | "commerce" | "developer" | "tradingapi";

/** This type defines a "rate": quota, remaining calls, reset time and window length. */
export interface Rate {
  readonly limit?: number;
  readonly remaining?: number;
  readonly reset?: string;
  readonly timeWindow?: number;
}

/** This type defines the resource (API method) for which the rate-limit data applies. */
export interface Resource {
  readonly name?: string;
  readonly rates?: readonly Rate[];
}

/** This type defines the API and its resources for which rate-limit data is returned. */
export interface RateLimit {
  readonly apiContext?: string;
  readonly apiName?: string;
  readonly apiVersion?: string;
  readonly resources?: readonly Resource[];
}

/** Response of `getRateLimits` and `getUserRateLimits`. */
export interface RateLimitsResponse {
  readonly rateLimits?: readonly RateLimit[];
}

/** A name/value pair describing an error condition. */
export interface ErrorParameter {
  readonly name?: string;
  readonly value?: string;
}

/** The type that defines the fields that can be returned in an error. */
export interface ErrorInfo {
  readonly category?: string;
  readonly domain?: string;
  readonly errorId?: number;
  readonly inputRefIds?: readonly string[];
  readonly longMessage?: string;
  readonly message?: string;
  readonly outputRefIds?: readonly string[];
  readonly parameters?: readonly ErrorParameter[];
  readonly subdomain?: string;
}

/** Query parameters shared by both rate-limit methods. */
export interface RateLimitQuery {
  /** Filters the result to a single API context, e.g. `buy` or `tradingapi`. */
  api_context?: ApiContext;
  /** Filters the result to the named API, e.g. `browse` or `inventory`. */
  api_name?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth2 access token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
  /** Overrides the client timeout for this call only. */
  timeoutMs?: number;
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

const DEFAULT_BASE_URL = "https://api.ebay.com/developer/analytics/v1_beta";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const ABSOLUTE_URL = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;

function sanitizeHeaderValue(value: string): string {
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

/**
 * Typed client for the eBay Analytics API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.EBAY_ACCESS_TOKEN });
 * const limits = await client.getRateLimits({ api_context: "sell" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (path.startsWith("//") || ABSOLUTE_URL.test(path)) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /rate_limit/` — call-limit and utilization data for an application. */
  async getRateLimits(
    query: RateLimitQuery = {},
    options: RequestOptions = {}
  ): Promise<RateLimitsResponse> {
    return this.request<RateLimitsResponse>("GET", "/rate_limit/", { ...query }, options);
  }

  /** `GET /user_rate_limit/` — call-limit and utilization data for an application user. */
  async getUserRateLimits(
    query: RateLimitQuery = {},
    options: RequestOptions = {}
  ): Promise<RateLimitsResponse> {
    return this.request<RateLimitsResponse>("GET", "/user_rate_limit/", { ...query }, options);
  }

  /** Execute a request against a known endpoint path with retries and timeouts. */
  async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const timeout = options.timeoutMs ?? this.timeoutMs;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeout);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
