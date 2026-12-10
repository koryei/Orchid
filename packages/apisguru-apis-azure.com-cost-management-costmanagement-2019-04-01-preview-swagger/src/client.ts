/**
 * Zero-dependency TypeScript SDK for the Azure Cost Management API
 * (`apisguru-apis-azure.com-cost-management-costmanagement-2019-04-01-preview-swagger`).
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
  { method: "GET", path: "/providers/Microsoft.CostManagement/views", operationId: "Views_List" },
  { method: "DELETE", path: "/providers/Microsoft.CostManagement/views/{viewName}", operationId: "Views_Delete" },
  { method: "GET", path: "/providers/Microsoft.CostManagement/views/{viewName}", operationId: "Views_Get" },
  {
    method: "PUT",
    path: "/providers/Microsoft.CostManagement/views/{viewName}",
    operationId: "Views_CreateOrUpdate",
  },
  { method: "GET", path: "/{scope}/providers/Microsoft.CostManagement/budgets", operationId: "Budgets_List" },
  {
    method: "DELETE",
    path: "/{scope}/providers/Microsoft.CostManagement/budgets/{budgetName}",
    operationId: "Budget_Delete",
  },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.CostManagement/budgets/{budgetName}",
    operationId: "Budget_Get",
  },
  {
    method: "PUT",
    path: "/{scope}/providers/Microsoft.CostManagement/budgets/{budgetName}",
    operationId: "Budget_CreateOrUpdate",
  },
  { method: "GET", path: "/{scope}/providers/Microsoft.CostManagement/views", operationId: "Views_ListByScope" },
  {
    method: "DELETE",
    path: "/{scope}/providers/Microsoft.CostManagement/views/{viewName}",
    operationId: "Views_DeleteByScope",
  },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.CostManagement/views/{viewName}",
    operationId: "Views_GetByScope",
  },
  {
    method: "PUT",
    path: "/{scope}/providers/Microsoft.CostManagement/views/{viewName}",
    operationId: "Views_CreateOrUpdateByScope",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Display metadata of a Cost Management operation. */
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

