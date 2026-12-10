/**
 * Zero-dependency TypeScript SDK for the Azure Container Registry Build API
 * (`apisguru-apis-azure.com-containerregistry-containerregistry_build-2018-02-01-preview-swagg`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const API_ROOT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}";
const BUILD_TASKS = `${API_ROOT}/buildTasks`;
const BUILD_TASK = `${BUILD_TASKS}/{buildTaskName}`;
const BUILD_STEPS = `${BUILD_TASK}/steps`;
const BUILD_STEP = `${BUILD_STEPS}/{stepName}`;
const BUILDS = `${API_ROOT}/builds`;
const BUILD = `${BUILDS}/{buildId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: BUILD_TASKS, operationId: "BuildTasks_List" },
  { method: "DELETE", path: BUILD_TASK, operationId: "BuildTasks_Delete" },
  { method: "GET", path: BUILD_TASK, operationId: "BuildTasks_Get" },
  { method: "PATCH", path: BUILD_TASK, operationId: "BuildTasks_Update" },
  { method: "PUT", path: BUILD_TASK, operationId: "BuildTasks_Create" },
  { method: "POST", path: `${BUILD_TASK}/listSourceRepositoryProperties`, operationId: "BuildTasks_ListSourceRepositoryProperties" },
  { method: "GET", path: BUILD_STEPS, operationId: "BuildSteps_List" },
  { method: "DELETE", path: BUILD_STEP, operationId: "BuildSteps_Delete" },
  { method: "GET", path: BUILD_STEP, operationId: "BuildSteps_Get" },
  { method: "PATCH", path: BUILD_STEP, operationId: "BuildSteps_Update" },
  { method: "PUT", path: BUILD_STEP, operationId: "BuildSteps_Create" },
  { method: "POST", path: `${BUILD_STEP}/listBuildArguments`, operationId: "BuildSteps_ListBuildArguments" },
  { method: "GET", path: BUILDS, operationId: "Builds_List" },
  { method: "GET", path: BUILD, operationId: "Builds_Get" },
  { method: "PATCH", path: BUILD, operationId: "Builds_Update" },
  { method: "POST", path: `${BUILD}/cancel`, operationId: "Builds_Cancel" },
  { method: "POST", path: `${BUILD}/getLogLink`, operationId: "Builds_GetLogLink" },
  { method: "POST", path: `${API_ROOT}/getBuildSourceUploadUrl`, operationId: "Registries_GetBuildSourceUploadUrl" },
  { method: "POST", path: `${API_ROOT}/queueBuild`, operationId: "Registries_QueueBuild" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Provisioning state shared by build resources. */
export type ProvisioningState = "Creating" | "Updating" | "Deleting" | "Succeeded" | "Failed" | "Canceled";

/** Status of a queued or executed build. */
export type BuildStatus = "Queued" | "Started" | "Running" | "Succeeded" | "Failed" | "Canceled" | "Error" | "Timeout";

/** An Azure resource. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Record<string, string>;
}

/** The platform a build runs on. */
export interface PlatformProperties {
  readonly cpu?: number;
  readonly osType?: "Windows" | "Linux";
}

/** Authorization properties for a source code repository. */
export interface SourceControlAuthInfo {
  readonly token: string;
  readonly refreshToken?: string;
  readonly scope?: string;
  readonly expiresIn?: number;
  readonly tokenType?: "PAT" | "OAuth";
}

/** Source code repository configuration of a build task. */
export interface SourceRepositoryProperties {
  readonly sourceControlType: "Github" | "VisualStudioTeamService";
  readonly repositoryUrl: string;
  readonly isCommitTriggerEnabled?: boolean;
  readonly sourceControlAuthProperties?: SourceControlAuthInfo;
}

/** Patchable subset of {@link SourceRepositoryProperties}. */
export interface SourceRepositoryUpdateParameters {
  readonly isCommitTriggerEnabled?: boolean;
  readonly sourceControlAuthProperties?: SourceControlAuthInfo;
}

/** Properties of a build task. */
export interface BuildTaskProperties {
  readonly alias: string;
  readonly platform: PlatformProperties;
  readonly sourceRepository: SourceRepositoryProperties;
  readonly status?: "Disabled" | "Enabled";
  readonly timeout?: number;
  readonly creationDate?: string;
  readonly provisioningState?: ProvisioningState;
}

/** A container registry build task. */
export interface BuildTask extends Resource {
  readonly properties?: BuildTaskProperties;
}

/** Patchable build task properties. */
export interface BuildTaskPropertiesUpdateParameters {
  readonly alias?: string;
  readonly platform?: PlatformProperties;
  readonly sourceRepository?: SourceRepositoryUpdateParameters;
  readonly status?: "Disabled" | "Enabled";
  readonly timeout?: number;
}

