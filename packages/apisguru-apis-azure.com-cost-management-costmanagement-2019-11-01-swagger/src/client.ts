/**
 * Zero-dependency TypeScript SDK for the Azure Cost Management API
 * (`apisguru-apis-azure.com-cost-management-costmanagement-2019-11-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const OPERATIONS_PATH = "/providers/Microsoft.CostManagement/operations";
const DIMENSIONS_PATH = "/{scope}/providers/Microsoft.CostManagement/dimensions";
const EXPORTS_PATH = "/{scope}/providers/Microsoft.CostManagement/exports";
const EXPORT_PATH = "/{scope}/providers/Microsoft.CostManagement/exports/{exportName}";
const EXPORT_RUN_PATH = "/{scope}/providers/Microsoft.CostManagement/exports/{exportName}/run";
const EXPORT_RUN_HISTORY_PATH = "/{scope}/providers/Microsoft.CostManagement/exports/{exportName}/runHistory";
const QUERY_PATH = "/{scope}/providers/Microsoft.CostManagement/query";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: OPERATIONS_PATH, operationId: "Operations_List" },
  { method: "GET", path: DIMENSIONS_PATH, operationId: "Dimensions_List" },
  { method: "GET", path: EXPORTS_PATH, operationId: "Exports_List" },
  { method: "DELETE", path: EXPORT_PATH, operationId: "Exports_Delete" },
  { method: "GET", path: EXPORT_PATH, operationId: "Exports_Get" },
  { method: "PUT", path: EXPORT_PATH, operationId: "Exports_CreateOrUpdate" },
  { method: "POST", path: EXPORT_RUN_PATH, operationId: "Exports_Execute" },
  { method: "GET", path: EXPORT_RUN_HISTORY_PATH, operationId: "Exports_GetExecutionHistory" },
  { method: "POST", path: QUERY_PATH, operationId: "Query_Usage" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The Resource model definition shared by every Azure resource. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly tags?: Record<string, string>;
}

/** The details of an error response. */
export interface ErrorDetails {
  readonly code?: string;
  readonly message?: string;
}

/** Error response returned by the service. */
export interface ErrorResponse {
  readonly error?: ErrorDetails;
}

/** Display metadata of a REST operation. */
export interface OperationDisplay {
  readonly provider?: string;
  readonly resource?: string;
  readonly operation?: string;
}

/** A single Cost Management REST API operation. */
export interface Operation {
  readonly name?: string;
  readonly display?: OperationDisplay;
}

/** Result of listing cost management operations. */
export interface OperationListResult {
  readonly value?: readonly Operation[];
  readonly nextLink?: string;
}

/** Properties of a single dimension. */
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

/** A dimension available at a scope. */
export interface Dimension extends Resource {
  readonly properties?: DimensionProperties;
}

/** Result of listing dimensions. */
export interface DimensionsListResult {
  readonly value?: readonly Dimension[];
}

/** Aggregation expression used inside a query dataset. */
export interface QueryAggregation {
  readonly name: string;
  readonly function: "Sum";
}

/** Comparison expression used by filters. */
export interface QueryComparisonExpression {
  readonly name: string;
  readonly operator: "In";
  readonly values: readonly string[];
}

/** Recursive filter expression. */
export interface QueryFilter {
  readonly and?: readonly QueryFilter[];
  readonly or?: readonly QueryFilter[];
  readonly not?: QueryFilter;
  readonly dimension?: QueryComparisonExpression;
  readonly tag?: QueryComparisonExpression;
}

/** Grouping expression used inside a query dataset. */
export interface QueryGrouping {
  readonly type: "Tag" | "Dimension";
  readonly name: string;
}

/** Column selection for a query dataset. */
export interface QueryDatasetConfiguration {
  readonly columns?: readonly string[];
}

/** The definition of data present in a query. */
export interface QueryDataset {
  readonly aggregation?: Record<string, QueryAggregation>;
  readonly configuration?: QueryDatasetConfiguration;
  readonly filter?: QueryFilter;
  readonly granularity?: "Daily";
  readonly grouping?: readonly QueryGrouping[];
}

/** The start and end date for pulling query data. */
export interface QueryTimePeriod {
  readonly from: string;
  readonly to: string;
}

