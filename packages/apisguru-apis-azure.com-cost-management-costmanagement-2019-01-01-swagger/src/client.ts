/**
 * Zero-dependency TypeScript SDK for the Azure Cost Management API
 * (`apisguru-apis-azure.com-cost-management-costmanagement-2019-01-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Cost Management OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.CostManagement/operations", operationId: "Operations_List" },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.CostManagement/dimensions",
    operationId: "Dimensions_ListBySubscription",
  },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.CostManagement/exports",
    operationId: "Exports_List",
  },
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
  {
    method: "POST",
    path: "/{scope}/providers/Microsoft.CostManagement/query",
    operationId: "Query_UsageByScope",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The Resource model definition shared by Cost Management resources. */
export interface CostManagementResource {
  readonly id?: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** The display information of an operation. */
export interface OperationDisplay {
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** A Cost Management REST API operation. */
export interface Operation {
  readonly display?: OperationDisplay;
  readonly name?: string;
}

/** Result of listing cost management operations. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

/** The properties of a dimension. */
export interface DimensionProperties {
  readonly category?: string;
  readonly data?: readonly string[];
  readonly description?: string;
  readonly filterEnabled?: boolean;
  readonly groupingEnabled?: boolean;
  readonly nextLink?: string;
  readonly total?: number;
  readonly usageEnd?: string;
  readonly usageStart?: string;
}

/** A dimension resource. */
export interface Dimension extends CostManagementResource {
  readonly properties?: DimensionProperties;
}

/** Result of listing dimensions. */
export interface DimensionsListResult {
  readonly value?: readonly Dimension[];
}

/** The aggregation expression used in a query. */
export interface QueryAggregation {
  readonly function: "Sum";
  readonly name: string;
}

/** A column of a query result. */
export interface QueryColumn {
  readonly name?: string;
  readonly type?: string;
}

/** The type of a grouping column. */
export type QueryColumnType = "Tag" | "Dimension";

/** The comparison expression used in a query filter. */
export interface QueryComparisonExpression {
  readonly name: string;
  readonly operator: "In";
  readonly values: readonly string[];
}

/** The filter expression used in a query. */
export interface QueryFilter {
  readonly and?: readonly QueryFilter[];
  readonly dimension?: QueryComparisonExpression;
  readonly not?: QueryFilter;
  readonly or?: readonly QueryFilter[];
  readonly tag?: QueryComparisonExpression;
}

/** The group by expression used in a query. */
export interface QueryGrouping {
  readonly name: string;
  readonly type: QueryColumnType;
}

/** The configuration for sorting in the query. */
export interface QuerySortingConfiguration {
  readonly name?: string;
  readonly querySortingDirection?: "Ascending" | "Descending";
}

/** The configuration of the dataset in the query. */
export interface QueryDatasetConfiguration {
  readonly columns?: readonly string[];
}

/** The definition of data present in the query. */
export interface QueryDataset {
  readonly aggregation?: Readonly<Record<string, QueryAggregation>>;
  readonly configuration?: QueryDatasetConfiguration;
  readonly filter?: QueryFilter;
  readonly granularity?: "Daily" | "Hourly";
  readonly grouping?: readonly QueryGrouping[];
  readonly sorting?: readonly QuerySortingConfiguration[];
}

/** The start and end date for pulling data for the query. */
export interface QueryTimePeriod {
  readonly from: string;
  readonly to: string;
}

/** The time frame for pulling data for the query. */
export type TimeframeType =
  | "WeekToDate"
  | "MonthToDate"
  | "YearToDate"
  | "TheLastWeek"
  | "TheLastMonth"
  | "TheLastYear"
  | "Custom"
  | "BillingMonthToDate"
  | "TheLastBillingMonth";

/** The definition of a query. */
export interface QueryDefinition {
  readonly dataset?: QueryDataset;
  readonly timePeriod?: QueryTimePeriod;
  readonly timeframe: TimeframeType;
  readonly type: "Usage";
}

/** The properties of a query result row set. */
export interface QueryProperties {
  readonly columns?: readonly QueryColumn[];
  readonly nextLink?: string;
  readonly rows?: readonly (readonly unknown[])[];
}

/** A single query result. */
export interface QueryResultEntry extends CostManagementResource {
  readonly properties?: QueryProperties;
}

/** Result of a query. */
export interface QueryResult {
  readonly value?: readonly QueryResultEntry[];
}

/** The destination information for the delivery of the export. */
export interface ExportDeliveryDestination {
  readonly container: string;
  readonly resourceId: string;
  readonly rootFolderPath?: string;
}

/** The delivery information associated with an export. */
export interface ExportDeliveryInfo {
  readonly destination: ExportDeliveryDestination;
}

/** The start and end date for a recurrence schedule. */
export interface ExportRecurrencePeriod {
  readonly from: string;
  readonly to?: string;
}

/** The schedule associated with an export. */
export interface ExportSchedule {
  readonly recurrence: "Daily" | "Weekly" | "Monthly" | "Annually";
  readonly recurrencePeriod?: ExportRecurrencePeriod;
  readonly status?: "Active" | "Inactive";
}

/** The common properties of an export. */
export interface CommonExportProperties {
  readonly definition: QueryDefinition;
  readonly deliveryInfo: ExportDeliveryInfo;
  readonly format?: "Csv";
}

/** The properties of an export. */
export interface ExportProperties extends CommonExportProperties {
  readonly schedule?: ExportSchedule;
}

/** An export resource. */
export interface Export extends CostManagementResource {
  readonly properties?: ExportProperties;
}

/** Result of listing exports. */
export interface ExportListResult {
  readonly value?: readonly Export[];
}

/** The properties of an export execution. */
export interface ExportExecutionProperties {
  readonly executionType?: "OnDemand" | "Scheduled";
  readonly fileName?: string;
  readonly processingEndTime?: string;
  readonly processingStartTime?: string;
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
export interface ExportExecution extends CostManagementResource {
  readonly properties?: ExportExecutionProperties;
}

/** Result of listing export executions. */
export interface ExportExecutionListResult {
  readonly value?: readonly ExportExecution[];
}

/** The details of an error. */
export interface ErrorDetails {
  readonly code?: string;
  readonly message?: string;
}

/** Error response of the Cost Management service. */
export interface ErrorResponse {
  readonly error?: ErrorDetails;
}

/** Parameters accepted by {@link CostManagementClient.listDimensions}. */
export interface ListDimensionsParams {
  readonly filter?: string;
  readonly expand?: string;
  readonly skipToken?: string;
  readonly top?: number;
}

/** Constructor options for {@link CostManagementClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2019-01-01`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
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
const DEFAULT_API_VERSION = "2019-01-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const PATH_WIDE_PARAMS: ReadonlySet<string> = new Set(["scope"]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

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

function encodePathWide(key: string, value: string): string {
  const segments: string[] = [];
  for (const part of value.split("/")) {
    if (part.length === 0) {
      continue;
    }
    if (part === "." || part === "..") {
      throw new Error("Path traversal segment rejected");
    }
    segments.push(encodeURIComponent(part));
  }
  if (segments.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return segments.join("/");
}

function encodeSegment(key: string, value: string): string {
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  const filled = template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return PATH_WIDE_PARAMS.has(key) ? encodePathWide(key, value) : encodeSegment(key, value);
  });
  return `/${filled.replace(/^\/+/, "").replace(/\/{2,}/g, "/")}`;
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
 * const client = new CostManagementClient({ token: process.env.AZURE_TOKEN });
 * const operations = await client.listOperations();
 */
export class CostManagementClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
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

