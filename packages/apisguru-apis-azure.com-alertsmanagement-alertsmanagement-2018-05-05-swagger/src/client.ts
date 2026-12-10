/**
 * Zero-dependency TypeScript SDK for the Azure Alerts Management Service
 * Resource Provider (`apisguru-apis-azure.com-alertsmanagement-alertsmanagement-2018-05-05-swagger`).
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
  { method: "GET", path: "/providers/Microsoft.AlertsManagement/operations", operationId: "Operations_List" },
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
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Alert state accepted by the change-state operations. */
export type AlertState = "New" | "Acknowledged" | "Closed";

/** Severity of an alert, Sev0 being the highest. */
export type Severity = "Sev0" | "Sev1" | "Sev2" | "Sev3" | "Sev4";

/** Relative time range filter. */
export type TimeRange = "1h" | "1d" | "7d" | "30d";

/** Monitor condition of an alert instance. */
export type MonitorCondition = "Fired" | "Resolved";

/** An azure resource object. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Consistent fields shared across monitor services. */
export interface Essentials {
  readonly alertRule?: string;
  readonly alertState?: AlertState;
  readonly lastModifiedDateTime?: string;
  readonly lastModifiedUserName?: string;
  readonly monitorCondition?: MonitorCondition;
  readonly monitorConditionResolvedDateTime?: string;
  readonly monitorService?: string;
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

/** A single alert modification history entry. */
export interface AlertModificationItem {
  readonly comments?: string;
  readonly description?: string;
  readonly modificationEvent?: "AlertCreated" | "StateChange" | "MonitorConditionChange";
  readonly modifiedAt?: string;
  readonly modifiedBy?: string;
  readonly newValue?: string;
  readonly oldValue?: string;
}

/** History of an alert. */
export interface AlertModification extends Resource {
  readonly properties?: {
    readonly alertId?: string;
    readonly modifications?: readonly AlertModificationItem[];
  };
}

/** Paged list of alerts. */
export interface AlertsList {
  readonly nextLink?: string;
  readonly value?: readonly Alert[];
}

/** One aggregated summary bucket. */
export interface AlertsSummaryGroupItem {
  readonly count?: number;
  readonly groupedby?: string;
  readonly name?: string;
  readonly values?: readonly AlertsSummaryGroupItem[];
}

/** Summary of alerts grouped by the requested fields. */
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

/** Paged list of smart groups. */
export interface SmartGroupsList {
  readonly nextLink?: string;
  readonly value?: readonly SmartGroup[];
}

/** A single smart-group modification history entry. */
export interface SmartGroupModificationItem {
  readonly comments?: string;
  readonly description?: string;
  readonly modificationEvent?: "SmartGroupCreated" | "StateChange" | "AlertAdded" | "AlertRemoved";
  readonly modifiedAt?: string;
  readonly modifiedBy?: string;
  readonly newValue?: string;
  readonly oldValue?: string;
}

/** History of a smart group. */
export interface SmartGroupModification extends Resource {
  readonly properties?: {
    readonly modifications?: readonly SmartGroupModificationItem[];
    readonly nextLink?: string;
    readonly smartGroupId?: string;
  };
}

/** A provider operation. */
export interface Operation {
  readonly display?: {
    readonly description?: string;
    readonly operation?: string;
    readonly provider?: string;
    readonly resource?: string;
  };
  readonly name?: string;
}

/** Lists the operations available in the AlertsManagement resource provider. */
export interface OperationsList {
  readonly nextLink?: string;
  readonly value: readonly Operation[];
}

/** Body of an error response. */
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

/** Filters accepted by `Alerts_GetAll`. */
export interface AlertsListParams {
  targetResource?: string;
  targetResourceType?: string;
  targetResourceGroup?: string;
  monitorService?: string;
  monitorCondition?: MonitorCondition;
  severity?: Severity;
  alertState?: AlertState;
  alertRule?: string;
  smartGroupId?: string;
  includeContext?: boolean;
  includeEgressConfig?: boolean;
  pageCount?: number;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
  select?: string;
  timeRange?: TimeRange;
  customTimeRange?: string;
}

/** Filters accepted by `Alerts_GetSummary`. */
export interface AlertsSummaryParams {
  groupby: string;
  includeSmartGroupsCount?: boolean;
  targetResource?: string;
  targetResourceType?: string;
  targetResourceGroup?: string;
  monitorService?: string;
  monitorCondition?: MonitorCondition;
  severity?: Severity;
  alertState?: AlertState;
  alertRule?: string;
  timeRange?: TimeRange;
  customTimeRange?: string;
}

/** Filters accepted by `SmartGroups_GetAll`. */
export interface SmartGroupsListParams {
  targetResource?: string;
  targetResourceGroup?: string;
  targetResourceType?: string;
  monitorService?: string;
  monitorCondition?: MonitorCondition;
  severity?: Severity;
  smartGroupState?: AlertState;
  timeRange?: TimeRange;
  pageCount?: number;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
}

/** Constructor options for {@link AlertsManagementClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server URL. */
  baseUrl?: string;
  /** Bearer token for the Azure AD OAuth2 `user_impersonation` scope. */
  accessToken?: string;
  /** API version query value (default `2018-05-05`). */
  apiVersion?: string;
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
const DEFAULT_API_VERSION = "2018-05-05";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const ABSOLUTE_URL = /^[a-z][a-z0-9+.-]*:/i;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  return encodeURIComponent(value);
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
 * Typed client for the Azure Alerts Management Service Resource Provider.
 *
 * @example
 * const client = new AlertsManagementClient({ accessToken: process.env.AZURE_TOKEN });
 * const alerts = await client.alertsGetAll("1e3ff1c0-771a-4119-a03b-be82a51e232d", { severity: "Sev1" });
 */
export class AlertsManagementClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (ABSOLUTE_URL.test(path) || path.startsWith("//")) {
      throw new Error("Absolute URL not allowed in path (SSRF blocked)");
    }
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