/** The definition of a query. */
export interface QueryDefinition {
  readonly type: "Usage" | "ActualCost" | "AmortizedCost";
  readonly timeframe:
    | "MonthToDate"
    | "BillingMonthToDate"
    | "TheLastMonth"
    | "TheLastBillingMonth"
    | "WeekToDate"
    | "Custom";
  readonly dataset?: QueryDataset;
  readonly timePeriod?: QueryTimePeriod;
}

/** A column returned by a query. */
export interface QueryColumn {
  readonly name?: string;
  readonly type?: string;
}

/** Payload of a query result. */
export interface QueryProperties {
  readonly columns?: readonly QueryColumn[];
  readonly rows?: readonly (readonly unknown[])[];
  readonly nextLink?: string;
}

/** Result of a query. */
export interface QueryResult extends Resource {
  readonly properties?: QueryProperties;
}

/** Storage destination of an export. */
export interface ExportDeliveryDestination {
  readonly resourceId: string;
  readonly container: string;
  readonly rootFolderPath?: string;
}

/** Delivery information of an export. */
export interface ExportDeliveryInfo {
  readonly destination: ExportDeliveryDestination;
}

/** Recurrence window of an export schedule. */
export interface ExportRecurrencePeriod {
  readonly from: string;
  readonly to?: string;
}

/** Schedule associated with an export. */
export interface ExportSchedule {
  readonly recurrence: "Daily" | "Weekly" | "Monthly" | "Annually";
  readonly recurrencePeriod?: ExportRecurrencePeriod;
  readonly status?: "Active" | "Inactive";
}

/** Properties shared by export definitions and export executions. */
export interface CommonExportProperties {
  readonly definition: QueryDefinition;
  readonly deliveryInfo: ExportDeliveryInfo;
  readonly format?: "Csv";
}

/** Properties of an export. */
export interface ExportProperties extends CommonExportProperties {
  readonly schedule?: ExportSchedule;
}

/** An export resource. */
export interface Export extends Resource {
  readonly properties?: ExportProperties;
}

/** Result of listing exports. */
export interface ExportListResult {
  readonly value?: readonly Export[];
}

/** Properties of a single export execution. */
export interface ExportExecutionProperties {
  readonly executionType?: "OnDemand" | "Scheduled";
  readonly fileName?: string;
  readonly processingStartTime?: string;
  readonly processingEndTime?: string;
  readonly runSettings?: CommonExportProperties;
  readonly status?:
    | "Queued"
    | "InProgress"
    | "Completed"
    | "Failed"
    | "Timeout"
    | "NewDataNotAvailable"
    | "DataNotAvailable";
  readonly submittedBy?: string;
  readonly submittedTime?: string;
}

/** A single export execution. */
export interface ExportExecution extends Resource {
  readonly properties?: ExportExecutionProperties;
}

/** Result of listing export executions. */
export interface ExportExecutionListResult {
  readonly value?: readonly ExportExecution[];
}

/** Parameters for `Operations_List`. */
export interface OperationsListParams {
  readonly apiVersion?: string;
}

/** Parameters for `Dimensions_List`. */
export interface DimensionsListParams {
  readonly scope: string;
  readonly apiVersion?: string;
  readonly filter?: string;
  readonly expand?: string;
  readonly skiptoken?: string;
  readonly top?: number;
}

/** Parameters for `Exports_List`. */
export interface ExportsListParams {
  readonly scope: string;
  readonly apiVersion?: string;
}

/** Parameters addressing a single export by name. */
export interface ExportByNameParams {
  readonly scope: string;
  readonly exportName: string;
  readonly apiVersion?: string;
}

/** Parameters for `Exports_CreateOrUpdate`. */
export interface ExportCreateOrUpdateParams extends ExportByNameParams {
  readonly body: Export;
}