/** Body of `PATCH .../buildTasks/{buildTaskName}`. */
export interface BuildTaskUpdateParameters {
  readonly properties?: BuildTaskPropertiesUpdateParameters;
  readonly tags?: Record<string, string>;
}

/** Paged collection of build tasks. */
export interface BuildTaskListResult {
  readonly value?: readonly BuildTask[];
  readonly nextLink?: string;
}

/** A single build argument of a build step. */
export interface BuildArgument {
  readonly type: "DockerBuildArgument";
  readonly name: string;
  readonly value: string;
  readonly isSecret?: boolean;
}

/** Paged collection of build arguments. */
export interface BuildArgumentList {
  readonly value?: readonly BuildArgument[];
  readonly nextLink?: string;
}

/** Base image dependency of a Docker build step. */
export interface BaseImageDependency {
  readonly type?: "BuildTime" | "RunTime";
  readonly registry?: string;
  readonly repository?: string;
  readonly tag?: string;
  readonly digest?: string;
}

/** Properties of a Docker build step. */
export interface DockerBuildStepProperties {
  readonly type?: string;
  readonly branch?: string;
  readonly imageNames?: readonly string[];
  readonly isPushEnabled?: boolean;
  readonly noCache?: boolean;
  readonly dockerFilePath?: string;
  readonly contextPath?: string;
  readonly buildArguments?: readonly BuildArgument[];
  readonly baseImageTrigger?: "All" | "Runtime" | "None";
  readonly baseImageDependencies?: readonly BaseImageDependency[];
  readonly provisioningState?: ProvisioningState;
}

/** A build step of a build task. */
export interface BuildStep extends Resource {
  readonly properties?: DockerBuildStepProperties;
}

/** Paged collection of build steps. */
export interface BuildStepList {
  readonly value?: readonly BuildStep[];
  readonly nextLink?: string;
}

/** Body of `PATCH .../steps/{stepName}`. */
export interface BuildStepUpdateParameters {
  readonly properties?: DockerBuildStepProperties;
  readonly tags?: Record<string, string>;
}

/** A registry image reference. */
export interface ImageDescriptor {
  readonly registry?: string;
  readonly repository?: string;
  readonly tag?: string;
  readonly digest?: string;
}

/** Image update trigger that caused a build. */
export interface ImageUpdateTrigger {
  readonly id?: string;
  readonly images?: readonly ImageDescriptor[];
  readonly timestamp?: string;
}

/** Git commit trigger that caused a build. */
export interface GitCommitTrigger {
  readonly id?: string;
  readonly commitId?: string;
  readonly repositoryUrl?: string;
  readonly branchName?: string;
  readonly providerType?: string;
}

/** Properties of a build. */
export interface BuildProperties {
  readonly buildId?: string;
  readonly status?: BuildStatus;
  readonly lastUpdatedTime?: string;
  readonly createTime?: string;
  readonly startTime?: string;
  readonly finishTime?: string;
  readonly outputImages?: readonly ImageDescriptor[];
  readonly buildTask?: string;
  readonly imageUpdateTrigger?: ImageUpdateTrigger;
  readonly gitCommitTrigger?: GitCommitTrigger;
  readonly isArchiveEnabled?: boolean;
  readonly platform?: PlatformProperties;
  readonly provisioningState?: ProvisioningState;
  readonly buildType?: "AutoBuild" | "QuickBuild";
}

/** A container registry build. */
export interface Build extends Resource {
  readonly properties?: BuildProperties;
}

/** Paged collection of builds. */
export interface BuildListResult {
  readonly value?: readonly Build[];
  readonly nextLink?: string;
}

/** Body of `PATCH .../builds/{buildId}`. */
export interface BuildUpdateParameters {
  readonly isArchiveEnabled?: boolean;
}

/** Result of `POST .../builds/{buildId}/getLogLink`. */
export interface BuildGetLogResult {
  readonly logLink?: string;
}

/** Result of `POST .../getBuildSourceUploadUrl`. */
export interface SourceUploadDefinition {
  readonly uploadUrl?: string;
  readonly relativePath?: string;
}

/** Queue request for an ad-hoc quick build. */
export interface QuickBuildRequest {
  readonly type?: string;
  readonly sourceLocation: string;
  readonly platform: PlatformProperties;
  readonly dockerFilePath: string;
  readonly imageNames?: readonly string[];
  readonly isPushEnabled?: boolean;
  readonly noCache?: boolean;
  readonly timeout?: number;
  readonly buildArguments?: readonly BuildArgument[];
}