/** Result of listing Cost Management operations. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

/** The Resource model definition. */
export interface ProxyResource {
  readonly eTag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** A KPI shown in the Cost Analysis UI. */
export interface KpiProperties {
  readonly enabled?: boolean;
  readonly id?: string;
  readonly type?: "Forecast" | "Budget";
}

/** A pivot shown in the Cost Analysis UI. */
export interface PivotProperties {
  readonly name?: string;
  readonly type?: "Dimension" | "TagKey";
}

/** Aggregation expression of a report dataset. */
export interface ReportConfigAggregation {
  readonly function?: "Sum";
  readonly name?: string;
}

/** Column type of a grouping expression. */
export type ReportConfigColumnType = "Tag" | "Dimension";

/** Comparison expression of a report filter. */
export interface ReportConfigComparisonExpression {
  readonly name: string;
  readonly operator: "In" | "Contains";
  readonly values: readonly string[];
}

/** Nested filter expression of a report. */
export interface ReportConfigFilter {
  readonly and?: readonly ReportConfigFilter[];
  readonly dimension?: ReportConfigComparisonExpression;
  readonly not?: ReportConfigFilter;
  readonly or?: readonly ReportConfigFilter[];
  readonly tag?: ReportConfigComparisonExpression;
}

/** Dataset configuration of a report. */
export interface ReportConfigDatasetConfiguration {
  readonly columns?: readonly string[];
}

/** Grouping expression of a report dataset. */
export interface ReportConfigGrouping {
  readonly name: string;
  readonly type: ReportConfigColumnType;
}

/** Sorting expression of a report dataset. */
export interface ReportConfigSorting {
  readonly direction?: "Ascending" | "Descending";
  readonly name: string;
}

/** Dataset of a report. */
export interface ReportConfigDataset {
  readonly aggregation?: Readonly<Record<string, ReportConfigAggregation>>;
  readonly configuration?: ReportConfigDatasetConfiguration;
  readonly filter?: ReportConfigFilter;
  readonly granularity?: "Daily" | "Monthly";
  readonly grouping?: readonly ReportConfigGrouping[];
  readonly sorting?: readonly ReportConfigSorting[];
}

/** Time period of a report. */
export interface ReportConfigTimePeriod {
  readonly from: string;
  readonly to: string;
}

/** Definition of a report config. */
export interface ReportConfigDefinition {
  readonly dataset?: ReportConfigDataset;
  readonly timePeriod?: ReportConfigTimePeriod;
  readonly timeframe: "WeekToDate" | "MonthToDate" | "YearToDate" | "Custom";
  readonly type: "Usage";
}

/** Properties of a saved view. */
export interface ViewProperties {
  readonly accumulated?: "true" | "false";
  readonly chart?: "Area" | "Line" | "StackedColumn" | "GroupedColumn" | "Table";
  readonly createdOn?: string;
  readonly displayName?: string;
  readonly kpis?: readonly KpiProperties[];
  readonly metric?: "ActualCost" | "AmortizedCost" | "AHUB";
  readonly modifiedOn?: string;
  readonly pivots?: readonly PivotProperties[];
  readonly query?: ReportConfigDefinition;
  readonly scope?: string;
}

/** States and configurations of Cost Analysis. */
export interface View extends ProxyResource {
  readonly properties?: ViewProperties;
}

/** Result of listing views. */
export interface ViewListResult {
  readonly nextLink?: string;
  readonly value?: readonly View[];
}

/** Current amount of cost tracked by a budget. */
export interface CurrentSpend {
  readonly amount?: number;
  readonly unit?: string;
}

/** Notification associated with a budget. */
export interface Notification {
  readonly contactEmails: readonly string[];
  readonly contactGroups?: readonly string[];
  readonly contactRoles?: readonly string[];
  readonly enabled: boolean;
  readonly operator: "EqualTo" | "GreaterThan" | "GreaterThanOrEqualTo";
  readonly threshold: number;
}

/** Start and end date of a budget. */
export interface BudgetTimePeriod {
  readonly endDate?: string;
  readonly startDate: string;
}

/** Properties of a budget. */
export interface BudgetProperties {
  readonly amount: number;
  readonly category: "Cost" | "Usage";
  readonly currentSpend?: CurrentSpend;
  readonly filter?: ReportConfigFilter;
  readonly notifications?: Readonly<Record<string, Notification>>;
  readonly timeGrain: "Monthly" | "Quarterly" | "Annually";
  readonly timePeriod: BudgetTimePeriod;
}

/** A budget resource. */
export interface BudgetModel extends ProxyResource {
  readonly properties?: BudgetProperties;
}

/** Result of listing budgets. */
export interface BudgetsListResult {
  readonly nextLink?: string;
  readonly value?: readonly BudgetModel[];
}

/** A machine readable error description. */
export interface ErrorBase {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Details of an error response. */
export interface ErrorDetails extends ErrorBase {
  readonly details?: readonly ErrorBase[];
}

/** Error response returned by the service. */
export interface ErrorResponse {
  readonly error?: ErrorDetails;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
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

/** Options accepted by tenant-level list operations. */
export interface ListParams {
  apiVersion?: string;
}

/** Options accepted by tenant-level view operations. */
export interface ViewParams {
  viewName: string;
  apiVersion?: string;
}

/** Options accepted by tenant-level view create-or-update. */
export interface ViewBodyParams extends ViewParams {
  body: View;
}

/** Options accepted by scoped budget list operations. */
export interface ScopeParams {
  scope: string;
  apiVersion?: string;
}

/** Options accepted by scoped budget operations. */
export interface BudgetParams extends ScopeParams {
  budgetName: string;
}

/** Options accepted by scoped budget create-or-update. */
export interface BudgetBodyParams extends BudgetParams {
  body: BudgetModel;
}

/** Options accepted by scoped view operations. */
export interface ScopeViewParams extends ScopeParams {
  viewName: string;
}

/** Options accepted by scoped view create-or-update. */
export interface ScopeViewBodyParams extends ScopeViewParams {
  body: View;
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
const DEFAULT_API_VERSION = "2019-04-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function requireSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  return encodeURIComponent(requireSegment(value, label));
}

function encodeScope(scope: string): string {
  return requireSegment(scope, "scope")
    .split("/")
    .filter((part) => part.length > 0)
    .map((part) => encodeURIComponent(part))
    .join("/");
}

function rawScope(scope: string): string {
  return requireSegment(scope, "scope").replace(/^\/+/, "");
}

function queryOf(apiVersion: string, value?: string): Record<string, QueryValue> {
  return { "api-version": value ?? apiVersion };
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
 * Typed client for Azure Cost Management (views, budgets and operations).
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const views = await client.viewsList();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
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

  /** `GET /providers/Microsoft.CostManagement/operations` — list available operations. */
  async operationsList(params: ListParams = {}, options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      "GET",
      "/providers/Microsoft.CostManagement/operations",
      queryOf(this.apiVersion, params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET /providers/Microsoft.CostManagement/views` — list views by tenant and object. */
  async viewsList(params: ListParams = {}, options: RequestOptions = {}): Promise<ViewListResult> {
    return this.request<ViewListResult>(
      "GET",
      "/providers/Microsoft.CostManagement/views",
      queryOf(this.apiVersion, params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET /providers/Microsoft.CostManagement/views/{viewName}` — get a view. */
  async viewsGet(params: ViewParams, options: RequestOptions = {}): Promise<View> {
    return this.request<View>(
      "GET",
      `/providers/Microsoft.CostManagement/views/${encodeSegment(params.viewName, "viewName")}`,
      queryOf(this.apiVersion, params.apiVersion),
      undefined,
      options
    );
  }

  /** `PUT /providers/Microsoft.CostManagement/views/{viewName}` — create or update a view. */
  async viewsCreateOrUpdate(params: ViewBodyParams, options: RequestOptions = {}): Promise<View> {
    return this.request<View>(
      "PUT",
      `/providers/Microsoft.CostManagement/views/${encodeSegment(params.viewName, "viewName")}`,
      queryOf(this.apiVersion, params.apiVersion),
      params.body,
      options
    );
  }

  /** `DELETE /providers/Microsoft.CostManagement/views/{viewName}` — delete a view. */
  async viewsDelete(params: ViewParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      `/providers/Microsoft.CostManagement/views/${encodeSegment(params.viewName, "viewName")}`,
      queryOf(this.apiVersion, params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET /{scope}/providers/Microsoft.CostManagement/budgets` — list budgets for a scope. */
  async budgetsList(params: ScopeParams, options: RequestOptions = {}): Promise<BudgetsListResult> {
    return this.request<BudgetsListResult>(
      "GET",
      `/${rawScope(params.scope)}/providers/Microsoft.CostManagement/budgets`,
      queryOf(this.apiVersion, params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET /{scope}/providers/Microsoft.CostManagement/budgets/{budgetName}` — get a budget. */
  async budgetGet(params: BudgetParams, options: RequestOptions = {}): Promise<BudgetModel> {
    return this.request<BudgetModel>(
      "GET",
      this.budgetPath(params),
      queryOf(this.apiVersion, params.apiVersion),
      undefined,
      options
    );
  }

  /** `PUT /{scope}/providers/Microsoft.CostManagement/budgets/{budgetName}` — create or update a budget. */
  async budgetCreateOrUpdate(params: BudgetBodyParams, options: RequestOptions = {}): Promise<BudgetModel> {
    return this.request<BudgetModel>(
      "PUT",
      this.budgetPath(params),
      queryOf(this.apiVersion, params.apiVersion),
      params.body,
      options
    );
  }

  /** `DELETE /{scope}/providers/Microsoft.CostManagement/budgets/{budgetName}` — delete a budget. */
  async budgetDelete(params: BudgetParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.budgetPath(params),
      queryOf(this.apiVersion, params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET /{scope}/providers/Microsoft.CostManagement/views` — list views at a scope. */
  async viewsListByScope(params: ScopeParams, options: RequestOptions = {}): Promise<ViewListResult> {
    return this.request<ViewListResult>(
      "GET",
      this.scopeViewsPath(params),
      queryOf(this.apiVersion, params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET /{scope}/providers/Microsoft.CostManagement/views/{viewName}` — get a scoped view. */
  async viewsGetByScope(params: ScopeViewParams, options: RequestOptions = {}): Promise<View> {
    return this.request<View>(
      "GET",
      this.scopeViewPath(params),
      queryOf(this.apiVersion, params.apiVersion),
      undefined,
      options
    );
  }

  /** `PUT /{scope}/providers/Microsoft.CostManagement/views/{viewName}` — create or update a scoped view. */
  async viewsCreateOrUpdateByScope(params: ScopeViewBodyParams, options: RequestOptions = {}): Promise<View> {
    return this.request<View>(
      "PUT",
      this.scopeViewPath(params),
      queryOf(this.apiVersion, params.apiVersion),
      params.body,
      options
    );
  }

  /** `DELETE /{scope}/providers/Microsoft.CostManagement/views/{viewName}` — delete a scoped view. */
  async viewsDeleteByScope(params: ScopeViewParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.scopeViewPath(params),
      queryOf(this.apiVersion, params.apiVersion),
      undefined,
      options
    );
  }

  private budgetPath(params: BudgetParams): string {
    return (
      `/${rawScope(params.scope)}/providers/Microsoft.CostManagement/budgets/` +
      encodeSegment(params.budgetName, "budgetName")
    );
  }

  private scopeViewsPath(params: ScopeParams): string {
    return `/${encodeScope(params.scope)}/providers/Microsoft.CostManagement/views`;
  }

  private scopeViewPath(params: ScopeViewParams): string {
    return `${this.scopeViewsPath(params)}/${encodeSegment(params.viewName, "viewName")}`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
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
