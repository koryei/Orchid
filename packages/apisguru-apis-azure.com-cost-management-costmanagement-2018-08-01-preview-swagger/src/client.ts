/**
 * Zero-dependency TypeScript SDK for the Azure Cost Management API
 * (`apisguru-apis-azure.com-cost-management-costmanagement-2018-08-01-preview-swagger`).
 *
 * Every operation is described once in `./endpoints`; a single generic request
 * function serves all of them and the typed surface is declared separately so
 * it costs nothing at runtime. Uses only Web Standards: `fetch`, `URL`,
 * `Headers` and `AbortController`. Retries, timeouts, abort propagation and
 * single-flight OAuth refresh live in `./http`.
 */
import {
  ApiError,
  HttpTransport,
  type FetchLike,
  type QueryValue,
  type RequestOptions,
  type TokenProvider,
} from "./http";
import type { QueryResult } from "./query";
import { ROWS, fill, kindOf, methodName } from "./endpoints";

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

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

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
  /**
   * OAuth token source. When supplied, a `401` response triggers exactly one
   * single-flight refresh shared by all concurrent requests.
   */
  tokenProvider?: TokenProvider;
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

/*
 * Response models used by the typed method surface. They mirror the schemas of
 * the OpenAPI document; every member is optional because the service omits
 * read-only fields. They live here so the client stays a leaf module.
 */

/** An alert raised by a cost-entity. */
export interface Alert {
  id?: string;
  name?: string;
  type?: string;
  properties?: Record<string, unknown>;
}

/** Result of listing alerts. */
export interface AlertListResult {
  value?: Alert[];
  nextLink?: string;
}

/** One dimension of a scope. */
export interface Dimension {
  name?: string;
  properties?: Record<string, unknown>;
}

/** Result of listing dimensions. */
export interface DimensionsListResult {
  value?: Dimension[];
}

/** Dataset of a report. */
export interface ReportDataset {
  aggregation?: Record<string, { name?: string; function?: string }>;
  configuration?: { columns?: string[] };
  filter?: Record<string, unknown>;
  granularity?: string;
  grouping?: Array<{ type?: string; name?: string }>;
}

/** The definition of a report or usage query. */
export interface ReportDefinition {
  type?: string;
  timeframe?: string;
  timePeriod?: { from?: string; to?: string };
  dataset?: ReportDataset;
}

/** Properties of a stored report. */
export interface ReportProperties {
  definition?: ReportDefinition;
  deliveryInfo?: { destination?: { resourceId?: string; container?: string; rootFolderPath?: string } };
  format?: string;
  schedule?: {
    recurrence?: string;
    recurrencePeriod?: { from?: string; to?: string };
    status?: string;
  };
}

/** A stored report resource. */
export interface Report {
  id?: string;
  name?: string;
  type?: string;
  tags?: Record<string, string>;
  properties?: ReportProperties;
}

/** Result of listing reports. */
export interface ReportListResult {
  value?: Report[];
}

/** A report execution. */
export interface ReportExecution {
  id?: string;
  name?: string;
  properties?: Record<string, unknown>;
}

/** Result of listing the execution history of a report. */
export interface ReportExecutionListResult {
  value?: ReportExecution[];
}

/** A Cost Management REST API operation. */
export interface Operation {
  name?: string;
  display?: { provider?: string; resource?: string; operation?: string };
}

/** Result of listing Cost Management operations. */
export interface OperationListResult {
  value?: Operation[];
  nextLink?: string;
}

/** The connector model definition. */
export interface ConnectorDefinition {
  id?: string;
  name?: string;
  kind?: string;
  location?: string;
  tags?: Record<string, string>;
  properties?: Record<string, unknown>;
}

/** Result of listing connector definitions. */
export interface ConnectorDefinitionListResult {
  value?: ConnectorDefinition[];
}

type Query = Record<string, QueryValue>;

const EMPTY: Record<string, never> = {};

function compact(params: Query): Query {
  const out: Query = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      out[key] = value;
    }
  }
  return out;
}

function listQuery(params: ListParams): Query {
  return compact({ $filter: params.filter, $skiptoken: params.skiptoken, $top: params.top });
}

function dimensionsQuery(params: DimensionsParams): Query {
  return { ...listQuery(params), $expand: params.expand };
}

/**
 * Typed client for the Azure Cost Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const { value } = await client.alertsList({ subscriptionId: "00000000-0000-0000-0000-000000000000" });
 */
class OrchidClientBase {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly transport: HttpTransport;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? API_VERSION;
    this.transport = new HttpTransport({
      fetch: options.fetch,
      timeoutMs: options.timeoutMs,
      maxRetries: options.maxRetries,
      baseDelayMs: options.baseDelayMs,
      headers: options.headers,
      accessToken: options.accessToken,
      tokenProvider: options.tokenProvider,
    });
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Query): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query ?? EMPTY)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Perform one request against a path template resolved from `scope`. */
  call<T>(
    method: string,
    template: string,
    scope: Record<string, unknown>,
    query: Query,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    return this.transport.request<T>(method, this.buildUrl(fill(template, scope), query), body, options);
  }
}