  /** `GET /providers/Microsoft.CostManagement/operations` - list every Cost Management REST operation. */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.send<OperationListResult>("GET", "/providers/Microsoft.CostManagement/operations", {
      signal: options.signal,
    });
  }

  /** `GET /{scope}/providers/Microsoft.CostManagement/dimensions` - list dimensions for a scope. */
  async listDimensions(
    scope: string,
    params: ListDimensionsParams = {},
    options: RequestOptions = {}
  ): Promise<DimensionsListResult> {
    const path = fillPath("/{scope}/providers/Microsoft.CostManagement/dimensions", { scope });
    return this.send<DimensionsListResult>("GET", path, {
      query: {
        "$filter": params.filter,
        "$expand": params.expand,
        "$skiptoken": params.skipToken,
        "$top": params.top,
      },
      signal: options.signal,
    });
  }

  /** `GET /{scope}/providers/Microsoft.CostManagement/exports` - list exports at a scope. */
  async listExports(scope: string, options: RequestOptions = {}): Promise<ExportListResult> {
    const path = fillPath("/{scope}/providers/Microsoft.CostManagement/exports", { scope });
    return this.send<ExportListResult>("GET", path, { signal: options.signal });
  }

  /** `GET /{scope}/providers/Microsoft.CostManagement/exports/{exportName}` - get one export. */
  async getExport(scope: string, exportName: string, options: RequestOptions = {}): Promise<Export> {
    const path = fillPath("/{scope}/providers/Microsoft.CostManagement/exports/{exportName}", {
      scope,
      exportName,
    });
    return this.send<Export>("GET", path, { signal: options.signal });
  }

