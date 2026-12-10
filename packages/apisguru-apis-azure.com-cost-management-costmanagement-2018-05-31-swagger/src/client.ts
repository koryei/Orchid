/**
 * Zero-dependency TypeScript SDK for the Azure Cost Management REST API (2018-05-31).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface Resource {
  id?: string;
  name?: string;
  tags?: Record<string, string>;
  type?: string;
}

export interface QueryColumn {
  name?: string;
  type?: string;
}

export interface QueryProperties {
  columns?: QueryColumn[];
  nextLink?: string;
  rows?: unknown[][];
}

export interface Query extends Resource {
  properties?: QueryProperties;
}

export interface QueryResult {
  value?: Query[];
}

export interface DimensionProperties {
  category?: string;
  data?: string[];
  nextLink?: string;
  total?: number;
  usageEnd?: string;
  usageStart?: string;
}

export interface Dimension extends Resource {
  properties?: DimensionProperties;
}

export interface DimensionsListResult {
  value?: Dimension[];
}

export interface ErrorDetails {
  code?: string;
  message?: string;
}

export interface ErrorResponse {
  error?: ErrorDetails;
}

export interface OperationDisplay {
  operation?: string;
  provider?: string;
  resource?: string;
}

export interface Operation {
  display?: OperationDisplay;
  name?: string;
}

export interface OperationListResult {
  nextLink?: string;
  value?: Operation[];
}

export type ReportConfigColumnType = "Tag" | "Dimension";
export type ReportConfigAggregationFunction = "Sum";
export type ReportConfigComparisonOperator = "In";
export type ReportConfigGranularity = "Daily";
export type ReportConfigTimeframe = "WeekToDate" | "MonthToDate" | "YearToDate" | "Custom";
export type ReportConfigType = "Usage";
export type ReportConfigFormat = "Csv";
export type ReportConfigRecurrence = "Daily" | "Weekly" | "Monthly" | "Annually";
export type ReportConfigStatus = "Active" | "Inactive";

export interface ReportConfigAggregation {
  function: ReportConfigAggregationFunction;
  name: string;
}

export interface ReportConfigComparisonExpression {
  name: string;
  operator: ReportConfigComparisonOperator;
  values: string[];
}

export interface ReportConfigFilter {
  and?: ReportConfigFilter[];
  dimension?: ReportConfigComparisonExpression;
  not?: ReportConfigFilter;
  or?: ReportConfigFilter[];
  tag?: ReportConfigComparisonExpression;
}

export interface ReportConfigDatasetConfiguration {
  columns?: string[];
}

export interface ReportConfigGrouping {
  columnType: ReportConfigColumnType;
  name: string;
}

export interface ReportConfigDataset {
  aggregation?: Record<string, ReportConfigAggregation>;
  configuration?: ReportConfigDatasetConfiguration;
  filter?: ReportConfigFilter;
  granularity?: ReportConfigGranularity;
  grouping?: ReportConfigGrouping[];
}

export interface ReportConfigTimePeriod {
  from: string;
  to: string;
}

export interface ReportConfigDefinition {
  dataset?: ReportConfigDataset;
  timePeriod?: ReportConfigTimePeriod;
  timeframe: ReportConfigTimeframe;
  type: ReportConfigType;
}

export interface ReportConfigDeliveryDestination {
  container: string;
  resourceId: string;
  rootFolderPath?: string;
}

export interface ReportConfigDeliveryInfo {
  destination: ReportConfigDeliveryDestination;
}

export interface ReportConfigRecurrencePeriod {
  from: string;
  to?: string;
}

export interface ReportConfigSchedule {
  recurrence: ReportConfigRecurrence;
  recurrencePeriod: ReportConfigRecurrencePeriod;
  status?: ReportConfigStatus;
}

export interface ReportConfigProperties {
  definition: ReportConfigDefinition;
  deliveryInfo: ReportConfigDeliveryInfo;
  format?: ReportConfigFormat;
  schedule?: ReportConfigSchedule;
}

export interface ReportConfig extends Resource {
  properties?: ReportConfigProperties;
}

export interface ReportConfigListResult {
  value?: ReportConfig[];
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  apiVersion?: string;
}

export interface BillingAccountScope {
  billingAccountId: string;
}

export interface SubscriptionScope {
  subscriptionId: string;
}

export interface ResourceGroupScope extends SubscriptionScope {
  resourceGroupName: string;
}

export interface ReportConfigScope extends SubscriptionScope {
  reportConfigName: string;
}

export interface ResourceGroupReportConfigScope extends ResourceGroupScope {
  reportConfigName: string;
}

export interface DimensionListParams {
  filter?: string;
  expand?: string;
  skipToken?: string;
  top?: number;
}

export interface BillingAccountDimensionsParams extends BillingAccountScope, DimensionListParams {}

export interface SubscriptionDimensionsParams extends SubscriptionScope, DimensionListParams {}

export interface ResourceGroupDimensionsParams extends ResourceGroupScope, DimensionListParams {}

export interface QueryParams {
  body: ReportConfigDefinition;
}

export interface BillingAccountQueryParams extends BillingAccountScope, QueryParams {}

export interface SubscriptionQueryParams extends SubscriptionScope, QueryParams {}

export interface ResourceGroupQueryParams extends ResourceGroupScope, QueryParams {}

export interface CreateReportConfigParams extends ReportConfigScope {
  body: ReportConfig;
}

export interface CreateResourceGroupReportConfigParams extends ResourceGroupReportConfigScope {
  body: ReportConfig;
}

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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  {
    method: "POST",
    path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.CostManagement/Query",
    operationId: "QueryBillingAccount",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.CostManagement/dimensions",
    operationId: "BillingAccountDimensions_List",
  },
  { method: "GET", path: "/providers/Microsoft.CostManagement/operations", operationId: "Operations_List" },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.CostManagement/Query",
    operationId: "QuerySubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.CostManagement/dimensions",
    operationId: "SubscriptionDimensions_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.CostManagement/reportconfigs",
    operationId: "ReportConfig_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.CostManagement/reportconfigs/{reportConfigName}",
    operationId: "ReportConfig_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.CostManagement/reportconfigs/{reportConfigName}",
    operationId: "ReportConfig_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.CostManagement/reportconfigs/{reportConfigName}",
    operationId: "ReportConfig_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CostManagement/dimensions",
    operationId: "ResourceGroupDimensions_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CostManagement/reportconfigs",
    operationId: "ReportConfig_ListByResourceGroupName",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CostManagement/reportconfigs/{reportConfigName}",
    operationId: "ReportConfig_DeleteByResourceGroupName",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CostManagement/reportconfigs/{reportConfigName}",
    operationId: "ReportConfig_GetByResourceGroupName",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CostManagement/reportconfigs/{reportConfigName}",
    operationId: "ReportConfig_CreateOrUpdateByResourceGroupName",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.CostManagement/Query",
    operationId: "QueryResourceGroup",
  },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-05-31";

export function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (
    raw.length === 0 ||
    raw.includes("..") ||
    raw.includes("\\") ||
    /[\r\n\u0000]/.test(raw) ||
    /%2e/i.test(raw)
  ) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

export function buildPath(template: string, params: Record<string, string>): string {
  const resolved = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(value);
  });
  const normalized = resolved.replace(/\/{2,}/g, "/");
  return normalized.startsWith("/") ? normalized : `/${normalized}`;
}

function requireValue(name: string, value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${name} is required`);
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class CostManagementClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly apiVersion: string;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
  }

  private buildUrl(path: string, query: Record<string, string | number | undefined>): string {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}${path}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url.toString();
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, string | number | undefined>,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        if (/[\r\n]/.test(value)) {
          throw new Error("Invalid CRLF sequence in header value");
        }
        headers.set(key, value);
      }
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** Lists the usage data for billing account. */
  async queryBillingAccount(params: BillingAccountQueryParams): Promise<QueryResult | undefined> {
    const billingAccountId = requireValue("billingAccountId", params.billingAccountId);
    return this.request<QueryResult | undefined>(
      "POST",
      buildPath("/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.CostManagement/Query", {
        billingAccountId,
      }),
      {},
      params.body
    );
  }

  /** Lists the dimensions by billingAccount id. */
  async listBillingAccountDimensions(
    params: BillingAccountDimensionsParams
  ): Promise<DimensionsListResult | undefined> {
    const billingAccountId = requireValue("billingAccountId", params.billingAccountId);
    return this.request<DimensionsListResult | undefined>(
      "GET",
      buildPath(
        "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.CostManagement/dimensions",
        { billingAccountId }
      ),
      { $filter: params.filter, $expand: params.expand, $skiptoken: params.skipToken, $top: params.top }
    );
  }

  /** Lists all of the available cost management REST API operations. */
  async listOperations(): Promise<OperationListResult | undefined> {
    return this.request<OperationListResult | undefined>(
      "GET",
      "/providers/Microsoft.CostManagement/operations",
      {}
    );
  }

  /** Lists the usage data for subscriptionId. */
  async querySubscription(params: SubscriptionQueryParams): Promise<QueryResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    return this.request<QueryResult | undefined>(
      "POST",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.CostManagement/Query", { subscriptionId }),
      {},
      params.body
    );
  }

  /** Lists the dimensions by subscription id. */
  async listSubscriptionDimensions(params: SubscriptionDimensionsParams): Promise<DimensionsListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    return this.request<DimensionsListResult | undefined>(
      "GET",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.CostManagement/dimensions", { subscriptionId }),
      { $filter: params.filter, $expand: params.expand, $skiptoken: params.skipToken, $top: params.top }
    );
  }

  /** Lists all report configs for a subscription. */
  async listReportConfigs(params: SubscriptionScope): Promise<ReportConfigListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    return this.request<ReportConfigListResult | undefined>(
      "GET",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.CostManagement/reportconfigs", {
        subscriptionId,
      }),
      {}
    );
  }

  /** The operation to delete a report. */
  async deleteReportConfig(params: ReportConfigScope): Promise<void> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const reportConfigName = requireValue("reportConfigName", params.reportConfigName);
    await this.request<undefined>(
      "DELETE",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.CostManagement/reportconfigs/{reportConfigName}", {
        subscriptionId,
        reportConfigName,
      }),
      {}
    );
  }

  /** Gets the report config for a subscription by report config name. */
  async getReportConfig(params: ReportConfigScope): Promise<ReportConfig | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const reportConfigName = requireValue("reportConfigName", params.reportConfigName);
    return this.request<ReportConfig | undefined>(
      "GET",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.CostManagement/reportconfigs/{reportConfigName}", {
        subscriptionId,
        reportConfigName,
      }),
      {}
    );
  }

  /** Creates or updates a report config. */
  async createOrUpdateReportConfig(params: CreateReportConfigParams): Promise<ReportConfig | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const reportConfigName = requireValue("reportConfigName", params.reportConfigName);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<ReportConfig | undefined>(
      "PUT",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.CostManagement/reportconfigs/{reportConfigName}", {
        subscriptionId,
        reportConfigName,
      }),
      {},
      params.body
    );
  }

  /** Lists the dimensions by resource group id. */
  async listResourceGroupDimensions(
    params: ResourceGroupDimensionsParams
  ): Promise<DimensionsListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    return this.request<DimensionsListResult | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CostManagement/dimensions",
        { subscriptionId, resourceGroupName }
      ),
      { $filter: params.filter, $expand: params.expand, $skiptoken: params.skipToken, $top: params.top }
    );
  }

  /** Lists all report configs for a resource group under a subscription. */
  async listReportConfigsByResourceGroup(
    params: ResourceGroupScope
  ): Promise<ReportConfigListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    return this.request<ReportConfigListResult | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CostManagement/reportconfigs",
        { subscriptionId, resourceGroupName }
      ),
      {}
    );
  }

  /** The operation to delete a report config. */
  async deleteReportConfigByResourceGroup(params: ResourceGroupReportConfigScope): Promise<void> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const reportConfigName = requireValue("reportConfigName", params.reportConfigName);
    await this.request<undefined>(
      "DELETE",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CostManagement/reportconfigs/{reportConfigName}",
        { subscriptionId, resourceGroupName, reportConfigName }
      ),
      {}
    );
  }

  /** Gets the report config for a resource group by report config name. */
  async getReportConfigByResourceGroup(
    params: ResourceGroupReportConfigScope
  ): Promise<ReportConfig | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const reportConfigName = requireValue("reportConfigName", params.reportConfigName);
    return this.request<ReportConfig | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CostManagement/reportconfigs/{reportConfigName}",
        { subscriptionId, resourceGroupName, reportConfigName }
      ),
      {}
    );
  }

  /** Creates or updates a report config for a resource group. */
  async createOrUpdateReportConfigByResourceGroup(
    params: CreateResourceGroupReportConfigParams
  ): Promise<ReportConfig | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const reportConfigName = requireValue("reportConfigName", params.reportConfigName);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<ReportConfig | undefined>(
      "PUT",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CostManagement/reportconfigs/{reportConfigName}",
        { subscriptionId, resourceGroupName, reportConfigName }
      ),
      {},
      params.body
    );
  }

  /** Lists the usage data for subscriptionId and resource group. */
  async queryResourceGroup(params: ResourceGroupQueryParams): Promise<QueryResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    return this.request<QueryResult | undefined>(
      "POST",
      buildPath(
        "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.CostManagement/Query",
        { subscriptionId, resourceGroupName }
      ),
      {},
      params.body
    );
  }
}

export function createClient(options: ClientOptions = {}): CostManagementClient {
  return new CostManagementClient(options);
}
