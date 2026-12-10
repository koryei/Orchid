/**
 * Zero-dependency TypeScript SDK for the Azure Workload Monitor API
 * (`2018-08-31-preview`).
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
  { method: "GET", path: "/providers/Microsoft.WorkloadMonitor/operations", operationId: "Operations_List" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.WorkloadMonitor/componentsSummary",
    operationId: "ComponentsSummary_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.WorkloadMonitor/monitorInstancesSummary",
    operationId: "MonitorInstancesSummary_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{resourceNamespace}/{resourceType}/{resourceName}/providers/Microsoft.WorkloadMonitor/components",
    operationId: "Components_ListByResource",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{resourceNamespace}/{resourceType}/{resourceName}/providers/Microsoft.WorkloadMonitor/components/{componentId}",
    operationId: "Components_Get",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{resourceNamespace}/{resourceType}/{resourceName}/providers/Microsoft.WorkloadMonitor/monitorInstances",
    operationId: "MonitorInstances_ListByResource",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{resourceNamespace}/{resourceType}/{resourceName}/providers/Microsoft.WorkloadMonitor/monitorInstances/{monitorInstanceId}",
    operationId: "MonitorInstances_Get",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{resourceNamespace}/{resourceType}/{resourceName}/providers/Microsoft.WorkloadMonitor/monitors",
    operationId: "Monitors_ListByResource",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{resourceNamespace}/{resourceType}/{resourceName}/providers/Microsoft.WorkloadMonitor/monitors/{monitorId}",
    operationId: "Monitors_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{resourceNamespace}/{resourceType}/{resourceName}/providers/Microsoft.WorkloadMonitor/monitors/{monitorId}",
    operationId: "Monitors_Update",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{resourceNamespace}/{resourceType}/{resourceName}/providers/Microsoft.WorkloadMonitor/notificationSettings",
    operationId: "NotificationSettings_ListByResource",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{resourceNamespace}/{resourceType}/{resourceName}/providers/Microsoft.WorkloadMonitor/notificationSettings/{notificationSettingName}",
    operationId: "NotificationSettings_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{resourceNamespace}/{resourceType}/{resourceName}/providers/Microsoft.WorkloadMonitor/notificationSettings/{notificationSettingName}",
    operationId: "NotificationSettings_Update",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Default API version of the Workload Monitor service. */
export const DEFAULT_API_VERSION = "2018-08-31-preview";

/** Default service root taken from the OpenAPI `servers` entry. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** An Azure Resource Manager resource envelope. */
export interface ResourceEnvelope {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: Record<string, unknown>;
}

/** Operation metadata returned by the provider operations endpoint. */
export interface Operation {
  readonly name?: string;
  readonly origin?: string;
  readonly display?: {
    readonly provider?: string;
    readonly resource?: string;
    readonly operation?: string;
    readonly description?: string;
  };
}

/** Pageable list of provider operations. */
export interface OperationListResult {
  readonly value?: readonly Operation[];
  readonly nextLink?: string;
}

/** A monitored component of a workload. */
export interface Component extends ResourceEnvelope {}

/** Pageable collection of components. */
export interface ComponentsCollection {
  readonly value?: readonly Component[];
  readonly nextLink?: string;
}

/** A monitor instance (health instance) of a component. */
export interface MonitorInstance extends ResourceEnvelope {}

/** Pageable collection of monitor instances. */
export interface MonitorInstancesCollection {
  readonly value?: readonly MonitorInstance[];
  readonly nextLink?: string;
}

/** Mutable configuration of a monitor. */
export interface MonitorProperties {
  readonly alertGeneration?: string;
  readonly monitorState?: string;
  readonly criteria?: readonly {
    readonly comparisonOperator?: string;
    readonly healthState?: string;
    readonly threshold?: number;
  }[];
  readonly [key: string]: unknown;
}

/** A monitor definition. */
export interface Monitor {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: MonitorProperties;
  readonly [key: string]: unknown;
}

/** Pageable collection of monitors. */
export interface MonitorsCollection {
  readonly value?: readonly Monitor[];
  readonly nextLink?: string;
}

/** Notification configuration for a resource. */
export interface NotificationSetting extends ResourceEnvelope {}

/** Pageable collection of notification settings. */
export interface NotificationSettingsCollection {
  readonly value?: readonly NotificationSetting[];
  readonly nextLink?: string;
}

/** Error envelope returned by the API for failed requests. */
export interface ErrorResponse {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
    readonly target?: string;
    readonly details?: readonly unknown[];
  };
}

/** Subscription-scoped path parameters. */
export interface SubscriptionScope {
  subscriptionId: string;
}

/** Resource-scoped path parameters shared by most operations. */
export interface ResourceScope extends SubscriptionScope {
  resourceGroupName: string;
  resourceNamespace: string;
  resourceType: string;
  resourceName: string;
}

