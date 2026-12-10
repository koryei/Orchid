/**
 * Zero-dependency TypeScript SDK for the Azure Alerts Management Resource Provider
 * (`apisguru-apis-azure.com-alertsmanagement-alertsmanagement-2019-05-05-preview-swagger`).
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
    method: "GET",
    path: "/providers/Microsoft.AlertsManagement/alertsMetaData",
    operationId: "Alerts_MetaData",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.AlertsManagement/operations",
    operationId: "Operations_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/actionRules",
    operationId: "ActionRules_ListBySubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alerts",
    operationId: "Alerts_GetAll",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alerts/{alertId}",
    operationId: "Alerts_GetById",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alerts/{alertId}/changestate",
    operationId: "Alerts_ChangeState",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alerts/{alertId}/history",
    operationId: "Alerts_GetHistory",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alertsSummary",
    operationId: "Alerts_GetSummary",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups",
    operationId: "SmartGroups_GetAll",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups/{smartGroupId}",
    operationId: "SmartGroups_GetById",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups/{smartGroupId}/changeState",
    operationId: "SmartGroups_ChangeState",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups/{smartGroupId}/history",
    operationId: "SmartGroups_GetHistory",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AlertsManagement/actionRules",
    operationId: "ActionRules_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AlertsManagement/actionRules/{actionRuleName}",
    operationId: "ActionRules_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AlertsManagement/actionRules/{actionRuleName}",
    operationId: "ActionRules_GetByName",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AlertsManagement/actionRules/{actionRuleName}",
    operationId: "ActionRules_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AlertsManagement/actionRules/{actionRuleName}",
    operationId: "ActionRules_CreateUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated routes. */
export type PathValue = string | number | boolean;

/** Alert object state, which can be modified by the user. */
export type AlertState = "New" | "Acknowledged" | "Closed";

/** Severity of an alert, Sev0 being highest and Sev4 being lowest. */
export type Severity = "Sev0" | "Sev1" | "Sev2" | "Sev3" | "Sev4";

/** Condition of the rule at the monitor service. */
export type MonitorCondition = "Fired" | "Resolved";

/** Monitor service which generated the alert instance. */
export type MonitorService =
  | "Application Insights"
  | "ActivityLog Administrative"
  | "ActivityLog Security"
  | "ActivityLog Recommendation"
  | "ActivityLog Policy"
  | "ActivityLog Autoscale"
  | "Log Analytics"
  | "Nagios"
  | "Platform"
  | "SCOM"
  | "ServiceHealth"
  | "SmartDetector"
  | "VM Insights"
  | "Zabbix";

/** Relative time range filter. */
export type TimeRange = "1h" | "1d" | "7d" | "30d";

/** Sort direction for list queries. */
export type SortOrder = "asc" | "desc";

/** Metadata identifier understood by the metadata endpoint. */
export type MetadataIdentifier = "MonitorServiceList";

/** Azure resource envelope shared by every entity in this API. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Essentials shared across monitor services. */
export interface Essentials {
  readonly alertRule?: string;
  readonly alertState?: AlertState;
  readonly lastModifiedDateTime?: string;
  readonly lastModifiedUserName?: string;
  readonly monitorCondition?: MonitorCondition;
  readonly monitorConditionResolvedDateTime?: string;
  readonly monitorService?: MonitorService;
  readonly severity?: Severity;
  readonly signalType?: "Metric" | "Log" | "Unknown";
  readonly smartGroupId?: string;
  readonly smartGroupingReason?: string;
  readonly sourceCreatedId?: string;
  readonly startDateTime?: string;
  readonly targetResource?: string;
  readonly targetResourceGroup?: string;
  readonly targetResourceName?: string;
  readonly targetResourceType?: string;
}

/** Alert property bag. */
export interface AlertProperties {
  readonly context?: Record<string, unknown>;
  readonly egressConfig?: Record<string, unknown>;
  readonly essentials?: Essentials;
}

