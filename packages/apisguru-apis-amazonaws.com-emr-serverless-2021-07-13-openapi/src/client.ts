/**
 * Zero-dependency TypeScript SDK for Amazon EMR Serverless (2021-07-13).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. The service speaks a REST-JSON protocol, so each operation
 * maps to exactly one (method, path) pair with JSON request and response bodies.
 */
import { buildUrl, sanitizeHeaderValue, type PathParams, type QueryParams } from "./http";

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

/** Configuration for {@link EmrServerlessClient}. */
export interface EmrServerlessClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class EmrServerlessApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(message);
    this.name = "EmrServerlessApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

/** Default AWS region used when none is configured. */
export const DEFAULT_REGION = "us-east-1";
/** Default service endpoint for {@link DEFAULT_REGION}. */
export const DEFAULT_BASE_URL = `https://emr-serverless.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Identifier of an application, job run or other EMR Serverless resource. */
export type ResourceId = string;
/** Amazon Resource Name of an EMR Serverless resource. */
export type Arn = string;
/** ISO-8601 timestamp. */
export type DateString = string;
/** Opaque pagination token. */
export type NextToken = string;
/** Idempotency token that distinguishes between repeated calls. */
export type ClientToken = string;
/** Map of tag key to tag value. */
export type TagMap = Record<string, string>;
/** CPU size string, e.g. `2 vCPU`. */
export type CpuSize = string;
/** Memory size string, e.g. `8 GB`. */
export type MemorySize = string;
/** Disk size string, e.g. `20 GB`. */
export type DiskSize = string;
/** IAM role assumed by the service. */
export type IamRoleArn = string;
/** Duration in minutes. */
export type DurationMinutes = number;

/** Lifecycle state of an application. */
export type ApplicationState =
  | "CREATING"
  | "CREATED"
  | "STARTING"
  | "STARTED"
  | "STOPPING"
  | "STOPPED"
  | "TERMINATED";

/** Lifecycle state of a job run. */
export type JobRunState =
  | "SUBMITTED"
  | "PENDING"
  | "SCHEDULED"
  | "RUNNING"
  | "SUCCESS"
  | "FAILED"
  | "CANCELLING"
  | "CANCELLED";

/** CPU architecture of an application. */
export type Architecture = "ARM64" | "X86_64";

/** Resource requirements of one worker. */
export interface WorkerResourceConfig {
  cpu: CpuSize;
  memory: MemorySize;
  disk?: DiskSize;
}

/** Initial capacity of one worker type. */
export interface InitialCapacityConfig {
  workerCount: number;
  workerConfiguration?: WorkerResourceConfig;
}

/** Maximum cumulative resources allowed for an application. */
export interface MaximumAllowedResources {
  cpu: CpuSize;
  memory: MemorySize;
  disk?: DiskSize;
}

/** Auto-start settings of an application. */
export interface AutoStartConfig {
  enabled?: boolean;
}

/** Auto-stop settings of an application. */
export interface AutoStopConfig {
  enabled?: boolean;
  idleTimeoutMinutes?: number;
}

/** VPC connectivity settings for an application. */
export interface NetworkConfiguration {
  subnetIds?: string[];
  securityGroupIds?: string[];
}

/** Image configuration input for an application or worker type. */
export interface ImageConfigurationInput {
  imageUri?: string;
}

/** Applied image configuration with the resolved digest. */
export interface ImageConfiguration {
  imageUri: string;
  resolvedImageDigest?: string;
}

/** Image input of one worker type. */
export interface WorkerTypeSpecificationInput {
  imageConfiguration?: ImageConfigurationInput;
}

/** Applied specification of one worker type. */
export interface WorkerTypeSpecification {
  imageConfiguration?: ImageConfiguration;
}

/** Information about an application. */
export interface Application {
  applicationId: ResourceId;
  name?: string;
  arn: Arn;
  releaseLabel: string;
  type: string;
  state: ApplicationState;
  stateDetails?: string;
  initialCapacity?: Record<string, InitialCapacityConfig>;
  maximumCapacity?: MaximumAllowedResources;
  createdAt: DateString;
  updatedAt: DateString;
  tags?: TagMap;
  autoStartConfiguration?: AutoStartConfig;
  autoStopConfiguration?: AutoStopConfig;
  networkConfiguration?: NetworkConfiguration;
  architecture?: Architecture;
  imageConfiguration?: ImageConfiguration;
  workerTypeSpecifications?: Record<string, WorkerTypeSpecification>;
}

/** Summary attributes of an application returned by ListApplications. */
export interface ApplicationSummary {
  id: ResourceId;
  name?: string;
  arn: Arn;
  releaseLabel: string;
  type: string;
  state: ApplicationState;
  stateDetails?: string;
  createdAt: DateString;
  updatedAt: DateString;
  architecture?: Architecture;
}

/** CloudWatch logging configuration of a job run. */
export interface CloudWatchLoggingConfiguration {
  enabled: boolean;
  logGroupName?: string;
  logStreamNamePrefix?: string;
  encryptionKeyArn?: string;
  logTypes?: Record<string, string[]>;
}

/** Managed persistence logging configuration of a job run. */
export interface ManagedPersistenceMonitoringConfiguration {
  enabled?: boolean;
  encryptionKeyArn?: string;
}

/** Amazon S3 logging configuration of a job run. */
export interface S3MonitoringConfiguration {
  logUri?: string;
  encryptionKeyArn?: string;
}

/** Monitoring configuration of a job run. */
export interface MonitoringConfiguration {
  s3MonitoringConfiguration?: S3MonitoringConfiguration;
  managedPersistenceMonitoringConfiguration?: ManagedPersistenceMonitoringConfiguration;
  cloudWatchLoggingConfiguration?: CloudWatchLoggingConfiguration;
}

/** One Spark or Hive configuration classification. */
export interface Configuration {
  classification: string;
  properties?: Record<string, string>;
  configurations?: Configuration[];
}

/** Configuration overrides applied to a job run. */
export interface ConfigurationOverrides {
  applicationConfiguration?: Configuration[];
  monitoringConfiguration?: MonitoringConfiguration;
}

/** Spark submit job driver. */
export interface SparkSubmit {
  entryPoint: string;
  entryPointArguments?: string[];
  sparkSubmitParameters?: string;
}

/** Hive job driver. */
export interface Hive {
  query: string;
  initQueryFile?: string;
  parameters?: string;
}

/** Driver the job runs on. */
export interface JobDriver {
  sparkSubmit?: SparkSubmit;
  hive?: Hive;
}

/** Total resource utilization of a job run. */
export interface TotalResourceUtilization {
  vCPUHour?: number;
  memoryGBHour?: number;
  storageGBHour?: number;
}

/** Billed resource utilization of a job run. */
export interface ResourceUtilization {
  vCPUHour?: number;
  memoryGBHour?: number;
  storageGBHour?: number;
}

/** Information about a job run. */
export interface JobRun {
  applicationId: ResourceId;
  jobRunId: ResourceId;
  name?: string;
  arn: Arn;
  createdBy: string;
  createdAt: DateString;
  updatedAt: DateString;
  executionRole: IamRoleArn;
  state: JobRunState;
  stateDetails: string;
  releaseLabel: string;
  configurationOverrides?: ConfigurationOverrides;
  jobDriver: JobDriver;
  tags?: TagMap;
  totalResourceUtilization?: TotalResourceUtilization;
  networkConfiguration?: NetworkConfiguration;
  totalExecutionDurationSeconds?: number;
  executionTimeoutMinutes?: DurationMinutes;
  billedResourceUtilization?: ResourceUtilization;
}

/** Summary attributes of a job run returned by ListJobRuns. */
export interface JobRunSummary {
  applicationId: ResourceId;
  id: ResourceId;
  name?: string;
  arn: Arn;
  createdBy: string;
  createdAt: DateString;
  updatedAt: DateString;
  executionRole: IamRoleArn;
  state: JobRunState;
  stateDetails: string;
  releaseLabel: string;
  type?: string;
}

/** Pagination parameters shared by list operations. */
export interface PaginationInput {
  nextToken?: NextToken;
  maxResults?: number;
}

export interface CancelJobRunInput {
  applicationId: ResourceId;
  jobRunId: ResourceId;
}
export interface CancelJobRunOutput {
  applicationId: ResourceId;
  jobRunId: ResourceId;
}

export interface GetJobRunInput {
  applicationId: ResourceId;
  jobRunId: ResourceId;
}
export interface GetJobRunOutput {
  jobRun: JobRun;
}

export interface CreateApplicationInput {
  name?: string;
  releaseLabel: string;
  type: string;
  clientToken: ClientToken;
  initialCapacity?: Record<string, InitialCapacityConfig>;
  maximumCapacity?: MaximumAllowedResources;
  tags?: TagMap;
  autoStartConfiguration?: AutoStartConfig;
  autoStopConfiguration?: AutoStopConfig;
  networkConfiguration?: NetworkConfiguration;
  architecture?: Architecture;
  imageConfiguration?: ImageConfigurationInput;
  workerTypeSpecifications?: Record<string, WorkerTypeSpecificationInput>;
}
export interface CreateApplicationOutput {
  applicationId: ResourceId;
  name?: string;
  arn: Arn;
}

export interface ListApplicationsInput extends PaginationInput {
  states?: ApplicationState[];
}
export interface ListApplicationsOutput {
  applications: ApplicationSummary[];
  nextToken?: NextToken;
}

export interface DeleteApplicationInput {
  applicationId: ResourceId;
}
export interface DeleteApplicationOutput extends JsonObject {}

export interface GetApplicationInput {
  applicationId: ResourceId;
}
export interface GetApplicationOutput {
  application: Application;
}

export interface UpdateApplicationInput {
  applicationId: ResourceId;
  clientToken: ClientToken;
  initialCapacity?: Record<string, InitialCapacityConfig>;
  maximumCapacity?: MaximumAllowedResources;
  autoStartConfiguration?: AutoStartConfig;
  autoStopConfiguration?: AutoStopConfig;
  networkConfiguration?: NetworkConfiguration;
  architecture?: Architecture;
  imageConfiguration?: ImageConfigurationInput;
  workerTypeSpecifications?: Record<string, WorkerTypeSpecificationInput>;
  releaseLabel?: string;
}
export interface UpdateApplicationOutput {
  application: Application;
}

export interface GetDashboardForJobRunInput {
  applicationId: ResourceId;
  jobRunId: ResourceId;
}
export interface GetDashboardForJobRunOutput {
  url?: string;
}

export interface ListJobRunsInput extends PaginationInput {
  applicationId: ResourceId;
  createdAtAfter?: DateString;
  createdAtBefore?: DateString;
  states?: JobRunState[];
}
export interface ListJobRunsOutput {
  jobRuns: JobRunSummary[];
  nextToken?: NextToken;
}

export interface StartJobRunInput {
  applicationId: ResourceId;
  clientToken: ClientToken;
  executionRoleArn: IamRoleArn;
  jobDriver?: JobDriver;
  configurationOverrides?: ConfigurationOverrides;
  tags?: TagMap;
  executionTimeoutMinutes?: DurationMinutes;
  name?: string;
}
export interface StartJobRunOutput {
  applicationId: ResourceId;
  jobRunId: ResourceId;
  arn: Arn;
}

export interface ListTagsForResourceInput {
  resourceArn: string;
}
export interface ListTagsForResourceOutput {
  tags?: TagMap;
}

export interface TagResourceInput {
  resourceArn: string;
  tags: TagMap;
}
export interface TagResourceOutput extends JsonObject {}

export interface StartApplicationInput {
  applicationId: ResourceId;
}
export interface StartApplicationOutput extends JsonObject {}

export interface StopApplicationInput {
  applicationId: ResourceId;
}
export interface StopApplicationOutput extends JsonObject {}

export interface UntagResourceInput {
  resourceArn: string;
  tagKeys: string[];
}
export interface UntagResourceOutput extends JsonObject {}

const P = {
  jobRun: "/applications/{applicationId}/jobruns/{jobRunId}",
  applications: "/applications",
  application: "/applications/{applicationId}",
  dashboard: "/applications/{applicationId}/jobruns/{jobRunId}/dashboard",
  jobRuns: "/applications/{applicationId}/jobruns",
  tags: "/tags/{resourceArn}",
  tagKeys: "/tags/{resourceArn}#tagKeys",
  start: "/applications/{applicationId}/start",
  stop: "/applications/{applicationId}/stop",
} as const;

/**
 * Every (method, path) pair exposed by this SDK, in specification order.
 *
 * Paths use the OpenAPI template form; `#tagKeys` marks a query-parameter
 * selector appended by the AWS-to-OpenAPI converter.
 */
