/**
 * Zero-dependency TypeScript SDK for the Azure API Management analytics
 * Reports resource provider
 * (`Microsoft.ApiManagement/service/.../reports`, API version 2022-04-01-preview).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_ROOT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

function endpoint(operationId: string, suffix: string): EndpointSpec {
  return { method: "GET", path: `${SERVICE_ROOT}${suffix}`, operationId };
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  endpoint("Reports_ListByApi", "/reports/byApi"),
  endpoint("Reports_ListByUser", "/reports/byUser"),
  endpoint("Reports_ListByOperation", "/reports/byOperation"),
  endpoint("Reports_ListByProduct", "/reports/byProduct"),
  endpoint("Reports_ListByGeo", "/reports/byGeo"),
  endpoint("Reports_ListBySubscription", "/reports/bySubscription"),
  endpoint("Reports_ListByTime", "/reports/byTime"),
  endpoint("Reports_ListByRequest", "/reports/byRequest"),
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated routes. */
export type PathValue = string | number | boolean;

/** Single aggregate report record. */
export interface ReportRecordContract {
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

/** Single request report record returned by the byRequest endpoint. */
export interface RequestReportRecordContract {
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

/** Paged report records list representation. */
export interface PagedReportCollection<TRecord = ReportRecordContract> {
  readonly count?: number;
  readonly nextLink?: string;
  readonly value?: readonly TRecord[];
}

/** Paged request report records list representation. */
export type PagedRequestReportCollection = PagedReportCollection<RequestReportRecordContract>;

/** Error field contract. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error body contract. */
export interface ErrorResponseBody {
  readonly code?: string;
  readonly details?: readonly ErrorFieldContract[];
  readonly message?: string;
}

/** Error response describing why an operation failed. */
export interface ErrorResponse {
  readonly error?: ErrorResponseBody;
}

/** Parameters shared by every report operation. */
export interface ReportParams {
  /** Subscription credentials which uniquely identify the Microsoft Azure subscription. */
  subscriptionId: string;
  /** The name of the resource group. */
  resourceGroupName: string;
  /** The name of the API Management service. */
  serviceName: string;
  /** The filter to apply on the operation. */
  filter: string;
  /** Number of records to return. */
  top?: number;
  /** Number of records to skip. */
  skip?: number;
}

/** Parameters of the operations supporting OData `$orderby`. */
export interface OrderedReportParams extends ReportParams {
  /** OData order by query option. */
  orderby?: string;
}

/** Parameters of the byTime operation. */
export interface ByTimeParams extends ReportParams {
  /** By time interval (ISO 8601 duration, multiple of 15 minutes, non-zero). */
  interval: string;
}

/** Constructor options for {@link ApimanagementClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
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
  apiVersion?: string;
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
const DEFAULT_API_VERSION = "2022-04-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0 || raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure API Management analytics Reports provider.
 *
 * @example
 * const client = new ApimanagementClient({ accessToken: process.env.AZURE_TOKEN });
 * const page = await client.reportsListByApi({ subscriptionId, resourceGroupName, serviceName, filter });
 */
export class ApimanagementClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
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

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../reports/byApi` — lists report records by API. */
  async reportsListByApi(
    params: OrderedReportParams,
    options: RequestOptions = {}
  ): Promise<PagedReportCollection> {
    return this.report("/reports/byApi", params, { $orderby: params.orderby }, options);
  }

  /** `GET .../reports/byUser` — lists report records by user. */
  async reportsListByUser(
    params: OrderedReportParams,
    options: RequestOptions = {}
  ): Promise<PagedReportCollection> {
    return this.report("/reports/byUser", params, { $orderby: params.orderby }, options);
  }

  /** `GET .../reports/byOperation` — lists report records by API operations. */
  async reportsListByOperation(
    params: OrderedReportParams,
    options: RequestOptions = {}
  ): Promise<PagedReportCollection> {
    return this.report("/reports/byOperation", params, { $orderby: params.orderby }, options);
  }

  /** `GET .../reports/byProduct` — lists report records by product. */
  async reportsListByProduct(
    params: OrderedReportParams,
    options: RequestOptions = {}
  ): Promise<PagedReportCollection> {
    return this.report("/reports/byProduct", params, { $orderby: params.orderby }, options);
  }

  /** `GET .../reports/byGeo` — lists report records by geography. */
  async reportsListByGeo(params: ReportParams, options: RequestOptions = {}): Promise<PagedReportCollection> {
    return this.report("/reports/byGeo", params, {}, options);
  }

  /** `GET .../reports/bySubscription` — lists report records by subscription. */
  async reportsListBySubscription(
    params: OrderedReportParams,
    options: RequestOptions = {}
  ): Promise<PagedReportCollection> {
    return this.report("/reports/bySubscription", params, { $orderby: params.orderby }, options);
  }

  /** `GET .../reports/byTime` — lists report records by time interval. */
  async reportsListByTime(params: ByTimeParams, options: RequestOptions = {}): Promise<PagedReportCollection> {
    return this.report("/reports/byTime", params, { interval: params.interval }, options);
  }

  /** `GET .../reports/byRequest` — lists report records by request. */
  async reportsListByRequest(
    params: ReportParams,
    options: RequestOptions = {}
  ): Promise<PagedRequestReportCollection> {
    return this.report("/reports/byRequest", params, {}, options);
  }

  private async report<T>(
    suffix: string,
    params: ReportParams,
    extra: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    return this.request<T>(
      "GET",
      `${SERVICE_ROOT}${suffix}`,
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        serviceName: params.serviceName,
      },
      {
        $filter: params.filter,
        $top: params.top,
        $skip: params.skip,
        ...extra,
      },
      options
    );
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      ...query,
      "api-version": options.apiVersion ?? this.apiVersion,
    });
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
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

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

/** Convenience factory mirroring `new ApimanagementClient(options)`. */
export function createClient(options: ClientOptions = {}): ApimanagementClient {
  return new ApimanagementClient(options);
}
