/**
 * Zero-dependency TypeScript SDK for the Azure API Management Reports API
 * (`apisguru-apis-azure.com-apimanagement-apimreports-2018-01-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

const BY_API_PATH = `${SERVICE_PATH}/reports/byApi`;
const BY_GEO_PATH = `${SERVICE_PATH}/reports/byGeo`;
const BY_OPERATION_PATH = `${SERVICE_PATH}/reports/byOperation`;
const BY_PRODUCT_PATH = `${SERVICE_PATH}/reports/byProduct`;
const BY_REQUEST_PATH = `${SERVICE_PATH}/reports/byRequest`;
const BY_SUBSCRIPTION_PATH = `${SERVICE_PATH}/reports/bySubscription`;
const BY_TIME_PATH = `${SERVICE_PATH}/reports/byTime`;
const BY_USER_PATH = `${SERVICE_PATH}/reports/byUser`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: BY_API_PATH, operationId: "Reports_ListByApi" },
  { method: "GET", path: BY_GEO_PATH, operationId: "Reports_ListByGeo" },
  { method: "GET", path: BY_OPERATION_PATH, operationId: "Reports_ListByOperation" },
  { method: "GET", path: BY_PRODUCT_PATH, operationId: "Reports_ListByProduct" },
  { method: "GET", path: BY_REQUEST_PATH, operationId: "Reports_ListByRequest" },
  { method: "GET", path: BY_SUBSCRIPTION_PATH, operationId: "Reports_ListBySubscription" },
  { method: "GET", path: BY_TIME_PATH, operationId: "Reports_ListByTime" },
  { method: "GET", path: BY_USER_PATH, operationId: "Reports_ListByUser" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Report data shared by every report endpoint. */
export interface ReportRecordContract {
  /** API identifier path. /apis/{apiId} */
  readonly apiId?: string;
  /** API region identifier. */
  readonly apiRegion?: string;
  /** Average time it took to process request. */
  readonly apiTimeAvg?: number;
  /** Maximum time it took to process request. */
  readonly apiTimeMax?: number;
  /** Minimum time it took to process request. */
  readonly apiTimeMin?: number;
  /** Bandwidth consumed. */
  readonly bandwidth?: number;
  /** Number of times when content was served from cache policy. */
  readonly cacheHitCount?: number;
  /** Number of times content was fetched from backend. */
  readonly cacheMissCount?: number;
  /** Number of calls blocked due to invalid credentials. */
  readonly callCountBlocked?: number;
  /** Number of calls failed due to proxy or backend errors. */
  readonly callCountFailed?: number;
  /** Number of other calls. */
  readonly callCountOther?: number;
  /** Number of successful calls. */
  readonly callCountSuccess?: number;
  /** Total number of calls. */
  readonly callCountTotal?: number;
  /** Country to which this record data is related. */
  readonly country?: string;
  /** Length of aggregation period (ISO 8601 duration). */
  readonly interval?: string;
  /** Product, API, operation or developer name depending on the report endpoint. */
  readonly name?: string;
  /** Operation identifier path. /apis/{apiId}/operations/{operationId} */
  readonly operationId?: string;
  /** Product identifier path. /products/{productId} */
  readonly productId?: string;
  /** Country region to which this record data is related. */
  readonly region?: string;
  /** Average time it took to process request on backend. */
  readonly serviceTimeAvg?: number;
  /** Maximum time it took to process request on backend. */
  readonly serviceTimeMax?: number;
  /** Minimum time it took to process request on backend. */
  readonly serviceTimeMin?: number;
  /** Subscription identifier path. /subscriptions/{subscriptionId} */
  readonly subscriptionId?: string;
  /** Start of aggregation period. */
  readonly timestamp?: string;
  /** User identifier path. /users/{userId} */
  readonly userId?: string;
  /** Zip code to which this record data is related. */
  readonly zip?: string;
}

/** Paged Report records list representation. */
export interface ReportCollection {
  /** Total record count number across all pages. */
  readonly count?: number;
  /** Next page link if any. */
  readonly nextLink?: string;
  /** Page values. */
  readonly value?: readonly ReportRecordContract[];
}

