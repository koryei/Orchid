/**
 * Zero-dependency TypeScript SDK for the Azure Data Migration Service Resource Provider
 * (`apisguru-apis-azure.com-datamigration-2018-03-15-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const P_OPERATIONS = "/providers/Microsoft.DataMigration/operations";
const P_SUBSCRIPTION = "/subscriptions/{subscriptionId}";
const P_LOCATION_CHECK = `${P_SUBSCRIPTION}/providers/Microsoft.DataMigration/locations/{location}/checkNameAvailability`;
const P_LOCATION_USAGES = `${P_SUBSCRIPTION}/providers/Microsoft.DataMigration/locations/{location}/usages`;
const P_SUB_SERVICES = `${P_SUBSCRIPTION}/providers/Microsoft.DataMigration/services`;
const P_SUB_SKUS = `${P_SUBSCRIPTION}/providers/Microsoft.DataMigration/skus`;
const P_SERVICES = `${P_SUBSCRIPTION}/resourceGroups/{groupName}/providers/Microsoft.DataMigration/services`;
const P_SERVICE = `${P_SERVICES}/{serviceName}`;
const P_SERVICE_CHECK_NAME = `${P_SERVICE}/checkNameAvailability`;
const P_SERVICE_STATUS = `${P_SERVICE}/checkStatus`;
const P_SERVICE_SKUS = `${P_SERVICE}/skus`;
const P_SERVICE_START = `${P_SERVICE}/start`;
const P_SERVICE_STOP = `${P_SERVICE}/stop`;
const P_PROJECTS = `${P_SERVICE}/projects`;
const P_PROJECT = `${P_PROJECTS}/{projectName}`;
const P_TASKS = `${P_PROJECT}/tasks`;
const P_TASK = `${P_TASKS}/{taskName}`;
const P_TASK_CANCEL = `${P_TASK}/cancel`;

/** 100% of the operations defined in the Data Migration OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: P_OPERATIONS, operationId: "Operations_List" },
  { method: "POST", path: P_LOCATION_CHECK, operationId: "Services_CheckNameAvailability" },
  { method: "GET", path: P_LOCATION_USAGES, operationId: "Usages_List" },
  { method: "GET", path: P_SUB_SERVICES, operationId: "Services_List" },
  { method: "GET", path: P_SUB_SKUS, operationId: "ResourceSkus_ListSkus" },
  { method: "GET", path: P_SERVICES, operationId: "Services_ListByResourceGroup" },
  { method: "DELETE", path: P_SERVICE, operationId: "Services_Delete" },
  { method: "GET", path: P_SERVICE, operationId: "Services_Get" },
  { method: "PATCH", path: P_SERVICE, operationId: "Services_Update" },
  { method: "PUT", path: P_SERVICE, operationId: "Services_CreateOrUpdate" },
  { method: "POST", path: P_SERVICE_CHECK_NAME, operationId: "Services_CheckChildrenNameAvailability" },
  { method: "POST", path: P_SERVICE_STATUS, operationId: "Services_CheckStatus" },
  { method: "GET", path: P_SERVICE_SKUS, operationId: "Services_ListSkus" },
  { method: "POST", path: P_SERVICE_START, operationId: "Services_Start" },
  { method: "POST", path: P_SERVICE_STOP, operationId: "Services_Stop" },
  { method: "GET", path: P_PROJECTS, operationId: "Projects_List" },
  { method: "DELETE", path: P_PROJECT, operationId: "Projects_Delete" },
  { method: "GET", path: P_PROJECT, operationId: "Projects_Get" },
  { method: "PATCH", path: P_PROJECT, operationId: "Projects_Update" },
  { method: "PUT", path: P_PROJECT, operationId: "Projects_CreateOrUpdate" },
  { method: "GET", path: P_TASKS, operationId: "Tasks_List" },
  { method: "DELETE", path: P_TASK, operationId: "Tasks_Delete" },
  { method: "GET", path: P_TASK, operationId: "Tasks_Get" },
  { method: "PATCH", path: P_TASK, operationId: "Tasks_Update" },
  { method: "PUT", path: P_TASK, operationId: "Tasks_CreateOrUpdate" },
  { method: "POST", path: P_TASK_CANCEL, operationId: "Tasks_Cancel" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Free-form JSON object returned by the service. */
