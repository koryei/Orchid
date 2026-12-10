/**
 * Zero-dependency TypeScript SDK for the Azure API Management Reports API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2020-06-16`).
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
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/reports/byApi",
    operationId: "Reports_ListByApi",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/reports/byUser",
    operationId: "Reports_ListByUser",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/reports/byOperation",
    operationId: "Reports_ListByOperation",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/reports/byProduct",
    operationId: "Reports_ListByProduct",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/reports/byGeo",
    operationId: "Reports_ListByGeo",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/reports/bySubscription",
    operationId: "Reports_ListBySubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/reports/byTime",
    operationId: "Reports_ListByTime",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/reports/byRequest",
    operationId: "Reports_ListByRequest",
  },
];

/** Name of every report collection operation, keyed by OpenAPI operation id. */
export type ReportKind =
  | "byApi"
  | "byUser"
  | "byOperation"
  | "byProduct"
  | "byGeo"
  | "bySubscription"
  | "byTime"
  | "byRequest";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters shared by every report operation. */
export interface ScopeParams {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Query parameters accepted by the report operations. */
export interface ReportQuery {
  /** OData `$filter` expression (required by the OpenAPI document). */
  filter: string;
  /** OData `$orderby` expression. */
  orderby?: string;
  /** Maximum number of records to return. */
  top?: number;
  /** Number of records to skip. */
  skip?: number;
  /** ISO 8601 duration, required by `Reports_ListByTime`. */
  interval?: string;
  /** API version override (default `2020-06-01-preview`). */
  apiVersion?: string;
}

/** Parameters accepted by each typed report method. */
export interface ReportParams extends ScopeParams, ReportQuery {}

/** One report record returned by the reports endpoints. */
export interface ReportRecord {
  readonly name?: string;
  readonly timestamp?: string;
  readonly apiId?: string;
  readonly operationId?: string;
  readonly apiRegion?: string;
  readonly userId?: string;
  readonly productId?: string;
  readonly subscriptionId?: string;
  readonly callCountSuccess?: number;
  readonly callCountBlocked?: number;
  readonly callCountFailed?: number;
  readonly callCountOther?: number;
  readonly callCountTotal?: number;
  readonly bandwidth?: number;
  readonly cacheHitsCount?: number;
  readonly cacheMissCount?: number;
  readonly apiTimeAvg?: number;
  readonly apiTimeMin?: number;
  readonly apiTimeMax?: number;
  readonly serviceTimeAvg?: number;
  readonly serviceTimeMin?: number;
  readonly serviceTimeMax?: number;
}

/** Paged report collection (`ReportCollection` / `RequestReportCollection`). */
export interface ReportCollection {
  readonly value?: readonly ReportRecord[];
  readonly count?: number;
  readonly nextLink?: string;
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
const DEFAULT_API_VERSION = "2020-06-01-preview";
const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_SEGMENT = /^[A-Za-z0-9][A-Za-z0-9._() -]*$/;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(name: string, value: string): string {
  if (!PATH_SEGMENT.test(value) || value.includes("..")) {
    throw new Error(`Invalid path parameter ${name}`);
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

/**
 * Typed client for the Azure API Management Reports API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const report = await client.listByApi({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 *   filter: "timestamp ge datetime'2020-01-01T00:00:00'",
 * });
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

  /** Build the fully expanded URL for a report operation. */
  buildReportUrl(kind: ReportKind, params: ReportParams): URL {
    const path =
      SERVICE_PATH.replace("{subscriptionId}", encodeSegment("subscriptionId", params.subscriptionId))
        .replace("{resourceGroupName}", encodeSegment("resourceGroupName", params.resourceGroupName))
        .replace("{serviceName}", encodeSegment("serviceName", params.serviceName)) + `/reports/${kind}`;
    return this.buildUrl(path, {
      $filter: params.filter,
      $top: params.top,
      $skip: params.skip,
      $orderby: params.orderby,
      interval: params.interval,
      "api-version": params.apiVersion ?? DEFAULT_API_VERSION,
    });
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

  /** `Reports_ListByApi` — lists report records by API. */
  async listByApi(params: ReportParams, options: RequestOptions = {}): Promise<ReportCollection> {
    return this.listReport("byApi", params, options);
  }

  /** `Reports_ListByUser` — lists report records by user. */
  async listByUser(params: ReportParams, options: RequestOptions = {}): Promise<ReportCollection> {
    return this.listReport("byUser", params, options);
  }

  /** `Reports_ListByOperation` — lists report records by API operation. */
  async listByOperation(params: ReportParams, options: RequestOptions = {}): Promise<ReportCollection> {
    return this.listReport("byOperation", params, options);
  }

  /** `Reports_ListByProduct` — lists report records by product. */
  async listByProduct(params: ReportParams, options: RequestOptions = {}): Promise<ReportCollection> {
    return this.listReport("byProduct", params, options);
  }

  /** `Reports_ListByGeo` — lists report records by geography. */
  async listByGeo(params: ReportParams, options: RequestOptions = {}): Promise<ReportCollection> {
    return this.listReport("byGeo", params, options);
  }

  /** `Reports_ListBySubscription` — lists report records by subscription. */
  async listBySubscription(params: ReportParams, options: RequestOptions = {}): Promise<ReportCollection> {
    return this.listReport("bySubscription", params, options);
  }

  /** `Reports_ListByTime` — lists report records by time interval. */
  async listByTime(params: ReportParams, options: RequestOptions = {}): Promise<ReportCollection> {
    if (!params.interval) {
      throw new Error("interval is required for Reports_ListByTime");
    }
    return this.listReport("byTime", params, options);
  }

  /** `Reports_ListByRequest` — lists report records by request. */
  async listByRequest(params: ReportParams, options: RequestOptions = {}): Promise<ReportCollection> {
    return this.listReport("byRequest", params, options);
  }

  private async listReport(
    kind: ReportKind,
    params: ReportParams,
    options: RequestOptions
  ): Promise<ReportCollection> {
    const result = await this.request<ReportCollection>("GET", this.buildReportUrl(kind, params), options);
    return result ?? {};
  }

  private async request<T>(method: string, url: URL, options: RequestOptions): Promise<T> {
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
        throw new ApiError(`HTTP ${response.status} for ${method} ${url.pathname}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${url.pathname}`);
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
