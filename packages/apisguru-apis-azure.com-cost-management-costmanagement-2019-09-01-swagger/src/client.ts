/**
 * Zero-dependency TypeScript SDK for the Azure Cost Management API
 * (`apisguru-apis-azure.com-cost-management-costmanagement-2019-09-01-swagger`).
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
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.CostManagement/dimensions",
    operationId: "Dimensions_ListBySubscription",
  },
  { method: "GET", path: "/{scope}/providers/Microsoft.CostManagement/exports", operationId: "Exports_List" },
  {
    method: "DELETE",
    path: "/{scope}/providers/Microsoft.CostManagement/exports/{exportName}",
    operationId: "Exports_Delete",
  },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.CostManagement/exports/{exportName}",
    operationId: "Exports_Get",
  },
  {
    method: "PUT",
    path: "/{scope}/providers/Microsoft.CostManagement/exports/{exportName}",
    operationId: "Exports_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/{scope}/providers/Microsoft.CostManagement/exports/{exportName}/run",
    operationId: "Exports_Execute",
  },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.CostManagement/exports/{exportName}/runHistory",
    operationId: "Exports_GetExecutionHistory",
  },
  { method: "POST", path: "/{scope}/providers/Microsoft.CostManagement/query", operationId: "Query_UsageByScope" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A JSON scalar produced by the query endpoint. */
export type QueryCell = string | number | boolean | null;

/** Base shape of every Azure Resource Manager resource. */
export interface ArmResource {
  id?: string;
  name?: string;
  type?: string;
  tags?: Record<string, string>;
}

/** Display information of a Cost Management operation. */
export interface OperationDisplay {
  operation?: string;
  provider?: string;
  resource?: string;
}

/** An operation supported by the Cost Management resource provider. */
export interface Operation {
  name?: string;
  display?: OperationDisplay;
}

/** A page of Cost Management operations. */
export interface OperationListResult {
  value?: Operation[];
  nextLink?: string;
}

/** Properties of a dimension. */
export interface DimensionProperties {
  category?: string;
  data?: string[];
  description?: string;
  filterEnabled?: boolean;
  groupingEnabled?: boolean;
  nextLink?: string;
  total?: number;
  usageEnd?: string;
  usageStart?: string;
}

/** A Cost Management dimension. */
export interface Dimension extends ArmResource {
  properties?: DimensionProperties;
}

/** Result of listing dimensions. */
export interface DimensionsListResult {
  value?: Dimension[];
}

/** Aggregation expression used in a query. */
export interface QueryAggregation {
  name: string;
  function: "Sum";
}

/** A column returned by a query. */
export interface QueryColumn {
  name?: string;
  type?: string;
}

/** The type of a grouping column. */
export type QueryColumnType = "Tag" | "Dimension";

/** Comparison expression used inside a filter. */
export interface QueryComparisonExpression {
  name: string;
  operator: "In";
  values: string[];
}

/** Dataset configuration of a query. */
export interface QueryDatasetConfiguration {
  columns?: string[];
}

/** Filter expression of a query. */
export interface QueryFilter {
  and?: QueryFilter[];
  or?: QueryFilter[];
  not?: QueryFilter;
  dimension?: QueryComparisonExpression;
  tag?: QueryComparisonExpression;
}

/** Group-by expression of a query. */
export interface QueryGrouping {
  type: QueryColumnType;
  name: string;
}

/** Sorting configuration of a query. */
export interface QuerySortingConfiguration {
  name?: string;
  querySortingDirection?: "Ascending" | "Descending";
}

/** Dataset of a query. */
export interface QueryDataset {
  aggregation?: Record<string, QueryAggregation>;
  configuration?: QueryDatasetConfiguration;
  filter?: QueryFilter;
  granularity?: "Daily" | "Hourly";
  grouping?: QueryGrouping[];
  sorting?: QuerySortingConfiguration[];
}

/** Time period of a query. */
export interface QueryTimePeriod {
  from: string;
  to: string;
}

