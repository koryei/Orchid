/**
 * Zero-dependency TypeScript SDK for the Azure API Management resource manager
 * Reports API (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-03-18`).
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

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** ARM scope identifying an API Management service instance. */
export interface ServiceScope {
  /** Azure subscription id. */
  readonly subscriptionId: string;
  /** Resource group containing the service. */
  readonly resourceGroupName: string;
  /** API Management service name. */
  readonly serviceName: string;
}

/** OData query options shared by the report operations. */
export interface ReportQuery {
  /** `$filter` expression (required by the service). */
  readonly filter: string;
  /** `$top` page size. */
  readonly top?: number;
  /** `$skip` offset. */
  readonly skip?: number;
  /** `$orderby` OData ordering expression. */
  readonly orderby?: string;
  /** `api-version` query value, defaults to `2023-03-01-preview`. */
  readonly apiVersion?: string;
}

/** Query options for the by-time report, which also requires `interval`. */
export interface TimeReportQuery extends ReportQuery {
  /** ISO 8601 duration, multiple of 15 minutes, e.g. `PT1H`. */
  readonly interval: string;
}

/** One report record returned by the service. */
export interface ReportRecord {
  readonly [field: string]: unknown;
}

/** Paged report collection. */
export interface ReportCollection {
  readonly value?: readonly ReportRecord[];
  readonly nextLink?: string;
  readonly count?: number;
}

/** One request report record returned by `reports/byRequest`. */
export interface RequestReportRecord {
  readonly [field: string]: unknown;
}

/** Paged request report collection. */
export interface RequestReportCollection {
  readonly value?: readonly RequestReportRecord[];
  readonly nextLink?: string;
  readonly count?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** ARM endpoint, defaults to `https://management.azure.com`. */
  readonly baseUrl?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  readonly token?: string;
  /** `api-version` used when a call does not override it. */
  readonly apiVersion?: string;
  /** Extra headers merged into every request. */
  readonly headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  readonly timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  readonly baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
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
const DEFAULT_API_VERSION = "2023-03-01-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);
const SERVICE_PATH = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/reports";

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

function requireSegment(name: string, value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  if (value.includes("/") || value.includes("\\") || value.includes("..")) {
    throw new Error(`Invalid path parameter ${name}`);
  }
  return encodeURIComponent(value);
}

function toQueryOptions(query: ReportQuery): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {
    $filter: query.filter,
    $top: query.top,
    $skip: query.skip,
    $orderby: query.orderby,
  };
  return out;
}

/**
 * Typed client for the Azure API Management Reports API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.AZURE_TOKEN });
 * const reports = await client.listReportsByApi(
 *   { subscriptionId: "sub", resourceGroupName: "rg", serviceName: "apim" },
 *   { filter: "timestamp ge datetime'2023-01-01T00:00:00'" }
 * );
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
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
  listReportsByApi(scope: ServiceScope, query: ReportQuery, options: RequestOptions = {}): Promise<ReportCollection> {
    return this.report<ReportCollection>("Reports_ListByApi", "byApi", scope, toQueryOptions(query), query.apiVersion, options);
  }

  /** `GET .../reports/byUser` — report records aggregated by user. */
  listReportsByUser(scope: ServiceScope, query: ReportQuery, options: RequestOptions = {}): Promise<ReportCollection> {
    return this.report<ReportCollection>("Reports_ListByUser", "byUser", scope, toQueryOptions(query), query.apiVersion, options);
  }

  /** `GET .../reports/byOperation` — report records aggregated by operation. */
  listReportsByOperation(scope: ServiceScope, query: ReportQuery, options: RequestOptions = {}): Promise<ReportCollection> {
    return this.report<ReportCollection>("Reports_ListByOperation", "byOperation", scope, toQueryOptions(query), query.apiVersion, options);
  }

  /** `GET .../reports/byProduct` — report records aggregated by product. */
  listReportsByProduct(scope: ServiceScope, query: ReportQuery, options: RequestOptions = {}): Promise<ReportCollection> {
    return this.report<ReportCollection>("Reports_ListByProduct", "byProduct", scope, toQueryOptions(query), query.apiVersion, options);
  }

  /** `GET .../reports/byGeo` — report records aggregated by geography. */
  listReportsByGeo(scope: ServiceScope, query: ReportQuery, options: RequestOptions = {}): Promise<ReportCollection> {
    return this.report<ReportCollection>("Reports_ListByGeo", "byGeo", scope, toQueryOptions(query), query.apiVersion, options);
  }

  /** `GET .../reports/bySubscription` — report records aggregated by subscription. */
  listReportsBySubscription(scope: ServiceScope, query: ReportQuery, options: RequestOptions = {}): Promise<ReportCollection> {
    return this.report<ReportCollection>("Reports_ListBySubscription", "bySubscription", scope, toQueryOptions(query), query.apiVersion, options);
  }

  /** `GET .../reports/byTime` — report records aggregated by time interval. */
  listReportsByTime(scope: ServiceScope, query: TimeReportQuery, options: RequestOptions = {}): Promise<ReportCollection> {
    const params = toQueryOptions(query);
    params["interval"] = query.interval;
    return this.report<ReportCollection>("Reports_ListByTime", "byTime", scope, params, query.apiVersion, options);
  }

  /** `GET .../reports/byRequest` — report records aggregated by request. */
  listReportsByRequest(scope: ServiceScope, query: ReportQuery, options: RequestOptions = {}): Promise<RequestReportCollection> {
    return this.report<RequestReportCollection>("Reports_ListByRequest", "byRequest", scope, toQueryOptions(query), query.apiVersion, options);
  }

  private report<T>(
    operationId: string,
    segment: string,
    scope: ServiceScope,
    query: Record<string, QueryValue>,
    apiVersion: string | undefined,
    options: RequestOptions
  ): Promise<T> {
    const path = SERVICE_PATH.replace("{subscriptionId}", requireSegment("subscriptionId", scope.subscriptionId))
      .replace("{resourceGroupName}", requireSegment("resourceGroupName", scope.resourceGroupName))
      .replace("{serviceName}", requireSegment("serviceName", scope.serviceName));
    const endpoint = `${path}/${segment}`;
    return this.request<T>("GET", endpoint, { ...query, "api-version": apiVersion ?? this.apiVersion }, options, operationId);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    operationId: string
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
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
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
        throw new ApiError(`HTTP ${response.status} for ${operationId}`, response.status, parsed);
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