/**
 * Generated operation for one table row.
 *
 * `a` is the scope (or the options for scope-less operations), `b` the body or
 * list parameters and `c` the per-call options.
 */
function operation(method: string, template: string, kind: number) {
  return function generated(this: OrchidClientBase, a?: unknown, b?: unknown, c?: unknown): Promise<unknown> {
    const global = kind === 0 && !template.includes("{");
    const scope = global ? EMPTY : ((a ?? EMPTY) as Record<string, unknown>);
    const middle = global ? undefined : b;
    const options = ((global ? a : c) ?? EMPTY) as RequestOptions;
    const query: Query =
      kind === 1
        ? listQuery((middle ?? EMPTY) as ListParams)
        : kind === 4
          ? dimensionsQuery((middle ?? EMPTY) as DimensionsParams)
          : EMPTY;
    return this.call(method, template, scope, query, kind === 2 ? middle : undefined, options);
  };
}

const prototype = OrchidClientBase.prototype as unknown as Record<string, unknown>;
for (const [method, template, operationId] of ROWS) {
  prototype[methodName(operationId)] = operation(method, template, kindOf(method, template));
}

/** Typed operation surface generated from the operation table. */
export interface OrchidMethods {
  alertsListByDepartment(scope: BillingAccountScope & DepartmentScope, params?: ListParams, options?: RequestOptions): Promise<AlertListResult>;
  alertsGetByDepartment(scope: BillingAccountScope & DepartmentScope & AlertRef, options?: RequestOptions): Promise<Alert>;
  alertsUpdateDepartmentsAlertStatus(scope: BillingAccountScope & DepartmentScope & AlertRef, body: Alert, options?: RequestOptions): Promise<Alert>;
  alertsListByAccount(scope: EnrollmentAccountScope, params?: ListParams, options?: RequestOptions): Promise<AlertListResult>;
  alertsGetByAccount(scope: EnrollmentAccountScope & AlertRef, options?: RequestOptions): Promise<Alert>;
  alertsUpdateEnrollmentAccountAlertStatus(scope: EnrollmentAccountScope & AlertRef, body: Alert, options?: RequestOptions): Promise<Alert>;
  queryBillingAccount(scope: BillingAccountScope, body: ReportDefinition, options?: RequestOptions): Promise<QueryResult>;
  alertsListByEnrollment(scope: BillingAccountScope, params?: ListParams, options?: RequestOptions): Promise<AlertListResult>;
  alertsGetByEnrollment(scope: BillingAccountScope & AlertRef, options?: RequestOptions): Promise<Alert>;
  alertsUpdateBillingAccountAlertStatus(scope: BillingAccountScope & AlertRef, body: Alert, options?: RequestOptions): Promise<Alert>;
  billingAccountDimensionsList(scope: BillingAccountScope, params?: DimensionsParams, options?: RequestOptions): Promise<DimensionsListResult>;
  reportsListByBillingAccount(scope: BillingAccountScope, options?: RequestOptions): Promise<ReportListResult>;
  reportsDeleteByBillingAccount(scope: BillingAccountScope & ReportRef, options?: RequestOptions): Promise<void>;
  reportsGetByBillingAccount(scope: BillingAccountScope & ReportRef, options?: RequestOptions): Promise<Report>;
  reportsCreateOrUpdateByBillingAccount(scope: BillingAccountScope & ReportRef, body: Report, options?: RequestOptions): Promise<Report>;
  reportsExecuteByBillingAccount(scope: BillingAccountScope & ReportRef, options?: RequestOptions): Promise<void>;
  reportsGetExecutionHistoryByBillingAccount(scope: BillingAccountScope & ReportRef, options?: RequestOptions): Promise<ReportExecutionListResult>;
  reportsListByDepartment(scope: DepartmentScope, options?: RequestOptions): Promise<ReportListResult>;
  reportsDeleteByDepartment(scope: DepartmentScope & ReportRef, options?: RequestOptions): Promise<void>;
  reportsGetByDepartment(scope: DepartmentScope & ReportRef, options?: RequestOptions): Promise<Report>;
  reportsCreateOrUpdateByDepartment(scope: DepartmentScope & ReportRef, body: Report, options?: RequestOptions): Promise<Report>;
  reportsExecuteByDepartment(scope: DepartmentScope & ReportRef, options?: RequestOptions): Promise<void>;
  reportsGetExecutionHistoryByDepartment(scope: DepartmentScope & ReportRef, options?: RequestOptions): Promise<ReportExecutionListResult>;
  operationsList(options?: RequestOptions): Promise<OperationListResult>;
  alertsListByManagementGroups(scope: ManagementGroupScope, params?: ListParams, options?: RequestOptions): Promise<AlertListResult>;
  alertsGetAlertByManagementGroups(scope: ManagementGroupScope & AlertRef, options?: RequestOptions): Promise<Alert>;
  alertsUpdateManagementGroupAlertStatus(scope: ManagementGroupScope & AlertRef, body: Alert, options?: RequestOptions): Promise<Alert>;
  querySubscription(scope: SubscriptionScope, body: ReportDefinition, options?: RequestOptions): Promise<QueryResult>;
  alertsList(scope: SubscriptionScope, params?: ListParams, options?: RequestOptions): Promise<AlertListResult>;
  alertsGetBySubscription(scope: SubscriptionScope & AlertRef, options?: RequestOptions): Promise<Alert>;
  alertsUpdateSubscriptionAlertStatus(scope: SubscriptionScope & AlertRef, body: Alert, options?: RequestOptions): Promise<Alert>;
  connectorList(scope: SubscriptionScope, options?: RequestOptions): Promise<ConnectorDefinitionListResult>;
  subscriptionDimensionsList(scope: SubscriptionScope, params?: DimensionsParams, options?: RequestOptions): Promise<DimensionsListResult>;
  reportsList(scope: SubscriptionScope, options?: RequestOptions): Promise<ReportListResult>;
  reportsDelete(scope: SubscriptionScope & ReportRef, options?: RequestOptions): Promise<void>;
  reportsGet(scope: SubscriptionScope & ReportRef, options?: RequestOptions): Promise<Report>;
  reportsCreateOrUpdate(scope: SubscriptionScope & ReportRef, body: Report, options?: RequestOptions): Promise<Report>;
  reportsExecute(scope: SubscriptionScope & ReportRef, options?: RequestOptions): Promise<void>;
  reportsGetExecutionHistory(scope: SubscriptionScope & ReportRef, options?: RequestOptions): Promise<ReportExecutionListResult>;
  alertsListByResourceGroupName(scope: ResourceGroupScope, params?: ListParams, options?: RequestOptions): Promise<AlertListResult>;
  alertsGetByResourceGroupName(scope: ResourceGroupScope & AlertRef, options?: RequestOptions): Promise<Alert>;
  alertsUpdateResourceGroupNameAlertStatus(scope: ResourceGroupScope & AlertRef, body: Alert, options?: RequestOptions): Promise<Alert>;
  resourceGroupDimensionsList(scope: ResourceGroupScope, params?: DimensionsParams, options?: RequestOptions): Promise<DimensionsListResult>;
  reportsListByResourceGroupName(scope: ResourceGroupScope, options?: RequestOptions): Promise<ReportListResult>;
  reportsDeleteByResourceGroupName(scope: ResourceGroupScope & ReportRef, options?: RequestOptions): Promise<void>;
  reportsGetByResourceGroupName(scope: ResourceGroupScope & ReportRef, options?: RequestOptions): Promise<Report>;
  reportsCreateOrUpdateByResourceGroupName(scope: ResourceGroupScope & ReportRef, body: Report, options?: RequestOptions): Promise<Report>;
  reportsExecuteByResourceGroupName(scope: ResourceGroupScope & ReportRef, options?: RequestOptions): Promise<void>;
  reportsGetExecutionHistoryByResourceGroupName(scope: ResourceGroupScope & ReportRef, options?: RequestOptions): Promise<ReportExecutionListResult>;
  queryResourceGroup(scope: ResourceGroupScope, body: ReportDefinition, options?: RequestOptions): Promise<QueryResult>;
  connectorListByResourceGroupName(scope: ResourceGroupScope, options?: RequestOptions): Promise<ConnectorDefinitionListResult>;
  connectorDelete(scope: ResourceGroupScope & ConnectorRef, options?: RequestOptions): Promise<void>;
  connectorGet(scope: ResourceGroupScope & ConnectorRef, options?: RequestOptions): Promise<ConnectorDefinition>;
  connectorUpdate(scope: ResourceGroupScope & ConnectorRef, body: ConnectorDefinition, options?: RequestOptions): Promise<ConnectorDefinition>;
  connectorCreateOrUpdate(scope: ResourceGroupScope & ConnectorRef, body: ConnectorDefinition, options?: RequestOptions): Promise<ConnectorDefinition>;
}

/** Typed client surface: transport helpers plus every generated operation. */
export type OrchidClient = OrchidClientBase & OrchidMethods;

/** Constructor of the typed client. */
export const OrchidClient = OrchidClientBase as unknown as {
  new (options?: ClientOptions): OrchidClient;
  readonly prototype: OrchidClient;
};

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

export { ApiError };
export type { FetchLike, QueryValue, RequestOptions, TokenProvider };
export type { Query, QueryColumn, QueryProperties, QueryResult } from "./query";