/** Parameters for `Query_Usage`. */
export interface QueryUsageParams {
  readonly scope: string;
  readonly apiVersion?: string;
  readonly body: QueryDefinition;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query value (default `2019-11-01`). */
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
const DEFAULT_API_VERSION = "2019-11-01";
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

/** Trim scope separators and reject characters that could reshape the URL. */
function normalizeScope(scope: string): string {
  const trimmed = scope.trim().replace(/^\/+/, "").replace(/\/+$/, "");
  if (trimmed.length === 0) {
    throw new Error("scope must not be empty");
  }
  if (/[\u0000-\u001f\u007f?#\\\s]/.test(trimmed)) {
    throw new Error("scope contains invalid characters");
  }
  if (trimmed.split("/").includes("..")) {
    throw new Error("scope must not contain parent segments");
  }
  return trimmed;
}

function encodeExportName(name: string): string {
  if (name.length === 0) {
    throw new Error("exportName must not be empty");
  }
  return encodeURIComponent(name);
}

function expandPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{([^{}]+)\}/g, (match: string, key: string): string => {
    const value = values[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter ${key} in ${match}`);
    }
    return value;
  });
}

/**
 * Typed client for the Azure Cost Management API.
 *
 * @example
 * const client = new OrchidClient();
 * const operations = await client.listOperations();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn =
      options.fetch ??
      ((input: string | URL | Request, init?: RequestInit): Promise<Response> => globalThis.fetch(input, init));
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    if (!path.startsWith("/")) {
      throw new Error(`Endpoint path must be absolute: ${path}`);
    }
    if (path.startsWith("//")) {
      throw new Error("Protocol-relative paths are not allowed (SSRF blocked)");
    }
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${path}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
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
  async listOperations(
    params: OperationsListParams = {},
    options: RequestOptions = {}
  ): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      "GET",
      OPERATIONS_PATH,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /{scope}/providers/Microsoft.CostManagement/dimensions` */
  async listDimensions(
    params: DimensionsListParams,
    options: RequestOptions = {}
  ): Promise<DimensionsListResult> {
    return this.request<DimensionsListResult>(
      "GET",
      this.scopePath(DIMENSIONS_PATH, params.scope),
      {
        "api-version": params.apiVersion ?? this.apiVersion,
        "$filter": params.filter,
        "$expand": params.expand,
        "$skiptoken": params.skiptoken,
        "$top": params.top,
      },
      undefined,
      options
    );
  }

  /** `GET /{scope}/providers/Microsoft.CostManagement/exports` */
  async listExports(params: ExportsListParams, options: RequestOptions = {}): Promise<ExportListResult> {
    return this.request<ExportListResult>(
      "GET",
      this.scopePath(EXPORTS_PATH, params.scope),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE /{scope}/providers/Microsoft.CostManagement/exports/{exportName}` */
  async deleteExport(params: ExportByNameParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      this.exportPath(EXPORT_PATH, params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /{scope}/providers/Microsoft.CostManagement/exports/{exportName}` */
  async getExport(params: ExportByNameParams, options: RequestOptions = {}): Promise<Export> {
    return this.request<Export>(
      "GET",
      this.exportPath(EXPORT_PATH, params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT /{scope}/providers/Microsoft.CostManagement/exports/{exportName}` */
  async createOrUpdateExport(
    params: ExportCreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<Export> {
    return this.request<Export>(
      "PUT",
      this.exportPath(EXPORT_PATH, params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `POST /{scope}/providers/Microsoft.CostManagement/exports/{exportName}/run` */
  async executeExport(params: ExportByNameParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "POST",
      this.exportPath(EXPORT_RUN_PATH, params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /{scope}/providers/Microsoft.CostManagement/exports/{exportName}/runHistory` */
  async getExecutionHistory(
    params: ExportByNameParams,
    options: RequestOptions = {}
  ): Promise<ExportExecutionListResult> {
    return this.request<ExportExecutionListResult>(
      "GET",
      this.exportPath(EXPORT_RUN_HISTORY_PATH, params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST /{scope}/providers/Microsoft.CostManagement/query` */
  async queryUsage(params: QueryUsageParams, options: RequestOptions = {}): Promise<QueryResult> {
    return this.request<QueryResult>(
      "POST",
      this.scopePath(QUERY_PATH, params.scope),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  private scopePath(template: string, scope: string): string {
    return expandPath(template, { scope: normalizeScope(scope) });
  }

  private exportPath(template: string, params: ExportByNameParams): string {
    return expandPath(template, {
      scope: normalizeScope(params.scope),
      exportName: encodeExportName(params.exportName),
    });
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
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
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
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
