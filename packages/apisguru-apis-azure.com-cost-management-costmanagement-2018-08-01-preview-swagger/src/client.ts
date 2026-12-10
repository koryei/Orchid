/**
 * Zero-dependency TypeScript SDK for the Azure Cost Management API
 * (`apisguru-apis-azure.com-cost-management-costmanagement-2018-08-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import type {
  Alert,
  AlertListResult,
  ConnectorDefinition,
  ConnectorDefinitionListResult,
  DimensionsListResult,
  OperationListResult,
  QueryResult,
  Report,
  ReportDefinition,
  ReportExecutionListResult,
  ReportListResult,
} from "./types";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Default `api-version` of the Azure Cost Management API. */
export const API_VERSION = "2018-08-01-preview";

/** Default service root taken from the OpenAPI document servers section. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

const C = "/providers/Microsoft.CostManagement";
const BILLING = "/providers/Microsoft.Billing";
const MGMT = "/providers/Microsoft.Management/managementGroups";

const BILLING_ACCOUNT = `${BILLING}/billingAccounts`;
const DEPARTMENT = `${BILLING}/departments`;
const MANAGEMENT_GROUP = `${MGMT}`;
const SUBSCRIPTION = "/subscriptions";
const RESOURCE_GROUP = "/resourceGroups";
const RESOURCE_GROUP_LOWER = "/resourcegroups";

function pAlertBillingAccount(): string {
  return `${BILLING_ACCOUNT}/{billingAccountId}${C}/alerts`;
}
function pAlertDepartment(): string {
  return `${BILLING_ACCOUNT}/{billingAccountId}/departments/{departmentId}${C}/alerts`;
}
function pAlertEnrollmentAccount(): string {
  return `${BILLING_ACCOUNT}/{billingAccountId}/enrollmentAccounts/{enrollmentAccountId}${C}/alerts`;
}
function pAlertManagementGroup(): string {
  return `${MANAGEMENT_GROUP}/{managementGroupId}${C}/alerts`;
}
function pAlertSubscription(): string {
  return `${SUBSCRIPTION}/{subscriptionId}${C}/alerts`;
}
function pAlertResourceGroup(): string {
  return `${SUBSCRIPTION}/{subscriptionId}${RESOURCE_GROUP}/{resourceGroupName}${C}/alerts`;
}
function pReportBillingAccount(): string {
  return `${BILLING_ACCOUNT}/{billingAccountId}${C}/reports`;
}
function pReportDepartment(): string {
  return `${DEPARTMENT}/{departmentId}${C}/reports`;
}
function pReportSubscription(): string {
  return `${SUBSCRIPTION}/{subscriptionId}${C}/reports`;
}
function pReportResourceGroup(): string {
  return `${SUBSCRIPTION}/{subscriptionId}${RESOURCE_GROUP}/{resourceGroupName}${C}/reports`;
}
function pConnectorSubscription(): string {
  return `${SUBSCRIPTION}/{subscriptionId}${C}/connectors`;
}
function pConnectorResourceGroup(): string {
  return `${SUBSCRIPTION}/{subscriptionId}${RESOURCE_GROUP_LOWER}/{resourceGroupName}${C}/connectors`;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: pAlertDepartment(), operationId: "Alerts_ListByDepartment" },
  { method: "GET", path: `${pAlertDepartment()}/{alertId}`, operationId: "Alerts_GetByDepartment" },
  {
    method: "PATCH",
    path: `${pAlertDepartment()}/{alertId}/updateStatus`,
    operationId: "Alerts_UpdateDepartmentsAlertStatus",
  },
  { method: "GET", path: pAlertEnrollmentAccount(), operationId: "Alerts_ListByAccount" },
  {
    method: "GET",
    path: `${pAlertEnrollmentAccount()}/{alertId}`,
    operationId: "Alerts_GetByAccount",
  },
  {
    method: "PATCH",
    path: `${pAlertEnrollmentAccount()}/{alertId}/updateStatus`,
    operationId: "Alerts_UpdateEnrollmentAccountAlertStatus",
  },
  {
    method: "POST",
    path: `${BILLING_ACCOUNT}/{billingAccountId}${C}/Query`,
    operationId: "QueryBillingAccount",
  },
  { method: "GET", path: pAlertBillingAccount(), operationId: "Alerts_ListByEnrollment" },
  { method: "GET", path: `${pAlertBillingAccount()}/{alertId}`, operationId: "Alerts_GetByEnrollment" },
  {
    method: "PATCH",
    path: `${pAlertBillingAccount()}/{alertId}/updateStatus`,
    operationId: "Alerts_UpdateBillingAccountAlertStatus",
  },
  {
    method: "GET",
    path: `${BILLING_ACCOUNT}/{billingAccountId}${C}/dimensions`,
    operationId: "BillingAccountDimensions_List",
  },
  { method: "GET", path: pReportBillingAccount(), operationId: "Reports_ListByBillingAccount" },
  {
    method: "DELETE",
    path: `${pReportBillingAccount()}/{reportName}`,
    operationId: "Reports_DeleteByBillingAccount",
  },
  {
    method: "GET",
    path: `${pReportBillingAccount()}/{reportName}`,
    operationId: "Reports_GetByBillingAccount",
  },
  {
    method: "PUT",
    path: `${pReportBillingAccount()}/{reportName}`,
    operationId: "Reports_CreateOrUpdateByBillingAccount",
  },
  {
    method: "POST",
    path: `${pReportBillingAccount()}/{reportName}/run`,
    operationId: "Reports_ExecuteByBillingAccount",
  },
  {
    method: "GET",
    path: `${pReportBillingAccount()}/{reportName}/runHistory`,
    operationId: "Reports_GetExecutionHistoryByBillingAccount",
  },
  { method: "GET", path: pReportDepartment(), operationId: "Reports_ListByDepartment" },
  {
    method: "DELETE",
    path: `${pReportDepartment()}/{reportName}`,
    operationId: "Reports_DeleteByDepartment",
  },
  { method: "GET", path: `${pReportDepartment()}/{reportName}`, operationId: "Reports_GetByDepartment" },
  {
    method: "PUT",
    path: `${pReportDepartment()}/{reportName}`,
    operationId: "Reports_CreateOrUpdateByDepartment",
  },
  {
    method: "POST",
    path: `${pReportDepartment()}/{reportName}/run`,
    operationId: "Reports_ExecuteByDepartment",
  },
  {
    method: "GET",
    path: `${pReportDepartment()}/{reportName}/runHistory`,
    operationId: "Reports_GetExecutionHistoryByDepartment",
  },
  { method: "GET", path: `${C}/operations`, operationId: "Operations_List" },
  { method: "GET", path: pAlertManagementGroup(), operationId: "Alerts_ListByManagementGroups" },
  {
    method: "GET",
    path: `${pAlertManagementGroup()}/{alertId}`,
    operationId: "Alerts_GetAlertByManagementGroups",
  },
  {
    method: "PATCH",
    path: `${pAlertManagementGroup()}/{alertId}/UpdateStatus`,
    operationId: "Alerts_UpdateManagementGroupAlertStatus",
  },
  {
    method: "POST",
    path: `${SUBSCRIPTION}/{subscriptionId}${C}/Query`,
    operationId: "QuerySubscription",
  },
  { method: "GET", path: pAlertSubscription(), operationId: "Alerts_List" },
  { method: "GET", path: `${pAlertSubscription()}/{alertId}`, operationId: "Alerts_GetBySubscription" },
  {
    method: "PATCH",
    path: `${pAlertSubscription()}/{alertId}/updateStatus`,
    operationId: "Alerts_UpdateSubscriptionAlertStatus",
  },
  { method: "GET", path: pConnectorSubscription(), operationId: "Connector_List" },
  {
    method: "GET",
    path: `${SUBSCRIPTION}/{subscriptionId}${C}/dimensions`,
    operationId: "SubscriptionDimensions_List",
  },
  { method: "GET", path: pReportSubscription(), operationId: "Reports_List" },
  { method: "DELETE", path: `${pReportSubscription()}/{reportName}`, operationId: "Reports_Delete" },
  { method: "GET", path: `${pReportSubscription()}/{reportName}`, operationId: "Reports_Get" },
  {
    method: "PUT",
    path: `${pReportSubscription()}/{reportName}`,
    operationId: "Reports_CreateOrUpdate",
  },
  {
    method: "POST",
    path: `${pReportSubscription()}/{reportName}/run`,
    operationId: "Reports_Execute",
  },
  {
    method: "GET",
    path: `${pReportSubscription()}/{reportName}/runHistory`,
    operationId: "Reports_GetExecutionHistory",
  },
  { method: "GET", path: pAlertResourceGroup(), operationId: "Alerts_ListByResourceGroupName" },
  {
    method: "GET",
    path: `${pAlertResourceGroup()}/{alertId}`,
    operationId: "Alerts_GetByResourceGroupName",
  },
  {
    method: "PATCH",
    path: `${pAlertResourceGroup()}/{alertId}/updateStatus`,
    operationId: "Alerts_UpdateResourceGroupNameAlertStatus",
  },
  {
    method: "GET",
    path: `${SUBSCRIPTION}/{subscriptionId}${RESOURCE_GROUP}/{resourceGroupName}${C}/dimensions`,
    operationId: "ResourceGroupDimensions_List",
  },
  { method: "GET", path: pReportResourceGroup(), operationId: "Reports_ListByResourceGroupName" },
  {
    method: "DELETE",
    path: `${pReportResourceGroup()}/{reportName}`,
    operationId: "Reports_DeleteByResourceGroupName",
  },
  {
    method: "GET",
    path: `${pReportResourceGroup()}/{reportName}`,
    operationId: "Reports_GetByResourceGroupName",
  },
  {
    method: "PUT",
    path: `${pReportResourceGroup()}/{reportName}`,
    operationId: "Reports_CreateOrUpdateByResourceGroupName",
  },
  {
    method: "POST",
    path: `${pReportResourceGroup()}/{reportName}/run`,
    operationId: "Reports_ExecuteByResourceGroupName",
  },
  {
    method: "GET",
    path: `${pReportResourceGroup()}/{reportName}/runHistory`,
    operationId: "Reports_GetExecutionHistoryByResourceGroupName",
  },
  {
    method: "POST",
    path: `${SUBSCRIPTION}/{subscriptionId}${RESOURCE_GROUP_LOWER}/{resourceGroupName}${C}/Query`,
    operationId: "QueryResourceGroup",
  },
  { method: "GET", path: pConnectorResourceGroup(), operationId: "Connector_ListByResourceGroupName" },
  {
    method: "DELETE",
    path: `${pConnectorResourceGroup()}/{connectorName}`,
    operationId: "Connector_Delete",
  },
  { method: "GET", path: `${pConnectorResourceGroup()}/{connectorName}`, operationId: "Connector_Get" },
  {
    method: "PATCH",
    path: `${pConnectorResourceGroup()}/{connectorName}`,
    operationId: "Connector_Update",
  },
  {
    method: "PUT",
    path: `${pConnectorResourceGroup()}/{connectorName}`,
    operationId: "Connector_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Per-call options shared by every SDK method. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Paging / filtering parameters accepted by the list operations. */
