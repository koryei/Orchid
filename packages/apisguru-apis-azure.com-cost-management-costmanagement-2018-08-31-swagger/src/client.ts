/**
 * Zero-dependency TypeScript SDK for the Azure Cost Management API
 * (`apisguru-apis-azure.com-cost-management-costmanagement-2018-08-31-swagger`).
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
    method: "POST",
    path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/departments/{departmentId}/providers/Microsoft.CostManagement/Query",
    operationId: "Query_UsageByDepartment",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/departments/{departmentId}/providers/Microsoft.CostManagement/dimensions",
    operationId: "Dimensions_ListByDepartment",
  },
  {
    method: "POST",
    path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.CostManagement/Query",
    operationId: "Query_UsageByEnrollmentAccount",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.CostManagement/dimensions",
    operationId: "Dimensions_ListByEnrollmentAccount",
  },
  {
    method: "POST",
    path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.CostManagement/Query",
    operationId: "Query_UsageByBillingAccount",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.CostManagement/dimensions",
    operationId: "Dimensions_ListByBillingAccount",
  },
  { method: "GET", path: "/providers/Microsoft.CostManagement/operations", operationId: "Operations_List" },
  {
    method: "POST",
    path: "/providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.CostManagement/Query",
    operationId: "Query_UsageByManagmentGroup",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.CostManagement/dimensions",
    operationId: "Dimensions_ListByManagementGroup",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.CostManagement/Query",
    operationId: "Query_UsageBySubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.CostManagement/dimensions",
    operationId: "Dimensions_ListBySubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CostManagement/dimensions",
    operationId: "Dimensions_ListByResourceGroup",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.CostManagement/Query",
    operationId: "Query_UsageByResourceGroup",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Default API version of the Cost Management service. */
export const DEFAULT_API_VERSION = "2018-08-31";

/** Default service root taken from the OpenAPI `servers` entry. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** Aggregate column of a query result. */
export interface QueryColumn {
  readonly name?: string;
  readonly type?: string;
}

/** Aggregated usage data for one query row set. */
export interface QueryProperties {
  readonly columns?: readonly QueryColumn[];
  readonly nextLink?: string;
  readonly rows?: readonly (readonly unknown[])[];
}

/** One usage-data resource returned by a query. */
export interface Query {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly properties?: QueryProperties;
}

/** Result of a usage query. */
export interface QueryResult {
  readonly value?: readonly Query[];
}

/** Properties of a cost dimension. */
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

/** One cost dimension resource. */
export interface Dimension {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly properties?: DimensionProperties;
}

/** Result of listing dimensions. */
export interface DimensionsListResult {
  readonly value?: readonly Dimension[];
}

/** One Cost Management REST API operation. */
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

/** Error detail returned by the service. */
export interface ErrorDetails {
  readonly code?: string;
  readonly message?: string;
}

/** Error envelope returned by the service. */
export interface ErrorResponse {
  readonly error?: ErrorDetails;
}

/** Aggregation expression of a report. */
export interface ReportConfigAggregation {
  readonly name: string;
  readonly function: "Sum";
}

/** Comparison expression of a report filter. */
export interface ReportConfigComparisonExpression {
  readonly name: string;
  readonly operator: "In" | "Contains";
  readonly values: readonly string[];
}

/** Grouping expression of a report. */
export interface ReportConfigGrouping {
  readonly type: "Tag" | "Dimension";
  readonly name: string;
}

/** Sorting expression of a report. */
export interface ReportConfigSorting {
  readonly name: string;
  readonly direction?: "Ascending" | "Descending";
}

/** Nested filter expression of a report. */
export interface ReportConfigFilter {
  readonly and?: readonly ReportConfigFilter[];
  readonly or?: readonly ReportConfigFilter[];
  readonly not?: ReportConfigFilter;
  readonly dimension?: ReportConfigComparisonExpression;
  readonly tag?: ReportConfigComparisonExpression;
}

