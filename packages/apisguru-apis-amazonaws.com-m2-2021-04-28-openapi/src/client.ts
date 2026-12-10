/**
 * Zero-dependency TypeScript SDK for AWS Mainframe Modernization (m2, 2021-04-28).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation mirrors one (METHOD, path) pair of the
 * OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-m2-2021-04-28-openapi.json`.
 */
import { appendQuery, fillPath, resolveSameOrigin, type PathParam, type QueryValue } from "./url";

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link M2Client}. */
export interface M2ClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class M2ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "M2ApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://m2.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Target platform of an application or runtime environment. */
export type EngineType = "microfocus" | "bluage";

/** Status of a batch job execution. */
export type BatchJobExecutionStatus =
  | "Submitting"
  | "Holding"
  | "Dispatching"
  | "Running"
  | "Cancelling"
  | "Cancelled"
  | "Succeeded"
  | "Failed"
  | "Succeeded With Warning";

/** Identifies a batch job by file or script. */
export type BatchJobIdentifier = {
  fileBatchJobIdentifier?: { fileName: string; folderPath?: string };
  scriptBatchJobIdentifier?: { scriptName: string };
};

/** Generic JSON response body for operations with free-form payloads. */
export type ApiResponse = JsonObject;

/** Path parameters shared by most application operations. */
export type ApplicationIdParams = {
  /** Unique identifier of the application, `^\S{1,80}$`. */
  applicationId: string;
};

export type ApplicationVersionParams = {
  applicationId: string;
  /** Specific version of the application, `>= 1`. */
  applicationVersion: number;
};

export type ExecutionIdParams = {
  applicationId: string;
  /** Unique identifier of the batch job execution. */
  executionId: string;
};

export type DeploymentIdParams = {
  applicationId: string;
  /** Unique identifier of the deployment. */
  deploymentId: string;
};

export type EnvironmentIdParams = {
  /** Unique identifier of the runtime environment. */
  environmentId: string;
};

export type DataSetNameParams = {
  applicationId: string;
  /** Name of the data set, `^\S{1,200}$`. */
  dataSetName: string;
};

export type TaskIdParams = {
  applicationId: string;
  /** Task identifier returned by CreateDataSetImportTask. */
  taskId: string;
};

export type ResourceArnParams = {
  /** Amazon Resource Name of the resource. */
  resourceArn: string;
};

export type ApplicationEnvironmentParams = {
  applicationId: string;
  /** Runtime environment the application was deployed to. */
  environmentId: string;
};

/** Pagination query parameters shared by every list operation. */
export type PaginationParams = {
  /** Maximum number of items to return, 1-2000. */
  maxResults?: number;
  /** Opaque pagination token from a previous response. */
  nextToken?: string;
};

export type ListApplicationsQuery = PaginationParams & {
  /** Only applications deployed to this runtime environment. */
  environmentId?: string;
  /** Application names to filter on (1-10 entries). */
  names?: readonly string[];
};

export type ListEnvironmentsQuery = PaginationParams & {
  /** Only environments of this engine type. */
  engineType?: EngineType;
  /** Runtime environment names to filter on (1-10 entries). */
  names?: readonly string[];
};

export type ListEngineVersionsQuery = PaginationParams & {
  /** Only versions of this engine type. */
  engineType?: EngineType;
};

export type ListBatchJobDefinitionsQuery = PaginationParams & {
  /** File name prefix for file batch job definitions. */
  prefix?: string;
};

export type ListBatchJobExecutionsQuery = PaginationParams & {
  /** Execution identifiers to filter on (1-10 entries). */
  executionIds?: readonly string[];
  /** Batch job name, `^\S{1,100}$`. */
  jobName?: string;
  /** Only executions started after this instant. */
  startedAfter?: string;
  /** Only executions started before this instant. */
  startedBefore?: string;
  /** Only executions in this status. */
  status?: BatchJobExecutionStatus;
};

export type ListDataSetsQuery = PaginationParams & {
  /** Data set name prefix filter. */
  prefix?: string;
};

export type UntagResourceQuery = {
  /** Keys of the tags to remove. */
  tagKeys: readonly string[];
};

