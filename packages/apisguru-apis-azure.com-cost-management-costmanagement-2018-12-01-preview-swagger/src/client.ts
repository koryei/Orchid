/**
 * Zero-dependency TypeScript SDK for the Azure Cost Management API.
 *
 * Every operation is one row of a compact route table; the typed methods,
 * `SDK_ENDPOINTS` and the request plumbing are all derived from that table.
 * Only Web Standards are used: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import {
  encodeSegment,
  normalizeRequestPath,
  parseBaseUrl,
  pathSegmentCount,
  redact,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizeJson,
} from "./security";

export { encodeSegment, sanitizeHeaderName, sanitizeHeaderValue } from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Object carrying path, query and body parameters of one operation. */
export type Params = Record<string, unknown>;

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Granularity of the rows returned by a query or forecast. */
export type GranularityType = "Daily" | "Monthly";

/** Time frame of a report configuration. */
export type TimeframeType = "WeekToDate" | "MonthToDate" | "YearToDate" | "Custom";

/** Type of report: actual usage, forecast, or both. */
export type ReportType = "Usage";

/** Aggregation function supported by a report. */
export type FunctionType = "Sum";

/** Kind of column referenced by a report grouping. */
export type ReportConfigColumnType = "Tag" | "Dimension";

/** Comparison operator of a report filter expression. */
export type OperatorType = "In" | "Contains";

/** One column of a query or forecast result. */
export interface QueryColumn {
  readonly name?: string;
  readonly type?: string;
}

/** Properties of a query or forecast result row set. */
export interface QueryProperties {
  readonly columns?: readonly QueryColumn[];
  readonly nextLink?: string;
  readonly rows?: readonly (readonly unknown[])[];
}

/** Resource model shared by query and forecast results. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** A single query or forecast result. */
export interface Query extends Resource {
  readonly properties?: QueryProperties;
}

/** Result of a query or forecast: the list of usage data. */
export interface QueryResult {
  readonly value?: readonly Query[];
}

/** One dimension exposed for grouping or filtering. */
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
export interface Dimension extends Resource {
  readonly properties?: DimensionProperties;
}

/** Result of listing dimensions. */
export interface DimensionsListResult {
  readonly value?: readonly Dimension[];
}

/** Details of an operation error. */
export interface ErrorDetails {
  readonly code?: string;
  readonly message?: string;
}

/** Error response describing why the operation failed. */
export interface ErrorResponse {
  readonly error?: ErrorDetails;
}