/** An alert created in the alert management service. */
export interface Alert extends Resource {
  readonly properties?: AlertProperties;
}

/** List of alerts. */
export interface AlertsList {
  readonly nextLink?: string;
  readonly value?: readonly Alert[];
}

/** Alert modification item. */
export interface AlertModificationItem {
  readonly comments?: string;
  readonly description?: string;
  readonly modificationEvent?: "AlertCreated" | "StateChange" | "MonitorConditionChange";
  readonly modifiedAt?: string;
  readonly modifiedBy?: string;
  readonly newValue?: string;
  readonly oldValue?: string;
}

/** Alert modification details. */
export interface AlertModification extends Resource {
  readonly properties?: {
    readonly alertId?: string;
    readonly modifications?: readonly AlertModificationItem[];
  };
}

/** Alerts summary group item. */
export interface AlertsSummaryGroupItem {
  readonly count?: number;
  readonly groupedby?: string;
  readonly name?: string;
  readonly values?: readonly AlertsSummaryGroupItem[];
}

/** Grouped alert summary. */
export interface AlertsSummary extends Resource {
  readonly properties?: {
    readonly groupedby?: string;
    readonly smartGroupsCount?: number;
    readonly total?: number;
    readonly values?: readonly AlertsSummaryGroupItem[];
  };
}

/** Aggregated property of a smart group. */
export interface SmartGroupAggregatedProperty {
  readonly count?: number;
  readonly name?: string;
}

/** Properties of a smart group. */
export interface SmartGroupProperties {
  readonly alertSeverities?: readonly SmartGroupAggregatedProperty[];
  readonly alertStates?: readonly SmartGroupAggregatedProperty[];
  readonly alertsCount?: number;
  readonly lastModifiedDateTime?: string;
  readonly lastModifiedUserName?: string;
  readonly monitorConditions?: readonly SmartGroupAggregatedProperty[];
  readonly monitorServices?: readonly SmartGroupAggregatedProperty[];
  readonly nextLink?: string;
  readonly resourceGroups?: readonly SmartGroupAggregatedProperty[];
  readonly resourceTypes?: readonly SmartGroupAggregatedProperty[];
  readonly resources?: readonly SmartGroupAggregatedProperty[];
  readonly severity?: Severity;
  readonly smartGroupState?: AlertState;
  readonly startDateTime?: string;
}

/** Set of related alerts grouped together by the service. */
export interface SmartGroup extends Resource {
  readonly properties?: SmartGroupProperties;
}

/** List of smart groups. */
export interface SmartGroupsList {
  readonly nextLink?: string;
  readonly value?: readonly SmartGroup[];
}

/** Smart group modification item. */
export interface SmartGroupModificationItem {
  readonly comments?: string;
  readonly description?: string;
  readonly modificationEvent?: "SmartGroupCreated" | "StateChange" | "AlertAdded" | "AlertRemoved";
  readonly modifiedAt?: string;
  readonly modifiedBy?: string;
  readonly newValue?: string;
  readonly oldValue?: string;
}

/** Smart group modification details. */
export interface SmartGroupModification extends Resource {
  readonly properties?: {
    readonly modifications?: readonly SmartGroupModificationItem[];
    readonly nextLink?: string;
    readonly smartGroupId?: string;
  };
}

/** Condition to trigger an action rule. */
export interface Condition {
  readonly operator?: "Equals" | "NotEquals" | "Contains" | "DoesNotContain";
  readonly values?: readonly string[];
}

/** Conditions in an alert instance to be matched by an action rule. */
export interface Conditions {
  readonly alertContext?: Condition;
  readonly alertRuleId?: Condition;
  readonly description?: Condition;
  readonly monitorCondition?: Condition;
  readonly monitorService?: Condition;
  readonly severity?: Condition;
  readonly targetResourceType?: Condition;
}

/** Target scope for a given action rule. */
export interface Scope {
  readonly scopeType?: "ResourceGroup" | "Resource";
  readonly values?: readonly string[];
}

