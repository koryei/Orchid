/**
 * Zero-dependency TypeScript SDK for the Azure Container Registry Build API
 * (`apisguru-apis-azure.com-containerregistry-containerregistry_build-2019-04-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

import {
  assertSafePayload,
  redactSecrets,
  safeHeaderValue,
  safePathSegment,
  safeRecord,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const REGISTRY_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.ContainerRegistry/registries/{registryName}";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "POST",
    path: `${REGISTRY_BASE}/listBuildSourceUploadUrl`,
    operationId: "Registries_GetBuildSourceUploadUrl",
  },
  { method: "GET", path: `${REGISTRY_BASE}/runs`, operationId: "Runs_List" },
  { method: "GET", path: `${REGISTRY_BASE}/runs/{runId}`, operationId: "Runs_Get" },
  { method: "PATCH", path: `${REGISTRY_BASE}/runs/{runId}`, operationId: "Runs_Update" },
  { method: "POST", path: `${REGISTRY_BASE}/runs/{runId}/cancel`, operationId: "Runs_Cancel" },
  { method: "POST", path: `${REGISTRY_BASE}/runs/{runId}/listLogSasUrl`, operationId: "Runs_GetLogSasUrl" },
  { method: "POST", path: `${REGISTRY_BASE}/scheduleRun`, operationId: "Registries_ScheduleRun" },
  { method: "GET", path: `${REGISTRY_BASE}/tasks`, operationId: "Tasks_List" },
  { method: "DELETE", path: `${REGISTRY_BASE}/tasks/{taskName}`, operationId: "Tasks_Delete" },
  { method: "GET", path: `${REGISTRY_BASE}/tasks/{taskName}`, operationId: "Tasks_Get" },
  { method: "PATCH", path: `${REGISTRY_BASE}/tasks/{taskName}`, operationId: "Tasks_Update" },
  { method: "PUT", path: `${REGISTRY_BASE}/tasks/{taskName}`, operationId: "Tasks_Create" },
  { method: "POST", path: `${REGISTRY_BASE}/tasks/{taskName}/listDetails`, operationId: "Tasks_GetDetails" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The provisioning state of an Azure resource. */
export type ProvisioningState = "Creating" | "Updating" | "Deleting" | "Succeeded" | "Failed" | "Canceled";

/** The current status of a run. */
export type RunStatus =
  | "Queued"
  | "Started"
  | "Running"
  | "Succeeded"
  | "Failed"
  | "Canceled"
  | "Error"
  | "Timeout";

/** The type of run. */
export type RunType = "QuickBuild" | "QuickRun" | "AutoBuild" | "AutoRun";

/** The OS platform against which a run happens. */
export interface PlatformProperties {
  readonly architecture?: "amd64" | "x86" | "arm";
  readonly os: "Windows" | "Linux";
  readonly variant?: "v6" | "v7" | "v8";
}

/** The properties that determine the run agent configuration. */
export interface AgentProperties {
  readonly cpu?: number;
}

/** The properties of a run argument. */
export interface Argument {
  readonly isSecret?: boolean;
  readonly name: string;
  readonly value: string;
}

/** The properties of an overridable value that can be passed to a task template. */
export interface SetValue {
  readonly isSecret?: boolean;
  readonly name: string;
  readonly value: string;
}

/** The type of a secret object value. */
export type SecretObjectType = "Opaque" | "Vaultsecret";

/** Describes the properties of a secret object value. */
export interface SecretObject {
  readonly type?: SecretObjectType;
  readonly value?: string;
}

/** Describes credentials for accessing a custom registry during a run. */
export interface CustomRegistryCredentials {
  readonly identity?: string;
  readonly password?: SecretObject;
  readonly userName?: SecretObject;
}

/** Describes the credential parameters for accessing the source registry. */
export interface SourceRegistryCredentials {
  readonly loginMode?: "None" | "Default";
}

/** The parameters that describe the credentials used when a run is invoked. */
export interface Credentials {
  readonly customRegistries?: Record<string, CustomRegistryCredentials>;
  readonly sourceRegistry?: SourceRegistryCredentials;
}

/** The authorization properties for accessing the source code repository. */
export interface AuthInfo {
  readonly expiresIn?: number;
  readonly refreshToken?: string;
  readonly scope?: string;
  readonly token: string;
  readonly tokenType: "PAT" | "OAuth";
}

