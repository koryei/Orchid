/**
 * Zero-dependency TypeScript SDK for the Azure Cost Management API
 * (`apisguru-apis-azure.com-cost-management-costmanagement-2019-10-01-swagger`).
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
  { method: "GET", path: "/providers/Microsoft.CostManagement/operations", operationId: "Operations_List" },
  { method: "GET", path: "/{scope}/providers/Microsoft.CostManagement/dimensions", operationId: "Dimensions_List" },
  { method: "GET", path: "/{scope}/providers/Microsoft.CostManagement/exports", operationId: "Exports_List" },
  { method: "DELETE", path: "/{scope}/providers/Microsoft.CostManagement/exports/{exportName}", operationId: "Exports_Delete" },
  { method: "GET", path: "/{scope}/providers/Microsoft.CostManagement/exports/{exportName}", operationId: "Exports_Get" },
  { method: "PUT", path: "/{scope}/providers/Microsoft.CostManagement/exports/{exportName}", operationId: "Exports_CreateOrUpdate" },
  { method: "POST", path: "/{scope}/providers/Microsoft.CostManagement/exports/{exportName}/run", operationId: "Exports_Execute" },
  { method: "GET", path: "/{scope}/providers/Microsoft.CostManagement/exports/{exportName}/runHistory", operationId: "Exports_GetExecutionHistory" },
  { method: "POST", path: "/{scope}/providers/Microsoft.CostManagement/query", operationId: "Query_Usage" },
];

/** Default API version of the OpenAPI document. */
export const API_VERSION = "2019-10-01";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Error detail returned by the service. */
export interface ErrorDetails {
  readonly code?: string;
  readonly message?: string;
}

/** Error envelope returned by the service. */
export interface ErrorResponse {
  readonly error?: ErrorDetails;
}

/** A Cost Management REST API operation. */
export interface Operation {
  readonly name?: string;
  readonly display?: {
    readonly provider?: string;
    readonly resource?: string;
    readonly operation?: string;
  };
}

/** Result of listing Cost Management operations. */
export interface OperationListResult {
  readonly value?: readonly Operation[];
  readonly nextLink?: string;
}

/** Read-only properties of a dimension. */
export interface DimensionProperties {
  readonly category?: string;
  readonly data?: readonly string[];
  readonly description?: string;
  readonly filterEnabled?: boolean;
  readonly groupingEnabled?: boolean;
  readonly nextLink?: string;
  readonly total?: number;
  readonly usageStart?: string;
  readonly usageEnd?: string;
}

/** A dimension resource. */
export interface Dimension {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly tags?: Record<string, string>;
  readonly properties?: DimensionProperties;
}

/** Result of listing dimensions. */
export interface DimensionsListResult {
  readonly value?: readonly Dimension[];
}

/** A column of a query result. */
export interface QueryColumn {
  readonly name?: string;
  readonly type?: string;
}

/** Aggregation expression used in a query. */
export interface QueryAggregation {
  readonly name: string;
  readonly function: "Sum";
}

/** Comparison expression used in a query filter. */
export interface QueryComparisonExpression {
  readonly name: string;
  readonly operator: "In";
  readonly values: readonly string[];
}

/** Filter expression used in a query. */
export interface QueryFilter {
  readonly and?: readonly QueryFilter[];
  readonly or?: readonly QueryFilter[];
  readonly not?: QueryFilter;
  readonly dimension?: QueryComparisonExpression;
  readonly tag?: QueryComparisonExpression;
}

/** Grouping expression used in a query. */
export interface QueryGrouping {
  readonly type: "Tag" | "Dimension";
  readonly name: string;
}

/** Sorting configuration used in a query. */
export interface QuerySortingConfiguration {
  readonly name?: string;
  readonly querySortingDirection?: "Ascending" | "Descending";
}

/** Dataset definition of a query. */
export interface QueryDataset {
  readonly aggregation?: Record<string, QueryAggregation>;
  readonly configuration?: { readonly columns?: readonly string[] };
  readonly filter?: QueryFilter;
  readonly granularity?: "Daily" | "Hourly";
  readonly grouping?: readonly QueryGrouping[];
  readonly sorting?: readonly QuerySortingConfiguration[];
}