  /** `PUT /{scope}/providers/Microsoft.CostManagement/exports/{exportName}` - create or update an export. */
  async createOrUpdateExport(
    scope: string,
    exportName: string,
    body: Export,
    options: RequestOptions = {}
  ): Promise<Export> {
    const path = fillPath("/{scope}/providers/Microsoft.CostManagement/exports/{exportName}", {
      scope,
      exportName,
    });
    return this.send<Export>("PUT", path, { body, signal: options.signal });
  }

  /** `DELETE /{scope}/providers/Microsoft.CostManagement/exports/{exportName}` - delete an export. */
  async deleteExport(scope: string, exportName: string, options: RequestOptions = {}): Promise<void> {
    const path = fillPath("/{scope}/providers/Microsoft.CostManagement/exports/{exportName}", {
      scope,
      exportName,
    });
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `POST /{scope}/providers/Microsoft.CostManagement/exports/{exportName}/run` - run an export now. */
  async executeExport(scope: string, exportName: string, options: RequestOptions = {}): Promise<void> {
    const path = fillPath("/{scope}/providers/Microsoft.CostManagement/exports/{exportName}/run", {
      scope,
      exportName,
    });
    await this.sendRaw("POST", path, { signal: options.signal });
  }

  /** `GET /{scope}/providers/Microsoft.CostManagement/exports/{exportName}/runHistory` - execution history. */
  async getExportExecutionHistory(
    scope: string,
    exportName: string,
    options: RequestOptions = {}
  ): Promise<ExportExecutionListResult> {
    const path = fillPath("/{scope}/providers/Microsoft.CostManagement/exports/{exportName}/runHistory", {
      scope,
      exportName,
    });
    return this.send<ExportExecutionListResult>("GET", path, { signal: options.signal });
  }

  /** `POST /{scope}/providers/Microsoft.CostManagement/query` - query usage data for a scope. */
  async queryUsage(scope: string, body: QueryDefinition, options: RequestOptions = {}): Promise<QueryResult> {
    const path = fillPath("/{scope}/providers/Microsoft.CostManagement/query", { scope });
    return this.send<QueryResult>("POST", path, { body, signal: options.signal });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);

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
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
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

/** Convenience factory mirroring `new CostManagementClient(options)`. */
export function createClient(options: ClientOptions = {}): CostManagementClient {
  return new CostManagementClient(options);
}
