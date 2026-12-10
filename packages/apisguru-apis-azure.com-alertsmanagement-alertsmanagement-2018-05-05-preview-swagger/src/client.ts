/**
 * Zero-dependency TypeScript SDK for the Azure Alerts Management Service
 * Resource Provider (`2018-05-05-preview`).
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

/** Time range filter shared by list and summary operations. */
export type TimeRange = "1h" | "1d" | "7d" | "30d";

/** Severity filter shared by list operations. */
export type Severity = "Sev0" | "Sev1" | "Sev2" | "Sev3" | "Sev4";

/** Sort direction accepted by list operations. */
export type SortOrder = "asc" | "desc";

/** An Azure resource envelope returned by the service. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** An alert created in alert management service. */
export interface Alert extends Resource {
  readonly properties?: {
    readonly alertState?: AlertState;
    readonly lastModifiedDateTime?: string;
    readonly lastModifiedUserName?: string;
    readonly monitorCondition?: "Fired" | "Resolved";
    readonly monitorService?: string;
    readonly payload?: unknown;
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
  };
}

/** Paged list of alerts. */
export interface AlertsList {
  readonly nextLink?: string;
  readonly value?: readonly Alert[];
}

/** Set of related alerts grouped together by the service. */
export interface SmartGroup extends Resource {
  readonly properties?: {
    readonly alertsCount?: number;
    readonly lastModifiedDateTime?: string;
    readonly lastModifiedUserName?: string;
    readonly severity?: Severity;
    readonly smartGroupState?: AlertState;
    readonly startDateTime?: string;
    readonly nextLink?: string;
  };
}

/** Paged list of smart groups. */
export interface SmartGroupsList {
  readonly nextLink?: string;
  readonly value?: readonly SmartGroup[];
}

/** Summary of the alerts. */
export interface AlertsSummary extends Resource {
  readonly properties?: {
    readonly nextLink?: string;
    readonly smartGroupsCount?: number;
    readonly total?: number;
    readonly summaryByState?: { readonly acknowledged?: number; readonly closed?: number; readonly new?: number };
  };
}

/** Alert modification details. */
export interface AlertModification extends Resource {
  readonly properties?: {
    readonly alertId?: string;
    readonly modifications?: readonly {
      readonly comments?: string;
      readonly description?: string;
      readonly modificationEvent?: string;
      readonly modifiedAt?: string;
      readonly modifiedBy?: string;
      readonly newValue?: string;
      readonly oldValue?: string;
    }[];
  };
}

/** Smart group modification details. */
export interface SmartGroupModification extends Resource {
  readonly properties?: {
    readonly smartGroupId?: string;
    readonly nextLink?: string;
    readonly modifications?: readonly {
      readonly comments?: string;
      readonly description?: string;
      readonly modificationEvent?: string;
      readonly modifiedAt?: string;
      readonly modifiedBy?: string;
      readonly newValue?: string;
      readonly oldValue?: string;
    }[];
  };
}

/** Operation provided by the provider. */
export interface Operation {
  readonly name?: string;
  readonly display?: {
    readonly description?: string;
    readonly operation?: string;
    readonly provider?: string;
    readonly resource?: string;
  };
}

/** Lists the operations available in the AlertsManagement resource provider. */
export interface OperationsList {
  readonly nextLink?: string;
  readonly value: readonly Operation[];
}

/** Filters accepted by {@link OrchidClient.alertsGetAll}. */
export interface AlertsGetAllParams {
  subscriptionId: string;
  targetResource?: string;
  targetResourceGroup?: string;
  targetResourceType?: string;
  monitorService?: string;
  monitorCondition?: "Fired" | "Resolved";
  severity?: Severity;
  alertState?: AlertState;
  smartGroupId?: string;
  includePayload?: boolean;
  pageCount?: number;
  sortBy?: string;
  sortOrder?: SortOrder;
  timeRange?: TimeRange;
  apiVersion?: string;
}

/** Filters accepted by {@link OrchidClient.smartGroupsGetAll}. */
export interface SmartGroupsGetAllParams {
  subscriptionId: string;
  targetResource?: string;
  targetResourceGroup?: string;
  targetResourceType?: string;
  monitorService?: string;
  monitorCondition?: "Fired" | "Resolved";
  severity?: Severity;
  smartGroupState?: AlertState;
  timeRange?: TimeRange;
  pageCount?: number;
  sortBy?: string;
  sortOrder?: SortOrder;
  apiVersion?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query value (defaults to `2018-05-05-preview`). */
  apiVersion?: string;
  /** Bearer token or async token provider for Azure Active Directory auth. */
  accessToken?: string | (() => Promise<string | undefined> | string | undefined);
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
const DEFAULT_API_VERSION = "2018-05-05-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || raw.includes("%2e") || raw.includes("%2E")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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

function compact(query: Record<string, QueryValue>): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      out[key] = value;
    }
  }
  return out;
}