/** Time period of a query. */
export interface QueryTimePeriod {
  readonly from: string;
  readonly to: string;
}

/** Definition of a query. */
export interface QueryDefinition {
  readonly type: "Usage";
  readonly timeframe:
    | "WeekToDate"
    | "MonthToDate"
    | "YearToDate"
    | "TheLastWeek"
    | "TheLastMonth"
    | "TheLastYear"
    | "Custom";
  readonly dataset?: QueryDataset;
  readonly timePeriod?: QueryTimePeriod;
}

/** Properties of a query result. */
export interface QueryProperties {
  readonly columns?: readonly QueryColumn[];
  readonly rows?: readonly (readonly unknown[])[];
  readonly nextLink?: string;
}

/** Result of a query. */
export interface QueryResult {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly tags?: Record<string, string>;
  readonly properties?: QueryProperties;
}

/** Delivery destination of an export. */
export interface ExportDeliveryDestination {
  readonly container: string;
  readonly resourceId: string;
  readonly rootFolderPath?: string;
}

/** Delivery information of an export. */
export interface ExportDeliveryInfo {
  readonly destination: ExportDeliveryDestination;
}

/** Schedule of an export. */
export interface ExportSchedule {
  readonly recurrence: "Daily" | "Weekly" | "Monthly" | "Annually";
  readonly recurrencePeriod?: { readonly from: string; readonly to?: string };
  readonly status?: "Active" | "Inactive";
}

/** Properties of an export. */
export interface ExportProperties {
  readonly definition?: QueryDefinition;
  readonly deliveryInfo?: ExportDeliveryInfo;
  readonly format?: "Csv";
  readonly schedule?: ExportSchedule;
}

/** An export resource. */
export interface Export {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly tags?: Record<string, string>;
  readonly properties?: ExportProperties;
}

/** Result of listing exports. */
export interface ExportListResult {
  readonly value?: readonly Export[];
}

/** A single export execution. */
export interface ExportExecution {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly tags?: Record<string, string>;
  readonly properties?: {
    readonly executionType?: "OnDemand" | "Scheduled";
    readonly fileName?: string;
    readonly processingStartTime?: string;
    readonly processingEndTime?: string;
    readonly status?: string;
    readonly submittedBy?: string;
    readonly submittedTime?: string;
    readonly runSettings?: ExportProperties;
  };
}

/** Result of listing export executions. */
export interface ExportExecutionListResult {
  readonly value?: readonly ExportExecution[];
}

