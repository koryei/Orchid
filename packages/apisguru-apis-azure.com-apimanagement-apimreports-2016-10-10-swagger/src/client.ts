/**
 * Zero-dependency TypeScript SDK for the Azure API Management Reports service
 * (`apisguru-apis-azure.com-apimanagement-apimreports-2016-10-10-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Service-scoped path prefix shared by every route of the document. */
export const SERVICE_PATH_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

/** `GET .../reports/{aggregation}` as defined by the OpenAPI document. */
export const REPORTS_PATH_TEMPLATE = `${SERVICE_PATH_TEMPLATE}/reports/{aggregation}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: REPORTS_PATH_TEMPLATE, operationId: "Reports_ListByService" },
];

/** Supported report aggregations (`ReportsAggregation` in the OpenAPI document). */
export type ReportAggregation =
  | "byApi"
  | "byGeo"
  | "byOperation"
  | "byProduct"
  | "bySubscription"
  | "byTime"
  | "byUser";

/** Every aggregation value, useful for validation and iteration. */
export const REPORT_AGGREGATIONS: readonly ReportAggregation[] = [
  "byApi",
  "byGeo",
  "byOperation",
  "byProduct",
  "bySubscription",
  "byTime",
  "byUser",
];

/** Report data for a single record (`ReportRecordContract`). */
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
  readonly interval?: number;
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

/** Paged report records list representation (`ReportCollection`). */
export interface ReportCollection {
  readonly count?: number;
  readonly nextLink?: string;
  readonly value?: readonly ReportRecordContract[];
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated service routes. */
export type PathValue = string | number | boolean;

/** Parameters shared by every service-scoped route. */
export interface ServiceParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Parameters for the report routes. */
export interface ReportParams extends ServiceParams {
  readonly aggregation: ReportAggregation;
}

/** Query parameters accepted by `Reports_ListByService`. */
export interface ReportListOptions {
  /** OData filter expression (`$filter`). */
  readonly filter?: string;
  /** Number of records to return (`$top`, minimum 1). */
  readonly top?: number;
  /** Number of records to skip (`$skip`, minimum 0). */
  readonly skip?: number;
  /** ISO 8601 duration used by the `byTime` aggregation (multiple of 15 minutes). */
  readonly interval?: string;
}

/** Constructor options for {@link OrchidClient}. */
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
  readonly signal?: AbortSignal;
  readonly apiVersion?: string;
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
const DEFAULT_API_VERSION = "2016-10-10";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const JSON_CONTENT_TYPE = "application/json";
const MAX_RETRY_AFTER_MS = 2_000;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseJsonBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

function servicePathParams(params: ServiceParams): Record<string, PathValue> {
  return {
    subscriptionId: params.subscriptionId,
    resourceGroupName: params.resourceGroupName,
    serviceName: params.serviceName,
  };
}

function reportPathParams(params: ReportParams): Record<string, PathValue> {
  return { ...servicePathParams(params), aggregation: params.aggregation };
}

function reportQuery(options: ReportListOptions): Record<string, QueryValue> {
  return {
    $filter: options.filter,
    $top: options.top,
    $skip: options.skip,
    interval: options.interval,
  };
}

/** Type guard for {@link ReportAggregation} values. */
export function isReportAggregation(value: string): value is ReportAggregation {
  return REPORT_AGGREGATIONS.some((entry) => entry === value);
}

/**
 * Typed client for the Azure API Management Reports service.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const page = await client.reportsListByService(
 *   { subscriptionId: "sub", resourceGroupName: "rg", serviceName: "apim", aggregation: "byApi" },
 *   { top: 10 }
 * );
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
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

  /**
   * `GET .../reports/{aggregation}` — lists report records.
   *
   * The `aggregation` path parameter selects the report dimension; `top`, `skip`,
   * `filter` and `interval` map to `$top`, `$skip`, `$filter` and `interval`.
   */
  async reportsListByService(
    params: ReportParams,
    list: ReportListOptions = {},
    options: RequestOptions = {}
  ): Promise<ReportCollection> {
    if (!isReportAggregation(params.aggregation)) {
      throw new Error(`Unsupported aggregation: ${String(params.aggregation)}`);
    }
    if (list.top !== undefined && list.top < 1) {
      throw new Error("$top must be >= 1");
    }
    if (list.skip !== undefined && list.skip < 0) {
      throw new Error("$skip must be >= 0");
    }
    const url = this.buildUrl(REPORTS_PATH_TEMPLATE, reportPathParams(params), {
      ...reportQuery(list),
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    return this.request<ReportCollection>("GET", url, options);
  }

  /**
   * Follows `nextLink` until exhausted and returns every report record.
   * `nextLink` URLs must stay on the configured API origin.
   */
  async reportsListByServiceAll(
    params: ReportParams,
    list: ReportListOptions = {},
    options: RequestOptions = {},
    maxPages = 100
  ): Promise<readonly ReportRecordContract[]> {
    if (maxPages < 1) {
      throw new Error("maxPages must be >= 1");
    }
    const records: ReportRecordContract[] = [];
    let page = await this.reportsListByService(params, list, options);
    records.push(...(page.value ?? []));
    let pages = 1;
    while (page.nextLink !== undefined && pages < maxPages) {
      page = await this.request<ReportCollection>("GET", this.resolveNextLink(page.nextLink), options);
      records.push(...(page.value ?? []));
      pages += 1;
    }
    return records;
  }

  /** Validate and resolve a paging `nextLink` against the configured origin. */
  resolveNextLink(nextLink: string): URL {
    const base = new URL(this.baseUrl);
    let next: URL;
    try {
      next = new URL(nextLink, base);
    } catch {
      throw new Error("Invalid nextLink");
    }
    if (next.protocol !== "https:" && next.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${next.protocol}`);
    }
    if (next.origin !== base.origin) {
      throw new Error("nextLink origin mismatch (SSRF blocked)");
    }
    return next;
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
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
        headers.set("Accept", JSON_CONTENT_TYPE);
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseJsonBody(text, response.ok, response.status);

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
      return Math.min(retryAfter * 1000, MAX_RETRY_AFTER_MS);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