/** Queue request based on an existing build task. */
export interface BuildTaskBuildRequest {
  readonly type?: string;
  readonly buildTaskName: string;
}

/** Body of `POST .../queueBuild`. */
export type QueueBuildRequest = QuickBuildRequest | BuildTaskBuildRequest;

/** Query options of `GET .../buildTasks`. */
export interface ListBuildTasksQuery {
  readonly filter?: string;
  readonly skipToken?: string;
}

/** Query options of `GET .../builds`. */
export interface ListBuildsQuery {
  readonly filter?: string;
  readonly top?: number;
  readonly skipToken?: string;
}

/** Address of a container registry. */
export interface Scope {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly registryName: string;
}

/** Address of a build task. */
export interface TaskScope extends Scope {
  readonly buildTaskName: string;
}

/** Address of a build step. */
export interface StepScope extends TaskScope {
  readonly stepName: string;
}

/** Address of a build. */
export interface BuildScope extends Scope {
  readonly buildId: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Value of the required `api-version` query parameter. */
  apiVersion?: string;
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
const DEFAULT_API_VERSION = "2018-02-01-preview";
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

function retryDelay(response: Response, baseDelayMs: number, attempt: number): number {
  const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    return Math.min(retryAfter * 1000, 2_000);
  }
  return baseDelayMs * (attempt + 1);
}

/** Substitute `{name}` placeholders of an OpenAPI path template. */
export function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string): string => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

function scopeParams(scope: Scope): Record<string, string> {
  return {
    subscriptionId: scope.subscriptionId,
    resourceGroupName: scope.resourceGroupName,
    registryName: scope.registryName,
  };
}

function taskParams(scope: TaskScope): Record<string, string> {
  return { ...scopeParams(scope), buildTaskName: scope.buildTaskName };
}

function stepParams(scope: StepScope): Record<string, string> {
  return { ...taskParams(scope), stepName: scope.stepName };
}

function buildParams(scope: BuildScope): Record<string, string> {
  return { ...scopeParams(scope), buildId: scope.buildId };
}