export interface ListParams {
  /** OData filter, e.g. `properties/category eq 'instanceId'`. */
  filter?: string;
  /** Continuation token from a previous `nextLink`. */
  skiptoken?: string;
  /** Maximum number of items to return (1-1000). */
  top?: number;
}

/** Parameters of the dimension list operations. */
export interface DimensionsParams extends ListParams {
  /** Expansion of nested properties, e.g. `properties/data`. */
  expand?: string;
}

/** Scope of a subscription-level operation. */
export interface SubscriptionScope {
  subscriptionId: string;
}

/** Scope of a resource-group-level operation. */
export interface ResourceGroupScope extends SubscriptionScope {
  resourceGroupName: string;
}

/** Scope of a billing-account-level operation. */
export interface BillingAccountScope {
  billingAccountId: string;
}

/** Scope of a department-level operation. */
export interface DepartmentScope {
  departmentId: string;
}

/** Scope of an enrollment-account-level operation. */
export interface EnrollmentAccountScope extends BillingAccountScope {
  enrollmentAccountId: string;
}

/** Scope of a management-group-level operation. */
export interface ManagementGroupScope {
  managementGroupId: string;
}

/** Identifies a single alert inside a scope. */
export interface AlertRef {
  alertId: string;
}

/** Identifies a single report inside a scope. */
export interface ReportRef {
  reportName: string;
}