export type JsonObject = Record<string, unknown>;

/** OData error detail returned by the resource provider. */
export interface ODataError {
  readonly code?: string;
  readonly message?: string;
  readonly details?: readonly ODataError[];
}

/** Error envelope returned by the resource provider. */
export interface ApiErrorResponse {
  readonly error?: ODataError;
}

/** ARM resource envelope. */
export interface ArmResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** ARM tracked top level resource. */
export interface TrackedResource extends ArmResource {
  readonly location?: string;
  readonly tags?: Readonly<Record<string, string>>;
}

/** An Azure SKU instance. */
export interface ServiceSku {
  readonly capacity?: number;
  readonly family?: string;
  readonly name?: string;
  readonly size?: string;
  readonly tier?: string;
}

/** Properties of a Data Migration service instance. */
export interface DataMigrationServiceProperties {
  readonly provisioningState?: string;
  readonly publicKey?: string;
  readonly virtualSubnetId?: string;
}

/** A Data Migration Service resource. */
export interface DataMigrationService extends TrackedResource {
  readonly etag?: string;
  readonly kind?: string;
  readonly properties?: DataMigrationServiceProperties;
  readonly sku?: ServiceSku;
}

/** A project resource. */
export interface Project extends TrackedResource {
  readonly properties?: JsonObject;
}

/** A task resource. */
export interface Task extends TrackedResource {
  readonly etag?: string;
  readonly properties?: JsonObject;
}

/** OData page of action (operation) objects. */
export interface ODataPage<T> {
  readonly nextLink?: string;
  readonly value?: readonly T[];
}

/** Description of an action supported by the Data Migration Service. */
export interface ServiceOperation {
  readonly name?: string;
  readonly display?: JsonObject;
}

/** Describes a quota for or usage details about a resource. */
export interface Quota {
  readonly currentValue?: number;
  readonly id?: string;
  readonly limit?: number;
  readonly name?: { readonly localizedValue?: string; readonly value?: string };
  readonly unit?: string;
}

/** Indicates whether a proposed resource name is available. */
export interface NameAvailabilityResponse {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: string;
}

/** A resource type and proposed name. */
export interface NameAvailabilityRequest {
  readonly name?: string;
  readonly type?: string;
}

/** Service health status. */
export interface ServiceStatusResponse {
  readonly agentVersion?: string;
  readonly status?: string;
  readonly supportedTaskTypes?: readonly string[];
  readonly vmSize?: string;
}

/** Describes the available service SKU. */
export interface AvailableServiceSku {
  readonly capacity?: {
    readonly default?: number;
    readonly maximum?: number;
    readonly minimum?: number;
    readonly scaleType?: string;
  };
  readonly resourceType?: string;
  readonly sku?: ServiceSku;
}

/** Describes an available DMS SKU. */
export interface ResourceSku extends JsonObject {
  readonly name?: string;
  readonly resourceType?: string;
  readonly tier?: string;
}

/** Result of a long-running operation call. */
export interface OperationResult {
  readonly status: number;
  readonly location?: string;
  readonly retryAfter?: string;
}

/** Constructor options for {@link DataMigrationClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-03-15-preview`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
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

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Options accepted by delete operations. */
export interface DeleteOptions extends RequestOptions {
  /** Delete the resource even if it contains running tasks. */
  readonly deleteRunningTasks?: boolean;
}

/** Options accepted by `tasks.list`. */
export interface ListTasksOptions extends RequestOptions {
  /** Filter tasks by task type. */
  readonly taskType?: string;
}