/** Parameters accepted by {@link OrchidClient.listDimensions}. */
export interface DimensionsParams {
  readonly filter?: string;
  readonly expand?: string;
  readonly skiptoken?: string;
  readonly top?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API version sent as the `api-version` query parameter (default 2019-10-01). */
  apiVersion?: string;
  /** Callback returning a bearer token (or full Authorization header value). */
  getAuthHeader?: () => Promise<string | undefined> | string | undefined;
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
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

interface RequestSpec {
  readonly pathParams?: Record<string, string | number | boolean>;
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathParam(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || raw.includes("%2e") || raw.includes("%2E")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function encodeScope(value: string): string {
  const raw = String(value).replace(/^\/+/, "").replace(/\/+$/, "");
  if (raw.length === 0) {
    throw new Error("scope must not be empty");
  }
  if (/[\r\n\s\\]/.test(raw) || raw.includes("..") || raw.includes("://") || raw.includes("?")) {
    throw new Error(`Unsafe scope parameter: ${value}`);
  }
  return raw;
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
      throw new ApiError(`Malformed JSON response (${status})`, status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Cost Management API.
 *
 * @example
 * const client = new OrchidClient({ getAuthHeader: () => `Bearer ${token}` });
 * const operations = await client.listOperations();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly getAuthHeader: (() => Promise<string | undefined> | string | undefined) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? API_VERSION;
    this.getAuthHeader = options.getAuthHeader;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, string | number | boolean> = {},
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
      return key === "scope" ? encodeScope(String(value)) : encodePathParam(value);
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

  /** `GET /providers/Microsoft.CostManagement/operations` */
  listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>("GET", "/providers/Microsoft.CostManagement/operations", {}, options);
  }

  /** `GET /{scope}/providers/Microsoft.CostManagement/dimensions` */
  listDimensions(scope: string, params: DimensionsParams = {}, options: RequestOptions = {}): Promise<DimensionsListResult> {
    return this.request<DimensionsListResult>(
      "GET",
      "/{scope}/providers/Microsoft.CostManagement/dimensions",
      {
        pathParams: { scope },
        query: {
          "$filter": params.filter,
          "$expand": params.expand,
          "$skiptoken": params.skiptoken,
          "$top": params.top,
        },
      },
      options
    );
  }

  /** `GET /{scope}/providers/Microsoft.CostManagement/exports` */
  listExports(scope: string, options: RequestOptions = {}): Promise<ExportListResult> {
    return this.request<ExportListResult>(
      "GET",
      "/{scope}/providers/Microsoft.CostManagement/exports",
      { pathParams: { scope } },
      options
    );
  }

  /** `GET /{scope}/providers/Microsoft.CostManagement/exports/{exportName}` */
  getExport(scope: string, exportName: string, options: RequestOptions = {}): Promise<Export> {
    return this.request<Export>(
      "GET",
      "/{scope}/providers/Microsoft.CostManagement/exports/{exportName}",
      { pathParams: { scope, exportName } },
      options
    );
  }

  /** `PUT /{scope}/providers/Microsoft.CostManagement/exports/{exportName}` */
  createOrUpdateExport(scope: string, exportName: string, body: Export, options: RequestOptions = {}): Promise<Export> {
    return this.request<Export>(
      "PUT",
      "/{scope}/providers/Microsoft.CostManagement/exports/{exportName}",
      { pathParams: { scope, exportName }, body },
      options
    );
  }

  /** `DELETE /{scope}/providers/Microsoft.CostManagement/exports/{exportName}` */
  deleteExport(scope: string, exportName: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      "/{scope}/providers/Microsoft.CostManagement/exports/{exportName}",
      { pathParams: { scope, exportName } },
      options
    );
  }

  /** `POST /{scope}/providers/Microsoft.CostManagement/exports/{exportName}/run` */
  runExport(scope: string, exportName: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "POST",
      "/{scope}/providers/Microsoft.CostManagement/exports/{exportName}/run",
      { pathParams: { scope, exportName } },
      options
    );
  }

  /** `GET /{scope}/providers/Microsoft.CostManagement/exports/{exportName}/runHistory` */
  getExportExecutionHistory(scope: string, exportName: string, options: RequestOptions = {}): Promise<ExportExecutionListResult> {
    return this.request<ExportExecutionListResult>(
      "GET",
      "/{scope}/providers/Microsoft.CostManagement/exports/{exportName}/runHistory",
      { pathParams: { scope, exportName } },
      options
    );
  }

  /** `POST /{scope}/providers/Microsoft.CostManagement/query` */
  queryUsage(scope: string, body: QueryDefinition, options: RequestOptions = {}): Promise<QueryResult> {
    return this.request<QueryResult>(
      "POST",
      "/{scope}/providers/Microsoft.CostManagement/query",
      { pathParams: { scope }, body },
      options
    );
  }

  private async request<T>(method: string, pathTemplate: string, spec: RequestSpec, options: RequestOptions): Promise<T> {
    const url = this.buildUrl(pathTemplate, spec.pathParams, { ...spec.query, "api-version": this.apiVersion });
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
        if (this.getAuthHeader) {
          const auth = await this.getAuthHeader();
          if (auth) {
            headers.set("Authorization", sanitizeHeaderValue(auth));
          }
        }
        let body: string | undefined;
        if (spec.body !== undefined) {
          headers.set("Content-Type", "application/json");
          body = JSON.stringify(spec.body);
        }

        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
