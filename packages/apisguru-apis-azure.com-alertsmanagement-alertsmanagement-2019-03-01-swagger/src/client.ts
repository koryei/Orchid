/**
 * Zero-dependency TypeScript SDK for the Azure Alerts Management Service
 * Resource Provider API
 * (`apisguru-apis-azure.com-alertsmanagement-alertsmanagement-2019-03-01-swagger`).
 *
 * Pure Web Standards only: `fetch`, `URL`, `Headers` and `AbortController`.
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

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Alert state shared by alerts and smart groups. */
export type AlertState = "New" | "Acknowledged" | "Closed";

/** Monitor condition of an alert instance. */
export type MonitorCondition = "Fired" | "Resolved";

/** Severity of an alert, Sev0 being highest. */
export type Severity = "Sev0" | "Sev1" | "Sev2" | "Sev3" | "Sev4";

/** Relative time range filter. */
export type TimeRange = "1h" | "1d" | "7d" | "30d";

/** Sort order for paged collections. */
export type SortOrder = "asc" | "desc";

/** Fields the alerts collection can be sorted by. */
export type AlertsSortBy =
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

/** Fields the smart groups collection can be sorted by. */
export type SmartGroupsSortBy = "alertsCount" | "state" | "severity" | "startDateTime" | "lastModifiedDateTime";

/** Fields the alerts summary can be grouped by. */
export type AlertsSummaryGroupBy =
  | "severity"
  | "alertState"
  | "monitorCondition"
  | "monitorService"
  | "signalType"
  | "alertRule";

/** Monitor service that produced an alert. */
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
  | "Zabbix"
  | "Resource Health";

/** Azure resource envelope shared by most responses. */
export interface ProxyResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Aggregated property of a smart group (e.g. one severity with its count). */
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

/** A smart group: a set of related alerts grouped by AMS. */
export interface SmartGroup extends ProxyResource {
  readonly properties?: SmartGroupProperties;
}

/** Paged list of smart groups. */
export interface SmartGroupsList {
  readonly nextLink?: string;
  readonly value?: readonly SmartGroup[];
}

/** One smart group modification entry. */
export interface SmartGroupModificationItem {
  readonly comments?: string;
  readonly description?: string;
  readonly modificationEvent?: "SmartGroupCreated" | "StateChange" | "AlertAdded" | "AlertRemoved";
  readonly modifiedAt?: string;
  readonly modifiedBy?: string;
  readonly newValue?: string;
  readonly oldValue?: string;
}

/** Properties of a smart group history record. */
export interface SmartGroupModificationProperties {
  readonly modifications?: readonly SmartGroupModificationItem[];
  readonly nextLink?: string;
  readonly smartGroupId?: string;
}

/** Smart group history record. */
export interface SmartGroupModification extends ProxyResource {
  readonly properties?: SmartGroupModificationProperties;
}

/** Consistent essentials section of an alert. */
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
export interface Alert extends ProxyResource {
  readonly properties?: AlertProperties;
}

/** Paged list of alerts. */
export interface AlertsList {
  readonly nextLink?: string;
  readonly value?: readonly Alert[];
}

/** One alert modification entry. */
export interface AlertModificationItem {
  readonly comments?: string;
  readonly description?: string;
  readonly modificationEvent?: "AlertCreated" | "StateChange" | "MonitorConditionChange";
  readonly modifiedAt?: string;
  readonly modifiedBy?: string;
  readonly newValue?: string;
  readonly oldValue?: string;
}

/** Properties of an alert history record. */
export interface AlertModificationProperties {
  readonly alertId?: string;
  readonly modifications?: readonly AlertModificationItem[];
}

/** Alert history record. */
export interface AlertModification extends ProxyResource {
  readonly properties?: AlertModificationProperties;
}

/** One nested summary group entry. */
export interface AlertsSummaryGroupItem {
  readonly count?: number;
  readonly groupedby?: string;
  readonly name?: string;
  readonly values?: readonly AlertsSummaryGroupItem[];
}

/** Grouped summary payload. */
export interface AlertsSummaryGroup {
  readonly groupedby?: string;
  readonly smartGroupsCount?: number;
  readonly total?: number;
  readonly values?: readonly AlertsSummaryGroupItem[];
}

