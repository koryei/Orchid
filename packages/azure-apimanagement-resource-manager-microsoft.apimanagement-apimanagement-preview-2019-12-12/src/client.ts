/**
 * Zero-dependency TypeScript SDK for the Azure API Management Reports API
 * (api-version `2019-12-01-preview`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 *
 * Every operation of the OpenAPI document is implemented here and declared in
 * {@link SDK_ENDPOINTS}, giving 100% `(METHOD, path)` parity against
 * `specs/valid/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2019-12-12.json`.
 */

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Azure ARM resource scope identifying an API Management service instance. */
export interface ServiceScope {
  /** Azure subscription identifier. */
  subscriptionId: string;
  /** Resource group containing the service. */
  resourceGroupName: string;
  /** API Management service name. */
  serviceName: string;
}

/** Common OData listing options accepted by every report operation. */
export interface ReportListOptions {
  /** OData `$filter` expression (required by the API). */
  filter: string;
  /** Maximum number of records to return (`$top`). */
  top?: number;
  /** Number of records to skip (`$skip`). */
  skip?: number;
  /** OData `$orderby` expression. */
  orderby?: string;
}

/** Listing options for the by-time report, which additionally needs an interval. */
export interface ReportByTimeOptions extends ReportListOptions {
  /** ISO 8601 duration, a non-zero multiple of 15 minutes. */
  interval: string;
}

/** Report record as returned by the service. */
export interface ReportRecord {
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
  readonly cacheHitsCount?: number;
  readonly cacheMissCount?: number;
  readonly apiTimeAvg?: number;
  readonly apiTimeMin?: number;
  readonly apiTimeMax?: number;
  readonly serviceTimeAvg?: number;
  readonly serviceTimeMin?: number;
  readonly serviceTimeMax?: number;
}

/** Paged collection of report records. */
export interface ReportCollection {
  readonly value?: ReportRecord[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Configuration for {@link ApiManagementReportsClient}. */
export interface ApiManagementReportsClientOptions {
  /** ARM endpoint, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Static bearer token. Prefer {@link ApiManagementReportsClientOptions.getToken} for refreshable credentials. */
  token?: string;
  /** Async bearer token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** `api-version` query value, defaults to `2019-12-01-preview`. */
  apiVersion?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 30000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: BodyInit | unknown;
  headers?: Record<string, string>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class ApiManagementError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiManagementError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([408, 429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-12-01-preview";
const SERVICE_PREFIX = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

/** Path templates of every report operation, keyed by operation id. */
export const REPORT_PATHS = {
  byApi: `${SERVICE_PREFIX}/reports/byApi`,
  byUser: `${SERVICE_PREFIX}/reports/byUser`,
  byOperation: `${SERVICE_PREFIX}/reports/byOperation`,
  byProduct: `${SERVICE_PREFIX}/reports/byProduct`,
  byGeo: `${SERVICE_PREFIX}/reports/byGeo`,
  bySubscription: `${SERVICE_PREFIX}/reports/bySubscription`,
  byTime: `${SERVICE_PREFIX}/reports/byTime`,
  byRequest: `${SERVICE_PREFIX}/reports/byRequest`,
} as const;

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || raw.includes("%")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: Record<string, string | number | boolean | undefined>
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function isRetryable(err: unknown): boolean {
  if (err instanceof ApiManagementError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function scopePathParams(scope: ServiceScope): Record<string, string> {
  return {
    subscriptionId: scope.subscriptionId,
    resourceGroupName: scope.resourceGroupName,
    serviceName: scope.serviceName,
  };
}

/** Typed client for the Azure API Management Reports API. */
export class ApiManagementReportsClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ApiManagementReportsClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  /** Low-level transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof ApiManagementError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    headers.set("Accept", "application/json");
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, rejectHeaderInjection(value));
      }
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", rejectHeaderInjection(`Bearer ${bearer}`));
    }
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      if (typeof opts.body === "string" || opts.body instanceof URLSearchParams) {
        payload = opts.body;
      } else {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(opts.body);
      }
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new ApiManagementError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  private listReport(operation: keyof typeof REPORT_PATHS, scope: ServiceScope, options: ReportListOptions): Promise<ReportCollection> {
    return this.request<ReportCollection>("GET", REPORT_PATHS[operation], {
      pathParams: scopePathParams(scope),
      query: {
        "$filter": options.filter,
        "$top": options.top,
        "$skip": options.skip,
        "$orderby": options.orderby,
        "api-version": this.apiVersion,
      },
    });
  }

  /** `GET .../reports/byApi` - Lists report records by API. */
  reportsListByApi(scope: ServiceScope, options: ReportListOptions): Promise<ReportCollection> {
    return this.listReport("byApi", scope, options);
  }

  /** `GET .../reports/byUser` - Lists report records by user. */
  reportsListByUser(scope: ServiceScope, options: ReportListOptions): Promise<ReportCollection> {
    return this.listReport("byUser", scope, options);
  }

  /** `GET .../reports/byOperation` - Lists report records by API operation. */
  reportsListByOperation(scope: ServiceScope, options: ReportListOptions): Promise<ReportCollection> {
    return this.listReport("byOperation", scope, options);
  }

  /** `GET .../reports/byProduct` - Lists report records by product. */
  reportsListByProduct(scope: ServiceScope, options: ReportListOptions): Promise<ReportCollection> {
    return this.listReport("byProduct", scope, options);
  }

  /** `GET .../reports/byGeo` - Lists report records by geography. */
  reportsListByGeo(scope: ServiceScope, options: ReportListOptions): Promise<ReportCollection> {
    return this.listReport("byGeo", scope, options);
  }

  /** `GET .../reports/bySubscription` - Lists report records by subscription. */
  reportsListBySubscription(scope: ServiceScope, options: ReportListOptions): Promise<ReportCollection> {
    return this.listReport("bySubscription", scope, options);
  }

  /** `GET .../reports/byTime` - Lists report records by time interval. */
  reportsListByTime(scope: ServiceScope, options: ReportByTimeOptions): Promise<ReportCollection> {
    return this.request<ReportCollection>("GET", REPORT_PATHS.byTime, {
      pathParams: scopePathParams(scope),
      query: {
        "$filter": options.filter,
        "$top": options.top,
        "$skip": options.skip,
        "$orderby": options.orderby,
        interval: options.interval,
        "api-version": this.apiVersion,
      },
    });
  }

  /** `GET .../reports/byRequest` - Lists report records by request. */
  reportsListByRequest(scope: ServiceScope, options: ReportListOptions): Promise<ReportCollection> {
    return this.listReport("byRequest", scope, options);
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: REPORT_PATHS.byApi, operationId: "Reports_ListByApi" },
  { method: "GET", path: REPORT_PATHS.byUser, operationId: "Reports_ListByUser" },
  { method: "GET", path: REPORT_PATHS.byOperation, operationId: "Reports_ListByOperation" },
  { method: "GET", path: REPORT_PATHS.byProduct, operationId: "Reports_ListByProduct" },
  { method: "GET", path: REPORT_PATHS.byGeo, operationId: "Reports_ListByGeo" },
  { method: "GET", path: REPORT_PATHS.bySubscription, operationId: "Reports_ListBySubscription" },
  { method: "GET", path: REPORT_PATHS.byTime, operationId: "Reports_ListByTime" },
  { method: "GET", path: REPORT_PATHS.byRequest, operationId: "Reports_ListByRequest" },
];