/** Application definition, inline content or an S3 location. */
export type Definition = {
  content?: string;
  s3Location?: string;
};

export type CreateApplicationRequest = {
  definition: Definition;
  engineType: EngineType;
  name: string;
  clientToken?: string;
  description?: string;
  kmsKeyId?: string;
  roleArn?: string;
  tags?: Record<string, string>;
};

export type CreateDataSetImportTaskRequest = {
  importConfig: {
    dataSets?: readonly JsonObject[];
    s3Location?: string;
  };
  clientToken?: string;
};

export type CreateDeploymentRequest = {
  applicationVersion: number;
  environmentId: string;
  clientToken?: string;
};

export type CreateEnvironmentRequest = {
  engineType: EngineType;
  instanceType: string;
  name: string;
  clientToken?: string;
  description?: string;
  engineVersion?: string;
  highAvailabilityConfig?: { desiredCapacity: number };
  kmsKeyId?: string;
  preferredMaintenanceWindow?: string;
  publiclyAccessible?: boolean;
  securityGroupIds?: readonly string[];
  storageConfigurations?: readonly JsonObject[];
  subnetIds?: readonly string[];
  tags?: Record<string, string>;
};

export type UpdateApplicationRequest = {
  currentApplicationVersion: number;
  definition?: Definition;
  description?: string;
};

export type UpdateEnvironmentRequest = {
  applyDuringMaintenanceWindow?: boolean;
  desiredCapacity?: number;
  engineVersion?: string;
  instanceType?: string;
  preferredMaintenanceWindow?: string;
};

export type StartBatchJobRequest = {
  batchJobIdentifier: BatchJobIdentifier;
  jobParams?: Record<string, string>;
};

export type StopApplicationRequest = {
  forceStop?: boolean;
};