/** Suppression schedule. */
export interface SuppressionSchedule {
  readonly endDate?: string;
  readonly endTime?: string;
  readonly recurrenceValues?: readonly number[];
  readonly startDate?: string;
  readonly startTime?: string;
}

/** Suppression logic for a given action rule. */
export interface SuppressionConfig {
  readonly recurrenceType?: "Always" | "Once" | "Daily" | "Weekly" | "Monthly";
  readonly schedule?: SuppressionSchedule;
}

/** Action rule properties. */
export interface ActionRuleProperties {
  readonly conditions?: Conditions;
  readonly createdAt?: string;
  readonly createdBy?: string;
  readonly description?: string;
  readonly lastModifiedAt?: string;
  readonly lastModifiedBy?: string;
  readonly scope?: Scope;
  readonly status?: "Enabled" | "Disabled";
  readonly type?: "Suppression" | "ActionGroup" | "Diagnostics";
  readonly actionGroupId?: string;
  readonly suppressionConfig?: SuppressionConfig;
}

/** Action rule object containing target scope, conditions and suppression logic. */
export interface ActionRule extends Resource {
  readonly location?: string;
  readonly tags?: Record<string, string>;
  readonly properties?: ActionRuleProperties;
}

/** List of action rules. */
export interface ActionRulesList {
  readonly nextLink?: string;
  readonly value?: readonly ActionRule[];
}

/** Data contract for patch. */
export interface PatchObject {
  readonly properties?: { readonly status?: "Enabled" | "Disabled" };
  readonly tags?: Record<string, unknown>;
}

/** Operation provided by the provider. */
export interface Operation {
  readonly display?: {
    readonly description?: string;
    readonly operation?: string;
    readonly provider?: string;
    readonly resource?: string;
  };
  readonly name?: string;
}

/** Lists the operations available in the AlertsManagement RP. */
export interface OperationsList {
  readonly nextLink?: string;
  readonly value: readonly Operation[];
}

/** Details of a monitor service. */
export interface MonitorServiceDetails {
  readonly displayName?: string;
  readonly name?: string;
}

/** Monitor service details payload. */
export interface MonitorServiceList {
  readonly data: readonly MonitorServiceDetails[];
  readonly metadataIdentifier: MetadataIdentifier;
}

/** Alert meta data information. */
export interface AlertsMetaData {
  readonly properties?: MonitorServiceList;
}

/** Error details returned by the service. */
export interface ErrorResponseBody {
  readonly code?: string;
  readonly details?: readonly ErrorResponseBody[];
  readonly message?: string;
  readonly target?: string;
}

/** An error response from the service. */
export interface ErrorResponse {
  readonly error?: ErrorResponseBody;
}

/** Constructor options for {@link AlertsManagementClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token, or a (possibly async) token provider. */
  accessToken?: string | (() => string | Promise<string>);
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
  apiVersion?: string;
}

/** Query filters accepted by `ActionRules_ListBySubscription` and `ActionRules_ListByResourceGroup`. */
export interface ActionRulesListQuery {
  targetResourceGroup?: string;
  targetResourceType?: string;
  targetResource?: string;
  severity?: Severity;
  monitorService?: MonitorService;
  impactedScope?: string;
  description?: string;
  alertRuleId?: string;
  actionGroup?: string;
  name?: string;
}

/** Query filters accepted by `Alerts_GetAll`. */
export interface AlertsListQuery {
  targetResource?: string;
  targetResourceType?: string;
  targetResourceGroup?: string;
  monitorService?: MonitorService;
  monitorCondition?: MonitorCondition;
  severity?: Severity;
  alertState?: AlertState;
  alertRule?: string;
  smartGroupId?: string;
  includeContext?: boolean;
  includeEgressConfig?: boolean;
  pageCount?: number;
  sortBy?: string;
  sortOrder?: SortOrder;
  select?: string;
  timeRange?: TimeRange;
  customTimeRange?: string;
}