  /** `GET /providers/Microsoft.AlertsManagement/operations` — list provider operations. */
  async operationsList(options: RequestOptions = {}): Promise<OperationsList> {
    return this.request<OperationsList>("GET", "/providers/Microsoft.AlertsManagement/operations", {}, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alerts` — list alerts. */
  async alertsGetAll(
    subscriptionId: string,
    params: AlertsListParams = {},
    options: RequestOptions = {}
  ): Promise<AlertsList> {
    return this.request<AlertsList>(
      "GET",
      `/subscriptions/${encodeSegment(subscriptionId)}/providers/Microsoft.AlertsManagement/alerts`,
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

  /** `GET .../alerts/{alertId}` — fetch one alert by id. */
  async alertsGetById(
    subscriptionId: string,
    alertId: string,
    options: RequestOptions = {}
  ): Promise<Alert> {
    return this.request<Alert>(
      "GET",
      `/subscriptions/${encodeSegment(subscriptionId)}/providers/Microsoft.AlertsManagement/alerts/${encodeSegment(alertId)}`,
      {},
      options
    );
  }

  /** `POST .../alerts/{alertId}/changestate` — change the state of an alert. */
  async alertsChangeState(
    subscriptionId: string,
    alertId: string,
    newState: AlertState,
    options: RequestOptions = {}
  ): Promise<Alert> {
    return this.request<Alert>(
      "POST",
      `/subscriptions/${encodeSegment(subscriptionId)}/providers/Microsoft.AlertsManagement/alerts/${encodeSegment(alertId)}/changestate`,
      { newState },
      options
    );
  }

  /** `GET .../alerts/{alertId}/history` — modification history of an alert. */
  async alertsGetHistory(
    subscriptionId: string,
    alertId: string,
    options: RequestOptions = {}
  ): Promise<AlertModification> {
    return this.request<AlertModification>(
      "GET",
      `/subscriptions/${encodeSegment(subscriptionId)}/providers/Microsoft.AlertsManagement/alerts/${encodeSegment(alertId)}/history`,
      {},
      options
    );
  }

  /** `GET .../alertsSummary` — summarized alert counts grouped by fields. */
  async alertsGetSummary(
    subscriptionId: string,
    params: AlertsSummaryParams,
    options: RequestOptions = {}
  ): Promise<AlertsSummary> {
    return this.request<AlertsSummary>(
      "GET",
      `/subscriptions/${encodeSegment(subscriptionId)}/providers/Microsoft.AlertsManagement/alertsSummary`,
      {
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
      },
      options
    );
  }

  /** `GET .../smartGroups` — list smart groups of a subscription. */
  async smartGroupsGetAll(
    subscriptionId: string,
    params: SmartGroupsListParams = {},
    options: RequestOptions = {}
  ): Promise<SmartGroupsList> {
    return this.request<SmartGroupsList>(
      "GET",
      `/subscriptions/${encodeSegment(subscriptionId)}/providers/Microsoft.AlertsManagement/smartGroups`,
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

  /** `GET .../smartGroups/{smartGroupId}` — fetch one smart group by id. */
  async smartGroupsGetById(
    subscriptionId: string,
    smartGroupId: string,
    options: RequestOptions = {}
  ): Promise<SmartGroup> {
    return this.request<SmartGroup>(
      "GET",
      `/subscriptions/${encodeSegment(subscriptionId)}/providers/Microsoft.AlertsManagement/smartGroups/${encodeSegment(smartGroupId)}`,
      {},
      options
    );
  }

  /** `POST .../smartGroups/{smartGroupId}/changeState` — change the state of a smart group. */
  async smartGroupsChangeState(
    subscriptionId: string,
    smartGroupId: string,
    newState: AlertState,
    options: RequestOptions = {}
  ): Promise<SmartGroup> {
    return this.request<SmartGroup>(
      "POST",
      `/subscriptions/${encodeSegment(subscriptionId)}/providers/Microsoft.AlertsManagement/smartGroups/${encodeSegment(smartGroupId)}/changeState`,
      { newState },
      options
    );
  }

  /** `GET .../smartGroups/{smartGroupId}/history` — modification history of a smart group. */
  async smartGroupsGetHistory(
    subscriptionId: string,
    smartGroupId: string,
    options: RequestOptions = {}
  ): Promise<SmartGroupModification> {
    return this.request<SmartGroupModification>(
      "GET",
      `/subscriptions/${encodeSegment(subscriptionId)}/providers/Microsoft.AlertsManagement/smartGroups/${encodeSegment(smartGroupId)}/history`,
      {},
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
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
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

/** Convenience factory mirroring `new AlertsManagementClient(options)`. */
export function createClient(options: ClientOptions = {}): AlertsManagementClient {
  return new AlertsManagementClient(options);
}