/** Summary of alerts for the given filters and grouping. */
export interface AlertsSummary extends ProxyResource {
  readonly properties?: AlertsSummaryGroup;
}

/** Operation display metadata. */
export interface OperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** One operation provided by the resource provider. */
export interface Operation {
  readonly display?: OperationDisplay;
  readonly name?: string;
}

/** List of operations available in the AlertsManagement resource provider. */
export interface OperationsList {
  readonly nextLink?: string;
  readonly value: readonly Operation[];
}

/** Error body returned by the service. */
export interface ErrorResponseBody {
  readonly code?: string;
  readonly details?: readonly ErrorResponseBody[];
  readonly message?: string;
  readonly target?: string;
}

/** Error envelope returned by the service. */
export interface ErrorResponse {
  readonly error?: ErrorResponseBody;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value (defaults to `2019-03-01`). */
  apiVersion?: string;
  /** Bearer token sent as the `Authorization` header. */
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

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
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
const DEFAULT_API_VERSION = "2019-03-01";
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

function encodeSegment(value: string): string {
  return encodeURIComponent(value);
}

function joinGroupBy(groupby: AlertsSummaryGroupBy | readonly AlertsSummaryGroupBy[] | string): string {
  return typeof groupby === "string" ? groupby : groupby.join(",");
}

/**
 * Typed client for the Azure Alerts Management Service Resource Provider API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const alerts = await client.alertsGetAll({ scope: "subscriptions/00000000" });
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
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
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
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** GET /providers/Microsoft.AlertsManagement/operations */
  async operationsList(options: RequestOptions = {}): Promise<OperationsList> {
    return this.request<OperationsList>("GET", "/providers/Microsoft.AlertsManagement/operations", {}, options);
  }

  /** GET /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups */
  async smartGroupsGetAll(params: SmartGroupsGetAllParams, options: RequestOptions = {}): Promise<SmartGroupsList> {
    return this.request<SmartGroupsList>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId)}/providers/Microsoft.AlertsManagement/smartGroups`,
      {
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
      },
      options
    );
  }

  /** GET /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups/{smartGroupId} */
  async smartGroupsGetById(params: SmartGroupIdParams, options: RequestOptions = {}): Promise<SmartGroup> {
    return this.request<SmartGroup>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId)}/providers/Microsoft.AlertsManagement/smartGroups/${encodeSegment(params.smartGroupId)}`,
      {},
      options
    );
  }

  /** POST /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups/{smartGroupId}/changeState */
  async smartGroupsChangeState(params: SmartGroupsChangeStateParams, options: RequestOptions = {}): Promise<SmartGroup> {
    return this.request<SmartGroup>(
      "POST",
      `/subscriptions/${encodeSegment(params.subscriptionId)}/providers/Microsoft.AlertsManagement/smartGroups/${encodeSegment(params.smartGroupId)}/changeState`,
      { newState: params.newState },
      options
    );
  }

  /** GET /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups/{smartGroupId}/history */
  async smartGroupsGetHistory(params: SmartGroupIdParams, options: RequestOptions = {}): Promise<SmartGroupModification> {
    return this.request<SmartGroupModification>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId)}/providers/Microsoft.AlertsManagement/smartGroups/${encodeSegment(params.smartGroupId)}/history`,
      {},
      options
    );
  }

  /** GET /{scope}/providers/Microsoft.AlertsManagement/alerts */
  async alertsGetAll(params: AlertsGetAllParams, options: RequestOptions = {}): Promise<AlertsList> {
    return this.request<AlertsList>(
      "GET",
      `/${encodeScope(params.scope)}/providers/Microsoft.AlertsManagement/alerts`,
      {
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
      },
      options
    );
  }

  /** GET /{scope}/providers/Microsoft.AlertsManagement/alerts/{alertId} */
  async alertsGetById(params: AlertIdParams, options: RequestOptions = {}): Promise<Alert> {
    return this.request<Alert>(
      "GET",
      `/${encodeScope(params.scope)}/providers/Microsoft.AlertsManagement/alerts/${encodeSegment(params.alertId)}`,
      {},
      options
    );
  }

  /** POST /{scope}/providers/Microsoft.AlertsManagement/alerts/{alertId}/changestate */
  async alertsChangeState(params: AlertsChangeStateParams, options: RequestOptions = {}): Promise<Alert> {
    return this.request<Alert>(
      "POST",
      `/${encodeScope(params.scope)}/providers/Microsoft.AlertsManagement/alerts/${encodeSegment(params.alertId)}/changestate`,
      { newState: params.newState },
      options
    );
  }

  /** GET /{scope}/providers/Microsoft.AlertsManagement/alerts/{alertId}/history */
  async alertsGetHistory(params: AlertIdParams, options: RequestOptions = {}): Promise<AlertModification> {
    return this.request<AlertModification>(
      "GET",
      `/${encodeScope(params.scope)}/providers/Microsoft.AlertsManagement/alerts/${encodeSegment(params.alertId)}/history`,
      {},
      options
    );
  }

  /** GET /{scope}/providers/Microsoft.AlertsManagement/alertsSummary */
  async alertsGetSummary(params: AlertsGetSummaryParams, options: RequestOptions = {}): Promise<AlertsSummary> {
    return this.request<AlertsSummary>(
      "GET",
      `/${encodeScope(params.scope)}/providers/Microsoft.AlertsManagement/alertsSummary`,
      {
        groupby: joinGroupBy(params.groupby),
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
      },
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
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
        if (this.accessToken !== undefined && this.accessToken.length > 0) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        headers.set("Accept", "application/json");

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

/**
 * Normalize an ARM scope for path interpolation.
 *
 * The OpenAPI document marks `scope` with `x-ms-skip-url-encoding`, so a
 * resource id keeps its `/` separators while any other reserved character
 * (spaces, `?`, `#`, CRLF, `..` traversal attempts) is percent-encoded.
 */