/** Query filters accepted by `Alerts_GetSummary`. */
export interface AlertsSummaryQuery {
  groupby: string;
  includeSmartGroupsCount?: boolean;
  targetResource?: string;
  targetResourceType?: string;
  targetResourceGroup?: string;
  monitorService?: MonitorService;
  monitorCondition?: MonitorCondition;
  severity?: Severity;
  alertState?: AlertState;
  alertRule?: string;
  timeRange?: TimeRange;
  customTimeRange?: string;
}

/** Query filters accepted by `SmartGroups_GetAll`. */
export interface SmartGroupsListQuery {
  targetResource?: string;
  targetResourceGroup?: string;
  targetResourceType?: string;
  monitorService?: MonitorService;
  monitorCondition?: MonitorCondition;
  severity?: Severity;
  smartGroupState?: AlertState;
  timeRange?: TimeRange;
  pageCount?: number;
  sortBy?: string;
  sortOrder?: SortOrder;
}

/** Parameters identifying a subscription scoped alert. */
export interface AlertParams {
  subscriptionId: string;
  alertId: string;
}

/** Parameters identifying a subscription scoped smart group. */
export interface SmartGroupParams {
  subscriptionId: string;
  smartGroupId: string;
}

/** Parameters identifying an action rule resource. */
export interface ActionRuleParams {
  subscriptionId: string;
  resourceGroupName: string;
  actionRuleName: string;
}

/** Parameters identifying a resource group. */
export interface ResourceGroupParams {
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-05-05-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Alerts Management Resource Provider.
 *
 * @example
 * const client = new AlertsManagementClient({ accessToken: process.env.AZURE_TOKEN });
 * const alerts = await client.alertsGetAll({ subscriptionId: SUB }, { severity: "Sev1" });
 */
export class AlertsManagementClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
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

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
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
      return sanitizePathParam(value);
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

  /** `GET /providers/Microsoft.AlertsManagement/alertsMetaData` */
  async alertsMetaData(
    identifier: MetadataIdentifier,
    options: RequestOptions = {}
  ): Promise<AlertsMetaData> {
    return this.request<AlertsMetaData>(
      "GET",
      "/providers/Microsoft.AlertsManagement/alertsMetaData",
      {},
      { identifier },
      undefined,
      options
    );
  }

