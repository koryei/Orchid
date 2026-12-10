/**
 * Zero-dependency TypeScript SDK for the Azure API Management Reports API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-01-17`).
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
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/reports";

/** 100% of the operations defined in the OpenAPI document (8 report listings). */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: `${SERVICE_PATH}/byApi`, operationId: "Reports_ListByApi" },
  { method: "GET", path: `${SERVICE_PATH}/byUser`, operationId: "Reports_ListByUser" },
  { method: "GET", path: `${SERVICE_PATH}/byOperation`, operationId: "Reports_ListByOperation" },
  { method: "GET", path: `${SERVICE_PATH}/byProduct`, operationId: "Reports_ListByProduct" },
  { method: "GET", path: `${SERVICE_PATH}/byGeo`, operationId: "Reports_ListByGeo" },
  { method: "GET", path: `${SERVICE_PATH}/bySubscription`, operationId: "Reports_ListBySubscription" },
  { method: "GET", path: `${SERVICE_PATH}/byTime`, operationId: "Reports_ListByTime" },
  { method: "GET", path: `${SERVICE_PATH}/byRequest`, operationId: "Reports_ListByRequest" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A single analytics report record (the documented `ReportRecordContract` subset). */
export interface ReportRecord {
  readonly name?: string;
  readonly timestamp?: string;
  readonly interval?: string;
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
  readonly region?: string;
  readonly zip?: string;
  readonly operationId?: string;
  readonly productId?: string;
  readonly subscriptionId?: string;
  readonly serviceTimeAvg?: number;
  readonly serviceTimeMax?: number;
  readonly serviceTimeMin?: number;
  readonly userId?: string;
}

/** A single request report record (the documented `RequestReportRecordContract` subset). */
export interface RequestReportRecord {
  readonly apiId?: string;
  readonly operationId?: string;
  readonly method?: string;
  readonly url?: string;
  readonly ipAddress?: string;
  readonly backendResponseCode?: number;
  readonly responseCode?: number;
  readonly responseSize?: number;
  readonly requestSize?: number;
  readonly requestTime?: string;
  readonly serviceTime?: number;
  readonly apiTime?: number;
  readonly productId?: string;
  readonly subscriptionId?: string;
  readonly userId?: string;
}

/** Paged collection of {@link ReportRecord} values (`ReportCollection`). */
export interface ReportCollection {
  readonly value?: readonly ReportRecord[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Paged collection of {@link RequestReportRecord} values (`RequestReportCollection`). */
export interface RequestReportCollection {
  readonly value?: readonly RequestReportRecord[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Values that identify the API Management service instance being queried. */
export interface ReportsScope {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** OData query options shared by every report operation. */
export interface ReportsQuery {
  /** Required OData filter expression. */
  filter: string;
  /** Maximum number of records to return (`$top`). */
  top?: number;
  /** Number of records to skip (`$skip`). */
  skip?: number;
  /** OData order-by expression (`$orderby`). */
  orderBy?: string;
  /** API version, defaults to `2021-01-01-preview`. */
  apiVersion?: string;
}

/** Parameters accepted by {@link OrchidClient.reportsListByTime}. */
export interface ReportsByTimeQuery extends ReportsQuery {
  /** Time interval, ISO 8601 duration and a multiple of 15 minutes (e.g. `PT15M`). */
  interval: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** Defaults applied to every report call. */
  scope?: Partial<ReportsScope>;
  /** Default OData options merged into every report call. */
  query?: Partial<ReportsQuery>;
  /** Bearer token or full `Authorization` header value. */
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
const DEFAULT_API_VERSION = "2021-01-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: string): string {
  if (value.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (value.includes("..") || value.includes("/") || value.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  return encodeURIComponent(value);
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

function requireString(value: string | undefined, name: string): string {
  if (value === undefined || value.length === 0) {
    throw new Error(`Missing required parameter: ${name}`);
  }
  return value;
}

/**
 * Typed client for the Azure API Management Reports API.
 *
 * @example
 * const client = new OrchidClient({ scope: { subscriptionId, resourceGroupName, serviceName } });
 * const byApi = await client.reportsListByApi({ filter: "timestamp ge datetime'2021-01-01'" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly scope: Partial<ReportsScope>;
  private readonly query: Partial<ReportsQuery>;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.scope = options.scope ?? {};
    this.query = options.query ?? {};
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, string>,
    query?: Record<string, QueryValue>
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const raw = pathParams[key];
      return sanitizePathParam(requireString(raw, key));
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}${resolved}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../reports/byApi` — lists report records by API. */
  async reportsListByApi(params: ReportsQuery & Partial<ReportsScope>, options: RequestOptions = {}): Promise<ReportCollection> {
    return this.report<ReportCollection>("byApi", params, options);
  }

  /** `GET .../reports/byUser` — lists report records by user. */
  async reportsListByUser(params: ReportsQuery & Partial<ReportsScope>, options: RequestOptions = {}): Promise<ReportCollection> {
    return this.report<ReportCollection>("byUser", params, options);
  }

  /** `GET .../reports/byOperation` — lists report records by API operation. */
  async reportsListByOperation(params: ReportsQuery & Partial<ReportsScope>, options: RequestOptions = {}): Promise<ReportCollection> {
    return this.report<ReportCollection>("byOperation", params, options);
  }

  /** `GET .../reports/byProduct` — lists report records by product. */
  async reportsListByProduct(params: ReportsQuery & Partial<ReportsScope>, options: RequestOptions = {}): Promise<ReportCollection> {
    return this.report<ReportCollection>("byProduct", params, options);
  }

  /** `GET .../reports/byGeo` — lists report records by geography. */
  async reportsListByGeo(params: ReportsQuery & Partial<ReportsScope>, options: RequestOptions = {}): Promise<ReportCollection> {
    return this.report<ReportCollection>("byGeo", params, options);
  }

  /** `GET .../reports/bySubscription` — lists report records by subscription. */
  async reportsListBySubscription(params: ReportsQuery & Partial<ReportsScope>, options: RequestOptions = {}): Promise<ReportCollection> {
    return this.report<ReportCollection>("bySubscription", params, options);
  }

  /** `GET .../reports/byTime` — lists report records by time interval. */
  async reportsListByTime(params: ReportsByTimeQuery & Partial<ReportsScope>, options: RequestOptions = {}): Promise<ReportCollection> {
    return this.report<ReportCollection>("byTime", params, options, { interval: params.interval });
  }

  /** `GET .../reports/byRequest` — lists request report records. */
  async reportsListByRequest(params: ReportsQuery & Partial<ReportsScope>, options: RequestOptions = {}): Promise<RequestReportCollection> {
    return this.report<RequestReportCollection>("byRequest", params, options);
  }

  private report<T>(
    reportName: string,
    params: ReportsQuery & Partial<ReportsScope>,
    options: RequestOptions,
    extraQuery: Record<string, QueryValue> = {}
  ): Promise<T> {
    const pathParams: Record<string, string> = {
      subscriptionId: requireString(params.subscriptionId ?? this.scope.subscriptionId, "subscriptionId"),
      resourceGroupName: requireString(params.resourceGroupName ?? this.scope.resourceGroupName, "resourceGroupName"),
      serviceName: requireString(params.serviceName ?? this.scope.serviceName, "serviceName"),
    };
    const query: Record<string, QueryValue> = {
      $filter: requireString(params.filter ?? this.query.filter, "$filter"),
      $top: params.top ?? this.query.top,
      $skip: params.skip ?? this.query.skip,
      $orderby: params.orderBy ?? this.query.orderBy,
      "api-version": params.apiVersion ?? this.query.apiVersion ?? DEFAULT_API_VERSION,
      ...extraQuery,
    };
    return this.request<T>("GET", `${SERVICE_PATH}/${reportName}`, pathParams, query, options);
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, query);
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
        if (this.accessToken !== undefined) {
          const token = sanitizeHeaderValue(this.accessToken);
          headers.set("Authorization", token.startsWith("Bearer ") ? token : `Bearer ${token}`);
        }
        headers.set("Accept", "application/json");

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
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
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