/**
 * Typed client for the Azure Alerts Management Service Resource Provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const alerts = await client.alertsGetAll({ subscriptionId: "0000" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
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

  /** Build a same-origin URL for a known endpoint template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, string | number | boolean> = {},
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
    for (const [key, value] of Object.entries(compact(query))) {
      url.searchParams.set(key, String(value));
    }
    return url;
  }

  /** `GET /providers/Microsoft.AlertsManagement/operations` */
  async operationsList(
    params: { apiVersion?: string } = {},
    options: RequestOptions = {}
  ): Promise<OperationsList> {
    return this.request<OperationsList>(
      "GET",
      "/providers/Microsoft.AlertsManagement/operations",
      {},
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alerts` */
  async alertsGetAll(params: AlertsGetAllParams, options: RequestOptions = {}): Promise<AlertsList> {
    return this.request<AlertsList>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alerts",
      { subscriptionId: params.subscriptionId },
      {
        targetResource: params.targetResource,
        targetResourceGroup: params.targetResourceGroup,
        targetResourceType: params.targetResourceType,
        monitorService: params.monitorService,
        monitorCondition: params.monitorCondition,
        severity: params.severity,
        alertState: params.alertState,
        smartGroupId: params.smartGroupId,
        includePayload: params.includePayload,
        pageCount: params.pageCount,
        sortBy: params.sortBy,
        sortOrder: params.sortOrder,
        timeRange: params.timeRange,
        "api-version": params.apiVersion ?? this.apiVersion,
      },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alerts/{alertId}` */
  async alertsGetById(
    params: { subscriptionId: string; alertId: string; apiVersion?: string },
    options: RequestOptions = {}
  ): Promise<Alert> {
    return this.request<Alert>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alerts/{alertId}",
      { subscriptionId: params.subscriptionId, alertId: params.alertId },
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alerts/{alertId}/changestate` */
  async alertsChangeState(
    params: { subscriptionId: string; alertId: string; newState: AlertState; apiVersion?: string },
    options: RequestOptions = {}
  ): Promise<Alert> {
    return this.request<Alert>(
      "POST",
      "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alerts/{alertId}/changestate",
      { subscriptionId: params.subscriptionId, alertId: params.alertId },
      { newState: params.newState, "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alerts/{alertId}/history` */
  async alertsGetHistory(
    params: { subscriptionId: string; alertId: string; apiVersion?: string },
    options: RequestOptions = {}
  ): Promise<AlertModification> {
    return this.request<AlertModification>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alerts/{alertId}/history",
      { subscriptionId: params.subscriptionId, alertId: params.alertId },
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alertsSummary` */
  async alertsGetSummary(
    params: { subscriptionId: string; targetResourceGroup?: string; timeRange?: TimeRange; apiVersion?: string },
    options: RequestOptions = {}
  ): Promise<AlertsSummary> {
    return this.request<AlertsSummary>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alertsSummary",
      { subscriptionId: params.subscriptionId },
      {
        targetResourceGroup: params.targetResourceGroup,
        timeRange: params.timeRange,
        "api-version": params.apiVersion ?? this.apiVersion,
      },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups` */
  async smartGroupsGetAll(params: SmartGroupsGetAllParams, options: RequestOptions = {}): Promise<SmartGroupsList> {
    return this.request<SmartGroupsList>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups",
      { subscriptionId: params.subscriptionId },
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
        "api-version": params.apiVersion ?? this.apiVersion,
      },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups/{smartGroupId}` */
  async smartGroupsGetById(
    params: { subscriptionId: string; smartGroupId: string; apiVersion?: string },
    options: RequestOptions = {}
  ): Promise<SmartGroup> {
    return this.request<SmartGroup>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups/{smartGroupId}",
      { subscriptionId: params.subscriptionId, smartGroupId: params.smartGroupId },
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups/{smartGroupId}/changeState` */
  async smartGroupsChangeState(
    params: { subscriptionId: string; smartGroupId: string; newState: AlertState; apiVersion?: string },
    options: RequestOptions = {}
  ): Promise<SmartGroup> {
    return this.request<SmartGroup>(
      "POST",
      "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups/{smartGroupId}/changeState",
      { subscriptionId: params.subscriptionId, smartGroupId: params.smartGroupId },
      { newState: params.newState, "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups/{smartGroupId}/history` */
  async smartGroupsGetHistory(
    params: { subscriptionId: string; smartGroupId: string; apiVersion?: string },
    options: RequestOptions = {}
  ): Promise<SmartGroupModification> {
    return this.request<SmartGroupModification>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups/{smartGroupId}/history",
      { subscriptionId: params.subscriptionId, smartGroupId: params.smartGroupId },
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  private async resolveAuth(): Promise<string | undefined> {
    const token = this.accessToken;
    if (typeof token === "function") {
      return token();
    }
    return token;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string | number | boolean>,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, query);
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
        const auth = await this.resolveAuth();
        if (auth) {
          headers.set("Authorization", sanitizeHeaderValue(auth));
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