/** Options accepted by `tasks.get`. */
export interface GetTaskOptions extends RequestOptions {
  /** Expand the response. */
  readonly expand?: string;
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
const DEFAULT_API_VERSION = "2018-03-15-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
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

function encodeSegment(key: string, value: string): string {
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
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

function operationResult(result: RawResult): OperationResult {
  const location = result.headers.get("Location");
  const retryAfter = result.headers.get("Retry-After");
  return {
    status: result.status,
    ...(location === null ? {} : { location }),
    ...(retryAfter === null ? {} : { retryAfter }),
  };
}

/**
 * Typed client for the Azure Data Migration Service resource provider.
 *
 * @example
 * const client = new DataMigrationClient({ token: process.env.AZURE_TOKEN });
 * const services = await client.listServices("<subscription-id>");
 */
export class DataMigrationClient {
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

  /** `GET /providers/Microsoft.DataMigration/operations` - list provider actions. */
  async listOperations(options: RequestOptions = {}): Promise<ODataPage<ServiceOperation>> {
    return this.send("GET", P_OPERATIONS, { signal: options.signal });
  }

  /** `POST .../locations/{location}/checkNameAvailability` - check a top-level name. */
  async checkNameAvailability(
    subscriptionId: string,
    location: string,
    body: NameAvailabilityRequest,
    options: RequestOptions = {}
  ): Promise<NameAvailabilityResponse> {
    const path = fillPath(P_LOCATION_CHECK, { subscriptionId, location });
    return this.send("POST", path, { body, signal: options.signal });
  }

  /** `GET .../locations/{location}/usages` - region quotas and usage. */
  async listUsages(
    subscriptionId: string,
    location: string,
    options: RequestOptions = {}
  ): Promise<ODataPage<Quota>> {
    const path = fillPath(P_LOCATION_USAGES, { subscriptionId, location });
    return this.send("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.DataMigration/services`. */
  async listServices(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<ODataPage<DataMigrationService>> {
    const path = fillPath(P_SUB_SERVICES, { subscriptionId });
    return this.send("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.DataMigration/skus`. */
  async listSkus(subscriptionId: string, options: RequestOptions = {}): Promise<ODataPage<ResourceSku>> {
    const path = fillPath(P_SUB_SKUS, { subscriptionId });
    return this.send("GET", path, { signal: options.signal });
  }

  /** `GET .../resourceGroups/{groupName}/providers/Microsoft.DataMigration/services`. */
  async listServicesByResourceGroup(
    subscriptionId: string,
    groupName: string,
    options: RequestOptions = {}
  ): Promise<ODataPage<DataMigrationService>> {
    const path = fillPath(P_SERVICES, { subscriptionId, groupName });
    return this.send("GET", path, { signal: options.signal });
  }

  /** `DELETE .../services/{serviceName}` - delete a service instance. */
  async deleteService(
    subscriptionId: string,
    groupName: string,
    serviceName: string,
    options: DeleteOptions = {}
  ): Promise<OperationResult> {
    const path = fillPath(P_SERVICE, { subscriptionId, groupName, serviceName });
    const result = await this.sendRaw("DELETE", path, {
      query: { deleteRunningTasks: options.deleteRunningTasks },
      signal: options.signal,
    });
    return operationResult(result);
  }

  /** `GET .../services/{serviceName}` - retrieve a service instance. */
  async getService(
    subscriptionId: string,
    groupName: string,
    serviceName: string,
    options: RequestOptions = {}
  ): Promise<DataMigrationService> {
    const path = fillPath(P_SERVICE, { subscriptionId, groupName, serviceName });
    return this.send("GET", path, { signal: options.signal });
  }

  /** `PATCH .../services/{serviceName}` - update a service instance. */
  async updateService(
    subscriptionId: string,
    groupName: string,
    serviceName: string,
    body: DataMigrationService,
    options: RequestOptions = {}
  ): Promise<DataMigrationService> {
    const path = fillPath(P_SERVICE, { subscriptionId, groupName, serviceName });
    return this.send("PATCH", path, { body, signal: options.signal });
  }

  /** `PUT .../services/{serviceName}` - create or update a service instance. */
  async createOrUpdateService(
    subscriptionId: string,
    groupName: string,
    serviceName: string,
    body: DataMigrationService,
    options: RequestOptions = {}
  ): Promise<DataMigrationService> {
    const path = fillPath(P_SERVICE, { subscriptionId, groupName, serviceName });
    return this.send("PUT", path, { body, signal: options.signal });
  }

  /** `POST .../services/{serviceName}/checkNameAvailability` - check a nested name. */
  async checkChildrenNameAvailability(
    subscriptionId: string,
    groupName: string,
    serviceName: string,
    body: NameAvailabilityRequest,
    options: RequestOptions = {}
  ): Promise<NameAvailabilityResponse> {
    const path = fillPath(P_SERVICE_CHECK_NAME, { subscriptionId, groupName, serviceName });
    return this.send("POST", path, { body, signal: options.signal });
  }

  /** `POST .../services/{serviceName}/checkStatus` - service health check. */
  async checkStatus(
    subscriptionId: string,
    groupName: string,
    serviceName: string,
    options: RequestOptions = {}
  ): Promise<ServiceStatusResponse> {
    const path = fillPath(P_SERVICE_STATUS, { subscriptionId, groupName, serviceName });
    return this.send("POST", path, { signal: options.signal });
  }

  /** `GET .../services/{serviceName}/skus` - compatible SKUs for the service. */
  async listServiceSkus(
    subscriptionId: string,
    groupName: string,
    serviceName: string,
    options: RequestOptions = {}
  ): Promise<ODataPage<AvailableServiceSku>> {
    const path = fillPath(P_SERVICE_SKUS, { subscriptionId, groupName, serviceName });
    return this.send("GET", path, { signal: options.signal });
  }

  /** `POST .../services/{serviceName}/start` - start the service. */
  async startService(
    subscriptionId: string,
    groupName: string,
    serviceName: string,
    options: RequestOptions = {}
  ): Promise<OperationResult> {
    const path = fillPath(P_SERVICE_START, { subscriptionId, groupName, serviceName });
    return operationResult(await this.sendRaw("POST", path, { signal: options.signal }));
  }

  /** `POST .../services/{serviceName}/stop` - stop the service. */
  async stopService(
    subscriptionId: string,
    groupName: string,
    serviceName: string,
    options: RequestOptions = {}
  ): Promise<OperationResult> {
    const path = fillPath(P_SERVICE_STOP, { subscriptionId, groupName, serviceName });
    return operationResult(await this.sendRaw("POST", path, { signal: options.signal }));
  }

  /** `GET .../services/{serviceName}/projects` - projects of a service. */
  async listProjects(
    subscriptionId: string,
    groupName: string,
    serviceName: string,
    options: RequestOptions = {}
  ): Promise<ODataPage<Project>> {
    const path = fillPath(P_PROJECTS, { subscriptionId, groupName, serviceName });
    return this.send("GET", path, { signal: options.signal });
  }

  /** `DELETE .../projects/{projectName}` - delete a project. */
  async deleteProject(
    subscriptionId: string,
    groupName: string,
    serviceName: string,
    projectName: string,
    options: DeleteOptions = {}
  ): Promise<OperationResult> {
    const path = fillPath(P_PROJECT, { subscriptionId, groupName, serviceName, projectName });
    const result = await this.sendRaw("DELETE", path, {
      query: { deleteRunningTasks: options.deleteRunningTasks },
      signal: options.signal,
    });
    return operationResult(result);
  }

  /** `GET .../projects/{projectName}` - retrieve a project. */
  async getProject(
    subscriptionId: string,
    groupName: string,
    serviceName: string,
    projectName: string,
    options: RequestOptions = {}
  ): Promise<Project> {
    const path = fillPath(P_PROJECT, { subscriptionId, groupName, serviceName, projectName });
    return this.send("GET", path, { signal: options.signal });
  }

  /** `PATCH .../projects/{projectName}` - update a project. */
  async updateProject(
    subscriptionId: string,
    groupName: string,
    serviceName: string,
    projectName: string,
    body: Project,
    options: RequestOptions = {}
  ): Promise<Project> {
    const path = fillPath(P_PROJECT, { subscriptionId, groupName, serviceName, projectName });
    return this.send("PATCH", path, { body, signal: options.signal });
  }

  /** `PUT .../projects/{projectName}` - create or update a project. */
  async createOrUpdateProject(
    subscriptionId: string,
    groupName: string,
    serviceName: string,
    projectName: string,
    body: Project,
    options: RequestOptions = {}
  ): Promise<Project> {
    const path = fillPath(P_PROJECT, { subscriptionId, groupName, serviceName, projectName });
    return this.send("PUT", path, { body, signal: options.signal });
  }

  /** `GET .../projects/{projectName}/tasks` - tasks of a project. */
  async listTasks(
    subscriptionId: string,
    groupName: string,
    serviceName: string,
    projectName: string,
    options: ListTasksOptions = {}
  ): Promise<ODataPage<Task>> {
    const path = fillPath(P_TASKS, { subscriptionId, groupName, serviceName, projectName });
    return this.send("GET", path, { query: { taskType: options.taskType }, signal: options.signal });
  }

  /** `DELETE .../tasks/{taskName}` - delete a task. */
  async deleteTask(
    subscriptionId: string,
    groupName: string,
    serviceName: string,
    projectName: string,
    taskName: string,
    options: DeleteOptions = {}
  ): Promise<OperationResult> {
    const path = fillPath(P_TASK, { subscriptionId, groupName, serviceName, projectName, taskName });
    const result = await this.sendRaw("DELETE", path, {
      query: { deleteRunningTasks: options.deleteRunningTasks },
      signal: options.signal,
    });
    return operationResult(result);
  }

  /** `GET .../tasks/{taskName}` - retrieve a task. */
  async getTask(
    subscriptionId: string,
    groupName: string,
    serviceName: string,
    projectName: string,
    taskName: string,
    options: GetTaskOptions = {}
  ): Promise<Task> {
    const path = fillPath(P_TASK, { subscriptionId, groupName, serviceName, projectName, taskName });
    return this.send("GET", path, { query: { "$expand": options.expand }, signal: options.signal });
  }

  /** `PATCH .../tasks/{taskName}` - update a task. */
  async updateTask(
    subscriptionId: string,
    groupName: string,
    serviceName: string,
    projectName: string,
    taskName: string,
    body: Task,
    options: RequestOptions = {}
  ): Promise<Task> {
    const path = fillPath(P_TASK, { subscriptionId, groupName, serviceName, projectName, taskName });
    return this.send("PATCH", path, { body, signal: options.signal });
  }

  /** `PUT .../tasks/{taskName}` - create or update a task. */
  async createOrUpdateTask(
    subscriptionId: string,
    groupName: string,
    serviceName: string,
    projectName: string,
    taskName: string,
    body: Task,
    options: RequestOptions = {}
  ): Promise<Task> {
    const path = fillPath(P_TASK, { subscriptionId, groupName, serviceName, projectName, taskName });
    return this.send("PUT", path, { body, signal: options.signal });
  }

  /** `POST .../tasks/{taskName}/cancel` - cancel a queued or running task. */
  async cancelTask(
    subscriptionId: string,
    groupName: string,
    serviceName: string,
    projectName: string,
    taskName: string,
    options: RequestOptions = {}
  ): Promise<Task> {
    const path = fillPath(P_TASK_CANCEL, { subscriptionId, groupName, serviceName, projectName, taskName });
    return this.send("POST", path, { signal: options.signal });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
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
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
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

/** Convenience factory mirroring `new DataMigrationClient(options)`. */
export function createClient(options: ClientOptions = {}): DataMigrationClient {
  return new DataMigrationClient(options);
}