/** Identifies a single connector inside a resource group. */
export interface ConnectorRef {
  connectorName: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** `api-version` sent with every request (default `2018-08-01-preview`). */
  apiVersion?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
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

/** Percent-encode one path segment, preventing path traversal via ids. */
function seg(value: string | number): string {
  if (typeof value === "number") {
    return String(value);
  }
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (value.includes("/") || value.includes("\\")) {
    throw new Error(`Path parameter must not contain a slash: ${value}`);
  }
  return encodeURIComponent(value);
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

function buildQuery(params: Record<string, QueryValue>): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      out[key] = value;
    }
  }
  return out;
}

function listQuery(params: ListParams): Record<string, QueryValue> {
  return buildQuery({ $filter: params.filter, $skiptoken: params.skiptoken, $top: params.top });
}

function dimensionsQuery(params: DimensionsParams): Record<string, QueryValue> {
  return { ...listQuery(params), $expand: params.expand };
}

/**
 * Typed client for the Azure Cost Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const { value } = await client.alertsList({ subscriptionId: "00000000-0000-0000-0000-000000000000" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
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
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  // ---------------------------------------------------------------- Alerts

  /** `GET` department alerts. */
  alertsListByDepartment(
    scope: BillingAccountScope & DepartmentScope,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<AlertListResult> {
    const base = `${BILLING_ACCOUNT}/${seg(scope.billingAccountId)}/departments/${seg(scope.departmentId)}${C}/alerts`;
    return this.request("GET", base, listQuery(params), undefined, options);
  }

  /** `GET` a single department alert. */
  alertsGetByDepartment(
    scope: BillingAccountScope & DepartmentScope & AlertRef,
    options: RequestOptions = {}
  ): Promise<Alert> {
    const base = `${BILLING_ACCOUNT}/${seg(scope.billingAccountId)}/departments/${seg(scope.departmentId)}${C}/alerts/${seg(scope.alertId)}`;
    return this.request("GET", base, {}, undefined, options);
  }

  /** `PATCH` the status of a department alert. */
  alertsUpdateDepartmentsAlertStatus(
    scope: BillingAccountScope & DepartmentScope & AlertRef,
    body: Alert,
    options: RequestOptions = {}
  ): Promise<Alert> {
    const base = `${BILLING_ACCOUNT}/${seg(scope.billingAccountId)}/departments/${seg(scope.departmentId)}${C}/alerts/${seg(scope.alertId)}/updateStatus`;
    return this.request("PATCH", base, {}, body, options);
  }

  /** `GET` enrollment-account alerts. */
  alertsListByAccount(
    scope: EnrollmentAccountScope,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<AlertListResult> {
    const base = `${BILLING_ACCOUNT}/${seg(scope.billingAccountId)}/enrollmentAccounts/${seg(scope.enrollmentAccountId)}${C}/alerts`;
    return this.request("GET", base, listQuery(params), undefined, options);
  }

  /** `GET` a single enrollment-account alert. */
  alertsGetByAccount(
    scope: EnrollmentAccountScope & AlertRef,
    options: RequestOptions = {}
  ): Promise<Alert> {
    const base = `${BILLING_ACCOUNT}/${seg(scope.billingAccountId)}/enrollmentAccounts/${seg(scope.enrollmentAccountId)}${C}/alerts/${seg(scope.alertId)}`;
    return this.request("GET", base, {}, undefined, options);
  }

  /** `PATCH` the status of an enrollment-account alert. */
  alertsUpdateEnrollmentAccountAlertStatus(
    scope: EnrollmentAccountScope & AlertRef,
    body: Alert,
    options: RequestOptions = {}
  ): Promise<Alert> {
    const base = `${BILLING_ACCOUNT}/${seg(scope.billingAccountId)}/enrollmentAccounts/${seg(scope.enrollmentAccountId)}${C}/alerts/${seg(scope.alertId)}/updateStatus`;
    return this.request("PATCH", base, {}, body, options);
  }

  /** `GET` billing-account alerts. */
  alertsListByEnrollment(
    scope: BillingAccountScope,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<AlertListResult> {
    const base = `${BILLING_ACCOUNT}/${seg(scope.billingAccountId)}${C}/alerts`;
    return this.request("GET", base, listQuery(params), undefined, options);
  }

  /** `GET` a single billing-account alert. */
  alertsGetByEnrollment(
    scope: BillingAccountScope & AlertRef,
    options: RequestOptions = {}
  ): Promise<Alert> {
    const base = `${BILLING_ACCOUNT}/${seg(scope.billingAccountId)}${C}/alerts/${seg(scope.alertId)}`;
    return this.request("GET", base, {}, undefined, options);
  }

  /** `PATCH` the status of a billing-account alert. */
  alertsUpdateBillingAccountAlertStatus(
    scope: BillingAccountScope & AlertRef,
    body: Alert,
    options: RequestOptions = {}
  ): Promise<Alert> {
    const base = `${BILLING_ACCOUNT}/${seg(scope.billingAccountId)}${C}/alerts/${seg(scope.alertId)}/updateStatus`;
    return this.request("PATCH", base, {}, body, options);
  }

  /** `GET` management-group alerts. */
  alertsListByManagementGroups(
    scope: ManagementGroupScope,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<AlertListResult> {
    const base = `${MANAGEMENT_GROUP}/${seg(scope.managementGroupId)}${C}/alerts`;
    return this.request("GET", base, listQuery(params), undefined, options);
  }

  /** `GET` a single management-group alert. */
  alertsGetAlertByManagementGroups(
    scope: ManagementGroupScope & AlertRef,
    options: RequestOptions = {}
  ): Promise<Alert> {
    const base = `${MANAGEMENT_GROUP}/${seg(scope.managementGroupId)}${C}/alerts/${seg(scope.alertId)}`;
    return this.request("GET", base, {}, undefined, options);
  }

  /** `PATCH` the status of a management-group alert. */
  alertsUpdateManagementGroupAlertStatus(
    scope: ManagementGroupScope & AlertRef,
    body: Alert,
    options: RequestOptions = {}
  ): Promise<Alert> {
    const base = `${MANAGEMENT_GROUP}/${seg(scope.managementGroupId)}${C}/alerts/${seg(scope.alertId)}/UpdateStatus`;
    return this.request("PATCH", base, {}, body, options);
  }

  /** `GET` subscription alerts. */
  alertsList(
    scope: SubscriptionScope,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<AlertListResult> {
    const base = `${SUBSCRIPTION}/${seg(scope.subscriptionId)}${C}/alerts`;
    return this.request("GET", base, listQuery(params), undefined, options);
  }

  /** `GET` a single subscription alert. */
  alertsGetBySubscription(
    scope: SubscriptionScope & AlertRef,
    options: RequestOptions = {}
  ): Promise<Alert> {
    const base = `${SUBSCRIPTION}/${seg(scope.subscriptionId)}${C}/alerts/${seg(scope.alertId)}`;
    return this.request("GET", base, {}, undefined, options);
  }

  /** `PATCH` the status of a subscription alert. */
  alertsUpdateSubscriptionAlertStatus(
    scope: SubscriptionScope & AlertRef,
    body: Alert,
    options: RequestOptions = {}
  ): Promise<Alert> {
    const base = `${SUBSCRIPTION}/${seg(scope.subscriptionId)}${C}/alerts/${seg(scope.alertId)}/updateStatus`;
    return this.request("PATCH", base, {}, body, options);
  }

  /** `GET` resource-group alerts. */
  alertsListByResourceGroupName(
    scope: ResourceGroupScope,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<AlertListResult> {
    const base = `${SUBSCRIPTION}/${seg(scope.subscriptionId)}${RESOURCE_GROUP}/${seg(scope.resourceGroupName)}${C}/alerts`;
    return this.request("GET", base, listQuery(params), undefined, options);
  }

  /** `GET` a single resource-group alert. */
  alertsGetByResourceGroupName(
    scope: ResourceGroupScope & AlertRef,
    options: RequestOptions = {}
  ): Promise<Alert> {
    const base = `${SUBSCRIPTION}/${seg(scope.subscriptionId)}${RESOURCE_GROUP}/${seg(scope.resourceGroupName)}${C}/alerts/${seg(scope.alertId)}`;
    return this.request("GET", base, {}, undefined, options);
  }

  /** `PATCH` the status of a resource-group alert. */
  alertsUpdateResourceGroupNameAlertStatus(
    scope: ResourceGroupScope & AlertRef,
    body: Alert,
    options: RequestOptions = {}
  ): Promise<Alert> {
    const base = `${SUBSCRIPTION}/${seg(scope.subscriptionId)}${RESOURCE_GROUP}/${seg(scope.resourceGroupName)}${C}/alerts/${seg(scope.alertId)}/updateStatus`;
    return this.request("PATCH", base, {}, body, options);
  }

  // ---------------------------------------------------------------- Query

  /** `POST` the usage query of a billing account. */
  queryBillingAccount(
    scope: BillingAccountScope,
    body: ReportDefinition,
    options: RequestOptions = {}
  ): Promise<QueryResult> {
    const base = `${BILLING_ACCOUNT}/${seg(scope.billingAccountId)}${C}/Query`;
    return this.request("POST", base, {}, body, options);
  }

  /** `POST` the usage query of a subscription. */
  querySubscription(
    scope: SubscriptionScope,
    body: ReportDefinition,
    options: RequestOptions = {}
  ): Promise<QueryResult> {
    const base = `${SUBSCRIPTION}/${seg(scope.subscriptionId)}${C}/Query`;
    return this.request("POST", base, {}, body, options);
  }

  /** `POST` the usage query of a resource group. */
  queryResourceGroup(
    scope: ResourceGroupScope,
    body: ReportDefinition,
    options: RequestOptions = {}
  ): Promise<QueryResult> {
    const base = `${SUBSCRIPTION}/${seg(scope.subscriptionId)}${RESOURCE_GROUP_LOWER}/${seg(scope.resourceGroupName)}${C}/Query`;
    return this.request("POST", base, {}, body, options);
  }

  // ------------------------------------------------------------ Dimensions

  /** `GET` billing-account dimensions. */
  billingAccountDimensionsList(
    scope: BillingAccountScope,
    params: DimensionsParams = {},
    options: RequestOptions = {}
  ): Promise<DimensionsListResult> {
    const base = `${BILLING_ACCOUNT}/${seg(scope.billingAccountId)}${C}/dimensions`;
    return this.request("GET", base, dimensionsQuery(params), undefined, options);
  }

  /** `GET` subscription dimensions. */
  subscriptionDimensionsList(
    scope: SubscriptionScope,
    params: DimensionsParams = {},
    options: RequestOptions = {}
  ): Promise<DimensionsListResult> {
    const base = `${SUBSCRIPTION}/${seg(scope.subscriptionId)}${C}/dimensions`;
    return this.request("GET", base, dimensionsQuery(params), undefined, options);
  }

  /** `GET` resource-group dimensions. */
  resourceGroupDimensionsList(
    scope: ResourceGroupScope,
    params: DimensionsParams = {},
    options: RequestOptions = {}
  ): Promise<DimensionsListResult> {
    const base = `${SUBSCRIPTION}/${seg(scope.subscriptionId)}${RESOURCE_GROUP}/${seg(scope.resourceGroupName)}${C}/dimensions`;
    return this.request("GET", base, dimensionsQuery(params), undefined, options);
  }

  // --------------------------------------------------------------- Reports

  /** `GET` reports of a billing account. */
  reportsListByBillingAccount(
    scope: BillingAccountScope,
    options: RequestOptions = {}
  ): Promise<ReportListResult> {
    const base = `${BILLING_ACCOUNT}/${seg(scope.billingAccountId)}${C}/reports`;
    return this.request("GET", base, {}, undefined, options);
  }

  /** `DELETE` a report of a billing account. */
  reportsDeleteByBillingAccount(
    scope: BillingAccountScope & ReportRef,
    options: RequestOptions = {}
  ): Promise<void> {
    const base = `${BILLING_ACCOUNT}/${seg(scope.billingAccountId)}${C}/reports/${seg(scope.reportName)}`;
    return this.request("DELETE", base, {}, undefined, options);
  }

  /** `GET` a report of a billing account. */
  reportsGetByBillingAccount(
    scope: BillingAccountScope & ReportRef,
    options: RequestOptions = {}
  ): Promise<Report> {
    const base = `${BILLING_ACCOUNT}/${seg(scope.billingAccountId)}${C}/reports/${seg(scope.reportName)}`;
    return this.request("GET", base, {}, undefined, options);
  }

  /** `PUT` a report of a billing account. */
  reportsCreateOrUpdateByBillingAccount(
    scope: BillingAccountScope & ReportRef,
    body: Report,
    options: RequestOptions = {}
  ): Promise<Report> {
    const base = `${BILLING_ACCOUNT}/${seg(scope.billingAccountId)}${C}/reports/${seg(scope.reportName)}`;
    return this.request("PUT", base, {}, body, options);
  }

  /** `POST` the execution of a billing-account report. */
  reportsExecuteByBillingAccount(
    scope: BillingAccountScope & ReportRef,
    options: RequestOptions = {}
  ): Promise<void> {
    const base = `${BILLING_ACCOUNT}/${seg(scope.billingAccountId)}${C}/reports/${seg(scope.reportName)}/run`;
    return this.request("POST", base, {}, undefined, options);
  }

  /** `GET` the execution history of a billing-account report. */
  reportsGetExecutionHistoryByBillingAccount(
    scope: BillingAccountScope & ReportRef,
    options: RequestOptions = {}
  ): Promise<ReportExecutionListResult> {
    const base = `${BILLING_ACCOUNT}/${seg(scope.billingAccountId)}${C}/reports/${seg(scope.reportName)}/runHistory`;
    return this.request("GET", base, {}, undefined, options);
  }

  /** `GET` reports of a department. */
  reportsListByDepartment(
    scope: DepartmentScope,
    options: RequestOptions = {}
  ): Promise<ReportListResult> {
    const base = `${DEPARTMENT}/${seg(scope.departmentId)}${C}/reports`;
    return this.request("GET", base, {}, undefined, options);
  }

  /** `DELETE` a report of a department. */
  reportsDeleteByDepartment(
    scope: DepartmentScope & ReportRef,
    options: RequestOptions = {}
  ): Promise<void> {
    const base = `${DEPARTMENT}/${seg(scope.departmentId)}${C}/reports/${seg(scope.reportName)}`;
    return this.request("DELETE", base, {}, undefined, options);
  }

  /** `GET` a report of a department. */
  reportsGetByDepartment(
    scope: DepartmentScope & ReportRef,
    options: RequestOptions = {}
  ): Promise<Report> {
    const base = `${DEPARTMENT}/${seg(scope.departmentId)}${C}/reports/${seg(scope.reportName)}`;
    return this.request("GET", base, {}, undefined, options);
  }

  /** `PUT` a report of a department. */
  reportsCreateOrUpdateByDepartment(
    scope: DepartmentScope & ReportRef,
    body: Report,
    options: RequestOptions = {}
  ): Promise<Report> {
    const base = `${DEPARTMENT}/${seg(scope.departmentId)}${C}/reports/${seg(scope.reportName)}`;
    return this.request("PUT", base, {}, body, options);
  }

  /** `POST` the execution of a department report. */
  reportsExecuteByDepartment(
    scope: DepartmentScope & ReportRef,
    options: RequestOptions = {}
  ): Promise<void> {
    const base = `${DEPARTMENT}/${seg(scope.departmentId)}${C}/reports/${seg(scope.reportName)}/run`;
    return this.request("POST", base, {}, undefined, options);
  }

  /** `GET` the execution history of a department report. */
  reportsGetExecutionHistoryByDepartment(
    scope: DepartmentScope & ReportRef,
    options: RequestOptions = {}
  ): Promise<ReportExecutionListResult> {
    const base = `${DEPARTMENT}/${seg(scope.departmentId)}${C}/reports/${seg(scope.reportName)}/runHistory`;
    return this.request("GET", base, {}, undefined, options);
  }

  /** `GET` reports of a subscription. */
  reportsList(scope: SubscriptionScope, options: RequestOptions = {}): Promise<ReportListResult> {
    const base = `${SUBSCRIPTION}/${seg(scope.subscriptionId)}${C}/reports`;
    return this.request("GET", base, {}, undefined, options);
  }

  /** `DELETE` a subscription report. */
  reportsDelete(scope: SubscriptionScope & ReportRef, options: RequestOptions = {}): Promise<void> {
    const base = `${SUBSCRIPTION}/${seg(scope.subscriptionId)}${C}/reports/${seg(scope.reportName)}`;
    return this.request("DELETE", base, {}, undefined, options);
  }

  /** `GET` a subscription report. */
  reportsGet(scope: SubscriptionScope & ReportRef, options: RequestOptions = {}): Promise<Report> {
    const base = `${SUBSCRIPTION}/${seg(scope.subscriptionId)}${C}/reports/${seg(scope.reportName)}`;
    return this.request("GET", base, {}, undefined, options);
  }

  /** `PUT` a subscription report. */
  reportsCreateOrUpdate(
    scope: SubscriptionScope & ReportRef,
    body: Report,
    options: RequestOptions = {}
  ): Promise<Report> {
    const base = `${SUBSCRIPTION}/${seg(scope.subscriptionId)}${C}/reports/${seg(scope.reportName)}`;
    return this.request("PUT", base, {}, body, options);
  }

  /** `POST` the execution of a subscription report. */
  reportsExecute(scope: SubscriptionScope & ReportRef, options: RequestOptions = {}): Promise<void> {
    const base = `${SUBSCRIPTION}/${seg(scope.subscriptionId)}${C}/reports/${seg(scope.reportName)}/run`;
    return this.request("POST", base, {}, undefined, options);
  }

  /** `GET` the execution history of a subscription report. */
  reportsGetExecutionHistory(
    scope: SubscriptionScope & ReportRef,
    options: RequestOptions = {}
  ): Promise<ReportExecutionListResult> {
    const base = `${SUBSCRIPTION}/${seg(scope.subscriptionId)}${C}/reports/${seg(scope.reportName)}/runHistory`;
    return this.request("GET", base, {}, undefined, options);
  }

  /** `GET` reports of a resource group. */
  reportsListByResourceGroupName(
    scope: ResourceGroupScope,
    options: RequestOptions = {}
  ): Promise<ReportListResult> {
    const base = `${SUBSCRIPTION}/${seg(scope.subscriptionId)}${RESOURCE_GROUP}/${seg(scope.resourceGroupName)}${C}/reports`;
    return this.request("GET", base, {}, undefined, options);
  }

  /** `DELETE` a resource-group report. */
  reportsDeleteByResourceGroupName(
    scope: ResourceGroupScope & ReportRef,
    options: RequestOptions = {}
  ): Promise<void> {
    const base = `${SUBSCRIPTION}/${seg(scope.subscriptionId)}${RESOURCE_GROUP}/${seg(scope.resourceGroupName)}${C}/reports/${seg(scope.reportName)}`;
    return this.request("DELETE", base, {}, undefined, options);
  }

  /** `GET` a resource-group report. */
  reportsGetByResourceGroupName(
    scope: ResourceGroupScope & ReportRef,
    options: RequestOptions = {}
  ): Promise<Report> {
    const base = `${SUBSCRIPTION}/${seg(scope.subscriptionId)}${RESOURCE_GROUP}/${seg(scope.resourceGroupName)}${C}/reports/${seg(scope.reportName)}`;
    return this.request("GET", base, {}, undefined, options);
  }

  /** `PUT` a resource-group report. */
  reportsCreateOrUpdateByResourceGroupName(
    scope: ResourceGroupScope & ReportRef,
    body: Report,
    options: RequestOptions = {}
  ): Promise<Report> {
    const base = `${SUBSCRIPTION}/${seg(scope.subscriptionId)}${RESOURCE_GROUP}/${seg(scope.resourceGroupName)}${C}/reports/${seg(scope.reportName)}`;
    return this.request("PUT", base, {}, body, options);
  }

  /** `POST` the execution of a resource-group report. */
  reportsExecuteByResourceGroupName(
    scope: ResourceGroupScope & ReportRef,
    options: RequestOptions = {}
  ): Promise<void> {
    const base = `${SUBSCRIPTION}/${seg(scope.subscriptionId)}${RESOURCE_GROUP}/${seg(scope.resourceGroupName)}${C}/reports/${seg(scope.reportName)}/run`;
    return this.request("POST", base, {}, undefined, options);
  }

  /** `GET` the execution history of a resource-group report. */
  reportsGetExecutionHistoryByResourceGroupName(
    scope: ResourceGroupScope & ReportRef,
    options: RequestOptions = {}
  ): Promise<ReportExecutionListResult> {
    const base = `${SUBSCRIPTION}/${seg(scope.subscriptionId)}${RESOURCE_GROUP}/${seg(scope.resourceGroupName)}${C}/reports/${seg(scope.reportName)}/runHistory`;
    return this.request("GET", base, {}, undefined, options);
  }

  // ------------------------------------------------------------- Connectors

  /** `GET` connector definitions of a subscription. */
  connectorList(
    scope: SubscriptionScope,
    options: RequestOptions = {}
  ): Promise<ConnectorDefinitionListResult> {
    const base = `${SUBSCRIPTION}/${seg(scope.subscriptionId)}${C}/connectors`;
    return this.request("GET", base, {}, undefined, options);
  }

  /** `GET` connector definitions of a resource group. */
  connectorListByResourceGroupName(
    scope: ResourceGroupScope,
    options: RequestOptions = {}
  ): Promise<ConnectorDefinitionListResult> {
    const base = `${SUBSCRIPTION}/${seg(scope.subscriptionId)}${RESOURCE_GROUP_LOWER}/${seg(scope.resourceGroupName)}${C}/connectors`;
    return this.request("GET", base, {}, undefined, options);
  }

  /** `DELETE` a connector definition. */
  connectorDelete(scope: ResourceGroupScope & ConnectorRef, options: RequestOptions = {}): Promise<void> {
    const base = `${SUBSCRIPTION}/${seg(scope.subscriptionId)}${RESOURCE_GROUP_LOWER}/${seg(scope.resourceGroupName)}${C}/connectors/${seg(scope.connectorName)}`;
    return this.request("DELETE", base, {}, undefined, options);
  }

  /** `GET` a connector definition. */
  connectorGet(
    scope: ResourceGroupScope & ConnectorRef,
    options: RequestOptions = {}
  ): Promise<ConnectorDefinition> {
    const base = `${SUBSCRIPTION}/${seg(scope.subscriptionId)}${RESOURCE_GROUP_LOWER}/${seg(scope.resourceGroupName)}${C}/connectors/${seg(scope.connectorName)}`;
    return this.request("GET", base, {}, undefined, options);
  }

  /** `PATCH` a connector definition. */
  connectorUpdate(
    scope: ResourceGroupScope & ConnectorRef,
    body: ConnectorDefinition,
    options: RequestOptions = {}
  ): Promise<ConnectorDefinition> {
    const base = `${SUBSCRIPTION}/${seg(scope.subscriptionId)}${RESOURCE_GROUP_LOWER}/${seg(scope.resourceGroupName)}${C}/connectors/${seg(scope.connectorName)}`;
    return this.request("PATCH", base, {}, body, options);
  }

  /** `PUT` a connector definition. */
  connectorCreateOrUpdate(
    scope: ResourceGroupScope & ConnectorRef,
    body: ConnectorDefinition,
    options: RequestOptions = {}
  ): Promise<ConnectorDefinition> {
    const base = `${SUBSCRIPTION}/${seg(scope.subscriptionId)}${RESOURCE_GROUP_LOWER}/${seg(scope.resourceGroupName)}${C}/connectors/${seg(scope.connectorName)}`;
    return this.request("PUT", base, {}, body, options);
  }

  // ------------------------------------------------------------- Operations

  /** `GET` the available Cost Management REST API operations. */
  operationsList(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request("GET", `${C}/operations`, {}, undefined, options);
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
        if (this.accessToken) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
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
