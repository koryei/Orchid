/**
 * Zero-dependency TypeScript SDK for the Azure Data Migration Service Resource
 * Provider (`apisguru-apis-azure.com-datamigration-2017-11-15-preview-swagger`).
 *
 * Pure Web Standards only: `fetch`, `URL`, `Headers`, `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUB = "/subscriptions/{subscriptionId}/providers/Microsoft.DataMigration";
const SVC =
  "/subscriptions/{subscriptionId}/resourceGroups/{groupName}/providers/Microsoft.DataMigration/services/{serviceName}";
const PROJ = `${SVC}/projects/{projectName}`;
const TASK = `${PROJ}/tasks/{taskName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.DataMigration/operations", operationId: "Operations_List" },
  { method: "POST", path: `${SUB}/locations/{location}/checkNameAvailability`, operationId: "Services_CheckNameAvailability" },
  { method: "GET", path: `${SUB}/locations/{location}/usages`, operationId: "Usages_List" },
  { method: "GET", path: `${SUB}/services`, operationId: "Services_List" },
  { method: "GET", path: `${SUB}/skus`, operationId: "ResourceSkus_ListSkus" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{groupName}/providers/Microsoft.DataMigration/services",
    operationId: "Services_ListByResourceGroup",
  },
  { method: "DELETE", path: SVC, operationId: "Services_Delete" },
  { method: "GET", path: SVC, operationId: "Services_Get" },
  { method: "PATCH", path: SVC, operationId: "Services_Update" },
  { method: "PUT", path: SVC, operationId: "Services_CreateOrUpdate" },
  { method: "POST", path: `${SVC}/checkNameAvailability`, operationId: "Services_CheckChildrenNameAvailability" },
  { method: "POST", path: `${SVC}/checkStatus`, operationId: "Services_CheckStatus" },
  { method: "GET", path: `${SVC}/projects`, operationId: "Projects_List" },
  { method: "DELETE", path: PROJ, operationId: "Projects_Delete" },
  { method: "GET", path: PROJ, operationId: "Projects_Get" },
  { method: "PATCH", path: PROJ, operationId: "Projects_Update" },
  { method: "PUT", path: PROJ, operationId: "Projects_CreateOrUpdate" },
  { method: "GET", path: `${PROJ}/tasks`, operationId: "Tasks_List" },
  { method: "DELETE", path: TASK, operationId: "Tasks_Delete" },
  { method: "GET", path: TASK, operationId: "Tasks_Get" },
  { method: "PATCH", path: TASK, operationId: "Tasks_Update" },
  { method: "PUT", path: TASK, operationId: "Tasks_CreateOrUpdate" },
  { method: "POST", path: `${TASK}/cancel`, operationId: "Tasks_Cancel" },
  { method: "GET", path: `${SVC}/skus`, operationId: "Services_ListSkus" },
  { method: "POST", path: `${SVC}/start`, operationId: "Services_Start" },
  { method: "POST", path: `${SVC}/stop`, operationId: "Services_Stop" },
];

/** Default `api-version` of the OpenAPI document. */
export const DEFAULT_API_VERSION = "2017-11-15-preview";

/** Default API root taken from the OpenAPI `servers` entry. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A free-form JSON object accepted as a request body. */
export type JsonObject = Record<string, unknown>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Azure AD bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** Default `api-version`, defaults to `2017-11-15-preview`. */
  apiVersion?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 100). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface CallOptions {
  signal?: AbortSignal;
}

/** Subscription-scoped path parameters. */
export interface SubscriptionParams {
  subscriptionId: string;
}

/** Service-scoped path parameters. */
export interface ServiceParams extends SubscriptionParams {
  groupName: string;
  serviceName: string;
}

/** Project-scoped path parameters. */
export interface ProjectParams extends ServiceParams {
  projectName: string;
}

/** Task-scoped path parameters. */
export interface TaskParams extends ProjectParams {
  taskName: string;
}

/** An action (operation) supported by the resource provider. */
export interface Operation {
  readonly name?: string;
  readonly display?: {
    readonly provider?: string;
    readonly resource?: string;
    readonly operation?: string;
    readonly description?: string;
  };
}

/** OData page of operations. */
export interface OperationListResult {
  readonly value?: readonly Operation[];
  readonly nextLink?: string;
}

/** Name availability verdict returned by the check-name endpoints. */
export interface NameAvailabilityResult {
  readonly nameAvailable?: boolean;
  readonly reason?: "AlreadyExists" | "Invalid";
  readonly message?: string;
}