/** Request Report data. */
export interface RequestReportRecordContract {
  /** API identifier path. /apis/{apiId} */
  readonly apiId?: string;
  /** Azure region where the gateway that processed this request is located. */
  readonly apiRegion?: string;
  /** The total time it took to process this request. */
  readonly apiTime?: number;
  /** The HTTP status code received by the gateway from the backend. */
  readonly backendResponseCode?: string;
  /** Cache involvement: none, hit or miss. */
  readonly cache?: string;
  /** The client IP address associated with this request. */
  readonly ipAddress?: string;
  /** The HTTP method associated with this request. */
  readonly method?: string;
  /** Operation identifier path. /apis/{apiId}/operations/{operationId} */
  readonly operationId?: string;
  /** Product identifier path. /products/{productId} */
  readonly productId?: string;
  /** Request Identifier. */
  readonly requestId?: string;
  /** The size of this request. */
  readonly requestSize?: number;
  /** The HTTP status code returned by the gateway. */
  readonly responseCode?: number;
  /** The size of the response returned by the gateway. */
  readonly responseSize?: number;
  /** Time it took to forward this request to the backend and get the response back. */
  readonly serviceTime?: number;
  /** Subscription identifier path. /subscriptions/{subscriptionId} */
  readonly subscriptionId?: string;
  /** The date and time when this request was received by the gateway. */
  readonly timestamp?: string;
  /** The full URL associated with this request. */
  readonly url?: string;
  /** User identifier path. /users/{userId} */
  readonly userId?: string;
}

/** Paged Request Report records list representation. */
export interface RequestReportCollection {
  /** Total record count number across all pages. */
  readonly count?: number;
  /** Page values. */
  readonly value?: readonly RequestReportRecordContract[];
}

/** Error Field contract. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error Body contract. */
export interface ErrorBodyContract {
  readonly code?: string;
  readonly message?: string;
  readonly details?: readonly ErrorFieldContract[];
}

/** Error Response. */
export interface ErrorResponse {
  readonly error?: ErrorBodyContract;
}

/**
 * Shared parameters of every report operation.
 *
 * The OData `$filter` is required by `byApi`, `byOperation`, `byProduct`,
 * `byRequest` and `byUser`, and optional for `byGeo`, `bySubscription` and
 * `byTime`; the SDK forwards whatever the caller supplies.
 */
export interface ReportQueryParams {
  /** The name of the resource group. */
  resourceGroupName: string;
  /** The name of the API Management service. */
  serviceName: string;
  /** OData filter, e.g. `timestamp ge datetime'2017-06-01T00:00:00'`. */
  filter?: string;
  /** Number of records to return (minimum 1). */
  top?: number;
  /** Number of records to skip (minimum 0). */
  skip?: number;
  /** Version of the API to be used with the client request. */
  apiVersion?: string;
}

/** Parameters of the `byApi`, `byOperation`, `byProduct`, `byRequest` and `byUser` reports. */
export interface FilteredReportParams extends ReportQueryParams {
  /** The filter to apply on the operation. Required by the upstream API. */
  filter: string;
}

/** Parameters of the `byTime` report, which additionally requires an interval. */
export interface ByTimeReportParams extends ReportQueryParams {
  /**
   * By time interval. Interval must be multiple of 15 minutes and may not be
   * zero, in ISO 8601 duration format, e.g. `PT15M`.
   */
  interval: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure subscription id used to fill `{subscriptionId}`. */
  subscriptionId?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string;
  /** Default `api-version` query value (default `2018-01-01`). */
  apiVersion?: string;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-01-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

interface RawResponse {
  readonly status: number;
  readonly ok: boolean;
  readonly headers: Headers;
  readonly text: string;
}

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

function segment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  return encodeURIComponent(value);
}

function parseJson(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  return JSON.parse(text);
}

