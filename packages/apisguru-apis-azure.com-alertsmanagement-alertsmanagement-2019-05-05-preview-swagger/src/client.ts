/**
 * Zero-dependency TypeScript SDK for the Azure Alerts Management Resource Provider.
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const ROOT = "/providers/Microsoft.AlertsManagement";
const SUB = `/subscriptions/{subscriptionId}${ROOT}`;
const RG = `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}${ROOT}`;
const RULE = `${RG}/actionRules/{actionRuleName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = (
  [
    ["GET", `${ROOT}/alertsMetaData`, "Alerts_MetaData"],
    ["GET", `${ROOT}/operations`, "Operations_List"],
    ["GET", `${SUB}/actionRules`, "ActionRules_ListBySubscription"],
    ["GET", `${SUB}/alerts`, "Alerts_GetAll"],
    ["GET", `${SUB}/alerts/{alertId}`, "Alerts_GetById"],
    ["POST", `${SUB}/alerts/{alertId}/changestate`, "Alerts_ChangeState"],
    ["GET", `${SUB}/alerts/{alertId}/history`, "Alerts_GetHistory"],
    ["GET", `${SUB}/alertsSummary`, "Alerts_GetSummary"],
    ["GET", `${SUB}/smartGroups`, "SmartGroups_GetAll"],
    ["GET", `${SUB}/smartGroups/{smartGroupId}`, "SmartGroups_GetById"],
    ["POST", `${SUB}/smartGroups/{smartGroupId}/changeState`, "SmartGroups_ChangeState"],
    ["GET", `${SUB}/smartGroups/{smartGroupId}/history`, "SmartGroups_GetHistory"],
    ["GET", `${RG}/actionRules`, "ActionRules_ListByResourceGroup"],
    ["DELETE", RULE, "ActionRules_Delete"],
    ["GET", RULE, "ActionRules_GetByName"],
    ["PATCH", RULE, "ActionRules_Update"],
    ["PUT", RULE, "ActionRules_CreateUpdate"],
  ] as const
).map(([method, path, operationId]) => ({ method, path, operationId }));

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
export type AlertParams = {
  subscriptionId: string;
  alertId: string;
};

/** Parameters identifying a subscription scoped smart group. */
export type SmartGroupParams = {
  subscriptionId: string;
  smartGroupId: string;
};

/** Parameters identifying an action rule resource. */
export type ActionRuleParams = {
  subscriptionId: string;
  resourceGroupName: string;
  actionRuleName: string;
};

/** Parameters identifying a resource group. */
export type ResourceGroupParams = {
  subscriptionId: string;
  resourceGroupName: string;
};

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
const RETRYABLE: readonly number[] = [429, 502, 503, 504];

function header(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid header value");
  }
  return value;
}