  /** `GET /providers/Microsoft.AlertsManagement/operations` */
  async operationsList(options: RequestOptions = {}): Promise<OperationsList> {
    return this.request<OperationsList>(
      "GET",
      "/providers/Microsoft.AlertsManagement/operations",
      {},
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/actionRules` */
  async actionRulesListBySubscription(
    subscriptionId: string,
    query: ActionRulesListQuery = {},
    options: RequestOptions = {}
  ): Promise<ActionRulesList> {
    return this.request<ActionRulesList>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/actionRules",
      { subscriptionId },
      { ...query },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alerts` */
  async alertsGetAll(
    subscriptionId: string,
    query: AlertsListQuery = {},
    options: RequestOptions = {}
  ): Promise<AlertsList> {
    return this.request<AlertsList>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alerts",
      { subscriptionId },
      { ...query },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alerts/{alertId}` */
  async alertsGetById(params: AlertParams, options: RequestOptions = {}): Promise<Alert> {
    return this.request<Alert>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alerts/{alertId}",
      { subscriptionId: params.subscriptionId, alertId: params.alertId },
      {},
      undefined,
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alerts/{alertId}/changestate` */
  async alertsChangeState(
    params: AlertParams,
    newState: AlertState,
    options: RequestOptions = {}
  ): Promise<Alert> {
    return this.request<Alert>(
      "POST",
      "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alerts/{alertId}/changestate",
      { subscriptionId: params.subscriptionId, alertId: params.alertId },
      { newState },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alerts/{alertId}/history` */
  async alertsGetHistory(
    params: AlertParams,
    options: RequestOptions = {}
  ): Promise<AlertModification> {
    return this.request<AlertModification>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alerts/{alertId}/history",
      { subscriptionId: params.subscriptionId, alertId: params.alertId },
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alertsSummary` */
  async alertsGetSummary(
    subscriptionId: string,
    query: AlertsSummaryQuery,
    options: RequestOptions = {}
  ): Promise<AlertsSummary> {
    return this.request<AlertsSummary>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alertsSummary",
      { subscriptionId },
      { ...query },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups` */
  async smartGroupsGetAll(
    subscriptionId: string,
    query: SmartGroupsListQuery = {},
    options: RequestOptions = {}
  ): Promise<SmartGroupsList> {
    return this.request<SmartGroupsList>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups",
      { subscriptionId },
      { ...query },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups/{smartGroupId}` */
  async smartGroupsGetById(
    params: SmartGroupParams,
    options: RequestOptions = {}
  ): Promise<SmartGroup> {
    return this.request<SmartGroup>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups/{smartGroupId}",
      { subscriptionId: params.subscriptionId, smartGroupId: params.smartGroupId },
      {},
      undefined,
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups/{smartGroupId}/changeState` */
  async smartGroupsChangeState(
    params: SmartGroupParams,
    newState: AlertState,
    options: RequestOptions = {}
  ): Promise<SmartGroup> {
    return this.request<SmartGroup>(
      "POST",
      "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups/{smartGroupId}/changeState",
      { subscriptionId: params.subscriptionId, smartGroupId: params.smartGroupId },
      { newState },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups/{smartGroupId}/history` */
  async smartGroupsGetHistory(
    params: SmartGroupParams,
    options: RequestOptions = {}
  ): Promise<SmartGroupModification> {
    return this.request<SmartGroupModification>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups/{smartGroupId}/history",
      { subscriptionId: params.subscriptionId, smartGroupId: params.smartGroupId },
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AlertsManagement/actionRules` */
  async actionRulesListByResourceGroup(
    params: ResourceGroupParams,
    query: ActionRulesListQuery = {},
    options: RequestOptions = {}
  ): Promise<ActionRulesList> {
    return this.request<ActionRulesList>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AlertsManagement/actionRules",
      { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName },
      { ...query },
      undefined,
      options
    );
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AlertsManagement/actionRules/{actionRuleName}` */
  async actionRulesDelete(params: ActionRuleParams, options: RequestOptions = {}): Promise<boolean> {
    return this.request<boolean>(
      "DELETE",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AlertsManagement/actionRules/{actionRuleName}",
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        actionRuleName: params.actionRuleName,
      },
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AlertsManagement/actionRules/{actionRuleName}` */
  async actionRulesGetByName(
    params: ActionRuleParams,
    options: RequestOptions = {}
  ): Promise<ActionRule> {
    return this.request<ActionRule>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AlertsManagement/actionRules/{actionRuleName}",
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        actionRuleName: params.actionRuleName,
      },
      {},
      undefined,
      options
    );
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AlertsManagement/actionRules/{actionRuleName}` */
  async actionRulesUpdate(
    params: ActionRuleParams,
    body: PatchObject,
    options: RequestOptions = {}
  ): Promise<ActionRule> {
    return this.request<ActionRule>(
      "PATCH",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AlertsManagement/actionRules/{actionRuleName}",
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        actionRuleName: params.actionRuleName,
      },
      {},
      body,
      options
    );
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AlertsManagement/actionRules/{actionRuleName}` */
  async actionRulesCreateUpdate(
    params: ActionRuleParams,
    body: ActionRule,
    options: RequestOptions = {}
  ): Promise<ActionRule> {
    return this.request<ActionRule>(
      "PUT",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AlertsManagement/actionRules/{actionRuleName}",
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        actionRuleName: params.actionRuleName,
      },
      {},
      body,
      options
    );
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      ...query,
      "api-version": options.apiVersion ?? this.apiVersion,
    });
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
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: controller.signal,
        });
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

/** Convenience factory mirroring `new AlertsManagementClient(options)`. */
export function createClient(options: ClientOptions = {}): AlertsManagementClient {
  return new AlertsManagementClient(options);
}