/** Dataset definition of a report. */
export interface ReportConfigDataset {
  readonly aggregation?: Readonly<Record<string, ReportConfigAggregation>>;
  readonly configuration?: { readonly columns?: readonly string[] };
  readonly filter?: ReportConfigFilter;
  readonly granularity?: "Daily";
  readonly grouping?: readonly ReportConfigGrouping[];
  readonly sorting?: readonly ReportConfigSorting[];
}

/** Time period of a report. */
export interface ReportConfigTimePeriod {
  readonly from: string;
  readonly to: string;
}

/** Request body accepted by every Query operation. */
export interface ReportConfigDefinition {
  readonly type: "Usage";
  readonly timeframe: "WeekToDate" | "MonthToDate" | "YearToDate" | "Custom";
  readonly timePeriod?: ReportConfigTimePeriod;
  readonly dataset?: ReportConfigDataset;
}

/** Optional query-string parameters shared by every Dimensions operation. */
export interface DimensionsParams {
  readonly apiVersion?: string;
  readonly filter?: string;
  readonly expand?: string;
  readonly skiptoken?: string;
  readonly top?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI `servers` entry. */
  baseUrl?: string;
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

/**
 * Typed client for the Azure Cost Management API.
 *
 * @example
 * const client = new OrchidClient();
 * const dimensions = await client.listDimensionsBySubscription("00000000-0000-0000-0000-000000000000");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): URL {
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

  /** Expand `{param}` placeholders of an endpoint path template. */
  static expandPath(template: string, params: Readonly<Record<string, string>>): string {
    return template.replace(/\{([^}]+)\}/g, (_match: string, key: string): string => {
      const value = params[key];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodeURIComponent(value);
    });
  }

  /** `POST /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/departments/{departmentId}/providers/Microsoft.CostManagement/Query` */
  async queryByDepartment(
    billingAccountId: string,
    departmentId: string,
    body: ReportConfigDefinition,
    params: { apiVersion?: string } = {},
    options: RequestOptions = {}
  ): Promise<QueryResult> {
    return this.query(
      "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/departments/{departmentId}/providers/Microsoft.CostManagement/Query",
      { billingAccountId, departmentId },
      body,
      params.apiVersion,
      options
    );
  }

  /** `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/departments/{departmentId}/providers/Microsoft.CostManagement/dimensions` */
  async listDimensionsByDepartment(
    billingAccountId: string,
    departmentId: string,
    params: DimensionsParams = {},
    options: RequestOptions = {}
  ): Promise<DimensionsListResult> {
    return this.dimensions(
      "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/departments/{departmentId}/providers/Microsoft.CostManagement/dimensions",
      { billingAccountId, departmentId },
      params,
      options
    );
  }

  /** `POST /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.CostManagement/Query` */
  async queryByEnrollmentAccount(
    billingAccountId: string,
    enrollmentAccountId: string,
    body: ReportConfigDefinition,
    params: { apiVersion?: string } = {},
    options: RequestOptions = {}
  ): Promise<QueryResult> {
    return this.query(
      "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.CostManagement/Query",
      { billingAccountId, enrollmentAccountId },
      body,
      params.apiVersion,
      options
    );
  }

  /** `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.CostManagement/dimensions` */
  async listDimensionsByEnrollmentAccount(
    billingAccountId: string,
    enrollmentAccountId: string,
    params: DimensionsParams = {},
    options: RequestOptions = {}
  ): Promise<DimensionsListResult> {
    return this.dimensions(
      "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.CostManagement/dimensions",
      { billingAccountId, enrollmentAccountId },
      params,
      options
    );
  }

  /** `POST /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.CostManagement/Query` */
  async queryByBillingAccount(
    billingAccountId: string,
    body: ReportConfigDefinition,
    params: { apiVersion?: string } = {},
    options: RequestOptions = {}
  ): Promise<QueryResult> {
    return this.query(
      "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.CostManagement/Query",
      { billingAccountId },
      body,
      params.apiVersion,
      options
    );
  }

  /** `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.CostManagement/dimensions` */
  async listDimensionsByBillingAccount(
    billingAccountId: string,
    params: DimensionsParams = {},
    options: RequestOptions = {}
  ): Promise<DimensionsListResult> {
    return this.dimensions(
      "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.CostManagement/dimensions",
      { billingAccountId },
      params,
      options
    );
  }

  /** `GET /providers/Microsoft.CostManagement/operations` */
  async listOperations(
    params: { apiVersion?: string } = {},
    options: RequestOptions = {}
  ): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      "GET",
      "/providers/Microsoft.CostManagement/operations",
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      undefined,
      options
    );
  }

  /** `POST /providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.CostManagement/Query` */
  async queryByManagementGroup(
    managementGroupId: string,
    body: ReportConfigDefinition,
    params: { apiVersion?: string } = {},
    options: RequestOptions = {}
  ): Promise<QueryResult> {
    return this.query(
      "/providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.CostManagement/Query",
      { managementGroupId },
      body,
      params.apiVersion,
      options
    );
  }

  /** `GET /providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.CostManagement/dimensions` */
  async listDimensionsByManagementGroup(
    managementGroupId: string,
    params: DimensionsParams = {},
    options: RequestOptions = {}
  ): Promise<DimensionsListResult> {
    return this.dimensions(
      "/providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.CostManagement/dimensions",
      { managementGroupId },
      params,
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.CostManagement/Query` */
  async queryBySubscription(
    subscriptionId: string,
    body: ReportConfigDefinition,
    params: { apiVersion?: string } = {},
    options: RequestOptions = {}
  ): Promise<QueryResult> {
    return this.query(
      "/subscriptions/{subscriptionId}/providers/Microsoft.CostManagement/Query",
      { subscriptionId },
      body,
      params.apiVersion,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.CostManagement/dimensions` */
  async listDimensionsBySubscription(
    subscriptionId: string,
    params: DimensionsParams = {},
    options: RequestOptions = {}
  ): Promise<DimensionsListResult> {
    return this.dimensions(
      "/subscriptions/{subscriptionId}/providers/Microsoft.CostManagement/dimensions",
      { subscriptionId },
      params,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CostManagement/dimensions` */
  async listDimensionsByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    params: DimensionsParams = {},
    options: RequestOptions = {}
  ): Promise<DimensionsListResult> {
    return this.dimensions(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CostManagement/dimensions",
      { subscriptionId, resourceGroupName },
      params,
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.CostManagement/Query` */
  async queryByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    body: ReportConfigDefinition,
    params: { apiVersion?: string } = {},
    options: RequestOptions = {}
  ): Promise<QueryResult> {
    return this.query(
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.CostManagement/Query",
      { subscriptionId, resourceGroupName },
      body,
      params.apiVersion,
      options
    );
  }

  /** Generic Query operation used by every `POST .../Query` endpoint. */
  async query(
    template: string,
    pathParams: Readonly<Record<string, string>>,
    body: ReportConfigDefinition,
    apiVersion?: string,
    options: RequestOptions = {}
  ): Promise<QueryResult> {
    return this.request<QueryResult>(
      "POST",
      OrchidClient.expandPath(template, pathParams),
      { "api-version": apiVersion ?? DEFAULT_API_VERSION },
      body,
      options
    );
  }

  /** Generic Dimensions operation used by every `GET .../dimensions` endpoint. */
  async dimensions(
    template: string,
    pathParams: Readonly<Record<string, string>>,
    params: DimensionsParams = {},
    options: RequestOptions = {}
  ): Promise<DimensionsListResult> {
    return this.request<DimensionsListResult>(
      "GET",
      OrchidClient.expandPath(template, pathParams),
      {
        "api-version": params.apiVersion ?? DEFAULT_API_VERSION,
        "$filter": params.filter,
        "$expand": params.expand,
        "$skiptoken": params.skiptoken,
        "$top": params.top,
      },
      undefined,
      options
    );
  }

  /** Low-level request executor with timeout, retries and JSON decoding. */
  async request<T>(
    method: string,
    path: string,
    query: Readonly<Record<string, QueryValue>>,
    body: unknown,
    options: RequestOptions = {}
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