export function encodeScope(scope: string): string {
  if (scope.trim().length === 0) {
    throw new Error("scope must not be empty");
  }
  const segments = scope
    .replace(/^\/+/, "")
    .split("/")
    .filter((segment) => segment.length > 0);
  const encoded: string[] = [];
  for (const segment of segments) {
    if (segment === "." || segment === "..") {
      throw new Error("path traversal segment rejected");
    }
    encoded.push(encodeURIComponent(segment));
  }
  if (encoded.length === 0) {
    throw new Error("scope must contain at least one segment");
  }
  return encoded.join("/");
}

/** Path parameters shared by the smart group sub-resource operations. */
export interface SmartGroupIdParams {
  subscriptionId: string;
  smartGroupId: string;
}

/** Path and query parameters of `SmartGroups_ChangeState`. */
export interface SmartGroupsChangeStateParams extends SmartGroupIdParams {
  newState: AlertState;
}

/** Query parameters of `SmartGroups_GetAll`. */
export interface SmartGroupsGetAllParams {
  subscriptionId: string;
  targetResource?: string;
  targetResourceGroup?: string;
  targetResourceType?: string;
  monitorService?: MonitorService;
  monitorCondition?: MonitorCondition;
  severity?: Severity;
  smartGroupState?: AlertState;
  timeRange?: TimeRange;
  pageCount?: number;
  sortBy?: SmartGroupsSortBy;
  sortOrder?: SortOrder;
}

/** Path parameters shared by the alert sub-resource operations. */
export interface AlertIdParams {
  scope: string;
  alertId: string;
}

/** Path and query parameters of `Alerts_ChangeState`. */
export interface AlertsChangeStateParams extends AlertIdParams {
  newState: AlertState;
}

/** Query parameters of `Alerts_GetAll`. */
export interface AlertsGetAllParams {
  scope: string;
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
  sortBy?: AlertsSortBy;
  sortOrder?: SortOrder;
  select?: string;
  timeRange?: TimeRange;
  customTimeRange?: string;
}

/** Query parameters of `Alerts_GetSummary`. */
export interface AlertsGetSummaryParams {
  scope: string;
  groupby: AlertsSummaryGroupBy | readonly AlertsSummaryGroupBy[] | string;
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
