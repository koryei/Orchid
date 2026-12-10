/**
 * Zero-dependency TypeScript SDK for the Azure Alerts Management Service
 * Resource Provider (`2019-03-01-preview`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.AlertsManagement/operations", operationId: "Operations_List" },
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
  { method: "GET", path: "/{scope}/providers/Microsoft.AlertsManagement/alerts", operationId: "Alerts_GetAll" },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.AlertsManagement/alerts/{alertId}",
    operationId: "Alerts_GetById",
  },
  {
    method: "POST",
    path: "/{scope}/providers/Microsoft.AlertsManagement/alerts/{alertId}/changestate",
    operationId: "Alerts_ChangeState",
  },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.AlertsManagement/alerts/{alertId}/history",
    operationId: "Alerts_GetHistory",
  },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.AlertsManagement/alertsSummary",
    operationId: "Alerts_GetSummary",
  },
];

/** Default API root (first server of the OpenAPI document). */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** Default `api-version` query value for the 2019-03-01-preview surface. */
export const DEFAULT_API_VERSION = "2019-03-01-preview";

/** Alert / smart-group state values from the `AlertState` enum. */
export const ALERT_STATES = ["New", "Acknowledged", "Closed"] as const;
/** Monitor condition values from the `MonitorCondition` enum. */
export const MONITOR_CONDITIONS = ["Fired", "Resolved"] as const;
/** Severity values from the `Severity` enum. */
export const SEVERITIES = ["Sev0", "Sev1", "Sev2", "Sev3", "Sev4"] as const;
/** Time range values from the `TimeRange` enum. */
export const TIME_RANGES = ["1h", "1d", "7d", "30d"] as const;
/** Monitor service values from the `MonitorService` enum. */
export const MONITOR_SERVICES = [
  "Application Insights",
  "ActivityLog Administrative",
  "ActivityLog Security",
  "ActivityLog Recommendation",
  "ActivityLog Policy",
  "ActivityLog Autoscale",
  "Log Analytics",
  "Nagios",
  "Platform",
  "SCOM",
  "ServiceHealth",
  "SmartDetector",
  "VM Insights",
  "Zabbix",
] as const;

/** `AlertState` enum value. */
export type AlertState = (typeof ALERT_STATES)[number];
/** `MonitorCondition` enum value. */
export type MonitorCondition = (typeof MONITOR_CONDITIONS)[number];
/** `Severity` enum value. */
export type Severity = (typeof SEVERITIES)[number];
/** `TimeRange` enum value. */
export type TimeRange = (typeof TIME_RANGES)[number];
/** `MonitorService` enum value. */
export type MonitorService = (typeof MONITOR_SERVICES)[number];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a path or query parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** An azure resource object. */
export interface ProxyResource {
  id?: string;
  name?: string;
  type?: string;
}

/** Properties of an operation. */
export interface OperationDisplay {
  description?: string;
  operation?: string;
  provider?: string;
  resource?: string;
}

/** Operation provided by provider. */
export interface OperationInfo {
  display?: OperationDisplay;
  name?: string;
}

/** Lists the operations available in the AlertsManagement RP. */
export interface OperationsList {
  nextLink?: string;
  value: OperationInfo[];
}

/** Aggregated property of each type. */
export interface SmartGroupAggregatedProperty {
  count?: number;
  name?: string;
}

/** Properties of smart group. */
export interface SmartGroupProperties {
  alertSeverities?: SmartGroupAggregatedProperty[];
  alertStates?: SmartGroupAggregatedProperty[];
  alertsCount?: number;
  lastModifiedDateTime?: string;
  lastModifiedUserName?: string;
  monitorConditions?: SmartGroupAggregatedProperty[];
  monitorServices?: SmartGroupAggregatedProperty[];
  nextLink?: string;
  resourceGroups?: SmartGroupAggregatedProperty[];
  resourceTypes?: SmartGroupAggregatedProperty[];
  resources?: SmartGroupAggregatedProperty[];
  severity?: Severity;
  smartGroupState?: AlertState;
  startDateTime?: string;
}

/** Set of related alerts grouped together smartly by AMS. */
export interface SmartGroup extends ProxyResource {
  properties?: SmartGroupProperties;
}

/** List the alerts. */
export interface SmartGroupsList {
  nextLink?: string;
  value?: SmartGroup[];
}

/** smartGroup modification item. */
export interface SmartGroupModificationItem {
  comments?: string;
  description?: string;
  modificationEvent?: "SmartGroupCreated" | "StateChange" | "AlertAdded" | "AlertRemoved";
  modifiedAt?: string;
  modifiedBy?: string;
  newValue?: string;
  oldValue?: string;
}

