/**
 * Zero-dependency TypeScript SDK for the Azure API Management data-plane
 * "Reports" API (2017-03-01 preview).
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
  { method: "GET", path: "/reports/byApi", operationId: "Reports_ListByApi" },
  { method: "GET", path: "/reports/byGeo", operationId: "Reports_ListByGeo" },
  { method: "GET", path: "/reports/byOperation", operationId: "Reports_ListByOperation" },
  { method: "GET", path: "/reports/byProduct", operationId: "Reports_ListByProduct" },
  { method: "GET", path: "/reports/byRequest", operationId: "Reports_ListByRequest" },
  { method: "GET", path: "/reports/bySubscription", operationId: "Reports_ListBySubscription" },
  { method: "GET", path: "/reports/byTime", operationId: "Reports_ListByTime" },
  { method: "GET", path: "/reports/byUser", operationId: "Reports_ListByUser" },
];

/** Default API version of the OpenAPI document. */
export const DEFAULT_API_VERSION = "2017-03-01";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Report data record. */
export interface ReportRecordContract {
  readonly name?: string;
  readonly timestamp?: string;
  readonly interval?: string;
  readonly country?: string;
  readonly region?: string;
  readonly zip?: string;
  readonly userId?: string;
  readonly productId?: string;
  readonly apiId?: string;
  readonly operationId?: string;
  readonly apiRegion?: string;
  readonly subscriptionId?: string;
  readonly callCountSuccess?: number;
  readonly callCountBlocked?: number;
  readonly callCountFailed?: number;
  readonly callCountOther?: number;
  readonly callCountTotal?: number;
  readonly bandwidth?: number;
  readonly cacheHitCount?: number;
  readonly cacheMissCount?: number;
  readonly apiTimeAvg?: number;
  readonly apiTimeMin?: number;
  readonly apiTimeMax?: number;
  readonly serviceTimeAvg?: number;
  readonly serviceTimeMin?: number;
  readonly serviceTimeMax?: number;
}