export const SDK_ENDPOINTS: EndpointSpec[] = [
  { method: "DELETE", path: P.jobRun, operationId: "CancelJobRun" },
  { method: "GET", path: P.jobRun, operationId: "GetJobRun" },
  { method: "POST", path: P.applications, operationId: "CreateApplication" },
  { method: "GET", path: P.applications, operationId: "ListApplications" },
  { method: "DELETE", path: P.application, operationId: "DeleteApplication" },
  { method: "GET", path: P.application, operationId: "GetApplication" },
  { method: "PATCH", path: P.application, operationId: "UpdateApplication" },
  { method: "GET", path: P.dashboard, operationId: "GetDashboardForJobRun" },
  { method: "GET", path: P.jobRuns, operationId: "ListJobRuns" },
  { method: "POST", path: P.jobRuns, operationId: "StartJobRun" },
  { method: "GET", path: P.tags, operationId: "ListTagsForResource" },
  { method: "POST", path: P.tags, operationId: "TagResource" },
  { method: "POST", path: P.start, operationId: "StartApplication" },
  { method: "POST", path: P.stop, operationId: "StopApplication" },
  { method: "DELETE", path: P.tagKeys, operationId: "UntagResource" },
];

function parseBody(text: string): unknown {
  if (text.trim().length === 0) {
    return {};
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function errorCode(body: unknown): string | undefined {
  if (body !== null && typeof body === "object") {
    const record = body as Record<string, unknown>;
    const raw = record["code"] ?? record["__type"];
    if (typeof raw === "string") {
      const at = raw.indexOf("#");
      return at < 0 ? raw : raw.slice(at + 1);
    }
  }
  return undefined;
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
 * Client for Amazon EMR Serverless.
 *
 * Transport concerns (URL building, timeouts, abort signals, retries with
 * backoff) live in one place so each endpoint method stays a thin wrapper.
 */
export class EmrServerlessClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: EmrServerlessClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://emr-serverless.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = {
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves an OpenAPI path template against the configured base URL. */
  buildUrl(pathTemplate: string, pathParams: PathParams = {}, query: QueryParams = {}): string {
    return buildUrl(this.baseUrl, pathTemplate, pathParams, query);
  }

  private async send<T>(
    operationId: string,
    method: string,
    pathTemplate: string,
    req: { pathParams?: PathParams; query?: QueryParams; body?: unknown } = {},
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, req.pathParams ?? {}, req.query ?? {});
    const payload = req.body === undefined ? undefined : JSON.stringify(req.body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      if (external !== undefined) {
        if (external.aborted) {
          controller.abort();
        }
        external.addEventListener("abort", onAbort);
      }
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.defaultHeaders)) {
          headers.set(key, sanitizeHeaderValue(key, value));
        }
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(key, value));
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (
          external?.aborted !== true &&
          RETRYABLE_STATUS.has(response.status) &&
          attempt < this.maxRetries
        ) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new EmrServerlessApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed,
          errorCode(parsed)
        );
      } catch (error) {
        lastError = error;
        if (error instanceof EmrServerlessApiError || external?.aborted === true) {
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

  /** Cancels a job run. */
  cancelJobRun(input: CancelJobRunInput, options?: RequestOptions): Promise<CancelJobRunOutput> {
    return this.send<CancelJobRunOutput>(
      "CancelJobRun",
      "DELETE",
      P.jobRun,
      { pathParams: { applicationId: input.applicationId, jobRunId: input.jobRunId } },
      options
    );
  }

  /** Displays detailed information about a job run. */
  getJobRun(input: GetJobRunInput, options?: RequestOptions): Promise<GetJobRunOutput> {
    return this.send<GetJobRunOutput>(
      "GetJobRun",
      "GET",
      P.jobRun,
      { pathParams: { applicationId: input.applicationId, jobRunId: input.jobRunId } },
      options
    );
  }

  /** Creates an application. */
  createApplication(
    input: CreateApplicationInput,
    options?: RequestOptions
  ): Promise<CreateApplicationOutput> {
    return this.send<CreateApplicationOutput>(
      "CreateApplication",
      "POST",
      P.applications,
      { body: input },
      options
    );
  }

  /** Lists applications based on a set of parameters. */
  listApplications(
    input: ListApplicationsInput = {},
    options?: RequestOptions
  ): Promise<ListApplicationsOutput> {
    return this.send<ListApplicationsOutput>(
      "ListApplications",
      "GET",
      P.applications,
      { query: { nextToken: input.nextToken, maxResults: input.maxResults, states: input.states } },
      options
    );
  }

  /** Deletes an application. */
  deleteApplication(
    input: DeleteApplicationInput,
    options?: RequestOptions
  ): Promise<DeleteApplicationOutput> {
    return this.send<DeleteApplicationOutput>(
      "DeleteApplication",
      "DELETE",
      P.application,
      { pathParams: { applicationId: input.applicationId } },
      options
    );
  }

  /** Displays detailed information about a specified application. */
  getApplication(input: GetApplicationInput, options?: RequestOptions): Promise<GetApplicationOutput> {
    return this.send<GetApplicationOutput>(
      "GetApplication",
      "GET",
      P.application,
      { pathParams: { applicationId: input.applicationId } },
      options
    );
  }

  /** Updates a specified application. */
  updateApplication(
    input: UpdateApplicationInput,
    options?: RequestOptions
  ): Promise<UpdateApplicationOutput> {
    const { applicationId, ...body } = input;
    return this.send<UpdateApplicationOutput>(
      "UpdateApplication",
      "PATCH",
      P.application,
      { pathParams: { applicationId }, body },
      options
    );
  }

  /** Creates and returns a URL that you can use to access the application UIs for a job run. */
  getDashboardForJobRun(
    input: GetDashboardForJobRunInput,
    options?: RequestOptions
  ): Promise<GetDashboardForJobRunOutput> {
    return this.send<GetDashboardForJobRunOutput>(
      "GetDashboardForJobRun",
      "GET",
      P.dashboard,
      { pathParams: { applicationId: input.applicationId, jobRunId: input.jobRunId } },
      options
    );
  }

  /** Lists job runs based on a set of parameters. */
  listJobRuns(input: ListJobRunsInput, options?: RequestOptions): Promise<ListJobRunsOutput> {
    return this.send<ListJobRunsOutput>(
      "ListJobRuns",
      "GET",
      P.jobRuns,
      {
        pathParams: { applicationId: input.applicationId },
        query: {
          nextToken: input.nextToken,
          maxResults: input.maxResults,
          createdAtAfter: input.createdAtAfter,
          createdAtBefore: input.createdAtBefore,
          states: input.states,
        },
      },
      options
    );
  }

  /** Starts a job run. */
  startJobRun(input: StartJobRunInput, options?: RequestOptions): Promise<StartJobRunOutput> {
    const { applicationId, ...body } = input;
    return this.send<StartJobRunOutput>(
      "StartJobRun",
      "POST",
      P.jobRuns,
      { pathParams: { applicationId }, body },
      options
    );
  }

  /** Lists the tags assigned to the resources. */
  listTagsForResource(
    input: ListTagsForResourceInput,
    options?: RequestOptions
  ): Promise<ListTagsForResourceOutput> {
    return this.send<ListTagsForResourceOutput>(
      "ListTagsForResource",
      "GET",
      P.tags,
      { pathParams: { resourceArn: input.resourceArn } },
      options
    );
  }

  /** Assigns tags to resources. */
  tagResource(input: TagResourceInput, options?: RequestOptions): Promise<TagResourceOutput> {
    return this.send<TagResourceOutput>(
      "TagResource",
      "POST",
      P.tags,
      { pathParams: { resourceArn: input.resourceArn }, body: { tags: input.tags } },
      options
    );
  }

  /** Starts a specified application and initializes initial capacity if configured. */
  startApplication(
    input: StartApplicationInput,
    options?: RequestOptions
  ): Promise<StartApplicationOutput> {
    return this.send<StartApplicationOutput>(
      "StartApplication",
      "POST",
      P.start,
      { pathParams: { applicationId: input.applicationId } },
      options
    );
  }

  /** Stops a specified application and releases initial capacity if configured. */
  stopApplication(
    input: StopApplicationInput,
    options?: RequestOptions
  ): Promise<StopApplicationOutput> {
    return this.send<StopApplicationOutput>(
      "StopApplication",
      "POST",
      P.stop,
      { pathParams: { applicationId: input.applicationId } },
      options
    );
  }

  /** Removes tags from resources. */
  untagResource(input: UntagResourceInput, options?: RequestOptions): Promise<UntagResourceOutput> {
    return this.send<UntagResourceOutput>(
      "UntagResource",
      "DELETE",
      P.tagKeys,
      { pathParams: { resourceArn: input.resourceArn }, query: { tagKeys: input.tagKeys } },
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: EmrServerlessClientConfig = {}): EmrServerlessClient {
  return new EmrServerlessClient(config);
}