/** Proposed resource name and type chain. */
export interface NameAvailabilityRequest extends JsonObject {
  name?: string;
  type?: string;
}

/** A quota / usage entry for a region. */
export interface Quota {
  readonly currentValue?: number;
  readonly limit?: number;
  readonly unit?: string;
  readonly id?: string;
  readonly name?: { readonly value?: string; readonly localizedValue?: string };
}

/** OData page of quotas. */
export interface QuotaListResult {
  readonly value?: readonly Quota[];
  readonly nextLink?: string;
}

/** An Azure SKU instance. */
export interface ServiceSku {
  name?: string;
  tier?: string;
  size?: string;
  family?: string;
  capacity?: number;
}

/** Properties of a Data Migration service instance. */
export interface ServiceProperties {
  provisioningState?: string;
  publicKey?: string;
  virtualSubnetId?: string;
}

/** A Data Migration Service resource. */
export interface ServiceResource extends JsonObject {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  tags?: Record<string, string>;
  etag?: string;
  kind?: string;
  sku?: ServiceSku;
  properties?: ServiceProperties;
}

/** OData page of services. */
export interface ServiceListResult {
  readonly value?: readonly ServiceResource[];
  readonly nextLink?: string;
}

/** A region-available SKU. */
export interface ResourceSku {
  readonly name?: string;
  readonly resourceType?: string;
  readonly family?: string;
  readonly kind?: string;
  readonly size?: string;
  readonly tier?: string;
  readonly locations?: readonly string[];
  readonly apiVersions?: readonly string[];
  readonly capabilities?: readonly { readonly name?: string; readonly value?: string }[];
}

/** Response of `ResourceSkus_ListSkus`. */
export interface ResourceSkuListResult {
  readonly value: readonly ResourceSku[];
  readonly nextLink?: string;
}

/** Health status of a service instance. */
export interface ServiceStatusResponse {
  readonly agentVersion?: string;
  readonly status?: string;
  readonly vmSize?: string;
  readonly supportedTaskTypes?: readonly string[];
}

/** A project database entry. */
export interface DatabaseInfo {
  sourceDatabaseName?: string;
}

/** Connection information of a server. */
export interface ConnectionInfo extends JsonObject {
  type?: string;
  userName?: string;
  password?: string;
}

/** Properties of a migration project. */
export interface ProjectProperties {
  sourcePlatform?: "SQL" | "Unknown";
  targetPlatform?: "SQLDB" | "Unknown";
  creationTime?: string;
  provisioningState?: string;
  databasesInfo?: readonly DatabaseInfo[];
  sourceConnectionInfo?: ConnectionInfo;
  targetConnectionInfo?: ConnectionInfo;
}

/** A migration project resource. */
export interface Project extends JsonObject {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  tags?: Record<string, string>;
  properties?: ProjectProperties;
}

/** OData page of projects. */
export interface ProjectListResult {
  readonly value?: readonly Project[];
  readonly nextLink?: string;
}

/** Properties of a DMS task. */
export interface TaskProperties extends JsonObject {
  taskType?: string;
  state?: string;
  errors?: readonly { code?: string; message?: string }[];
  input?: JsonObject;
  output?: readonly JsonObject[];
}

/** A DMS task resource. */
export interface Task extends JsonObject {
  id?: string;
  name?: string;
  type?: string;
  etag?: string;
  properties?: TaskProperties;
}

/** OData page of tasks. */
export interface TaskListResult {
  readonly value?: readonly Task[];
  readonly nextLink?: string;
}

/** A SKU that a service resource can be updated to. */
export interface AvailableServiceSku {
  readonly resourceType?: string;
  readonly sku?: ServiceSku;
  readonly capacity?: {
    readonly minimum?: number;
    readonly maximum?: number;
    readonly default?: number;
    readonly scaleType?: string;
  };
}

