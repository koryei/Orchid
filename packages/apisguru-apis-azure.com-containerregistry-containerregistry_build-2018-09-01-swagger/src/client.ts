/**
 * Zero-dependency TypeScript SDK for the Azure Container Registry build
 * data-plane API (`apisguru-apis-azure.com-containerregistry-containerregistry_build-2018-09-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const REGISTRY =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}";

/** Path templates of every operation, keyed by short name. */
const PATHS = {
  buildSourceUploadUrl: `${REGISTRY}/listBuildSourceUploadUrl`,
  runs: `${REGISTRY}/runs`,
  run: `${REGISTRY}/runs/{runId}`,
  runCancel: `${REGISTRY}/runs/{runId}/cancel`,
  runLogSasUrl: `${REGISTRY}/runs/{runId}/listLogSasUrl`,
  scheduleRun: `${REGISTRY}/scheduleRun`,
  tasks: `${REGISTRY}/tasks`,
  task: `${REGISTRY}/tasks/{taskName}`,
  taskDetails: `${REGISTRY}/tasks/{taskName}/listDetails`,
} as const;

/** 100% of the operations defined in the ContainerRegistry build OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: PATHS.buildSourceUploadUrl, operationId: "Registries_GetBuildSourceUploadUrl" },
  { method: "GET", path: PATHS.runs, operationId: "Runs_List" },
  { method: "GET", path: PATHS.run, operationId: "Runs_Get" },
  { method: "PATCH", path: PATHS.run, operationId: "Runs_Update" },
  { method: "POST", path: PATHS.runCancel, operationId: "Runs_Cancel" },
  { method: "POST", path: PATHS.runLogSasUrl, operationId: "Runs_GetLogSasUrl" },
  { method: "POST", path: PATHS.scheduleRun, operationId: "Registries_ScheduleRun" },
  { method: "GET", path: PATHS.tasks, operationId: "Tasks_List" },
  { method: "DELETE", path: PATHS.task, operationId: "Tasks_Delete" },
  { method: "GET", path: PATHS.task, operationId: "Tasks_Get" },
  { method: "PATCH", path: PATHS.task, operationId: "Tasks_Update" },
  { method: "PUT", path: PATHS.task, operationId: "Tasks_Create" },
  { method: "POST", path: PATHS.taskDetails, operationId: "Tasks_GetDetails" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Shared ARM resource envelope. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Record<string, string>;
}

/** The properties that determine the run agent configuration. */
export interface AgentProperties {
  readonly cpu?: number;
}

/** The properties of a run argument. */
export interface Argument {
  readonly name: string;
  readonly value: string;
  readonly isSecret?: boolean;
}

/** The platform properties against which the run has to happen. */
export interface PlatformProperties {
  readonly os: string;
  readonly architecture?: string;
  readonly variant?: string;
}

/** Properties for a registry image. */
export interface ImageDescriptor {
  readonly registry?: string;
  readonly repository?: string;
  readonly tag?: string;
  readonly digest?: string;
}

/** The image update trigger that caused a build. */
export interface ImageUpdateTrigger {
  readonly id?: string;
  readonly timestamp?: string;
  readonly images?: readonly ImageDescriptor[];
}

/** The source trigger that caused a run. */
export interface SourceTriggerDescriptor {
  readonly id?: string;
  readonly eventType?: string;
  readonly commitId?: string;
  readonly pullRequestId?: string;
  readonly repositoryUrl?: string;
  readonly branchName?: string;
  readonly providerType?: string;
}

/** The properties for a run. */
export interface RunProperties {
  readonly runId?: string;
  readonly status?: string;
  readonly runType?: string;
  readonly task?: string;
  readonly createTime?: string;
  readonly startTime?: string;
  readonly finishTime?: string;
  readonly lastUpdatedTime?: string;
  readonly provisioningState?: string;
  readonly isArchiveEnabled?: boolean;
  readonly platform?: PlatformProperties;
  readonly agentConfiguration?: AgentProperties;
  readonly outputImages?: readonly ImageDescriptor[];
  readonly imageUpdateTrigger?: ImageUpdateTrigger;
  readonly sourceTrigger?: SourceTriggerDescriptor;
  readonly customRegistries?: readonly string[];
  readonly sourceRegistryAuth?: string;
  readonly runErrorMessage?: string;
}

/** Run resource properties. */
export interface Run extends Resource {
  readonly properties?: RunProperties;
}

/** Collection of runs. */
export interface RunListResult {
  readonly value?: readonly Run[];
  readonly nextLink?: string;
}

/** The result of a get-log-link operation. */
export interface RunGetLogResult {
  readonly logLink?: string;
}

/** The set of run properties that can be updated. */
export interface RunUpdateParameters {
  readonly isArchiveEnabled?: boolean;
}

/** Base request parameters for scheduling a run. */
export interface RunRequest {
  readonly type?: string;
  readonly isArchiveEnabled?: boolean;
  readonly [key: string]: unknown;
}