/** The authorization properties for updating the source code repository. */
export interface AuthInfoUpdateParameters {
  readonly expiresIn?: number;
  readonly refreshToken?: string;
  readonly scope?: string;
  readonly token?: string;
  readonly tokenType?: "PAT" | "OAuth";
}

/** The properties of the source code repository. */
export interface SourceProperties {
  readonly branch?: string;
  readonly repositoryUrl: string;
  readonly sourceControlAuthProperties?: AuthInfo;
  readonly sourceControlType: "Github" | "VisualStudioTeamService";
}

/** The properties for updating the source code repository. */
export interface SourceUpdateParameters {
  readonly branch?: string;
  readonly repositoryUrl?: string;
  readonly sourceControlAuthProperties?: AuthInfoUpdateParameters;
  readonly sourceControlType?: "Github" | "VisualStudioTeamService";
}

/** ARM proxy resource fields shared by runs. */
export interface ProxyResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** The image update trigger that caused a build. */
export interface ImageDescriptor {
  readonly digest?: string;
  readonly registry?: string;
  readonly repository?: string;
  readonly tag?: string;
}

/** The image update trigger that caused a build. */
export interface ImageUpdateTrigger {
  readonly id?: string;
  readonly images?: readonly ImageDescriptor[];
  readonly timestamp?: string;
}

/** The source trigger that caused a run. */
export interface SourceTriggerDescriptor {
  readonly branchName?: string;
  readonly commitId?: string;
  readonly eventType?: string;
  readonly id?: string;
  readonly providerType?: string;
  readonly pullRequestId?: string;
  readonly repositoryUrl?: string;
}

/** The timer trigger descriptor. */
export interface TimerTriggerDescriptor {
  readonly scheduleOccurrence?: string;
  readonly timerTriggerName?: string;
}

/** The properties of a run. */
export interface RunProperties {
  readonly agentConfiguration?: AgentProperties;
  readonly createTime?: string;
  readonly customRegistries?: readonly string[];
  readonly finishTime?: string;
  readonly imageUpdateTrigger?: ImageUpdateTrigger;
  readonly isArchiveEnabled?: boolean;
  readonly lastUpdatedTime?: string;
  readonly outputImages?: readonly ImageDescriptor[];
  readonly platform?: PlatformProperties;
  readonly provisioningState?: ProvisioningState;
  readonly runErrorMessage?: string;
  readonly runId?: string;
  readonly runType?: RunType;
  readonly sourceRegistryAuth?: string;
  readonly sourceTrigger?: SourceTriggerDescriptor;
  readonly startTime?: string;
  readonly status?: RunStatus;
  readonly task?: string;
  readonly timerTrigger?: TimerTriggerDescriptor;
}

/** Run resource properties. */
export interface Run extends ProxyResource {
  readonly properties?: RunProperties;
}

/** Collection of runs. */
export interface RunListResult {
  readonly nextLink?: string;
  readonly value?: readonly Run[];
}

/** The set of run properties that can be updated. */
export interface RunUpdateParameters {
  readonly isArchiveEnabled?: boolean;
}

/** The result of a get log link operation. */
export interface RunGetLogResult {
  readonly logLink?: string;
}

/** The properties of a response to a source upload request. */
export interface SourceUploadDefinition {
  readonly relativePath?: string;
  readonly uploadUrl?: string;
}

/** The request parameters for scheduling a run. */
export interface RunRequest {
  readonly isArchiveEnabled?: boolean;
  readonly type?: string;
}

/** The parameters for a docker quick build. */
export interface DockerBuildRequest extends RunRequest {
  readonly agentConfiguration?: AgentProperties;
  readonly arguments?: readonly Argument[];
  readonly credentials?: Credentials;
  readonly dockerFilePath: string;
  readonly imageNames?: readonly string[];
  readonly isPushEnabled?: boolean;
  readonly noCache?: boolean;
  readonly platform: PlatformProperties;
  readonly sourceLocation?: string;
  readonly target?: string;
  readonly timeout?: number;
}