/** Query-string options accepted by list operations. */
export interface QueryOptions {
  apiVersion?: string;
  select?: string;
  filter?: string;
  apply?: string;
  orderby?: string;
  expand?: string;
  top?: number;
  skiptoken?: string;
}

/** Parameters of {@link OrchidClient.listOperations}. */
export interface ListOperationsParams extends QueryOptions {}

/** Parameters of subscription-wide summary operations. */
export interface SummaryParams extends SubscriptionScope, QueryOptions {}

/** Parameters of resource-scoped list operations. */
export interface ListByResourceParams extends ResourceScope, QueryOptions {}

/** Parameters of {@link OrchidClient.getComponent}. */
export interface GetComponentParams extends ResourceScope, QueryOptions {
  componentId: string;
}

/** Parameters of {@link OrchidClient.getMonitorInstance}. */
export interface GetMonitorInstanceParams extends ResourceScope, QueryOptions {
  monitorInstanceId: string;
}

/** Parameters of {@link OrchidClient.getMonitor}. */
export interface GetMonitorParams extends ResourceScope, QueryOptions {
  monitorId: string;
}

/** Parameters of {@link OrchidClient.updateMonitor}. */
export interface UpdateMonitorParams extends GetMonitorParams {
  body: Monitor;
}

/** Parameters of {@link OrchidClient.getNotificationSetting}. */
export interface GetNotificationSettingParams extends ResourceScope, QueryOptions {
  notificationSettingName: string;
}