/** Display metadata of one Cost Management operation. */
export interface OperationDisplay {
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** A Cost Management REST API operation. */
export interface OperationEntry {
  readonly display?: OperationDisplay;
  readonly name?: string;
}

/** Result of listing Cost Management operations. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly OperationEntry[];
}

/** Aggregation expression used in a report. */
export interface ReportConfigAggregation {
  readonly function: FunctionType;
  readonly name: string;
}

/** Comparison expression used by a report filter. */
export interface ReportConfigComparisonExpression {
  readonly name: string;
  readonly operator: OperatorType;
  readonly values: readonly string[];
}

/** Filter expression of a report. */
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

/** Grouping expression of a report. */
export interface ReportConfigGrouping {
  readonly name: string;
  readonly type: ReportConfigColumnType;
}

/** Sorting expression of a report. */
export interface ReportConfigSorting {
  readonly direction?: "Ascending" | "Descending";
  readonly name: string;
}

/** Dataset definition of a report. */
export interface ReportConfigDataset {
  readonly aggregation?: Readonly<Record<string, ReportConfigAggregation>>;
  readonly configuration?: ReportConfigDatasetConfiguration;
  readonly filter?: ReportConfigFilter;
  readonly granularity?: GranularityType;
  readonly grouping?: readonly ReportConfigGrouping[];
  readonly sorting?: readonly ReportConfigSorting[];
}

/** Time period of a report. */
export interface ReportConfigTimePeriod {
  readonly from: string;
  readonly to: string;
}

/** Request body accepted by query and forecast operations. */
export interface ReportConfigDefinition {
  readonly dataset?: ReportConfigDataset;
  readonly timePeriod?: ReportConfigTimePeriod;
  readonly timeframe: TimeframeType;
  readonly type: ReportType;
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

/** Options accepted by `Operations_List`. */
export interface OperationsListParams {
  apiVersion?: string;
}

/** Query parameters shared by the dimension listing operations. */
export interface DimensionsListQuery {
  filter?: string;
  expand?: string;
  skiptoken?: string;
  top?: number;
  apiVersion?: string;
}

/** Options accepted by `Dimensions_ListByBillingAccount`. */
export interface BillingAccountDimensionsParams extends DimensionsListQuery {
  billingAccountId: string;
}

/** Options accepted by `Dimensions_ListByDepartment`. */
export interface DepartmentDimensionsParams extends DimensionsListQuery {
  billingAccountId: string;
  departmentId: string;
}

/** Options accepted by `Dimensions_ListByEnrollmentAccount`. */
export interface EnrollmentAccountDimensionsParams extends DimensionsListQuery {
  billingAccountId: string;
  enrollmentAccountId: string;
}

/** Options accepted by `Dimensions_ListByManagementGroup`. */
export interface ManagementGroupDimensionsParams extends DimensionsListQuery {
  managementGroupId: string;
}

/** Options accepted by `Dimensions_ListBySubscription`. */
export interface SubscriptionDimensionsParams extends DimensionsListQuery {
  subscriptionId: string;
}

/** Options accepted by `Dimensions_ListByResourceGroup`. */
export interface ResourceGroupDimensionsParams extends DimensionsListQuery {
  subscriptionId: string;
  resourceGroupName: string;
}

/** Common query parameters of every report operation. */
export interface ReportRequest {
  /** Report configuration sent as the JSON request body. */
  body: ReportConfigDefinition;
  apiVersion?: string;
}

/** Options accepted by `Query_UsageByBillingAccount`. */
export interface BillingAccountReportParams extends ReportRequest {
  billingAccountId: string;
}

/** Options accepted by `Query_UsageByDepartment`. */
export interface DepartmentReportParams extends ReportRequest {
  billingAccountId: string;
  departmentId: string;
}

/** Options accepted by `Query_UsageByEnrollmentAccount`. */
export interface EnrollmentAccountReportParams extends ReportRequest {
  billingAccountId: string;
  enrollmentAccountId: string;
}

/** Options accepted by `Query_UsageByManagmentGroup`. */
export interface ManagementGroupReportParams extends ReportRequest {
  managementGroupId: string;
}

/** Options accepted by `Query_UsageBySubscription`. */
export interface SubscriptionReportParams extends ReportRequest {
  subscriptionId: string;
}

/** Options accepted by `Query_UsageByResourceGroup`. */
export interface ResourceGroupReportParams extends ReportRequest {
  subscriptionId: string;
  resourceGroupName: string;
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

const COST_MANAGEMENT = "/providers/Microsoft.CostManagement";
const BILLING_ACCOUNT = "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}";
const MANAGEMENT_GROUP = "/providers/Microsoft.Management/managementGroups/{managementGroupId}";
const SUBSCRIPTION = "/subscriptions/{subscriptionId}";
const RESOURCE_GROUP = `${SUBSCRIPTION}/resourcegroups/{resourceGroupName}`;
const DEPARTMENT = `${BILLING_ACCOUNT}/departments/{departmentId}`;
const ENROLLMENT_ACCOUNT = `${BILLING_ACCOUNT}/enrollmentAccounts/{enrollmentAccountId}`;

/** One operation: exported method name, HTTP verb and OpenAPI path template. */
type Route = readonly [name: string, method: string, path: string];

const ROUTES: readonly Route[] = [
  ["operationsList", "GET", `${COST_MANAGEMENT}/operations`],
  ["queryUsageByBillingAccount", "POST", `${BILLING_ACCOUNT}${COST_MANAGEMENT}/Query`],
  ["forecastUsageByBillingAccount", "POST", `${BILLING_ACCOUNT}${COST_MANAGEMENT}/Forecast`],
  ["dimensionsListByBillingAccount", "GET", `${BILLING_ACCOUNT}${COST_MANAGEMENT}/dimensions`],
  ["queryUsageByDepartment", "POST", `${DEPARTMENT}${COST_MANAGEMENT}/Query`],
  ["forecastUsageByDepartment", "POST", `${DEPARTMENT}${COST_MANAGEMENT}/Forecast`],
  ["dimensionsListByDepartment", "GET", `${DEPARTMENT}${COST_MANAGEMENT}/dimensions`],
  ["queryUsageByEnrollmentAccount", "POST", `${ENROLLMENT_ACCOUNT}${COST_MANAGEMENT}/Query`],
  ["forecastUsageByEnrollmentAccount", "POST", `${ENROLLMENT_ACCOUNT}${COST_MANAGEMENT}/Forecast`],
  ["dimensionsListByEnrollmentAccount", "GET", `${ENROLLMENT_ACCOUNT}${COST_MANAGEMENT}/dimensions`],
  ["queryUsageByManagementGroup", "POST", `${MANAGEMENT_GROUP}${COST_MANAGEMENT}/Query`],
  ["forecastUsageByManagementGroup", "POST", `${MANAGEMENT_GROUP}${COST_MANAGEMENT}/Forecast`],
  ["dimensionsListByManagementGroup", "GET", `${MANAGEMENT_GROUP}${COST_MANAGEMENT}/dimensions`],
  ["queryUsageBySubscription", "POST", `${SUBSCRIPTION}${COST_MANAGEMENT}/Query`],
  ["forecastUsageBySubscription", "POST", `${SUBSCRIPTION}${COST_MANAGEMENT}/Forecast`],
  ["dimensionsListBySubscription", "GET", `${SUBSCRIPTION}${COST_MANAGEMENT}/dimensions`],
  [
    "dimensionsListByResourceGroup",
    "GET",
    `${SUBSCRIPTION}/resourceGroups/{resourceGroupName}${COST_MANAGEMENT}/dimensions`,
  ],
  ["queryUsageByResourceGroup", "POST", `${RESOURCE_GROUP}${COST_MANAGEMENT}/Query`],
  ["forecastUsageByResourceGroup", "POST", `${RESOURCE_GROUP}${COST_MANAGEMENT}/Forecast`],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([operationId, method, path]) => ({
  method,
  path,
  operationId,
}));

/** OData query parameter mapped to the option name that carries it. */
const QUERY_PARAMS: readonly (readonly [string, string])[] = [
  ["$filter", "filter"],
  ["$expand", "expand"],
  ["$skiptoken", "skiptoken"],
  ["$top", "top"],
];

/** Callable shape of every generated SDK method. */
type Call<Result> = (params?: Params, options?: RequestOptions) => Promise<Result>;

/** Typed methods generated from {@link ROUTES}. */
export interface OrchidClient {
  operationsList: Call<OperationListResult>;
  queryUsageByBillingAccount: Call<QueryResult>;
  forecastUsageByBillingAccount: Call<QueryResult>;
  dimensionsListByBillingAccount: Call<DimensionsListResult>;
  queryUsageByDepartment: Call<QueryResult>;
  forecastUsageByDepartment: Call<QueryResult>;
  dimensionsListByDepartment: Call<DimensionsListResult>;
  queryUsageByEnrollmentAccount: Call<QueryResult>;
  forecastUsageByEnrollmentAccount: Call<QueryResult>;
  dimensionsListByEnrollmentAccount: Call<DimensionsListResult>;
  queryUsageByManagementGroup: Call<QueryResult>;
  forecastUsageByManagementGroup: Call<QueryResult>;
  dimensionsListByManagementGroup: Call<DimensionsListResult>;
  queryUsageBySubscription: Call<QueryResult>;
  forecastUsageBySubscription: Call<QueryResult>;
  dimensionsListBySubscription: Call<DimensionsListResult>;
  dimensionsListByResourceGroup: Call<DimensionsListResult>;
  queryUsageByResourceGroup: Call<QueryResult>;
  forecastUsageByResourceGroup: Call<QueryResult>;
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-12-01-preview";
const RETRYABLE = "429 502 503 504";
const MAX_RESPONSE_LENGTH = 8_000_000;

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

/** Build the request path from the template, encoding and validating every segment. */
function buildPath(template: string, params: Params): string {
  return template.replace(/\{(\w+)\}/g, (_match: string, key: string) =>
    encodeSegment(String(params[key] ?? ""), key)
  );
}

/** Collect the OData query parameters plus the API version. */
function buildQuery(params: Params, apiVersion: string): Record<string, QueryValue> {
  const query: Record<string, QueryValue> = {};
  for (const [name, key] of QUERY_PARAMS) {
    const value = params[key];
    if (typeof value === "string" || typeof value === "number") {
      query[name] = value;
    }
  }
  const requested = params.apiVersion;
  query["api-version"] = typeof requested === "string" && requested.length > 0 ? requested : apiVersion;
  return query;
}

/** Whether an operation carries a report request body. */
function hasBody(path: string): boolean {
  return path.endsWith("/Query") || path.endsWith("/Forecast");
}

/**
 * Typed client for the Azure Cost Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const dimensions = await client.dimensionsListBySubscription({ subscriptionId: "sub" });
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
    parseBaseUrl(this.baseUrl);
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    const methods = this as unknown as Record<string, Call<unknown>>;
    for (const [name, method, path] of ROUTES) {
      methods[name] = (params: Params = {}, call: RequestOptions = {}) =>
        this.request(path, method, params, hasBody(path) ? params.body : undefined, call);
    }
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * The path is normalised (no protocol-relative or backslash tricks) and the
   * resolved URL must keep the configured origin and every path segment, which
   * refuses origin overrides and dot-segment traversal.
   */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = normalizeRequestPath(path);
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== parseBaseUrl(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (url.username !== "" || url.password !== "") {
      throw new Error("URL must not contain credentials (SSRF blocked)");
    }
    if (pathSegmentCount(url.pathname) !== pathSegmentCount(relative)) {
      throw new Error("Path traversal blocked");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  private async request<T>(
    template: string,
    method: string,
    params: Params,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const path = buildPath(template, params);
    const url = this.buildUrl(path, buildQuery(params, this.apiVersion));
    const payload = body === undefined ? undefined : sanitizeJson(body);
    const secrets = this.accessToken === undefined ? [] : [this.accessToken];

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(payload);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        if (text.length > MAX_RESPONSE_LENGTH) {
          throw new ApiError("Response payload too large", response.status, undefined);
        }
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.includes(String(response.status)) && attempt < this.maxRetries) {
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
        throw new Error(redact(error instanceof Error ? error.message : "Request failed", secrets));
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