function segment(value: PathValue): string {
  const raw = String(value);
  if (/[\\/]|\.\./.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Typed client for the Azure Alerts Management Resource Provider.
 *
 * @example
 * const client = new AlertsManagementClient({ accessToken: process.env.AZURE_TOKEN });
 * const alerts = await client.alertsGetAll(SUB, { severity: "Sev1" });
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

  constructor(o: ClientOptions = {}) {
    this.baseUrl = o.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = o.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = o.accessToken;
    this.headers = o.headers ?? {};
    this.timeoutMs = o.timeoutMs ?? 15_000;
    this.maxRetries = o.maxRetries ?? 2;
    this.baseDelayMs = o.baseDelayMs ?? 50;
    this.fetchFn = o.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (!/^https?:$/.test(base.protocol)) {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const url = new URL(
      pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
        const value = pathParams[key];
        if (value === undefined) {
          throw new Error(`Missing required path parameter: ${key}`);
        }
        return segment(value);
      }),
      base
    );
    if (url.origin !== base.origin) {
      throw new Error("Origin mismatch");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.AlertsManagement/alertsMetaData` */
  alertsMetaData(identifier: MetadataIdentifier, options: RequestOptions = {}): Promise<AlertsMetaData> {
    return this.req<AlertsMetaData>("GET", `${ROOT}/alertsMetaData`, {}, { identifier }, options);
  }

  /** `GET /providers/Microsoft.AlertsManagement/operations` */
  operationsList(options: RequestOptions = {}): Promise<OperationsList> {
    return this.req<OperationsList>("GET", `${ROOT}/operations`, {}, {}, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/actionRules` */
  actionRulesListBySubscription(
    subscriptionId: string,
    query: ActionRulesListQuery = {},
    options: RequestOptions = {}
  ): Promise<ActionRulesList> {
    return this.req<ActionRulesList>("GET", `${SUB}/actionRules`, { subscriptionId }, query, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alerts` */
  alertsGetAll(
    subscriptionId: string,
    query: AlertsListQuery = {},
    options: RequestOptions = {}
  ): Promise<AlertsList> {
    return this.req<AlertsList>("GET", `${SUB}/alerts`, { subscriptionId }, query, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alerts/{alertId}` */
  alertsGetById(params: AlertParams, options: RequestOptions = {}): Promise<Alert> {
    return this.req<Alert>("GET", `${SUB}/alerts/{alertId}`, { ...params }, {}, options);
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alerts/{alertId}/changestate` */
  alertsChangeState(params: AlertParams, newState: AlertState, options: RequestOptions = {}): Promise<Alert> {
    return this.req<Alert>(
      "POST",
      `${SUB}/alerts/{alertId}/changestate`,
      { ...params },
      { newState },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alerts/{alertId}/history` */
  alertsGetHistory(params: AlertParams, options: RequestOptions = {}): Promise<AlertModification> {
    return this.req<AlertModification>("GET", `${SUB}/alerts/{alertId}/history`, { ...params }, {}, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alertsSummary` */
  alertsGetSummary(
    subscriptionId: string,
    query: AlertsSummaryQuery,
    options: RequestOptions = {}
  ): Promise<AlertsSummary> {
    return this.req<AlertsSummary>("GET", `${SUB}/alertsSummary`, { subscriptionId }, query, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups` */
  smartGroupsGetAll(
    subscriptionId: string,
    query: SmartGroupsListQuery = {},
    options: RequestOptions = {}
  ): Promise<SmartGroupsList> {
    return this.req<SmartGroupsList>("GET", `${SUB}/smartGroups`, { subscriptionId }, query, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups/{smartGroupId}` */
  smartGroupsGetById(params: SmartGroupParams, options: RequestOptions = {}): Promise<SmartGroup> {
    return this.req<SmartGroup>("GET", `${SUB}/smartGroups/{smartGroupId}`, { ...params }, {}, options);
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups/{smartGroupId}/changeState` */
  smartGroupsChangeState(
    params: SmartGroupParams,
    newState: AlertState,
    options: RequestOptions = {}
  ): Promise<SmartGroup> {
    return this.req<SmartGroup>(
      "POST",
      `${SUB}/smartGroups/{smartGroupId}/changeState`,
      { ...params },
      { newState },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups/{smartGroupId}/history` */
  smartGroupsGetHistory(params: SmartGroupParams, options: RequestOptions = {}): Promise<SmartGroupModification> {
    return this.req<SmartGroupModification>(
      "GET",
      `${SUB}/smartGroups/{smartGroupId}/history`,
      { ...params },
      {},
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AlertsManagement/actionRules` */
  actionRulesListByResourceGroup(
    params: ResourceGroupParams,
    query: ActionRulesListQuery = {},
    options: RequestOptions = {}
  ): Promise<ActionRulesList> {
    return this.req<ActionRulesList>("GET", `${RG}/actionRules`, { ...params }, query, options);
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AlertsManagement/actionRules/{actionRuleName}` */
  actionRulesDelete(params: ActionRuleParams, options: RequestOptions = {}): Promise<boolean> {
    return this.req<boolean>("DELETE", RULE, { ...params }, {}, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AlertsManagement/actionRules/{actionRuleName}` */
  actionRulesGetByName(params: ActionRuleParams, options: RequestOptions = {}): Promise<ActionRule> {
    return this.req<ActionRule>("GET", RULE, { ...params }, {}, options);
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AlertsManagement/actionRules/{actionRuleName}` */
  actionRulesUpdate(
    params: ActionRuleParams,
    body: PatchObject,
    options: RequestOptions = {}
  ): Promise<ActionRule> {
    return this.req<ActionRule>("PATCH", RULE, { ...params }, {}, options, body);
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AlertsManagement/actionRules/{actionRuleName}` */
  actionRulesCreateUpdate(
    params: ActionRuleParams,
    body: ActionRule,
    options: RequestOptions = {}
  ): Promise<ActionRule> {
    return this.req<ActionRule>("PUT", RULE, { ...params }, {}, options, body);
  }

  private async req<T>(
    m: string,
    p: string,
    pp: Record<string, PathValue> = {},
    q: object = {},
    o: RequestOptions = {},
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(p, pp, {
      ...(q as Record<string, QueryValue>),
      "api-version": o.apiVersion ?? this.apiVersion,
    });

    for (let i = 0; ; i += 1) {
      const retry = i < this.maxRetries;
      const c = new AbortController();
      const timer = setTimeout(() => c.abort(), this.timeoutMs);
      const forward = (): void => c.abort();
      o.signal?.addEventListener("abort", forward, { once: true });
      try {
        const h = new Headers();
        for (const [k, v] of Object.entries(this.headers)) {
          h.set(k, header(v));
        }
        h.set("Accept", "application/json");
        if (body !== undefined) {
          h.set("Content-Type", "application/json");
        }
        const token = typeof this.accessToken === "function" ? await this.accessToken() : this.accessToken;
        if (token) {
          h.set("Authorization", header(`Bearer ${token}`));
        }

        const res = await this.fetchFn(url, {
          method: m,
          headers: h,
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: c.signal,
        });
        const text = await res.text();
        let parsed: unknown;
        try {
          parsed = text ? JSON.parse(text) : undefined;
        } catch {
          if (res.ok) {
            throw new ApiError("Malformed JSON response", res.status, text);
          }
          parsed = text;
        }

        if (res.ok) {
          return parsed as T;
        }
        if (retry && RETRYABLE.includes(res.status)) {
          const after = Number(res.headers.get("Retry-After") ?? 0);
          await sleep(after > 0 ? Math.min(after * 1000, 2_000) : this.baseDelayMs * (i + 1));
          continue;
        }
        throw new ApiError(`HTTP ${res.status} for ${m} ${p}`, res.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || !retry) {
          throw error;
        }
        await sleep(this.baseDelayMs * (i + 1));
      } finally {
        clearTimeout(timer);
        o.signal?.removeEventListener("abort", forward);
      }
    }
  }
}

/** Convenience factory mirroring `new AlertsManagementClient(options)`. */
export function createClient(options: ClientOptions = {}): AlertsManagementClient {
  return new AlertsManagementClient(options);
}