/**
 * Typed client for the Azure API Management Reports API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, accessToken });
 * const reports = await client.reportsListByApi({
 *   resourceGroupName: "rg1",
 *   serviceName: "apimService1",
 *   filter: "timestamp ge datetime'2017-06-01T00:00:00'",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly subscriptionId: string;
  private readonly accessToken: string | undefined;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.accessToken = options.accessToken;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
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

  /** Fill `{placeholder}` segments of an OpenAPI path template. */
  resolvePath(template: string, values: Record<string, string>): string {
    return template.replace(/\{([A-Za-z0-9_]+)\}/g, (match: string, key: string): string => {
      const value = values[key];
      return value === undefined ? match : segment(value);
    });
  }

  /** `GET .../reports/byApi` (`Reports_ListByApi`) — lists report records by API. */
  async reportsListByApi(
    params: FilteredReportParams,
    options: RequestOptions = {}
  ): Promise<ReportCollection> {
    return this.getReport<ReportCollection>(BY_API_PATH, params, options);
  }

  /** `GET .../reports/byGeo` (`Reports_ListByGeo`) — lists report records by geography. */
  async reportsListByGeo(
    params: ReportQueryParams,
    options: RequestOptions = {}
  ): Promise<ReportCollection> {
    return this.getReport<ReportCollection>(BY_GEO_PATH, params, options);
  }

  /** `GET .../reports/byOperation` (`Reports_ListByOperation`) — lists report records by operation. */
  async reportsListByOperation(
    params: FilteredReportParams,
    options: RequestOptions = {}
  ): Promise<ReportCollection> {
    return this.getReport<ReportCollection>(BY_OPERATION_PATH, params, options);
  }

  /** `GET .../reports/byProduct` (`Reports_ListByProduct`) — lists report records by product. */
  async reportsListByProduct(
    params: FilteredReportParams,
    options: RequestOptions = {}
  ): Promise<ReportCollection> {
    return this.getReport<ReportCollection>(BY_PRODUCT_PATH, params, options);
  }

  /** `GET .../reports/byRequest` (`Reports_ListByRequest`) — lists report records by request. */
  async reportsListByRequest(
    params: FilteredReportParams,
    options: RequestOptions = {}
  ): Promise<RequestReportCollection> {
    return this.getReport<RequestReportCollection>(BY_REQUEST_PATH, params, options);
  }

  /** `GET .../reports/bySubscription` (`Reports_ListBySubscription`) — lists report records by subscription. */
  async reportsListBySubscription(
    params: ReportQueryParams,
    options: RequestOptions = {}
  ): Promise<ReportCollection> {
    return this.getReport<ReportCollection>(BY_SUBSCRIPTION_PATH, params, options);
  }

  /** `GET .../reports/byTime` (`Reports_ListByTime`) — lists report records by time interval. */
  async reportsListByTime(
    params: ByTimeReportParams,
    options: RequestOptions = {}
  ): Promise<ReportCollection> {
    return this.getReport<ReportCollection>(BY_TIME_PATH, params, options);
  }

  /** `GET .../reports/byUser` (`Reports_ListByUser`) — lists report records by user. */
  async reportsListByUser(
    params: FilteredReportParams,
    options: RequestOptions = {}
  ): Promise<ReportCollection> {
    return this.getReport<ReportCollection>(BY_USER_PATH, params, options);
  }

  private async getReport<T>(
    template: string,
    params: ReportQueryParams & { interval?: string },
    options: RequestOptions
  ): Promise<T> {
    const path = this.resolvePath(template, {
      subscriptionId: this.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    });
    const query: Record<string, QueryValue> = {
      $filter: params.filter,
      $top: params.top,
      $skip: params.skip,
      interval: params.interval,
      "api-version": params.apiVersion ?? this.apiVersion,
    };
    const raw = await this.send("GET", path, query, options);
    return this.decode<T>(raw, "GET", path);
  }

  private decode<T>(raw: RawResponse, method: string, path: string): T {
    if (!raw.ok) {
      throw new ApiError(`HTTP ${raw.status} for ${method} ${path}`, raw.status, this.errorBody(raw.text));
    }
    try {
      return parseJson(raw.text) as T;
    } catch {
      throw new ApiError("Malformed JSON response", raw.status, raw.text);
    }
  }

  private errorBody(text: string): unknown {
    try {
      return parseJson(text);
    } catch {
      return text;
    }
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<RawResponse> {
    const url = this.buildUrl(path, query);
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
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const raw: RawResponse = {
          status: response.status,
          ok: response.ok,
          headers: response.headers,
          text,
        };

        if (response.ok) {
          return raw;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          this.errorBody(text)
        );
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
