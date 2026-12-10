/**
 * Zero-dependency TypeScript SDK for the Azure API Management Reports API
 * (`apisguru-apis-azure.com-apimanagement-apimreports-2019-01-01-swagger`).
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

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: `${REPORTS_PREFIX}/byApi`, operationId: "Reports_ListByApi" },
  { method: "GET", path: `${REPORTS_PREFIX}/byGeo`, operationId: "Reports_ListByGeo" },
  { method: "GET", path: `${REPORTS_PREFIX}/byOperation`, operationId: "Reports_ListByOperation" },
  { method: "GET", path: `${REPORTS_PREFIX}/byProduct`, operationId: "Reports_ListByProduct" },
  { method: "GET", path: `${REPORTS_PREFIX}/byRequest`, operationId: "Reports_ListByRequest" },
  { method: "GET", path: `${REPORTS_PREFIX}/bySubscription`, operationId: "Reports_ListBySubscription" },
  { method: "GET", path: `${REPORTS_PREFIX}/byTime`, operationId: "Reports_ListByTime" },
  { method: "GET", path: `${REPORTS_PREFIX}/byUser`, operationId: "Reports_ListByUser" },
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

/** A single gateway request report record (`reports/byRequest`). */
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

/** Paged collection wrapper returned by the report endpoints. */
export interface PagedResult<T> {
  readonly count?: number;
  readonly nextLink?: string;
  readonly value?: readonly T[];
}

/** Parameters shared by every report operation. */
export interface ReportParams {
  /** Subscription credentials which uniquely identify the Azure subscription. */
  subscriptionId: string;
  /** The name of the resource group. */
  resourceGroupName: string;
  /** The name of the API Management service. */
  serviceName: string;
  /** The OData filter to apply on the operation. */
  filter: string;
  /** Number of records to return. */
  top?: number;
  /** Number of records to skip. */
  skip?: number;
  /** OData order by query option. */
  orderby?: string;
  /** Version of the API to be used with the client request (default `2019-01-01`). */
  apiVersion?: string;
  /** Caller abort signal. */
  signal?: AbortSignal;
}

/** Parameters for `reports/byTime`, which additionally requires an interval. */
export interface TimeReportParams extends ReportParams {
  /** Aggregation interval in ISO 8601 duration format, e.g. `PT15M`. */
  interval: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent as the `Authorization` header. */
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-01-01";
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

function queryOf(params: ReportParams): Record<string, QueryValue> {
  return {
    "$filter": params.filter,
    "$top": params.top,
    "$skip": params.skip,
    "$orderby": params.orderby,
    "api-version": params.apiVersion ?? DEFAULT_API_VERSION,
  };
}

function pathOf(params: ReportParams): Record<string, string> {
  return {
    subscriptionId: params.subscriptionId,
    resourceGroupName: params.resourceGroupName,
    serviceName: params.serviceName,
  };
}

/**
 * Typed client for the Azure API Management Reports API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const page = await client.listByApi({ subscriptionId: "sub", resourceGroupName: "rg",
 *   serviceName: "apim", filter: "timestamp ge datetime'2017-06-01T00:00:00'" });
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

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, string> = {},
    query?: Record<string, QueryValue>
  ): URL {
    const rendered = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
      const value = pathParams[name];
      if (value === undefined || value === "") {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeURIComponent(value);
    });
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = rendered.startsWith("/") ? rendered : `/${rendered}`;
    const url = new URL(`${base}${relative}`);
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

  /** `GET reports/byApi` — lists report records by API. */
  async listByApi(params: ReportParams): Promise<PagedResult<ReportRecord>> {
    return this.request<PagedResult<ReportRecord>>(`${REPORTS_PREFIX}/byApi`, pathOf(params), queryOf(params), params.signal);
  }

  /** `GET reports/byGeo` — lists report records by geography. */
  async listByGeo(params: ReportParams): Promise<PagedResult<ReportRecord>> {
    return this.request<PagedResult<ReportRecord>>(`${REPORTS_PREFIX}/byGeo`, pathOf(params), queryOf(params), params.signal);
  }

  /** `GET reports/byOperation` — lists report records by API operation. */
  async listByOperation(params: ReportParams): Promise<PagedResult<ReportRecord>> {
    return this.request<PagedResult<ReportRecord>>(
      `${REPORTS_PREFIX}/byOperation`,
      pathOf(params),
      queryOf(params),
      params.signal
    );
  }

  /** `GET reports/byProduct` — lists report records by product. */
  async listByProduct(params: ReportParams): Promise<PagedResult<ReportRecord>> {
    return this.request<PagedResult<ReportRecord>>(
      `${REPORTS_PREFIX}/byProduct`,
      pathOf(params),
      queryOf(params),
      params.signal
    );
  }

  /** `GET reports/byRequest` — lists report records by gateway request. */
  async listByRequest(params: ReportParams): Promise<PagedResult<RequestReportRecord>> {
    return this.request<PagedResult<RequestReportRecord>>(
      `${REPORTS_PREFIX}/byRequest`,
      pathOf(params),
      queryOf(params),
      params.signal
    );
  }

  /** `GET reports/bySubscription` — lists report records by subscription. */
  async listBySubscription(params: ReportParams): Promise<PagedResult<ReportRecord>> {
    return this.request<PagedResult<ReportRecord>>(
      `${REPORTS_PREFIX}/bySubscription`,
      pathOf(params),
      queryOf(params),
      params.signal
    );
  }

  /** `GET reports/byTime` — lists report records aggregated by time interval. */
  async listByTime(params: TimeReportParams): Promise<PagedResult<ReportRecord>> {
    return this.request<PagedResult<ReportRecord>>(
      `${REPORTS_PREFIX}/byTime`,
      pathOf(params),
      { ...queryOf(params), interval: params.interval },
      params.signal
    );
  }

  /** `GET reports/byUser` — lists report records by user. */
  async listByUser(params: ReportParams): Promise<PagedResult<ReportRecord>> {
    return this.request<PagedResult<ReportRecord>>(`${REPORTS_PREFIX}/byUser`, pathOf(params), queryOf(params), params.signal);
  }

  private async request<T>(
    pathTemplate: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    signal: AbortSignal | undefined
  ): Promise<T> {
    const method = "GET";
    const url = this.buildUrl(pathTemplate, pathParams, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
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
        signal?.removeEventListener("abort", forwardAbort);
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