/** Properties of the smartGroup modification item. */
export interface SmartGroupModificationProperties {
  modifications?: SmartGroupModificationItem[];
  nextLink?: string;
  smartGroupId?: string;
}

/** Alert Modification details. */
export interface SmartGroupModification extends ProxyResource {
  properties?: SmartGroupModificationProperties;
}

/** This object contains consistent fields across different monitor services. */
export interface Essentials {
  alertRule?: string;
  alertState?: AlertState;
  lastModifiedDateTime?: string;
  lastModifiedUserName?: string;
  monitorCondition?: MonitorCondition;
  monitorConditionResolvedDateTime?: string;
  monitorService?: MonitorService;
  severity?: Severity;
  signalType?: "Metric" | "Log" | "Unknown";
  smartGroupId?: string;
  smartGroupingReason?: string;
  sourceCreatedId?: string;
  startDateTime?: string;
  targetResource?: string;
  targetResourceGroup?: string;
  targetResourceName?: string;
  targetResourceType?: string;
}

/** Alert property bag. */
export interface AlertProperties {
  context?: Record<string, unknown>;
  egressConfig?: Record<string, unknown>;
  essentials?: Essentials;
}

/** An alert created in alert management service. */
export interface Alert extends ProxyResource {
  properties?: AlertProperties;
}

/** List the alerts. */
export interface AlertsList {
  nextLink?: string;
  value?: Alert[];
}

/** Alert modification item. */
export interface AlertModificationItem {
  comments?: string;
  description?: string;
  modificationEvent?: "AlertCreated" | "StateChange" | "MonitorConditionChange";
  modifiedAt?: string;
  modifiedBy?: string;
  newValue?: string;
  oldValue?: string;
}

/** Properties of the alert modification item. */
export interface AlertModificationProperties {
  alertId?: string;
  modifications?: AlertModificationItem[];
}

/** Alert Modification details. */
export interface AlertModification extends ProxyResource {
  properties?: AlertModificationProperties;
}

/** Alerts summary group item. */
export interface AlertsSummaryGroupItem {
  count?: number;
  groupedby?: string;
  name?: string;
  values?: AlertsSummaryGroupItem[];
}

/** Group the result set. */
export interface AlertsSummaryGroup {
  groupedby?: string;
  smartGroupsCount?: number;
  total?: number;
  values?: AlertsSummaryGroupItem[];
}

/** Summary of alerts based on the input filters and 'groupby' parameters. */
export interface AlertsSummary extends ProxyResource {
  properties?: AlertsSummaryGroup;
}

/** Details of error response. */
export interface ErrorResponseBody {
  code?: string;
  details?: ErrorResponseBody[];
  message?: string;
  target?: string;
}

