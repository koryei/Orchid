/**
 * Zero-dependency TypeScript SDK for the Azure API Management Reports API
 * (`apisguru-apis-azure.com-apimanagement-apimreports-2018-06-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const REPORTS_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/reports";

/** Exact OpenAPI path template of every report operation, keyed by short name. */
export const REPORTS_PREFIX_PATHS = {
  byApi: `${REPORTS_PREFIX}/byApi`,
  byGeo: `${REPORTS_PREFIX}/byGeo`,
  byOperation: `${REPORTS_PREFIX}/byOperation`,
  byProduct: `${REPORTS_PREFIX}/byProduct`,
  byRequest: `${REPORTS_PREFIX}/byRequest`,
  bySubscription: `${REPORTS_PREFIX}/bySubscription`,
  byTime: `${REPORTS_PREFIX}/byTime`,
  byUser: `${REPORTS_PREFIX}/byUser`,
} as const;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: REPORTS_PREFIX_PATHS.byApi, operationId: "Reports_ListByApi" },
  { method: "GET", path: REPORTS_PREFIX_PATHS.byGeo, operationId: "Reports_ListByGeo" },
  { method: "GET", path: REPORTS_PREFIX_PATHS.byOperation, operationId: "Reports_ListByOperation" },
  { method: "GET", path: REPORTS_PREFIX_PATHS.byProduct, operationId: "Reports_ListByProduct" },
  { method: "GET", path: REPORTS_PREFIX_PATHS.byRequest, operationId: "Reports_ListByRequest" },
  { method: "GET", path: REPORTS_PREFIX_PATHS.bySubscription, operationId: "Reports_ListBySubscription" },
  { method: "GET", path: REPORTS_PREFIX_PATHS.byTime, operationId: "Reports_ListByTime" },
  { method: "GET", path: REPORTS_PREFIX_PATHS.byUser, operationId: "Reports_ListByUser" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A single aggregated report record. */
export interface ReportRecord {
  readonly apiId?: string;
  readonly apiRegion?: string;
  readonly apiTimeAvg?: number;
  readonly apiTimeMax?: number;
  readonly apiTimeMin?: number;
  readonly bandwidth?: number;
  readonly cacheHitCount?: number;
  readonly cacheMissCount?: number;
  readonly callCountBlocked?: number;
  readonly callCountFailed?: number;
  readonly callCountOther?: number;
  readonly callCountSuccess?: number;
  readonly callCountTotal?: number;
  readonly country?: string;
  readonly interval?: string;
  readonly name?: string;
  readonly operationId?: string;
  readonly productId?: string;
  readonly region?: string;
  readonly serviceTimeAvg?: number;
  readonly serviceTimeMax?: number;
  readonly serviceTimeMin?: number;
  readonly subscriptionId?: string;
  readonly timestamp?: string;
  readonly userId?: string;
  readonly zip?: string;
}

/** Paged collection of {@link ReportRecord} entities. */
export interface ReportList {
  readonly value?: readonly ReportRecord[];
  readonly nextLink?: string;
  readonly count?: number;
}

/** A single request report record. */
export interface RequestReportRecord {
  readonly apiId?: string;
  readonly apiRegion?: string;
  readonly apiTime?: number;
  readonly backendResponseCode?: string;
  readonly cache?: string;
  readonly ipAddress?: string;
  readonly method?: string;
  readonly operationId?: string;
  readonly productId?: string;
  readonly requestId?: string;
  readonly requestSize?: number;
  readonly responseCode?: number;
  readonly responseSize?: number;
  readonly serviceTime?: number;
  readonly subscriptionId?: string;
  readonly timestamp?: string;
  readonly url?: string;
  readonly userId?: string;
}

/** Paged collection of {@link RequestReportRecord} entities. */
export interface RequestReportList {
  readonly value?: readonly RequestReportRecord[];
  readonly count?: number;
}

/** Parameters shared by every report operation. */
export interface ReportParams {
  /** The name of the resource group. */
  resourceGroupName: string;
  /** The name of the API Management service. */
  serviceName: string;
  /** The filter to apply on the operation (OData expression). */
  filter?: string;
  /** Number of records to return (minimum 1). */
  top?: number;
  /** Number of records to skip (minimum 0). */
  skip?: number;
  /** Version of the API to be used with the client request. */
  apiVersion?: string;
}

/** Parameters of the by-time report, which additionally requires an interval. */
export interface ReportByTimeParams extends ReportParams {
  /** Aggregation interval in ISO 8601 duration form, e.g. `PT15M`. */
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
  /** Default `api-version` query value (default `2018-06-01-preview`). */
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
const DEFAULT_API_VERSION = "2018-06-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

function segment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  return encodeURIComponent(value);
}

/**
 * Typed client for the Azure API Management Reports API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, accessToken });
 * const page = await client.reportsListByApi({ resourceGroupName: "rg1", serviceName: "apimService1" });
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
    if (path.startsWith("//")) {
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

  /** Fill `{placeholder}` segments of an OpenAPI path template. */
  resolvePath(template: string, values: Record<string, string>): string {
    return template.replace(/\{([A-Za-z0-9_]+)\}/g, (match: string, key: string): string => {
      const value = values[key];
      return value === undefined ? match : segment(value);
    });
  }

  /** `GET .../reports/byApi` (`Reports_ListByApi`) — lists report records by API. */
  reportsListByApi(params: ReportParams, options: RequestOptions = {}): Promise<ReportList> {
    return this.report<ReportList>(REPORTS_PREFIX_PATHS.byApi, params, {}, options);
  }

  /** `GET .../reports/byGeo` (`Reports_ListByGeo`) — lists report records by geography. */
  reportsListByGeo(params: ReportParams, options: RequestOptions = {}): Promise<ReportList> {
    return this.report<ReportList>(REPORTS_PREFIX_PATHS.byGeo, params, {}, options);
  }

  /** `GET .../reports/byOperation` (`Reports_ListByOperation`) — lists report records by operation. */
  reportsListByOperation(params: ReportParams, options: RequestOptions = {}): Promise<ReportList> {
    return this.report<ReportList>(REPORTS_PREFIX_PATHS.byOperation, params, {}, options);
  }

  /** `GET .../reports/byProduct` (`Reports_ListByProduct`) — lists report records by product. */
  reportsListByProduct(params: ReportParams, options: RequestOptions = {}): Promise<ReportList> {
    return this.report<ReportList>(REPORTS_PREFIX_PATHS.byProduct, params, {}, options);
  }

  /** `GET .../reports/byRequest` (`Reports_ListByRequest`) — lists report records by request. */
  reportsListByRequest(params: ReportParams, options: RequestOptions = {}): Promise<RequestReportList> {
    return this.report<RequestReportList>(REPORTS_PREFIX_PATHS.byRequest, params, {}, options);
  }

  /** `GET .../reports/bySubscription` (`Reports_ListBySubscription`) — lists report records by subscription. */
  reportsListBySubscription(params: ReportParams, options: RequestOptions = {}): Promise<ReportList> {
    return this.report<ReportList>(REPORTS_PREFIX_PATHS.bySubscription, params, {}, options);
  }

  /** `GET .../reports/byTime` (`Reports_ListByTime`) — lists report records by time interval. */
  reportsListByTime(params: ReportByTimeParams, options: RequestOptions = {}): Promise<ReportList> {
    if (params.interval.length === 0) {
      return Promise.reject(new Error("interval must not be empty"));
    }
    return this.report<ReportList>(REPORTS_PREFIX_PATHS.byTime, params, { interval: params.interval }, options);
  }

  /** `GET .../reports/byUser` (`Reports_ListByUser`) — lists report records by user. */
  reportsListByUser(params: ReportParams, options: RequestOptions = {}): Promise<ReportList> {
    return this.report<ReportList>(REPORTS_PREFIX_PATHS.byUser, params, {}, options);
  }

  private report<T>(
    template: string,
    params: ReportParams,
    extraQuery: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const path = this.resolvePath(template, {
      subscriptionId: this.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    });
    return this.request<T>(
      "GET",
      path,
      {
        "$filter": params.filter,
        "$top": params.top,
        "$skip": params.skip,
        ...extraQuery,
        "api-version": params.apiVersion ?? this.apiVersion,
      },
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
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