/** Parameters of {@link OrchidClient.putNotificationSetting}. */
export interface PutNotificationSettingParams extends GetNotificationSettingParams {
  body: NotificationSetting;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API version, defaults to `2018-08-31-preview`. */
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

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_PARAM = /\{([A-Za-z0-9_]+)\}/g;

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

/** Encode a single path parameter, rejecting empty or nested-path values. */
export function encodePathParam(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (value.includes("/") || value.includes("..")) {
    throw new Error(`Invalid path parameter: ${value}`);
  }
  return encodeURIComponent(value);
}

/** Substitute `{name}` placeholders of a path template with encoded values. */
export function fillPath(template: string, params: Record<string, string>): string {
  const filled = template.replace(PATH_PARAM, (_match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodePathParam(value);
  });
  if (filled.includes("{")) {
    throw new Error(`Unresolved path parameter in ${template}`);
  }
  return filled;
}

/**
 * Typed client for the Azure Workload Monitor API.
 *
 * @example
 * const client = new OrchidClient();
 * const operations = await client.listOperations();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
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
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.WorkloadMonitor/operations` */
  async listOperations(params: ListOperationsParams = {}, options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      "GET",
      "/providers/Microsoft.WorkloadMonitor/operations",
      this.query(params, ["_skiptoken"]),
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.WorkloadMonitor/componentsSummary` */
  async listComponentsSummary(params: SummaryParams, options: RequestOptions = {}): Promise<ComponentsCollection> {
    return this.request<ComponentsCollection>(
      "GET",
      fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.WorkloadMonitor/componentsSummary", {
        subscriptionId: params.subscriptionId,
      }),
      this.query(params, ["_select", "_filter", "_apply", "_orderby", "_expand", "_top", "_skiptoken"]),
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.WorkloadMonitor/monitorInstancesSummary` */
  async listMonitorInstancesSummary(
    params: SummaryParams,
    options: RequestOptions = {}
  ): Promise<MonitorInstancesCollection> {
    return this.request<MonitorInstancesCollection>(
      "GET",
      fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.WorkloadMonitor/monitorInstancesSummary", {
        subscriptionId: params.subscriptionId,
      }),
      this.query(params, ["_select", "_filter", "_apply", "_orderby", "_expand", "_top", "_skiptoken"]),
      options
    );
  }

  /** `GET .../providers/Microsoft.WorkloadMonitor/components` */
  async listComponentsByResource(
    params: ListByResourceParams,
    options: RequestOptions = {}
  ): Promise<ComponentsCollection> {
    return this.request<ComponentsCollection>(
      "GET",
      `${this.resourcePath(params)}/components`,
      this.query(params, ["_select", "_filter", "_apply", "_orderby", "_expand", "_top", "_skiptoken"]),
      options
    );
  }

  /** `GET .../providers/Microsoft.WorkloadMonitor/components/{componentId}` */
  async getComponent(params: GetComponentParams, options: RequestOptions = {}): Promise<Component> {
    return this.request<Component>(
      "GET",
      `${this.resourcePath(params)}/components/${encodePathParam(params.componentId)}`,
      this.query(params, ["_select", "_expand"]),
      options
    );
  }

  /** `GET .../providers/Microsoft.WorkloadMonitor/monitorInstances` */
  async listMonitorInstancesByResource(
    params: ListByResourceParams,
    options: RequestOptions = {}
  ): Promise<MonitorInstancesCollection> {
    return this.request<MonitorInstancesCollection>(
      "GET",
      `${this.resourcePath(params)}/monitorInstances`,
      this.query(params, ["_select", "_filter", "_apply", "_orderby", "_expand", "_top", "_skiptoken"]),
      options
    );
  }

  /** `GET .../providers/Microsoft.WorkloadMonitor/monitorInstances/{monitorInstanceId}` */
  async getMonitorInstance(
    params: GetMonitorInstanceParams,
    options: RequestOptions = {}
  ): Promise<MonitorInstance> {
    return this.request<MonitorInstance>(
      "GET",
      `${this.resourcePath(params)}/monitorInstances/${encodePathParam(params.monitorInstanceId)}`,
      this.query(params, ["_select", "_expand"]),
      options
    );
  }

  /** `GET .../providers/Microsoft.WorkloadMonitor/monitors` */
  async listMonitorsByResource(params: ListByResourceParams, options: RequestOptions = {}): Promise<MonitorsCollection> {
    return this.request<MonitorsCollection>(
      "GET",
      `${this.resourcePath(params)}/monitors`,
      this.query(params, ["_filter", "_skiptoken"]),
      options
    );
  }

  /** `GET .../providers/Microsoft.WorkloadMonitor/monitors/{monitorId}` */
  async getMonitor(params: GetMonitorParams, options: RequestOptions = {}): Promise<Monitor> {
    return this.request<Monitor>(
      "GET",
      `${this.resourcePath(params)}/monitors/${encodePathParam(params.monitorId)}`,
      this.query(params, []),
      options
    );
  }

  /** `PATCH .../providers/Microsoft.WorkloadMonitor/monitors/{monitorId}` */
  async updateMonitor(params: UpdateMonitorParams, options: RequestOptions = {}): Promise<Monitor> {
    return this.request<Monitor>(
      "PATCH",
      `${this.resourcePath(params)}/monitors/${encodePathParam(params.monitorId)}`,
      this.query(params, []),
      { ...options, body: params.body }
    );
  }

  /** `GET .../providers/Microsoft.WorkloadMonitor/notificationSettings` */
  async listNotificationSettings(
    params: ListByResourceParams,
    options: RequestOptions = {}
  ): Promise<NotificationSettingsCollection> {
    return this.request<NotificationSettingsCollection>(
      "GET",
      `${this.resourcePath(params)}/notificationSettings`,
      this.query(params, ["_skiptoken"]),
      options
    );
  }

  /** `GET .../providers/Microsoft.WorkloadMonitor/notificationSettings/{notificationSettingName}` */
  async getNotificationSetting(
    params: GetNotificationSettingParams,
    options: RequestOptions = {}
  ): Promise<NotificationSetting> {
    return this.request<NotificationSetting>(
      "GET",
      `${this.resourcePath(params)}/notificationSettings/${encodePathParam(params.notificationSettingName)}`,
      this.query(params, []),
      options
    );
  }

  /** `PUT .../providers/Microsoft.WorkloadMonitor/notificationSettings/{notificationSettingName}` */
  async putNotificationSetting(
    params: PutNotificationSettingParams,
    options: RequestOptions = {}
  ): Promise<NotificationSetting> {
    return this.request<NotificationSetting>(
      "PUT",
      `${this.resourcePath(params)}/notificationSettings/${encodePathParam(params.notificationSettingName)}`,
      this.query(params, []),
      { ...options, body: params.body }
    );
  }

  private resourcePath(params: ResourceScope): string {
    return fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{resourceNamespace}/{resourceType}/{resourceName}/providers/Microsoft.WorkloadMonitor",
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        resourceNamespace: params.resourceNamespace,
        resourceType: params.resourceType,
        resourceName: params.resourceName,
      }
    );
  }

  private query(params: QueryOptions, allowed: readonly string[]): Record<string, QueryValue> {
    const all: Record<string, QueryValue> = {
      "api-version": params.apiVersion ?? this.apiVersion,
      _select: params.select,
      _filter: params.filter,
      _apply: params.apply,
      _orderby: params.orderby,
      _expand: params.expand,
      _top: params.top,
      _skiptoken: params.skiptoken,
    };
    const out: Record<string, QueryValue> = { "api-version": all["api-version"] };
    for (const key of allowed) {
      const value = all[key];
      if (value !== undefined) {
        out[key] = value;
      }
    }
    return out;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions & { body?: unknown }
  ): Promise<T> {
    const url = this.buildUrl(path, query);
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
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
          body: options.body === undefined ? undefined : JSON.stringify(options.body),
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