/** Paged Report records list representation. */
export interface ReportCollection {
  readonly value?: readonly ReportRecordContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Request Report data. */
export interface RequestReportRecordContract {
  readonly apiId?: string;
  readonly operationId?: string;
  readonly productId?: string;
  readonly userId?: string;
  readonly method?: string;
  readonly url?: string;
  readonly ipAddress?: string;
  readonly backendResponseCode?: string;
  readonly responseCode?: number;
  readonly responseSize?: number;
  readonly timestamp?: string;
  readonly cache?: string;
  readonly apiTime?: number;
  readonly serviceTime?: number;
  readonly apiRegion?: string;
  readonly subscriptionId?: string;
  readonly requestId?: string;
  readonly requestSize?: number;
}

/** Paged Request Report records list representation. */
export interface RequestReportCollection {
  readonly value?: readonly RequestReportRecordContract[];
  readonly count?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, e.g. `https://myapimservice.management.azure-api.net`. */
  baseUrl?: string;
  /** Default `api-version` query value (default `2017-03-01`). */
  apiVersion?: string;
  /** Credential sent in the `Authorization` header (the spec's `apim_key`). */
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
  readonly signal?: AbortSignal;
  /** Overrides the client `api-version` for this call. */
  readonly apiVersion?: string;
}

/** Query parameters shared by every report operation. */
export interface ReportQueryParams {
  /** OData filter, e.g. `timestamp ge datetime'2017-06-01T00:00:00'`. */
  readonly filter?: string;
  /** Number of records to return (minimum 1). */
  readonly top?: number;
  /** Number of records to skip (minimum 0). */
  readonly skip?: number;
}

/** Parameters of `Reports_ListByApi`. */
export interface ListByApiParams extends ReportQueryParams {
  /** The filter to apply on the operation (required by the spec). */
  readonly filter: string;
}

/** Parameters of `Reports_ListByGeo`. */
export type ListByGeoParams = ReportQueryParams;

/** Parameters of `Reports_ListByOperation`. */
export interface ListByOperationParams extends ReportQueryParams {
  /** The filter to apply on the operation (required by the spec). */
  readonly filter: string;
}

/** Parameters of `Reports_ListByProduct`. */
export interface ListByProductParams extends ReportQueryParams {
  /** The filter to apply on the operation (required by the spec). */
  readonly filter: string;
}

/** Parameters of `Reports_ListByRequest`. */
export interface ListByRequestParams extends ReportQueryParams {
  /** The filter to apply on the operation (required by the spec). */
  readonly filter: string;
}

/** Parameters of `Reports_ListBySubscription`. */
export type ListBySubscriptionParams = ReportQueryParams;

/** Parameters of `Reports_ListByTime`. */
export interface ListByTimeParams extends ReportQueryParams {
  /** ISO 8601 aggregation interval, a non-zero multiple of 15 minutes. */
  readonly interval: string;
}

/** Parameters of `Reports_ListByUser`. */
export interface ListByUserParams extends ReportQueryParams {
  /** The filter to apply on the operation (required by the spec). */
  readonly filter: string;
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

const DEFAULT_BASE_URL = "https://azure.local";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const INTERVAL_PATTERN = /^P(?=\d|T\d)(?:\d+Y)?(?:\d+M)?(?:\d+D)?(?:T(?:\d+H)?(?:\d+M)?(?:\d+(?:\.\d+)?S)?)?$/;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePath(value: string): string {
  if (/[?#\\]/.test(value) || value.includes("..") || /\s/.test(value)) {
    throw new Error(`Unsafe path segment: ${value}`);
  }
  return value;
}

function assertInterval(interval: string): string {
  if (!INTERVAL_PATTERN.test(interval)) {
    throw new Error(`Invalid interval: ${interval}`);
  }
  return interval;
}

function assertFilter(filter: string): string {
  if (filter.trim().length === 0) {
    throw new Error("Invalid $filter: must be non-empty");
  }
  return filter;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError(`Malformed JSON response (${status})`, status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure API Management data-plane Reports API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: key, baseUrl: "https://svc.management.azure-api.net" });
 * const page = await client.listByApi({ filter: "timestamp ge datetime'2017-06-01T00:00:00'" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${sanitizePath(path.startsWith("/") ? path : `/${path}`)}`);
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

  /** `GET /reports/byApi` */
  async listByApi(params: ListByApiParams, options: RequestOptions = {}): Promise<ReportCollection> {
    return this.request<ReportCollection>(
      "/reports/byApi",
      this.reportQuery(params, assertFilter(params.filter)),
      options
    );
  }

  /** `GET /reports/byUser` */
  async listByUser(params: ListByUserParams, options: RequestOptions = {}): Promise<ReportCollection> {
    return this.request<ReportCollection>(
      "/reports/byUser",
      this.reportQuery(params, assertFilter(params.filter)),
      options
    );
  }

  /** `GET /reports/byOperation` */
  async listByOperation(
    params: ListByOperationParams,
    options: RequestOptions = {}
  ): Promise<ReportCollection> {
    return this.request<ReportCollection>(
      "/reports/byOperation",
      this.reportQuery(params, assertFilter(params.filter)),
      options
    );
  }

  /** `GET /reports/byProduct` */
  async listByProduct(params: ListByProductParams, options: RequestOptions = {}): Promise<ReportCollection> {
    return this.request<ReportCollection>(
      "/reports/byProduct",
      this.reportQuery(params, assertFilter(params.filter)),
      options
    );
  }

  /** `GET /reports/byGeo` */
  async listByGeo(params: ListByGeoParams = {}, options: RequestOptions = {}): Promise<ReportCollection> {
    return this.request<ReportCollection>("/reports/byGeo", this.reportQuery(params, params.filter), options);
  }

  /** `GET /reports/bySubscription` */
  async listBySubscription(
    params: ListBySubscriptionParams = {},
    options: RequestOptions = {}
  ): Promise<ReportCollection> {
    return this.request<ReportCollection>(
      "/reports/bySubscription",
      this.reportQuery(params, params.filter),
      options
    );
  }

  /** `GET /reports/byTime` */
  async listByTime(params: ListByTimeParams, options: RequestOptions = {}): Promise<ReportCollection> {
    return this.request<ReportCollection>(
      "/reports/byTime",
      { ...this.reportQuery(params, params.filter), interval: assertInterval(params.interval) },
      options
    );
  }

  /** `GET /reports/byRequest` */
  async listByRequest(
    params: ListByRequestParams,
    options: RequestOptions = {}
  ): Promise<RequestReportCollection> {
    return this.request<RequestReportCollection>(
      "/reports/byRequest",
      this.reportQuery(params, assertFilter(params.filter)),
      options
    );
  }

  private reportQuery(params: ReportQueryParams, filter: string | undefined): Record<string, QueryValue> {
    if (params.top !== undefined && params.top < 1) {
      throw new Error("Invalid $top: must be >= 1");
    }
    if (params.skip !== undefined && params.skip < 0) {
      throw new Error("Invalid $skip: must be >= 0");
    }
    return { $filter: filter, $top: params.top, $skip: params.skip };
  }

  private async request<T>(
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { ...query, "api-version": options.apiVersion ?? this.apiVersion });
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(this.accessToken));
        }

        const response = await this.fetchFn(url, { method: "GET", headers, signal: controller.signal });
        const parsed = parseBody(await response.text(), response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for GET ${path}`, response.status, parsed);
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
    throw new Error(`Request failed: GET ${path}`);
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