/**
 * Typed client for the Azure Container Registry Build API.
 *
 * @example
 * const client = new OrchidClient({ apiVersion: "2018-02-01-preview" });
 * const tasks = await client.listBuildTasks({ subscriptionId, resourceGroupName, registryName });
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
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(pathTemplate: string, pathParams: Record<string, string>, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${fillPath(pathTemplate, pathParams)}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../buildTasks` — lists all build tasks of a registry. */
  async listBuildTasks(scope: Scope, query: ListBuildTasksQuery = {}, options: RequestOptions = {}): Promise<BuildTaskListResult> {
    return this.request<BuildTaskListResult>("GET", BUILD_TASKS, scopeParams(scope), this.withVersion({
      "$filter": query.filter,
      "$skipToken": query.skipToken,
    }), undefined, options);
  }

  /** `DELETE .../buildTasks/{buildTaskName}` — deletes a build task. */
  async deleteBuildTask(scope: TaskScope, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", BUILD_TASK, taskParams(scope), this.versionQuery(), undefined, options);
  }

  /** `GET .../buildTasks/{buildTaskName}` — gets one build task. */
  async getBuildTask(scope: TaskScope, options: RequestOptions = {}): Promise<BuildTask> {
    return this.request<BuildTask>("GET", BUILD_TASK, taskParams(scope), this.versionQuery(), undefined, options);
  }

  /** `PATCH .../buildTasks/{buildTaskName}` — updates a build task. */
  async updateBuildTask(scope: TaskScope, body: BuildTaskUpdateParameters, options: RequestOptions = {}): Promise<BuildTask> {
    return this.request<BuildTask>("PATCH", BUILD_TASK, taskParams(scope), this.versionQuery(), body, options);
  }

  /** `PUT .../buildTasks/{buildTaskName}` — creates a build task. */
  async createBuildTask(scope: TaskScope, body: BuildTask, options: RequestOptions = {}): Promise<BuildTask> {
    return this.request<BuildTask>("PUT", BUILD_TASK, taskParams(scope), this.versionQuery(), body, options);
  }

  /** `POST .../buildTasks/{buildTaskName}/listSourceRepositoryProperties` — source control properties. */
  async listSourceRepositoryProperties(scope: TaskScope, options: RequestOptions = {}): Promise<SourceRepositoryProperties> {
    return this.request<SourceRepositoryProperties>(
      "POST",
      `${BUILD_TASK}/listSourceRepositoryProperties`,
      taskParams(scope),
      this.versionQuery(),
      undefined,
      options
    );
  }

  /** `GET .../buildTasks/{buildTaskName}/steps` — lists the steps of a build task. */
  async listBuildSteps(scope: TaskScope, options: RequestOptions = {}): Promise<BuildStepList> {
    return this.request<BuildStepList>("GET", BUILD_STEPS, taskParams(scope), this.versionQuery(), undefined, options);
  }

  /** `DELETE .../steps/{stepName}` — deletes a build step. */
  async deleteBuildStep(scope: StepScope, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", BUILD_STEP, stepParams(scope), this.versionQuery(), undefined, options);
  }

  /** `GET .../steps/{stepName}` — gets one build step. */
  async getBuildStep(scope: StepScope, options: RequestOptions = {}): Promise<BuildStep> {
    return this.request<BuildStep>("GET", BUILD_STEP, stepParams(scope), this.versionQuery(), undefined, options);
  }

  /** `PATCH .../steps/{stepName}` — updates a build step. */
  async updateBuildStep(scope: StepScope, body: BuildStepUpdateParameters, options: RequestOptions = {}): Promise<BuildStep> {
    return this.request<BuildStep>("PATCH", BUILD_STEP, stepParams(scope), this.versionQuery(), body, options);
  }

  /** `PUT .../steps/{stepName}` — creates a build step. */
  async createBuildStep(scope: StepScope, body: BuildStep, options: RequestOptions = {}): Promise<BuildStep> {
    return this.request<BuildStep>("PUT", BUILD_STEP, stepParams(scope), this.versionQuery(), body, options);
  }

  /** `POST .../steps/{stepName}/listBuildArguments` — lists build arguments including secrets. */
  async listBuildArguments(scope: StepScope, options: RequestOptions = {}): Promise<BuildArgumentList> {
    return this.request<BuildArgumentList>(
      "POST",
      `${BUILD_STEP}/listBuildArguments`,
      stepParams(scope),
      this.versionQuery(),
      undefined,
      options
    );
  }

  /** `GET .../builds` — lists every build of a registry. */
  async listBuilds(scope: Scope, query: ListBuildsQuery = {}, options: RequestOptions = {}): Promise<BuildListResult> {
    return this.request<BuildListResult>("GET", BUILDS, scopeParams(scope), this.withVersion({
      "$filter": query.filter,
      "$top": query.top,
      "$skipToken": query.skipToken,
    }), undefined, options);
  }

  /** `GET .../builds/{buildId}` — gets one build. */
  async getBuild(scope: BuildScope, options: RequestOptions = {}): Promise<Build> {
    return this.request<Build>("GET", BUILD, buildParams(scope), this.versionQuery(), undefined, options);
  }

  /** `PATCH .../builds/{buildId}` — patches build properties. */
  async updateBuild(scope: BuildScope, body: BuildUpdateParameters, options: RequestOptions = {}): Promise<Build> {
    return this.request<Build>("PATCH", BUILD, buildParams(scope), this.versionQuery(), body, options);
  }

  /** `POST .../builds/{buildId}/cancel` — cancels an existing build. */
  async cancelBuild(scope: BuildScope, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("POST", `${BUILD}/cancel`, buildParams(scope), this.versionQuery(), undefined, options);
  }

  /** `POST .../builds/{buildId}/getLogLink` — gets a link to the build logs. */
  async getBuildLogLink(scope: BuildScope, options: RequestOptions = {}): Promise<BuildGetLogResult> {
    return this.request<BuildGetLogResult>("POST", `${BUILD}/getLogLink`, buildParams(scope), this.versionQuery(), undefined, options);
  }

  /** `POST .../getBuildSourceUploadUrl` — upload location for build sources. */
  async getBuildSourceUploadUrl(scope: Scope, options: RequestOptions = {}): Promise<SourceUploadDefinition> {
    return this.request<SourceUploadDefinition>(
      "POST",
      `${API_ROOT}/getBuildSourceUploadUrl`,
      scopeParams(scope),
      this.versionQuery(),
      undefined,
      options
    );
  }

  /** `POST .../queueBuild` — queues a new build. */
  async queueBuild(scope: Scope, body: QueueBuildRequest, options: RequestOptions = {}): Promise<Build | undefined> {
    return this.request<Build | undefined>("POST", `${API_ROOT}/queueBuild`, scopeParams(scope), this.versionQuery(), body, options);
  }

  private versionQuery(): Record<string, QueryValue> {
    return { "api-version": this.apiVersion };
  }

  private withVersion(query: Record<string, QueryValue>): Record<string, QueryValue> {
    return { ...query, "api-version": this.apiVersion };
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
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

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(retryDelay(response, this.baseDelayMs, attempt));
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
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
