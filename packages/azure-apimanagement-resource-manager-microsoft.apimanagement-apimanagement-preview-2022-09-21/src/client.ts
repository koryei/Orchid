/**
 * Zero-dependency TypeScript SDK for the Azure API Management reports API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-09-21`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Resource path prefix shared by every reports operation. */
const REPORTS_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.ApiManagement/service/{serviceName}/reports";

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

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Identifies one API Management service instance. */
export interface ServiceScope {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** OData filter/paging options accepted by the reports operations. */
export interface ReportQuery {
  /** Required OData `$filter` expression, e.g. `timestamp ge datetime'2024-01-01T00:00:00'`. */
  readonly filter: string;
  /** `$top` page size. */
  readonly top?: number;
  /** `$skip` offset. */
  readonly skip?: number;
  /** `$orderby` expression. */
  readonly orderby?: string;
}

/** Options of `Reports_ListByTime`, which additionally requires a time interval. */
export interface ByTimeQuery extends ReportQuery {
  /** ISO 8601 duration, a multiple of 15 minutes, e.g. `PT15M`. */
  readonly interval: string;
}

/** One analytics report record (`ReportRecordContract`). */
export interface ReportRecord {
  readonly [field: string]: unknown;
  readonly name?: string;
  readonly timestamp?: string;
  readonly interval?: string;
  readonly country?: string;
  readonly region?: string;
  readonly zip?: string;
  readonly apiId?: string;
  readonly apiRegion?: string;
  readonly operationId?: string;
  readonly productId?: string;
  readonly userId?: string;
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

/** Paged envelope returned by the reports operations. */
export interface ReportCollection {
  readonly value: readonly ReportRecord[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Paged envelope returned by `Reports_ListByRequest`. */
export interface RequestReportCollection {
  readonly value: readonly ReportRecord[];
  readonly count?: number;
}

/** Constructor options for {@link ApiManagementReportsClient}. */
export interface ClientOptions {
  /** API root, defaults to the server declared by the OpenAPI document. */
  baseUrl?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Azure AD bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** `api-version` query value (default `2022-09-01-preview`). */
  apiVersion?: string;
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
const DEFAULT_API_VERSION = "2022-09-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e|%2f/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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
 * Typed client for the Azure API Management reports API.
 *
 * @example
 * const client = new ApiManagementReportsClient({ token });
 * const report = await client.listReportsByApi(
 *   { subscriptionId, resourceGroupName, serviceName },
 *   { filter: "timestamp ge datetime'2024-01-01T00:00:00'" }
 * );
 */
export class ApiManagementReportsClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly token: string | undefined;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.token = options.token;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query?: Record<string, QueryValue>
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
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
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../reports/byApi` — lists report records by API. */
  async listReportsByApi(
    scope: ServiceScope,
    query: ReportQuery,
    options: RequestOptions = {}
  ): Promise<ReportCollection> {
    return this.request<ReportCollection>(`${REPORTS_BASE}/byApi`, scope, query, options);
  }

  /** `GET .../reports/byUser` — lists report records by user. */
  async listReportsByUser(
    scope: ServiceScope,
    query: ReportQuery,
    options: RequestOptions = {}
  ): Promise<ReportCollection> {
    return this.request<ReportCollection>(`${REPORTS_BASE}/byUser`, scope, query, options);
  }

  /** `GET .../reports/byOperation` — lists report records by operation. */
  async listReportsByOperation(
    scope: ServiceScope,
    query: ReportQuery,
    options: RequestOptions = {}
  ): Promise<ReportCollection> {
    return this.request<ReportCollection>(`${REPORTS_BASE}/byOperation`, scope, query, options);
  }

  /** `GET .../reports/byProduct` — lists report records by product. */
  async listReportsByProduct(
    scope: ServiceScope,
    query: ReportQuery,
    options: RequestOptions = {}
  ): Promise<ReportCollection> {
    return this.request<ReportCollection>(`${REPORTS_BASE}/byProduct`, scope, query, options);
  }

  /** `GET .../reports/byGeo` — lists report records by geography. */
  async listReportsByGeo(
    scope: ServiceScope,
    query: ReportQuery,
    options: RequestOptions = {}
  ): Promise<ReportCollection> {
    return this.request<ReportCollection>(`${REPORTS_BASE}/byGeo`, scope, query, options);
  }

  /** `GET .../reports/bySubscription` — lists report records by subscription. */
  async listReportsBySubscription(
    scope: ServiceScope,
    query: ReportQuery,
    options: RequestOptions = {}
  ): Promise<ReportCollection> {
    return this.request<ReportCollection>(`${REPORTS_BASE}/bySubscription`, scope, query, options);
  }

  /** `GET .../reports/byTime` — lists report records aggregated by time interval. */
  async listReportsByTime(
    scope: ServiceScope,
    query: ByTimeQuery,
    options: RequestOptions = {}
  ): Promise<ReportCollection> {
    return this.request<ReportCollection>(`${REPORTS_BASE}/byTime`, scope, query, options);
  }

  /** `GET .../reports/byRequest` — lists report records by request. */
  async listReportsByRequest(
    scope: ServiceScope,
    query: ReportQuery,
    options: RequestOptions = {}
  ): Promise<RequestReportCollection> {
    return this.request<RequestReportCollection>(
      `${REPORTS_BASE}/byRequest`,
      scope,
      query,
      options
    );
  }

  private async request<T>(
    path: string,
    scope: ServiceScope,
    query: ReportQuery | ByTimeQuery,
    options: RequestOptions
  ): Promise<T> {
    const queryParams: Record<string, QueryValue> = {
      $filter: query.filter,
      $top: query.top,
      $skip: query.skip,
      $orderby: query.orderby,
      interval: "interval" in query ? query.interval : undefined,
    };
    const url = this.buildUrl(path, { ...scope }, queryParams);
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
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        headers.set("Accept", "application/json");

        const response = await this.fetchFn(url, { method: "GET", headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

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

/** Convenience factory mirroring `new ApiManagementReportsClient(options)`. */
export function createClient(options: ClientOptions = {}): ApiManagementReportsClient {
  return new ApiManagementReportsClient(options);
}