/** OData page of available service SKUs. */
export interface AvailableServiceSkuListResult {
  readonly value?: readonly AvailableServiceSku[];
  readonly nextLink?: string;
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

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure Data Migration Service Resource Provider.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.AZURE_TOKEN });
 * const services = await client.servicesList({ subscriptionId: "sub-id" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 100;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(template: string, params: Readonly<Record<string, string>> = {}, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const origin = new URL(base).origin;
    const url = new URL(`${base}${fillPath(template, params)}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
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

  /** `GET /providers/Microsoft.DataMigration/operations` */
  operationsList(options: CallOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>("GET", "/providers/Microsoft.DataMigration/operations", {}, options);
  }

  /** `POST .../locations/{location}/checkNameAvailability` */
  servicesCheckNameAvailability(
    params: SubscriptionParams & { location: string; body: NameAvailabilityRequest },
    options: CallOptions = {}
  ): Promise<NameAvailabilityResult> {
    return this.request<NameAvailabilityResult>(
      "POST",
      `${SUB}/locations/{location}/checkNameAvailability`,
      { path: { subscriptionId: params.subscriptionId, location: params.location }, body: params.body },
      options
    );
  }

  /** `GET .../locations/{location}/usages` */
  usagesList(
    params: SubscriptionParams & { location: string },
    options: CallOptions = {}
  ): Promise<QuotaListResult> {
    return this.request<QuotaListResult>(
      "GET",
      `${SUB}/locations/{location}/usages`,
      { path: { subscriptionId: params.subscriptionId, location: params.location } },
      options
    );
  }

  /** `GET .../Microsoft.DataMigration/services` */
  servicesList(params: SubscriptionParams, options: CallOptions = {}): Promise<ServiceListResult> {
    return this.request<ServiceListResult>("GET", `${SUB}/services`, { path: { ...params } }, options);
  }

  /** `GET .../Microsoft.DataMigration/skus` */
  resourceSkusListSkus(params: SubscriptionParams, options: CallOptions = {}): Promise<ResourceSkuListResult> {
    return this.request<ResourceSkuListResult>("GET", `${SUB}/skus`, { path: { ...params } }, options);
  }

  /** `GET .../resourceGroups/{groupName}/.../services` */
  servicesListByResourceGroup(
    params: SubscriptionParams & { groupName: string },
    options: CallOptions = {}
  ): Promise<ServiceListResult> {
    return this.request<ServiceListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{groupName}/providers/Microsoft.DataMigration/services",
      { path: { ...params } },
      options
    );
  }

  /** `DELETE .../services/{serviceName}` */
  servicesDelete(
    params: ServiceParams & { deleteRunningTasks?: boolean },
    options: CallOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      SVC,
      {
        path: pathOf(params),
        query: { deleteRunningTasks: params.deleteRunningTasks },
      },
      options
    );
  }

  /** `GET .../services/{serviceName}` */
  servicesGet(params: ServiceParams, options: CallOptions = {}): Promise<ServiceResource> {
    return this.request<ServiceResource>("GET", SVC, { path: pathOf(params) }, options);
  }

  /** `PATCH .../services/{serviceName}` */
  servicesUpdate(
    params: ServiceParams & { body: ServiceResource },
    options: CallOptions = {}
  ): Promise<ServiceResource> {
    return this.request<ServiceResource>("PATCH", SVC, { path: pathOf(params), body: params.body }, options);
  }

  /** `PUT .../services/{serviceName}` */
  servicesCreateOrUpdate(
    params: ServiceParams & { body: ServiceResource },
    options: CallOptions = {}
  ): Promise<ServiceResource> {
    return this.request<ServiceResource>("PUT", SVC, { path: pathOf(params), body: params.body }, options);
  }

  /** `POST .../services/{serviceName}/checkNameAvailability` */
  servicesCheckChildrenNameAvailability(
    params: ServiceParams & { body: NameAvailabilityRequest },
    options: CallOptions = {}
  ): Promise<NameAvailabilityResult> {
    return this.request<NameAvailabilityResult>(
      "POST",
      `${SVC}/checkNameAvailability`,
      { path: pathOf(params), body: params.body },
      options
    );
  }

  /** `POST .../services/{serviceName}/checkStatus` */
  servicesCheckStatus(params: ServiceParams, options: CallOptions = {}): Promise<ServiceStatusResponse> {
    return this.request<ServiceStatusResponse>("POST", `${SVC}/checkStatus`, { path: pathOf(params) }, options);
  }

  /** `GET .../services/{serviceName}/projects` */
  projectsList(params: ServiceParams, options: CallOptions = {}): Promise<ProjectListResult> {
    return this.request<ProjectListResult>("GET", `${SVC}/projects`, { path: pathOf(params) }, options);
  }

  /** `DELETE .../projects/{projectName}` */
  projectsDelete(
    params: ProjectParams & { deleteRunningTasks?: boolean },
    options: CallOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      PROJ,
      { path: pathOf(params), query: { deleteRunningTasks: params.deleteRunningTasks } },
      options
    );
  }

  /** `GET .../projects/{projectName}` */
  projectsGet(params: ProjectParams, options: CallOptions = {}): Promise<Project> {
    return this.request<Project>("GET", PROJ, { path: pathOf(params) }, options);
  }

  /** `PATCH .../projects/{projectName}` */
  projectsUpdate(params: ProjectParams & { body: Project }, options: CallOptions = {}): Promise<Project> {
    return this.request<Project>("PATCH", PROJ, { path: pathOf(params), body: params.body }, options);
  }

  /** `PUT .../projects/{projectName}` */
  projectsCreateOrUpdate(params: ProjectParams & { body: Project }, options: CallOptions = {}): Promise<Project> {
    return this.request<Project>("PUT", PROJ, { path: pathOf(params), body: params.body }, options);
  }

  /** `GET .../projects/{projectName}/tasks` */
  tasksList(params: ProjectParams & { taskType?: string }, options: CallOptions = {}): Promise<TaskListResult> {
    return this.request<TaskListResult>(
      "GET",
      `${PROJ}/tasks`,
      { path: pathOf(params), query: { taskType: params.taskType } },
      options
    );
  }

  /** `DELETE .../tasks/{taskName}` */
  tasksDelete(params: TaskParams & { deleteRunningTasks?: boolean }, options: CallOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      TASK,
      { path: pathOf(params), query: { deleteRunningTasks: params.deleteRunningTasks } },
      options
    );
  }

  /** `GET .../tasks/{taskName}` */
  tasksGet(params: TaskParams & { expand?: string }, options: CallOptions = {}): Promise<Task> {
    return this.request<Task>(
      "GET",
      TASK,
      { path: pathOf(params), query: { $expand: params.expand } },
      options
    );
  }

  /** `PATCH .../tasks/{taskName}` */
  tasksUpdate(params: TaskParams & { body: Task }, options: CallOptions = {}): Promise<Task> {
    return this.request<Task>("PATCH", TASK, { path: pathOf(params), body: params.body }, options);
  }

  /** `PUT .../tasks/{taskName}` */
  tasksCreateOrUpdate(params: TaskParams & { body: Task }, options: CallOptions = {}): Promise<Task> {
    return this.request<Task>("PUT", TASK, { path: pathOf(params), body: params.body }, options);
  }

  /** `POST .../tasks/{taskName}/cancel` */
  tasksCancel(params: TaskParams, options: CallOptions = {}): Promise<Task> {
    return this.request<Task>("POST", `${TASK}/cancel`, { path: pathOf(params) }, options);
  }

  /** `GET .../services/{serviceName}/skus` */
  servicesListSkus(params: ServiceParams, options: CallOptions = {}): Promise<AvailableServiceSkuListResult> {
    return this.request<AvailableServiceSkuListResult>("GET", `${SVC}/skus`, { path: pathOf(params) }, options);
  }

  /** `POST .../services/{serviceName}/start` */
  servicesStart(params: ServiceParams, options: CallOptions = {}): Promise<void> {
    return this.request<void>("POST", `${SVC}/start`, { path: pathOf(params) }, options);
  }

  /** `POST .../services/{serviceName}/stop` */
  servicesStop(params: ServiceParams, options: CallOptions = {}): Promise<void> {
    return this.request<void>("POST", `${SVC}/stop`, { path: pathOf(params) }, options);
  }

  private async request<T>(
    method: string,
    template: string,
    call: { path?: Readonly<Record<string, string>>; query?: Record<string, QueryValue>; body?: unknown },
    options: CallOptions
  ): Promise<T> {
    const url = this.buildUrl(template, call.path ?? {}, { "api-version": this.apiVersion, ...(call.query ?? {}) });
    const payload = call.body === undefined ? undefined : JSON.stringify(call.body);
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
        if (this.token !== undefined && !headers.has("Authorization")) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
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
          await sleep(retryDelay(response, this.baseDelayMs, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${template}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${template}`);
  }
}

function pathOf(params: SubscriptionParams): Record<string, string> {
  const out: Record<string, string> = { subscriptionId: params.subscriptionId };
  if ("groupName" in params) {
    out["groupName"] = String((params as { groupName: unknown }).groupName);
  }
  if ("serviceName" in params) {
    out["serviceName"] = String((params as { serviceName: unknown }).serviceName);
  }
  if ("projectName" in params) {
    out["projectName"] = String((params as { projectName: unknown }).projectName);
  }
  if ("taskName" in params) {
    out["taskName"] = String((params as { taskName: unknown }).taskName);
  }
  return out;
}

function retryDelay(response: Response, baseDelayMs: number, attempt: number): number {
  const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    return Math.min(retryAfter * 1000, 5_000);
  }
  return baseDelayMs * (attempt + 1);
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