/** The definition of a query. */
export interface QueryDefinition {
  type: "Usage";
  timeframe: "WeekToDate" | "MonthToDate" | "YearToDate" | "TheLastWeek" | "TheLastMonth" | "TheLastYear" | "Custom";
  dataset?: QueryDataset;
  timePeriod?: QueryTimePeriod;
}

/** Result properties of a query. */
export interface QueryProperties {
  columns?: QueryColumn[];
  nextLink?: string;
  rows?: QueryCell[][];
}

/** A query result row set. */
export interface Query extends ArmResource {
  properties?: QueryProperties;
}

/** Result of a query call. */
export interface QueryResult {
  value?: Query[];
}

/** Delivery destination of an export. */
export interface ExportDeliveryDestination {
  resourceId: string;
  container: string;
  rootFolderPath?: string;
}

/** Delivery information of an export. */
export interface ExportDeliveryInfo {
  destination: ExportDeliveryDestination;
}

/** Common properties shared by exports and export executions. */
export interface CommonExportProperties {
  definition: QueryDefinition;
  deliveryInfo: ExportDeliveryInfo;
  format?: "Csv";
}

/** Recurrence period of an export schedule. */
export interface ExportRecurrencePeriod {
  from: string;
  to?: string;
}

/** Schedule of an export. */
export interface ExportSchedule {
  recurrence: "Daily" | "Weekly" | "Monthly" | "Annually";
  recurrencePeriod?: ExportRecurrencePeriod;
  status?: "Active" | "Inactive";
}

/** Properties of an export. */
export interface ExportProperties extends CommonExportProperties {
  schedule?: ExportSchedule;
}

/** A Cost Management export resource. */
export interface Export extends ArmResource {
  properties?: ExportProperties;
}

/** Result of listing exports. */
export interface ExportListResult {
  value?: Export[];
}

/** Properties of an export execution. */
export interface ExportExecutionProperties {
  executionType?: "OnDemand" | "Scheduled";
  fileName?: string;
  processingEndTime?: string;
  processingStartTime?: string;
  runSettings?: CommonExportProperties;
  status?:
    | "Queued"
    | "InProgress"
    | "Completed"
    | "Failed"
    | "Timeout"
    | "NewDataNotAvailable"
    | "DataNotAvailable";
  submittedBy?: string;
  submittedTime?: string;
}

/** A single export execution. */
export interface ExportExecution extends ArmResource {
  properties?: ExportExecutionProperties;
}

/** Result of listing export execution history. */
export interface ExportExecutionListResult {
  value?: ExportExecution[];
}

/** The error details of a failed request. */
export interface ErrorDetails {
  code?: string;
  message?: string;
}