/** Base properties for any task step. */
export interface TaskStepProperties {
  readonly type?: string;
  readonly contextPath?: string;
  readonly contextAccessToken?: string;
  readonly baseImageDependencies?: readonly BaseImageDependency[];
}

/** Properties that describe a base image dependency. */
export interface BaseImageDependency {
  readonly type?: string;
  readonly registry?: string;
  readonly repository?: string;
  readonly tag?: string;
  readonly digest?: string;
}

/** The properties of a task. */
export interface TaskProperties {
  readonly status?: string;
  readonly provisioningState?: string;
  readonly creationDate?: string;
  readonly platform?: PlatformProperties;
  readonly agentConfiguration?: AgentProperties;
  readonly timeout?: number;
  readonly step?: TaskStepProperties;
  readonly trigger?: Record<string, unknown>;
  readonly credentials?: Record<string, unknown>;
}

/** The task that has the ARM resource and task properties. */
export interface Task extends Resource {
  readonly properties?: TaskProperties;
}

/** The collection of tasks. */
export interface TaskListResult {
  readonly value?: readonly Task[];
  readonly nextLink?: string;
}

/** The parameters for updating a task. */
export interface TaskUpdateParameters {
  readonly tags?: Record<string, string>;
  readonly properties?: Record<string, unknown>;
}

/** The properties of a response to a source upload request. */
export interface SourceUploadDefinition {
  readonly relativePath?: string;
  readonly uploadUrl?: string;
}

/** Azure resource coordinates shared by every operation. */
export interface RegistryScope {
  readonly subscriptionId?: string;
  readonly resourceGroupName?: string;
  readonly registryName?: string;
}

/** Query parameters accepted by `Runs_List`. */
export interface ListRunsOptions {
  readonly $filter?: string;
  readonly $top?: number;
}

/** Constructor options for {@link ContainerRegistryBuildClient}. */
export interface ClientOptions extends RegistryScope {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-09-01`. */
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
const DEFAULT_API_VERSION = "2018-09-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly jsonBody?: unknown;
  readonly signal?: AbortSignal;
}

/** Fully resolved registry coordinates. */
interface ResolvedScope {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly registryName: string;
}

function rejectUnsafe(value: string, what: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in ${what}`);
  }
  if (value.split(/[/\\]/).includes("..")) {
    throw new Error(`Path traversal segment rejected in ${what}`);
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function fillPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => {
    const value = values[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(rejectUnsafe(value, `path parameter ${key}`));
  });
}

/**
 * Typed client for the Azure Container Registry build API.
 *
 * @example
 * const client = new ContainerRegistryBuildClient({ subscriptionId, token });
 * const runs = await client.listRuns({ resourceGroupName: "rg", registryName: "myRegistry" });
 */