/** The parameters for a quick task run request. */
export interface EncodedTaskRunRequest extends RunRequest {
  readonly agentConfiguration?: AgentProperties;
  readonly credentials?: Credentials;
  readonly encodedTaskContent: string;
  readonly encodedValuesContent?: string;
  readonly platform: PlatformProperties;
  readonly sourceLocation?: string;
  readonly timeout?: number;
  readonly values?: readonly SetValue[];
}

/** The request parameters for scheduling a run against a task file. */
export interface FileTaskRunRequest extends RunRequest {
  readonly agentConfiguration?: AgentProperties;
  readonly credentials?: Credentials;
  readonly platform: PlatformProperties;
  readonly sourceLocation?: string;
  readonly taskFilePath: string;
  readonly timeout?: number;
  readonly values?: readonly SetValue[];
  readonly valuesFilePath?: string;
}

/** The parameters for a task run request. */
export interface TaskRunRequest extends RunRequest {
  readonly taskName: string;
  readonly values?: readonly SetValue[];
}

/** An Azure resource. */
export interface Resource {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Managed identity for the resource. */
export interface IdentityProperties {
  readonly principalId?: string;
  readonly tenantId?: string;
  readonly type?: "SystemAssigned" | "UserAssigned" | "SystemAssigned, UserAssigned" | "None";
  readonly userAssignedIdentities?: Record<string, UserIdentityProperties>;
}

/** Properties of a user-assigned identity. */
export interface UserIdentityProperties {
  readonly clientId?: string;
  readonly principalId?: string;
}

/** Base properties for any task step. */
export interface TaskStepProperties {
  readonly baseImageDependencies?: readonly BaseImageDependency[];
  readonly contextAccessToken?: string;
  readonly contextPath?: string;
  readonly type?: "Docker" | "FileTask" | "EncodedTask";
}

/** Properties that describe a base image dependency. */
export interface BaseImageDependency {
  readonly digest?: string;
  readonly registry?: string;
  readonly repository?: string;
  readonly tag?: string;
  readonly type?: "BuildTime" | "RunTime";
}

/** The Docker build step. */
export interface DockerBuildStep extends TaskStepProperties {
  readonly arguments?: readonly Argument[];
  readonly dockerFilePath: string;
  readonly imageNames?: readonly string[];
  readonly isPushEnabled?: boolean;
  readonly noCache?: boolean;
  readonly target?: string;
}

/** The properties of a task step. */
export interface FileTaskStep extends TaskStepProperties {
  readonly taskFilePath: string;
  readonly values?: readonly SetValue[];
  readonly valuesFilePath?: string;
}

/** The properties of an encoded task step. */
export interface EncodedTaskStep extends TaskStepProperties {
  readonly encodedTaskContent: string;
  readonly encodedValuesContent?: string;
  readonly values?: readonly SetValue[];
}

/** Base properties for updating any task step. */
export interface TaskStepUpdateParameters {
  readonly contextAccessToken?: string;
  readonly contextPath?: string;
  readonly type?: "Docker" | "FileTask" | "EncodedTask";
}

/** The properties for updating a docker build step. */
export interface DockerBuildStepUpdateParameters extends TaskStepUpdateParameters {
  readonly arguments?: readonly Argument[];
  readonly dockerFilePath?: string;
  readonly imageNames?: readonly string[];
  readonly isPushEnabled?: boolean;
  readonly noCache?: boolean;
  readonly target?: string;
}

/** The properties for updating a task step. */
export interface FileTaskStepUpdateParameters extends TaskStepUpdateParameters {
  readonly taskFilePath?: string;
  readonly values?: readonly SetValue[];
  readonly valuesFilePath?: string;
}

/** The properties for updating an encoded task step. */
export interface EncodedTaskStepUpdateParameters extends TaskStepUpdateParameters {
  readonly encodedTaskContent?: string;
  readonly encodedValuesContent?: string;
  readonly values?: readonly SetValue[];
}

/** The type of trigger status. */
export type TriggerStatus = "Disabled" | "Enabled";

/** The trigger based on base image dependency. */
export interface BaseImageTrigger {
  readonly baseImageTriggerType: "All" | "Runtime";
  readonly name: string;
  readonly status?: TriggerStatus;
}

/** The properties for updating the base image dependency trigger. */
export interface BaseImageTriggerUpdateParameters {
  readonly baseImageTriggerType?: "All" | "Runtime";
  readonly name: string;
  readonly status?: TriggerStatus;
}

/** The properties of a source based trigger. */
export interface SourceTrigger {
  readonly name: string;
  readonly sourceRepository: SourceProperties;
  readonly sourceTriggerEvents: readonly ("commit" | "pullrequest")[];
  readonly status?: TriggerStatus;
}

/** The properties for updating a source based trigger. */
export interface SourceTriggerUpdateParameters {
  readonly name: string;
  readonly sourceRepository?: SourceUpdateParameters;
  readonly sourceTriggerEvents?: readonly ("commit" | "pullrequest")[];
  readonly status?: TriggerStatus;
}

/** The properties of a timer trigger. */
export interface TimerTrigger {
  readonly name: string;
  readonly schedule: string;
  readonly status?: TriggerStatus;
}

/** The properties for updating a timer trigger. */
export interface TimerTriggerUpdateParameters {
  readonly name: string;
  readonly schedule?: string;
  readonly status?: TriggerStatus;
}

/** The properties of a trigger. */
export interface TriggerProperties {
  readonly baseImageTrigger?: BaseImageTrigger;
  readonly sourceTriggers?: readonly SourceTrigger[];
  readonly timerTriggers?: readonly TimerTrigger[];
}

/** The properties for updating triggers. */
export interface TriggerUpdateParameters {
  readonly baseImageTrigger?: BaseImageTriggerUpdateParameters;
  readonly sourceTriggers?: readonly SourceTriggerUpdateParameters[];
  readonly timerTriggers?: readonly TimerTriggerUpdateParameters[];
}

/** The properties of a task. */
export interface TaskProperties {
  readonly agentConfiguration?: AgentProperties;
  readonly creationDate?: string;
  readonly credentials?: Credentials;
  readonly platform: PlatformProperties;
  readonly provisioningState?: ProvisioningState;
  readonly status?: "Disabled" | "Enabled";
  readonly step: TaskStepProperties;
  readonly timeout?: number;
  readonly trigger?: TriggerProperties;
}

/** The properties for updating a task. */
export interface TaskPropertiesUpdateParameters {
  readonly agentConfiguration?: AgentProperties;
  readonly credentials?: Credentials;
  readonly platform?: Omit<PlatformProperties, "os"> & { os?: PlatformProperties["os"] };
  readonly status?: "Disabled" | "Enabled";
  readonly step?: TaskStepUpdateParameters;
  readonly timeout?: number;
  readonly trigger?: TriggerUpdateParameters;
}

/** The task that has the ARM resource and task properties. */
export interface Task extends Resource {
  readonly identity?: IdentityProperties;
  readonly properties?: TaskProperties;
}

/** The collection of tasks. */
export interface TaskListResult {
  readonly nextLink?: string;
  readonly value?: readonly Task[];
}

/** The parameters for updating a task. */
export interface TaskUpdateParameters {
  readonly identity?: IdentityProperties;
  readonly properties?: TaskPropertiesUpdateParameters;
  readonly tags?: Record<string, string>;
}

/** Per-call options shared by every SDK method. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Path parameters identifying a container registry. */
export interface RegistryScope {
  subscriptionId: string;
  resourceGroupName: string;
  registryName: string;
  apiVersion?: string;
}

/** Path parameters identifying a run of a container registry. */
export interface RunScope extends RegistryScope {
  runId: string;
}

/** Path parameters identifying a task of a container registry. */
export interface TaskScope extends RegistryScope {
  taskName: string;
}

/** Options accepted by `runsList`. */
export interface RunsListParams extends RegistryScope {
  filter?: string;
  top?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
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
    super(redactSecrets(message));
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-04-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function encodeSegment(value: string, label: string): string {
  return safePathSegment(value, label);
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
 * Typed client for the Azure Container Registry Build API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const runs = await client.runsList({ subscriptionId, resourceGroupName, registryName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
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
    this.headers = safeRecord(options.headers ?? {});
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    if (!/^https?:\/\//i.test(base)) {
      const scheme = base.includes(":") ? base.slice(0, base.indexOf(":") + 1) : base;
      throw new Error(`Unsupported protocol: ${scheme}`);
    }
    const baseOrigin = new URL(base).origin;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== baseOrigin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `POST .../listBuildSourceUploadUrl` — get the upload location for the source. */
  async registriesGetBuildSourceUploadUrl(
    params: RegistryScope,
    options: RequestOptions = {}
  ): Promise<SourceUploadDefinition> {
    return this.request<SourceUploadDefinition>(
      "POST",
      this.registryPath(params),
      "/listBuildSourceUploadUrl",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../runs` — gets all the runs for a registry. */
  async runsList(params: RunsListParams, options: RequestOptions = {}): Promise<RunListResult> {
    return this.request<RunListResult>(
      "GET",
      this.registryPath(params),
      "/runs",
      {
        "api-version": params.apiVersion ?? this.apiVersion,
        $filter: params.filter,
        $top: params.top,
      },
      undefined,
      options
    );
  }

  /** `GET .../runs/{runId}` — gets the detailed information for a given run. */
  async runsGet(params: RunScope, options: RequestOptions = {}): Promise<Run> {
    return this.request<Run>(
      "GET",
      this.runPath(params),
      "",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PATCH .../runs/{runId}` — patch the run properties. */
  async runsUpdate(
    params: RunScope,
    body: RunUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Run> {
    return this.request<Run>(
      "PATCH",
      this.runPath(params),
      "",
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `POST .../runs/{runId}/cancel` — cancel an existing run. */
  async runsCancel(params: RunScope, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "POST",
      this.runPath(params),
      "/cancel",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../runs/{runId}/listLogSasUrl` — gets a link to download the run logs. */
  async runsGetLogSasUrl(params: RunScope, options: RequestOptions = {}): Promise<RunGetLogResult> {
    return this.request<RunGetLogResult>(
      "POST",
      this.runPath(params),
      "/listLogSasUrl",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../scheduleRun` — schedules a new run and adds it to the run queue. */
  async registriesScheduleRun(
    params: RegistryScope,
    body: RunRequest,
    options: RequestOptions = {}
  ): Promise<Run> {
    return this.request<Run>(
      "POST",
      this.registryPath(params),
      "/scheduleRun",
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `GET .../tasks` — lists all the tasks for a specified container registry. */
  async tasksList(params: RegistryScope, options: RequestOptions = {}): Promise<TaskListResult> {
    return this.request<TaskListResult>(
      "GET",
      this.registryPath(params),
      "/tasks",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE .../tasks/{taskName}` — deletes a specified task. */
  async tasksDelete(params: TaskScope, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.taskPath(params),
      "",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../tasks/{taskName}` — get the properties of a specified task. */
  async tasksGet(params: TaskScope, options: RequestOptions = {}): Promise<Task> {
    return this.request<Task>(
      "GET",
      this.taskPath(params),
      "",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PATCH .../tasks/{taskName}` — updates a task with the specified parameters. */
  async tasksUpdate(
    params: TaskScope,
    body: TaskUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Task> {
    return this.request<Task>(
      "PATCH",
      this.taskPath(params),
      "",
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `PUT .../tasks/{taskName}` — creates a task for a container registry. */
  async tasksCreate(params: TaskScope, body: Task, options: RequestOptions = {}): Promise<Task> {
    return this.request<Task>(
      "PUT",
      this.taskPath(params),
      "",
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `POST .../tasks/{taskName}/listDetails` — returns a task with all secrets. */
  async tasksGetDetails(params: TaskScope, options: RequestOptions = {}): Promise<Task> {
    return this.request<Task>(
      "POST",
      this.taskPath(params),
      "/listDetails",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private registryPath(params: RegistryScope): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.ContainerRegistry/registries/" +
      `${encodeSegment(params.registryName, "registryName")}`
    );
  }

  private runPath(params: RunScope): string {
    return `${this.registryPath(params)}/runs/${encodeSegment(params.runId, "runId")}`;
  }

  private taskPath(params: TaskScope): string {
    return `${this.registryPath(params)}/tasks/${encodeSegment(params.taskName, "taskName")}`;
  }

  private async request<T>(
    method: string,
    basePath: string,
    suffix: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const path = `${basePath}${suffix}`;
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
          headers.set(safeHeaderValue(key, "header name"), safeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${safeHeaderValue(this.accessToken, "access token")}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          assertSafePayload(body);
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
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