/** The error envelope returned for failed requests. */
export interface ErrorResponse {
  error?: ErrorDetails;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** ARM API version, defaults to `2019-09-01`. */
  apiVersion?: string;
  /** Default scope used by scope-scoped operations. */
  scope?: string;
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

/** Options accepted by `Dimensions_ListBySubscription`. */
export interface ListDimensionsParams {
  scope?: string;
  filter?: string;
  expand?: string;
  skipToken?: string;
  top?: number;
}

/** Options accepted by `Exports_List`, `Exports_Delete`, `Exports_Get`, `Exports_CreateOrUpdate`,
 * `Exports_Execute` and `Exports_GetExecutionHistory`. */
export interface ExportKeyParams {
  scope?: string;
  exportName?: string;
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
const DEFAULT_API_VERSION = "2019-09-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string | number | boolean): string {
  const raw = String(value);
  if (/[\r\n]/.test(raw)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  if (raw.includes("..") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function encodeScope(value: string): string {
  return value
    .split("/")
    .filter((segment) => segment.length > 0)
    .map((segment) => encodeSegment(segment))
    .join("/");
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
 * Typed client for the Azure Cost Management API.
 *
 * @example
 * const client = new OrchidClient({ scope: "subscriptions/00000000-0000-0000-0000-000000000000" });
 * const result = await client.queryUsageByScope({ type: "Usage", timeframe: "MonthToDate" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly scope: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.scope = options.scope;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const relative = path.startsWith("/") ? path : `/${path}`;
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

  private scopeOf(scope: string | undefined): string {
    const resolved = scope ?? this.scope;
    if (!resolved) {
      throw new Error("Missing required path parameter: scope");
    }
    return resolved;
  }

  private exportPath(scope: string | undefined, exportName: string | undefined, suffix = ""): string {
    const resolvedScope = this.scopeOf(scope);
    if (!exportName) {
      throw new Error("Missing required path parameter: exportName");
    }
    return `/${encodeScope(resolvedScope)}/providers/Microsoft.CostManagement/exports/${encodeSegment(exportName)}${suffix}`;
  }

  /** `GET /providers/Microsoft.CostManagement/operations` — list available operations. */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      "GET",
      "/providers/Microsoft.CostManagement/operations",
      {},
      undefined,
      options
    );
  }

  /** `GET /{scope}/providers/Microsoft.CostManagement/dimensions` — list dimensions for a scope. */
  async listDimensions(params: ListDimensionsParams = {}, options: RequestOptions = {}): Promise<DimensionsListResult> {
    const scope = this.scopeOf(params.scope);
    return this.request<DimensionsListResult>(
      "GET",
      `/${encodeScope(scope)}/providers/Microsoft.CostManagement/dimensions`,
      { $filter: params.filter, $expand: params.expand, $skiptoken: params.skipToken, $top: params.top },
      undefined,
      options
    );
  }

  /** `GET /{scope}/providers/Microsoft.CostManagement/exports` — list exports at a scope. */
  async listExports(params: ExportKeyParams = {}, options: RequestOptions = {}): Promise<ExportListResult> {
    const scope = this.scopeOf(params.scope);
    return this.request<ExportListResult>(
      "GET",
      `/${encodeScope(scope)}/providers/Microsoft.CostManagement/exports`,
      {},
      undefined,
      options
    );
  }

  /** `DELETE /{scope}/providers/Microsoft.CostManagement/exports/{exportName}`. */
  async deleteExport(params: ExportKeyParams = {}, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", this.exportPath(params.scope, params.exportName), {}, undefined, options);
  }

  /** `GET /{scope}/providers/Microsoft.CostManagement/exports/{exportName}`. */
  async getExport(params: ExportKeyParams = {}, options: RequestOptions = {}): Promise<Export> {
    return this.request<Export>("GET", this.exportPath(params.scope, params.exportName), {}, undefined, options);
  }

  /** `PUT /{scope}/providers/Microsoft.CostManagement/exports/{exportName}`. */
  async createOrUpdateExport(
    body: Export,
    params: ExportKeyParams = {},
    options: RequestOptions = {}
  ): Promise<Export> {
    return this.request<Export>(
      "PUT",
      this.exportPath(params.scope, params.exportName),
      {},
      body,
      options
    );
  }

  /** `POST /{scope}/providers/Microsoft.CostManagement/exports/{exportName}/run` — execute an export. */
  async executeExport(params: ExportKeyParams = {}, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "POST",
      this.exportPath(params.scope, params.exportName, "/run"),
      {},
      undefined,
      options
    );
  }

  /** `GET /{scope}/providers/Microsoft.CostManagement/exports/{exportName}/runHistory`. */
  async getExportExecutionHistory(
    params: ExportKeyParams = {},
    options: RequestOptions = {}
  ): Promise<ExportExecutionListResult> {
    return this.request<ExportExecutionListResult>(
      "GET",
      this.exportPath(params.scope, params.exportName, "/runHistory"),
      {},
      undefined,
      options
    );
  }

  /** `POST /{scope}/providers/Microsoft.CostManagement/query` — query usage data for a scope. */
  async queryUsageByScope(
    body: QueryDefinition,
    params: ExportKeyParams = {},
    options: RequestOptions = {}
  ): Promise<QueryResult> {
    const scope = this.scopeOf(params.scope);
    return this.request<QueryResult>(
      "POST",
      `/${encodeScope(scope)}/providers/Microsoft.CostManagement/query`,
      {},
      body,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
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
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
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