export class ContainerRegistryBuildClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly defaults: RegistryScope;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.defaults = {
      subscriptionId: options.subscriptionId,
      resourceGroupName: options.resourceGroupName,
      registryName: options.registryName,
    };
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
    const relative = rejectUnsafe(path.startsWith("/") ? path : `/${path}`, "path");
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, rejectUnsafe(String(value), "query"));
      }
    }
    return url;
  }

  /** Resolve registry coordinates, falling back to client defaults. */
  private scope(scope: RegistryScope): ResolvedScope {
    const subscriptionId = scope.subscriptionId ?? this.defaults.subscriptionId;
    const resourceGroupName = scope.resourceGroupName ?? this.defaults.resourceGroupName;
    const registryName = scope.registryName ?? this.defaults.registryName;
    if (!subscriptionId) {
      throw new Error("subscriptionId is required");
    }
    if (!resourceGroupName) {
      throw new Error("resourceGroupName is required");
    }
    if (!registryName) {
      throw new Error("registryName is required");
    }
    return { subscriptionId, resourceGroupName, registryName };
  }

  /** `POST {registry}/listBuildSourceUploadUrl` - upload location for build sources. */
  async getBuildSourceUploadUrl(
    params: RegistryScope = {},
    options: RequestOptions = {}
  ): Promise<SourceUploadDefinition> {
    return this.send<SourceUploadDefinition>("POST", PATHS.buildSourceUploadUrl, this.scope(params), {
      signal: options.signal,
    });
  }

  /** `GET {registry}/runs` - all the runs for a registry. */
  async listRuns(
    params: RegistryScope & ListRunsOptions = {},
    options: RequestOptions = {}
  ): Promise<RunListResult> {
    return this.send<RunListResult>("GET", PATHS.runs, this.scope(params), {
      query: { $filter: params.$filter, $top: params.$top },
      signal: options.signal,
    });
  }

  /** `GET {registry}/runs/{runId}` - detailed information for a given run. */
  async getRun(
    params: RegistryScope & { runId: string },
    options: RequestOptions = {}
  ): Promise<Run> {
    return this.send<Run>("GET", PATHS.run, this.scope(params), {
      pathParams: { runId: params.runId },
      signal: options.signal,
    });
  }

  /** `PATCH {registry}/runs/{runId}` - patch the run properties. */
  async updateRun(
    params: RegistryScope & { runId: string },
    body: RunUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Run> {
    return this.send<Run>("PATCH", PATHS.run, this.scope(params), {
      pathParams: { runId: params.runId },
      jsonBody: body,
      signal: options.signal,
    });
  }

  /** `POST {registry}/runs/{runId}/cancel` - cancel an existing run. */
  async cancelRun(
    params: RegistryScope & { runId: string },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.sendRaw("POST", PATHS.runCancel, this.scope(params), {
      pathParams: { runId: params.runId },
      signal: options.signal,
    });
  }

  /** `POST {registry}/runs/{runId}/listLogSasUrl` - link to download the run logs. */
  async getRunLogSasUrl(
    params: RegistryScope & { runId: string },
    options: RequestOptions = {}
  ): Promise<RunGetLogResult> {
    return this.send<RunGetLogResult>("POST", PATHS.runLogSasUrl, this.scope(params), {
      pathParams: { runId: params.runId },
      signal: options.signal,
    });
  }

  /** `POST {registry}/scheduleRun` - schedule a new run and add it to the queue. */
  async scheduleRun(
    params: RegistryScope,
    body: RunRequest,
    options: RequestOptions = {}
  ): Promise<Run> {
    return this.send<Run>("POST", PATHS.scheduleRun, this.scope(params), {
      jsonBody: body,
      signal: options.signal,
    });
  }

  /** `GET {registry}/tasks` - lists all the tasks of a container registry. */
  async listTasks(params: RegistryScope = {}, options: RequestOptions = {}): Promise<TaskListResult> {
    return this.send<TaskListResult>("GET", PATHS.tasks, this.scope(params), { signal: options.signal });
  }

  /** `DELETE {registry}/tasks/{taskName}` - deletes a specified task. */
  async deleteTask(
    params: RegistryScope & { taskName: string },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.sendRaw("DELETE", PATHS.task, this.scope(params), {
      pathParams: { taskName: params.taskName },
      signal: options.signal,
    });
  }

  /** `GET {registry}/tasks/{taskName}` - properties of a specified task. */
  async getTask(
    params: RegistryScope & { taskName: string },
    options: RequestOptions = {}
  ): Promise<Task> {
    return this.send<Task>("GET", PATHS.task, this.scope(params), {
      pathParams: { taskName: params.taskName },
      signal: options.signal,
    });
  }

  /** `PATCH {registry}/tasks/{taskName}` - updates a task with the given parameters. */
  async updateTask(
    params: RegistryScope & { taskName: string },
    body: TaskUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Task> {
    return this.send<Task>("PATCH", PATHS.task, this.scope(params), {
      pathParams: { taskName: params.taskName },
      jsonBody: body,
      signal: options.signal,
    });
  }

  /** `PUT {registry}/tasks/{taskName}` - creates a task with the given parameters. */
  async createTask(
    params: RegistryScope & { taskName: string },
    body: Task,
    options: RequestOptions = {}
  ): Promise<Task> {
    return this.send<Task>("PUT", PATHS.task, this.scope(params), {
      pathParams: { taskName: params.taskName },
      jsonBody: body,
      signal: options.signal,
    });
  }

  /** `POST {registry}/tasks/{taskName}/listDetails` - task with all secrets included. */
  async getTaskDetails(
    params: RegistryScope & { taskName: string },
    options: RequestOptions = {}
  ): Promise<Task> {
    return this.send<Task>("POST", PATHS.taskDetails, this.scope(params), {
      pathParams: { taskName: params.taskName },
      signal: options.signal,
    });
  }

  private async send<T>(
    method: string,
    template: string,
    scope: ResolvedScope,
    options: SendOptions & { pathParams?: Record<string, string> }
  ): Promise<T> {
    const result = await this.sendRaw(method, template, scope, options);
    return result.data as T;
  }

  private async sendRaw(
    method: string,
    template: string,
    scope: ResolvedScope,
    options: SendOptions & { pathParams?: Record<string, string> }
  ): Promise<RawResult> {
    const path = fillPath(template, {
      subscriptionId: scope.subscriptionId,
      resourceGroupName: scope.resourceGroupName,
      registryName: scope.registryName,
      ...(options.pathParams ?? {}),
    });
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.jsonBody === undefined ? undefined : JSON.stringify(options.jsonBody);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, rejectUnsafe(value, "header"));
        }
        headers.set("Accept", "application/json");
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${rejectUnsafe(this.token, "header")}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);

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

/** Convenience factory mirroring `new ContainerRegistryBuildClient(options)`. */
export function createClient(options: ClientOptions = {}): ContainerRegistryBuildClient {
  return new ContainerRegistryBuildClient(options);
}