export type TagResourceRequest = {
  tags: Record<string, string>;
};

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "POST", path: "/applications/{applicationId}/batch-job-executions/{executionId}/cancel", operationId: "CancelBatchJobExecution" },
  { method: "POST", path: "/applications", operationId: "CreateApplication" },
  { method: "GET", path: "/applications", operationId: "ListApplications" },
  { method: "POST", path: "/applications/{applicationId}/dataset-import-task", operationId: "CreateDataSetImportTask" },
  { method: "POST", path: "/applications/{applicationId}/deployments", operationId: "CreateDeployment" },
  { method: "GET", path: "/applications/{applicationId}/deployments", operationId: "ListDeployments" },
  { method: "POST", path: "/environments", operationId: "CreateEnvironment" },
  { method: "GET", path: "/environments", operationId: "ListEnvironments" },
  { method: "DELETE", path: "/applications/{applicationId}", operationId: "DeleteApplication" },
  { method: "GET", path: "/applications/{applicationId}", operationId: "GetApplication" },
  { method: "PATCH", path: "/applications/{applicationId}", operationId: "UpdateApplication" },
  { method: "DELETE", path: "/applications/{applicationId}/environment/{environmentId}", operationId: "DeleteApplicationFromEnvironment" },
  { method: "DELETE", path: "/environments/{environmentId}", operationId: "DeleteEnvironment" },
  { method: "GET", path: "/environments/{environmentId}", operationId: "GetEnvironment" },
  { method: "PATCH", path: "/environments/{environmentId}", operationId: "UpdateEnvironment" },
  { method: "GET", path: "/applications/{applicationId}/versions/{applicationVersion}", operationId: "GetApplicationVersion" },
  { method: "GET", path: "/applications/{applicationId}/batch-job-executions/{executionId}", operationId: "GetBatchJobExecution" },
  { method: "GET", path: "/applications/{applicationId}/datasets/{dataSetName}", operationId: "GetDataSetDetails" },
  { method: "GET", path: "/applications/{applicationId}/dataset-import-tasks/{taskId}", operationId: "GetDataSetImportTask" },
  { method: "GET", path: "/applications/{applicationId}/deployments/{deploymentId}", operationId: "GetDeployment" },
  { method: "GET", path: "/signed-bi-url", operationId: "GetSignedBluinsightsUrl" },
  { method: "GET", path: "/applications/{applicationId}/versions", operationId: "ListApplicationVersions" },
  { method: "GET", path: "/applications/{applicationId}/batch-job-definitions", operationId: "ListBatchJobDefinitions" },
  { method: "GET", path: "/applications/{applicationId}/batch-job-executions", operationId: "ListBatchJobExecutions" },
  { method: "GET", path: "/applications/{applicationId}/dataset-import-tasks", operationId: "ListDataSetImportHistory" },
  { method: "GET", path: "/applications/{applicationId}/datasets", operationId: "ListDataSets" },
  { method: "GET", path: "/engine-versions", operationId: "ListEngineVersions" },
  { method: "GET", path: "/tags/{resourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{resourceArn}", operationId: "TagResource" },
  { method: "POST", path: "/applications/{applicationId}/start", operationId: "StartApplication" },
  { method: "POST", path: "/applications/{applicationId}/batch-job", operationId: "StartBatchJob" },
  { method: "POST", path: "/applications/{applicationId}/stop", operationId: "StopApplication" },
  { method: "DELETE", path: "/tags/{resourceArn}#tagKeys", operationId: "UntagResource" },
] as const;

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Client for AWS Mainframe Modernization.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class M2Client {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: M2ClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://m2.${region}.amazonaws.com`).replace(/\/+$/, "");
    this.defaultHeaders = {
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves an endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    const hashAt = path.indexOf("#");
    const clean = hashAt < 0 ? path : path.slice(0, hashAt);
    return resolveSameOrigin(this.baseUrl, clean);
  }

  private async call<T>(
    operationId: string,
    method: string,
    template: string,
    pathParams: Record<string, PathParam | undefined>,
    query: Record<string, QueryValue>,
    body: JsonObject | undefined,
    options?: RequestOptions
  ): Promise<T> {
    const hashAt = template.indexOf("#");
    const rawPath = hashAt < 0 ? template : template.slice(0, hashAt);
    const url = this.buildUrl(appendQuery(fillPath(rawPath, pathParams), query));
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchImpl(url, init);
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new M2ApiError(`HTTP ${response.status} for ${operationId}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof M2ApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /** Cancels the running of a specific batch job execution. */
  cancelBatchJobExecution(params: ExecutionIdParams, options?: RequestOptions): Promise<ApiResponse> {
    return this.call("CancelBatchJobExecution", "POST", "/applications/{applicationId}/batch-job-executions/{executionId}/cancel", { ...params }, {}, undefined, options);
  }

  /** Creates a new application with the given parameters. */
  createApplication(body: CreateApplicationRequest, options?: RequestOptions): Promise<ApiResponse> {
    return this.call("CreateApplication", "POST", "/applications", {}, {}, body, options);
  }

  /** Lists the applications associated with the account. */
  listApplications(query: ListApplicationsQuery = {}, options?: RequestOptions): Promise<ApiResponse> {
    return this.call("ListApplications", "GET", "/applications", {}, query, undefined, options);
  }

  /** Starts a data set import task for a specific application. */
  createDataSetImportTask(params: ApplicationIdParams, body: CreateDataSetImportTaskRequest, options?: RequestOptions): Promise<ApiResponse> {
    return this.call("CreateDataSetImportTask", "POST", "/applications/{applicationId}/dataset-import-task", { ...params }, {}, body, options);
  }

  /** Creates and starts a deployment of an application into an environment. */
  createDeployment(params: ApplicationIdParams, body: CreateDeploymentRequest, options?: RequestOptions): Promise<ApiResponse> {
    return this.call("CreateDeployment", "POST", "/applications/{applicationId}/deployments", { ...params }, {}, body, options);
  }

  /** Returns a list of all deployments of a specific application. */
  listDeployments(params: ApplicationIdParams, query: PaginationParams = {}, options?: RequestOptions): Promise<ApiResponse> {
    return this.call("ListDeployments", "GET", "/applications/{applicationId}/deployments", { ...params }, query, undefined, options);
  }

  /** Creates a runtime environment for a given runtime engine. */
  createEnvironment(body: CreateEnvironmentRequest, options?: RequestOptions): Promise<ApiResponse> {
    return this.call("CreateEnvironment", "POST", "/environments", {}, {}, body, options);
  }

  /** Lists the runtime environments. */
  listEnvironments(query: ListEnvironmentsQuery = {}, options?: RequestOptions): Promise<ApiResponse> {
    return this.call("ListEnvironments", "GET", "/environments", {}, query, undefined, options);
  }

  /** Deletes a specific application. */
  deleteApplication(params: ApplicationIdParams, options?: RequestOptions): Promise<ApiResponse> {
    return this.call("DeleteApplication", "DELETE", "/applications/{applicationId}", { ...params }, {}, undefined, options);
  }

  /** Describes the details of a specific application. */
  getApplication(params: ApplicationIdParams, options?: RequestOptions): Promise<ApiResponse> {
    return this.call("GetApplication", "GET", "/applications/{applicationId}", { ...params }, {}, undefined, options);
  }

  /** Updates an application and creates a new version. */
  updateApplication(params: ApplicationIdParams, body: UpdateApplicationRequest, options?: RequestOptions): Promise<ApiResponse> {
    return this.call("UpdateApplication", "PATCH", "/applications/{applicationId}", { ...params }, {}, body, options);
  }

  /** Deletes a specific application from the runtime environment it was deployed to. */
  deleteApplicationFromEnvironment(params: ApplicationEnvironmentParams, options?: RequestOptions): Promise<ApiResponse> {
    return this.call("DeleteApplicationFromEnvironment", "DELETE", "/applications/{applicationId}/environment/{environmentId}", { ...params }, {}, undefined, options);
  }

  /** Deletes a specific runtime environment. */
  deleteEnvironment(params: EnvironmentIdParams, options?: RequestOptions): Promise<ApiResponse> {
    return this.call("DeleteEnvironment", "DELETE", "/environments/{environmentId}", { ...params }, {}, undefined, options);
  }

  /** Describes a specific runtime environment. */
  getEnvironment(params: EnvironmentIdParams, options?: RequestOptions): Promise<ApiResponse> {
    return this.call("GetEnvironment", "GET", "/environments/{environmentId}", { ...params }, {}, undefined, options);
  }

  /** Updates the configuration details for a specific runtime environment. */
  updateEnvironment(params: EnvironmentIdParams, body: UpdateEnvironmentRequest, options?: RequestOptions): Promise<ApiResponse> {
    return this.call("UpdateEnvironment", "PATCH", "/environments/{environmentId}", { ...params }, {}, body, options);
  }

  /** Returns details about a specific version of a specific application. */
  getApplicationVersion(params: ApplicationVersionParams, options?: RequestOptions): Promise<ApiResponse> {
    return this.call("GetApplicationVersion", "GET", "/applications/{applicationId}/versions/{applicationVersion}", { ...params }, {}, undefined, options);
  }

  /** Gets the details of a specific batch job execution. */
  getBatchJobExecution(params: ExecutionIdParams, options?: RequestOptions): Promise<ApiResponse> {
    return this.call("GetBatchJobExecution", "GET", "/applications/{applicationId}/batch-job-executions/{executionId}", { ...params }, {}, undefined, options);
  }

  /** Gets the details of a specific data set. */
  getDataSetDetails(params: DataSetNameParams, options?: RequestOptions): Promise<ApiResponse> {
    return this.call("GetDataSetDetails", "GET", "/applications/{applicationId}/datasets/{dataSetName}", { ...params }, {}, undefined, options);
  }

  /** Gets the status of a data set import task. */
  getDataSetImportTask(params: TaskIdParams, options?: RequestOptions): Promise<ApiResponse> {
    return this.call("GetDataSetImportTask", "GET", "/applications/{applicationId}/dataset-import-tasks/{taskId}", { ...params }, {}, undefined, options);
  }

  /** Gets details of a specific deployment. */
  getDeployment(params: DeploymentIdParams, options?: RequestOptions): Promise<ApiResponse> {
    return this.call("GetDeployment", "GET", "/applications/{applicationId}/deployments/{deploymentId}", { ...params }, {}, undefined, options);
  }

  /** Gets a single sign-on URL that can be used to connect to AWS Blu Insights. */
  getSignedBluinsightsUrl(options?: RequestOptions): Promise<ApiResponse> {
    return this.call("GetSignedBluinsightsUrl", "GET", "/signed-bi-url", {}, {}, undefined, options);
  }

  /** Returns a list of the application versions for a specific application. */
  listApplicationVersions(params: ApplicationIdParams, query: PaginationParams = {}, options?: RequestOptions): Promise<ApiResponse> {
    return this.call("ListApplicationVersions", "GET", "/applications/{applicationId}/versions", { ...params }, query, undefined, options);
  }

  /** Lists the available batch job definitions for an application. */
  listBatchJobDefinitions(params: ApplicationIdParams, query: ListBatchJobDefinitionsQuery = {}, options?: RequestOptions): Promise<ApiResponse> {
    return this.call("ListBatchJobDefinitions", "GET", "/applications/{applicationId}/batch-job-definitions", { ...params }, query, undefined, options);
  }

  /** Lists historical, current and scheduled batch job executions. */
  listBatchJobExecutions(params: ApplicationIdParams, query: ListBatchJobExecutionsQuery = {}, options?: RequestOptions): Promise<ApiResponse> {
    return this.call("ListBatchJobExecutions", "GET", "/applications/{applicationId}/batch-job-executions", { ...params }, query, undefined, options);
  }

  /** Lists the data set imports for the specified application. */
  listDataSetImportHistory(params: ApplicationIdParams, query: PaginationParams = {}, options?: RequestOptions): Promise<ApiResponse> {
    return this.call("ListDataSetImportHistory", "GET", "/applications/{applicationId}/dataset-import-tasks", { ...params }, query, undefined, options);
  }

  /** Lists the data sets imported for a specific application. */
  listDataSets(params: ApplicationIdParams, query: ListDataSetsQuery = {}, options?: RequestOptions): Promise<ApiResponse> {
    return this.call("ListDataSets", "GET", "/applications/{applicationId}/datasets", { ...params }, query, undefined, options);
  }

  /** Lists the available engine versions. */
  listEngineVersions(query: ListEngineVersionsQuery = {}, options?: RequestOptions): Promise<ApiResponse> {
    return this.call("ListEngineVersions", "GET", "/engine-versions", {}, query, undefined, options);
  }

  /** Lists the tags for the specified resource. */
  listTagsForResource(params: ResourceArnParams, options?: RequestOptions): Promise<ApiResponse> {
    return this.call("ListTagsForResource", "GET", "/tags/{resourceArn}", { ...params }, {}, undefined, options);
  }

  /** Adds one or more tags to the specified resource. */
  tagResource(params: ResourceArnParams, body: TagResourceRequest, options?: RequestOptions): Promise<ApiResponse> {
    return this.call("TagResource", "POST", "/tags/{resourceArn}", { ...params }, {}, body, options);
  }

  /** Starts an application that is currently stopped. */
  startApplication(params: ApplicationIdParams, options?: RequestOptions): Promise<ApiResponse> {
    return this.call("StartApplication", "POST", "/applications/{applicationId}/start", { ...params }, {}, undefined, options);
  }

  /** Starts a batch job and returns the execution identifier. */
  startBatchJob(params: ApplicationIdParams, body: StartBatchJobRequest, options?: RequestOptions): Promise<ApiResponse> {
    return this.call("StartBatchJob", "POST", "/applications/{applicationId}/batch-job", { ...params }, {}, body, options);
  }

  /** Stops a running application. */
  stopApplication(params: ApplicationIdParams, body: StopApplicationRequest = {}, options?: RequestOptions): Promise<ApiResponse> {
    return this.call("StopApplication", "POST", "/applications/{applicationId}/stop", { ...params }, {}, body, options);
  }

  /** Removes one or more tags from the specified resource. */
  untagResource(params: ResourceArnParams, query: UntagResourceQuery, options?: RequestOptions): Promise<ApiResponse> {
    return this.call("UntagResource", "DELETE", "/tags/{resourceArn}#tagKeys", { ...params }, query, undefined, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: M2ClientConfig = {}): M2Client {
  return new M2Client(config);
}