/** An error response from the service. */
export interface ErrorResponse {
  error?: ErrorResponseBody;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
  headers?: Record<string, string>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2019-03-01-preview`. */
  apiVersion?: string;
  /** Default subscription id for subscription-scoped operations. */
  subscriptionId?: string;
  /** Default ARM scope (`resourceId`) for alert operations. */
  scope?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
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

/** Path parameters carrying a full ARM resource id that must keep their slashes. */
const RAW_PATH_KEYS: ReadonlySet<string> = new Set(["scope"]);
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(segment: string): string {
  if (segment === "." || segment === "..") {
    throw new Error(`Unsafe path segment: ${segment}`);
  }
  return encodeURIComponent(segment);
}

function fillPath(template: string, params: Record<string, QueryValue>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined || value === null || value === "") {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    const text = String(value);
    if (!RAW_PATH_KEYS.has(key)) {
      return encodeSegment(text);
    }
    const segments = text.split("/").filter((part) => part.length > 0);
    if (segments.length === 0) {
      throw new Error(`Empty path parameter: ${key}`);
    }
    return segments.map(encodeSegment).join("/");
  });
}

function toQuery(entries: Record<string, QueryValue>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(entries)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    out[key] = String(value);
  }
  return out;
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

/** `api-version` query parameter shared by every operation. */
export interface ApiVersionParam {
  apiVersion?: string;
}

/** Subscription-scoped operations. */
export interface SubscriptionParam {
  subscriptionId?: string;
}

/** Scope-scoped (ARM resource id) operations. */
export interface ScopeParam {
  scope?: string;
}

/** Parameters of `Operations_List`. */
export type OperationsListParams = ApiVersionParam;

/** Parameters of `SmartGroups_GetAll`. */
export interface SmartGroupsGetAllParams extends SubscriptionParam, ApiVersionParam {
  targetResource?: string;
  targetResourceGroup?: string;
  targetResourceType?: string;
  monitorService?: MonitorService;
  monitorCondition?: MonitorCondition;
  severity?: Severity;
  smartGroupState?: AlertState;
  timeRange?: TimeRange;
  pageCount?: number;
  sortBy?: "alertsCount" | "state" | "severity" | "startDateTime" | "lastModifiedDateTime";
  sortOrder?: "asc" | "desc";
}

/** Parameters of `SmartGroups_GetById`. */
export interface SmartGroupIdParams extends SubscriptionParam, ApiVersionParam {
  smartGroupId: string;
}

/** Parameters of `SmartGroups_ChangeState`. */
export interface SmartGroupsChangeStateParams extends SmartGroupIdParams {
  newState: AlertState;
}

/** Parameters of `Alerts_GetAll`. */
export interface AlertsGetAllParams extends ScopeParam, ApiVersionParam {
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
  sortBy?:
    | "name"
    | "severity"
    | "alertState"
    | "monitorCondition"
    | "targetResource"
    | "targetResourceName"
    | "targetResourceGroup"
    | "targetResourceType"
    | "startDateTime"
    | "lastModifiedDateTime";
  sortOrder?: "asc" | "desc";
  select?: string;
  timeRange?: TimeRange;
  customTimeRange?: string;
}

/** Parameters of `Alerts_GetById`. */
export interface AlertIdParams extends ScopeParam, ApiVersionParam {
  alertId: string;
}

/** Parameters of `Alerts_ChangeState`. */
export interface AlertsChangeStateParams extends AlertIdParams {
  newState: AlertState;
}

/** Parameters of `Alerts_GetSummary`. */
export interface AlertsGetSummaryParams extends ScopeParam, ApiVersionParam {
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

/**
 * Typed client for the Azure Alerts Management Service Resource Provider.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: "00000000-0000-0000-0000-000000000000" });
 * const groups = await client.smartGroupsGetAll({ severity: "Sev1" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly scope: string | undefined;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.scope = options.scope;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    pathTemplate: string,
    opts: { pathParams?: Record<string, QueryValue>; query?: Record<string, QueryValue> } = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const filled = fillPath(pathTemplate, opts.pathParams ?? {});
    const url = new URL(`${base.origin}${basePath}${filled}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(toQuery(opts.query ?? {}))) {
      url.searchParams.set(key, value);
    }
    return url;
  }

  /** List all operations available through Azure Alerts Management Resource Provider. */
  async operationsList(params: OperationsListParams = {}, options: RequestOptions = {}): Promise<OperationsList> {
    return this.request<OperationsList>(
      "GET",
      "/providers/Microsoft.AlertsManagement/operations",
      { query: { "api-version": params.apiVersion ?? this.apiVersion } },
      options
    );
  }

  /** Get all Smart Groups within a specified subscription. */
  async smartGroupsGetAll(params: SmartGroupsGetAllParams = {}, options: RequestOptions = {}): Promise<SmartGroupsList> {
    return this.request<SmartGroupsList>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups",
      {
        pathParams: { subscriptionId: params.subscriptionId ?? this.subscriptionId },
        query: {
          targetResource: params.targetResource,
          targetResourceGroup: params.targetResourceGroup,
          targetResourceType: params.targetResourceType,
          monitorService: params.monitorService,
          monitorCondition: params.monitorCondition,
          severity: params.severity,
          smartGroupState: params.smartGroupState,
          timeRange: params.timeRange,
          pageCount: params.pageCount,
          sortBy: params.sortBy,
          sortOrder: params.sortOrder,
          "api-version": params.apiVersion ?? this.apiVersion,
        },
      },
      options
    );
  }

  /** Get information related to a specific Smart Group. */
  async smartGroupsGetById(params: SmartGroupIdParams, options: RequestOptions = {}): Promise<SmartGroup> {
    return this.request<SmartGroup>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups/{smartGroupId}",
      {
        pathParams: { subscriptionId: params.subscriptionId ?? this.subscriptionId, smartGroupId: params.smartGroupId },
        query: { "api-version": params.apiVersion ?? this.apiVersion },
      },
      options
    );
  }

  /** Change the state of a Smart Group. */
  async smartGroupsChangeState(params: SmartGroupsChangeStateParams, options: RequestOptions = {}): Promise<SmartGroup> {
    return this.request<SmartGroup>(
      "POST",
      "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups/{smartGroupId}/changeState",
      {
        pathParams: { subscriptionId: params.subscriptionId ?? this.subscriptionId, smartGroupId: params.smartGroupId },
        query: { newState: params.newState, "api-version": params.apiVersion ?? this.apiVersion },
      },
      options
    );
  }

  /** Get the history of a smart group, which captures any Smart Group state changes. */
  async smartGroupsGetHistory(params: SmartGroupIdParams, options: RequestOptions = {}): Promise<SmartGroupModification> {
    return this.request<SmartGroupModification>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups/{smartGroupId}/history",
      {
        pathParams: { subscriptionId: params.subscriptionId ?? this.subscriptionId, smartGroupId: params.smartGroupId },
        query: { "api-version": params.apiVersion ?? this.apiVersion },
      },
      options
    );
  }

  /** List all existing alerts, filtered on the basis of multiple parameters. */
  async alertsGetAll(params: AlertsGetAllParams = {}, options: RequestOptions = {}): Promise<AlertsList> {
    return this.request<AlertsList>(
      "GET",
      "/{scope}/providers/Microsoft.AlertsManagement/alerts",
      {
        pathParams: { scope: params.scope ?? this.scope },
        query: {
          targetResource: params.targetResource,
          targetResourceType: params.targetResourceType,
          targetResourceGroup: params.targetResourceGroup,
          monitorService: params.monitorService,
          monitorCondition: params.monitorCondition,
          severity: params.severity,
          alertState: params.alertState,
          alertRule: params.alertRule,
          smartGroupId: params.smartGroupId,
          includeContext: params.includeContext,
          includeEgressConfig: params.includeEgressConfig,
          pageCount: params.pageCount,
          sortBy: params.sortBy,
          sortOrder: params.sortOrder,
          select: params.select,
          timeRange: params.timeRange,
          customTimeRange: params.customTimeRange,
          "api-version": params.apiVersion ?? this.apiVersion,
        },
      },
      options
    );
  }

  /** Get information related to a specific alert. */
  async alertsGetById(params: AlertIdParams, options: RequestOptions = {}): Promise<Alert> {
    return this.request<Alert>(
      "GET",
      "/{scope}/providers/Microsoft.AlertsManagement/alerts/{alertId}",
      {
        pathParams: { scope: params.scope ?? this.scope, alertId: params.alertId },
        query: { "api-version": params.apiVersion ?? this.apiVersion },
      },
      options
    );
  }

  /** Change the state of an alert. */
  async alertsChangeState(params: AlertsChangeStateParams, options: RequestOptions = {}): Promise<Alert> {
    return this.request<Alert>(
      "POST",
      "/{scope}/providers/Microsoft.AlertsManagement/alerts/{alertId}/changestate",
      {
        pathParams: { scope: params.scope ?? this.scope, alertId: params.alertId },
        query: { newState: params.newState, "api-version": params.apiVersion ?? this.apiVersion },
      },
      options
    );
  }

  /** Get the history of an alert, capturing monitor condition and alert state changes. */
  async alertsGetHistory(params: AlertIdParams, options: RequestOptions = {}): Promise<AlertModification> {
    return this.request<AlertModification>(
      "GET",
      "/{scope}/providers/Microsoft.AlertsManagement/alerts/{alertId}/history",
      {
        pathParams: { scope: params.scope ?? this.scope, alertId: params.alertId },
        query: { "api-version": params.apiVersion ?? this.apiVersion },
      },
      options
    );
  }

  /** Get a summarized count of alerts grouped by various parameters. */
  async alertsGetSummary(params: AlertsGetSummaryParams, options: RequestOptions = {}): Promise<AlertsSummary> {
    return this.request<AlertsSummary>(
      "GET",
      "/{scope}/providers/Microsoft.AlertsManagement/alertsSummary",
      {
        pathParams: { scope: params.scope ?? this.scope },
        query: {
          groupby: params.groupby,
          includeSmartGroupsCount: params.includeSmartGroupsCount,
          targetResource: params.targetResource,
          targetResourceType: params.targetResourceType,
          targetResourceGroup: params.targetResourceGroup,
          monitorService: params.monitorService,
          monitorCondition: params.monitorCondition,
          severity: params.severity,
          alertState: params.alertState,
          alertRule: params.alertRule,
          timeRange: params.timeRange,
          customTimeRange: params.customTimeRange,
          "api-version": params.apiVersion ?? this.apiVersion,
        },
      },
      options
    );
  }

  /** Follow an `x-ms-pageable` `nextLink` returned by a list operation. */
  async nextPage<T>(nextLink: string, options: RequestOptions = {}): Promise<T> {
    const base = new URL(this.baseUrl);
    const url = new URL(nextLink, base);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    return this.requestUrl<T>("GET", url, options);
  }

  private request<T>(
    method: string,
    pathTemplate: string,
    opts: { pathParams?: Record<string, QueryValue>; query?: Record<string, QueryValue> },
    options: RequestOptions
  ): Promise<T> {
    return this.requestUrl<T>(method, this.buildUrl(pathTemplate, opts), options);
  }

  private async requestUrl<T>(method: string, url: URL, options: RequestOptions): Promise<T> {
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
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.token}`));
        }

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${url.pathname}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${url.pathname}`);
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
