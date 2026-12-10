/**
 * Zero-dependency TypeScript SDK for the Azure API Management REST API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-04-18`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const REPORTS_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/reports";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: `${REPORTS_BASE}/byApi`, operationId: "Reports_ListByApi" },
  { method: "GET", path: `${REPORTS_BASE}/byUser`, operationId: "Reports_ListByUser" },
  { method: "GET", path: `${REPORTS_BASE}/byOperation`, operationId: "Reports_ListByOperation" },
  { method: "GET", path: `${REPORTS_BASE}/byProduct`, operationId: "Reports_ListByProduct" },
  { method: "GET", path: `${REPORTS_BASE}/byGeo`, operationId: "Reports_ListByGeo" },
  { method: "GET", path: `${REPORTS_BASE}/bySubscription`, operationId: "Reports_ListBySubscription" },
  { method: "GET", path: `${REPORTS_BASE}/byTime`, operationId: "Reports_ListByTime" },
  { method: "GET", path: `${REPORTS_BASE}/byRequest`, operationId: "Reports_ListByRequest" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A single report record as returned by the Azure reports endpoints. */
export type ReportRecord = Record<string, unknown>;

/** Paged collection envelope returned by every reports operation. */
export interface ReportCollection {
  readonly value?: readonly ReportRecord[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** ARM path parameters shared by every reports operation. */
export interface ReportPathParams {
  subscriptionId?: string;
  resourceGroupName?: string;
  serviceName?: string;
  apiVersion?: string;
}

/** Query parameters shared by every reports operation. */
export interface ReportQueryParams {
  /** OData filter expression (`$filter`), required by the service. */
  filter: string;
  /** Maximum number of records to return (`$top`). */
  top?: number;
  /** Number of records to skip (`$skip`). */
  skip?: number;
  /** OData order-by expression (`$orderby`). */
  orderby?: string;
}

/** Parameters for `GET .../reports/byTime` (adds the required `interval`). */
export interface TimeReportParams extends ReportQueryParams {
  /** Aggregation interval in ISO 8601 duration form, e.g. `PT15M`. */
  interval: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** Default subscription id used when a call omits it. */
  subscriptionId?: string;
  /** Default resource group used when a call omits it. */
  resourceGroupName?: string;
  /** Default API Management service name used when a call omits it. */
  serviceName?: string;
  /** Default `api-version`, defaults to `2021-04-01-preview`. */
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
const DEFAULT_API_VERSION = "2021-04-01-preview";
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

function fillPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = values[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure API Management reports API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, resourceGroupName, serviceName });
 * const report = await client.reportsByApi({ filter: "timestamp ge datetime'2021-01-01'" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly subscriptionId: string | undefined;
  private readonly resourceGroupName: string | undefined;
  private readonly serviceName: string | undefined;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId;
    this.resourceGroupName = options.resourceGroupName;
    this.serviceName = options.serviceName;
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

  /** `GET .../reports/byApi` — report records aggregated by API. */
  reportsByApi(params: ReportQueryParams & ReportPathParams, options: RequestOptions = {}): Promise<ReportCollection> {
    return this.report<ReportCollection>("byApi", params, {}, params, options);
  }

  /** `GET .../reports/byUser` — report records aggregated by user. */
  reportsByUser(params: ReportQueryParams & ReportPathParams, options: RequestOptions = {}): Promise<ReportCollection> {
    return this.report<ReportCollection>("byUser", params, {}, params, options);
  }

  /** `GET .../reports/byOperation` — report records aggregated by operation. */
  reportsByOperation(
    params: ReportQueryParams & ReportPathParams,
    options: RequestOptions = {}
  ): Promise<ReportCollection> {
    return this.report<ReportCollection>("byOperation", params, {}, params, options);
  }

  /** `GET .../reports/byProduct` — report records aggregated by product. */
  reportsByProduct(
    params: ReportQueryParams & ReportPathParams,
    options: RequestOptions = {}
  ): Promise<ReportCollection> {
    return this.report<ReportCollection>("byProduct", params, {}, params, options);
  }

  /** `GET .../reports/byGeo` — report records aggregated by geography. */
  reportsByGeo(params: ReportQueryParams & ReportPathParams, options: RequestOptions = {}): Promise<ReportCollection> {
    return this.report<ReportCollection>("byGeo", params, {}, params, options);
  }

  /** `GET .../reports/bySubscription` — report records aggregated by subscription. */
  reportsBySubscription(
    params: ReportQueryParams & ReportPathParams,
    options: RequestOptions = {}
  ): Promise<ReportCollection> {
    return this.report<ReportCollection>("bySubscription", params, {}, params, options);
  }

  /** `GET .../reports/byTime` — report records aggregated by time interval. */
  reportsByTime(params: TimeReportParams & ReportPathParams, options: RequestOptions = {}): Promise<ReportCollection> {
    return this.report<ReportCollection>("byTime", params, { interval: params.interval }, params, options);
  }

  /** `GET .../reports/byRequest` — report records aggregated by request. */
  reportsByRequest(
    params: ReportQueryParams & ReportPathParams,
    options: RequestOptions = {}
  ): Promise<ReportCollection> {
    return this.report<ReportCollection>("byRequest", params, {}, params, options);
  }

  private async report<T>(
    suffix: string,
    query: ReportQueryParams,
    extraQuery: Record<string, QueryValue>,
    pathParams: ReportPathParams,
    options: RequestOptions
  ): Promise<T> {
    const path = fillPath(`${REPORTS_BASE}/${suffix}`, {
      subscriptionId: pathParams.subscriptionId ?? this.subscriptionId ?? "",
      resourceGroupName: pathParams.resourceGroupName ?? this.resourceGroupName ?? "",
      serviceName: pathParams.serviceName ?? this.serviceName ?? "",
    });
    return this.request<T>(
      "GET",
      path,
      {
        $filter: query.filter,
        $top: query.top,
        $skip: query.skip,
        $orderby: query.orderby,
        ...extraQuery,
        "api-version": pathParams.apiVersion ?? this.apiVersion,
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
