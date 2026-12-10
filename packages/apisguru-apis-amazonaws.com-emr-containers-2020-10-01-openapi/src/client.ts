/**
 * Zero-dependency TypeScript SDK for Amazon EMR Containers (2020-10-01).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. The service speaks a REST-JSON protocol, so each operation
 * maps to one (method, path) pair with JSON request and response bodies.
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

/** Configuration for {@link EmrContainersClient}. */
export interface EmrContainersClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class EmrContainersApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(message);
    this.name = "EmrContainersApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

/** Default AWS region used when none is configured. */
export const DEFAULT_REGION = "us-east-1";
/** Default service endpoint for {@link DEFAULT_REGION}. */
export const DEFAULT_BASE_URL = `https://emr-containers.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Identifier of a virtual cluster, endpoint, job run or job template. */
export type ResourceIdString = string;
/** Amazon Resource Name of an EMR Containers resource. */
export type Arn = string;
/** ISO-8601 timestamp. */
export type DateString = string;
/** Opaque pagination token. */
export type NextToken = string;
/** Idempotency token that distinguishes between repeated calls. */
export type ClientToken = string;
/** Map of tag key to tag value. */
export type TagMap = Record<string, string>;

/** Lifecycle state of a job run. */
export type JobRunState =
  | "PENDING"
  | "SUBMITTED"
  | "RUNNING"
  | "FAILED"
  | "CANCELLED"
  | "CANCEL_PENDING"
  | "COMPLETED";

/** Lifecycle state of a virtual cluster. */
export type VirtualClusterState = "RUNNING" | "TERMINATING" | "TERMINATED" | "ARRESTED";

/** Lifecycle state of a managed endpoint. */
export type EndpointState =
  | "CREATING"
  | "ACTIVE"
  | "TERMINATING"
  | "TERMINATED"
  | "TERMINATED_WITH_ERRORS";

/** Container provider backing a virtual cluster; EKS is the only supported type. */
export type ContainerProviderType = "EKS";

/** Reason an operation on a resource failed. */
export type FailureReason = "INTERNAL_ERROR" | "USER_ERROR" | "VALIDATION_ERROR" | "CLUSTER_UNAVAILABLE";

/** Whether the persistent application UI is enabled for monitoring. */
export type PersistentAppUI = "ENABLED" | "DISABLED";

/** Data type of a job template parameter. */
export type TemplateParameterDataType = "NUMBER" | "STRING";

/** Information about the Amazon EKS cluster behind a virtual cluster. */
export interface EksInfo {
  namespace?: string;
}

/** Container information of a virtual cluster. */
export interface ContainerInfo {
  eksInfo?: EksInfo;
}

/** Container provider of a virtual cluster. */
export interface ContainerProvider {
  type: ContainerProviderType;
  id: string;
  info?: ContainerInfo;
}

/** CloudWatch monitoring settings for a job run. */
export interface CloudWatchMonitoringConfiguration {
  logGroupName: string;
  logStreamNamePrefix?: string;
}

/** Amazon S3 monitoring settings for a job run. */
export interface S3MonitoringConfiguration {
  logUri: string;
}

/** Container log rotation settings. */
export interface ContainerLogRotationConfiguration {
  rotationSize: string;
  maxFilesToKeep: number;
}

/** Monitoring configuration of a job run. */
export interface MonitoringConfiguration {
  persistentAppUI?: PersistentAppUI;
  cloudWatchMonitoringConfiguration?: CloudWatchMonitoringConfiguration;
  s3MonitoringConfiguration?: S3MonitoringConfiguration;
  containerLogRotationConfiguration?: ContainerLogRotationConfiguration;
}

/** One Spark/Hadoop configuration classification. */
export interface Configuration {
  classification: string;
  properties?: Record<string, string>;
  configurations?: Configuration[];
}

/** Configuration overrides applied to a job run or endpoint. */
export interface ConfigurationOverrides {
  applicationConfiguration?: Configuration[];
  monitoringConfiguration?: MonitoringConfiguration;
}

/** Spark submit driver parameters. */
export interface SparkSubmitJobDriver {
  entryPoint: string;
  entryPointArguments?: string[];
  sparkSubmitParameters?: string;
}

/** Spark SQL driver parameters. */
export interface SparkSqlJobDriver {
  entryPoint?: string;
  sparkSqlParameters?: string;
}

/** Driver the job runs on. */
export interface JobDriver {
  sparkSubmitJobDriver?: SparkSubmitJobDriver;
  sparkSqlJobDriver?: SparkSqlJobDriver;
}

/** Retry policy configuration of a job run. */
export interface RetryPolicyConfiguration {
  maxAttempts: number;
}

/** Retry policy execution status of a job run. */
export interface RetryPolicyExecution {
  currentAttemptCount: number;
}

/** Credentials returned by GetManagedEndpointSessionCredentials. */
export interface Credentials {
  token?: string;
}

/** A job template parameter configuration. */
export interface TemplateParameterConfiguration {
  type?: TemplateParameterDataType;
  defaultValue?: string;
}

/** Job run as returned by ListJobRuns and DescribeJobRun. */
export interface JobRun {
  id?: ResourceIdString;
  name?: string;
  virtualClusterId?: ResourceIdString;
  arn?: Arn;
  state?: JobRunState;
  clientToken?: ClientToken;
  executionRoleArn?: string;
  releaseLabel?: string;
  configurationOverrides?: ConfigurationOverrides;
  jobDriver?: JobDriver;
  createdAt?: DateString;
  createdBy?: string;
  finishedAt?: DateString;
  stateDetails?: string;
  failureReason?: FailureReason;
  tags?: TagMap;
  retryPolicyConfiguration?: RetryPolicyConfiguration;
  retryPolicyExecution?: RetryPolicyExecution;
}

/** Job template as returned by ListJobTemplates and DescribeJobTemplate. */
export interface JobTemplate {
  name?: string;
  id?: ResourceIdString;
  arn?: Arn;
  createdAt?: DateString;
  createdBy?: string;
  tags?: TagMap;
  jobTemplateData: JsonObject;
  kmsKeyArn?: string;
  decryptionError?: string;
}

/** Managed endpoint as returned by ListManagedEndpoints and DescribeManagedEndpoint. */
export interface Endpoint {
  id?: ResourceIdString;
  name?: string;
  arn?: Arn;
  virtualClusterId?: ResourceIdString;
  type?: string;
  state?: EndpointState;
  releaseLabel?: string;
  executionRoleArn?: string;
  certificateArn?: string;
  certificateAuthority?: JsonObject;
  configurationOverrides?: ConfigurationOverrides;
  serverUrl?: string;
  createdAt?: DateString;
  securityGroup?: string;
  subnetIds?: string[];
  stateDetails?: string;
  failureReason?: FailureReason;
  tags?: TagMap;
}

/** Virtual cluster as returned by ListVirtualClusters and DescribeVirtualCluster. */
export interface VirtualCluster {
  id?: ResourceIdString;
  name?: string;
  arn?: Arn;
  state?: VirtualClusterState;
  containerProvider?: ContainerProvider;
  createdAt?: DateString;
  tags?: TagMap;
}

/** Pagination parameters shared by every list operation. */
export interface PaginationInput {
  maxResults?: number;
  nextToken?: NextToken;
}

/** Time-window filters shared by list operations. */
export interface CreatedWindow {
  createdAfter?: DateString;
  createdBefore?: DateString;
}

export interface CancelJobRunInput {
  virtualClusterId: string;
  jobRunId: string;
}
export interface CancelJobRunOutput {
  id?: ResourceIdString;
  virtualClusterId?: ResourceIdString;
}

export interface DescribeJobRunInput {
  virtualClusterId: string;
  jobRunId: string;
}
export interface DescribeJobRunOutput {
  jobRun?: JobRun;
}

export interface CreateJobTemplateInput {
  name: string;
  clientToken: ClientToken;
  jobTemplateData: JsonObject;
  tags?: TagMap;
  kmsKeyArn?: string;
}
export interface CreateJobTemplateOutput {
  id?: ResourceIdString;
  name?: string;
  arn?: Arn;
  createdAt?: DateString;
}

export interface ListJobTemplatesInput extends PaginationInput, CreatedWindow {}
export interface ListJobTemplatesOutput {
  templates?: JobTemplate[];
  nextToken?: NextToken;
}

export interface CreateManagedEndpointInput {
  virtualClusterId: string;
  name: string;
  type: string;
  releaseLabel: string;
  executionRoleArn: string;
  clientToken: ClientToken;
  certificateArn?: string;
  configurationOverrides?: ConfigurationOverrides;
  tags?: TagMap;
}
export interface CreateManagedEndpointOutput {
  id?: ResourceIdString;
  name?: string;
  arn?: Arn;
  virtualClusterId?: ResourceIdString;
}

export interface ListManagedEndpointsInput extends PaginationInput, CreatedWindow {
  virtualClusterId: string;
  types?: string[];
  states?: EndpointState[];
}
export interface ListManagedEndpointsOutput {
  endpoints?: Endpoint[];
  nextToken?: NextToken;
}

export interface CreateVirtualClusterInput {
  name: string;
  containerProvider: ContainerProvider;
  clientToken: ClientToken;
  tags?: TagMap;
}
export interface CreateVirtualClusterOutput {
  id?: ResourceIdString;
  name?: string;
  arn?: Arn;
}

export interface ListVirtualClustersInput extends PaginationInput, CreatedWindow {
  containerProviderId?: string;
  containerProviderType?: ContainerProviderType;
  states?: VirtualClusterState[];
}
export interface ListVirtualClustersOutput {
  virtualClusters?: VirtualCluster[];
  nextToken?: NextToken;
}

export interface DeleteJobTemplateInput {
  templateId: string;
}
export interface DeleteJobTemplateOutput {
  id?: ResourceIdString;
}

export interface DescribeJobTemplateInput {
  templateId: string;
}
export interface DescribeJobTemplateOutput {
  jobTemplate?: JobTemplate;
}

export interface DeleteManagedEndpointInput {
  virtualClusterId: string;
  endpointId: string;
}
export interface DeleteManagedEndpointOutput {
  id?: ResourceIdString;
  virtualClusterId?: ResourceIdString;
}

export interface DescribeManagedEndpointInput {
  virtualClusterId: string;
  endpointId: string;
}
export interface DescribeManagedEndpointOutput {
  endpoint?: Endpoint;
}

export interface DeleteVirtualClusterInput {
  virtualClusterId: string;
}
export interface DeleteVirtualClusterOutput {
  id?: ResourceIdString;
}

export interface DescribeVirtualClusterInput {
  virtualClusterId: string;
}
export interface DescribeVirtualClusterOutput {
  virtualCluster?: VirtualCluster;
}

export interface GetManagedEndpointSessionCredentialsInput {
  virtualClusterId: string;
  endpointId: string;
  executionRoleArn: string;
  credentialType: string;
  durationInSeconds?: number;
  logContext?: string;
  clientToken?: ClientToken;
}
export interface GetManagedEndpointSessionCredentialsOutput {
  id?: ResourceIdString;
  credentials?: Credentials;
  expiresAt?: DateString;
}

export interface ListJobRunsInput extends PaginationInput, CreatedWindow {
  virtualClusterId: string;
  name?: string;
  states?: JobRunState[];
}
export interface ListJobRunsOutput {
  jobRuns?: JobRun[];
  nextToken?: NextToken;
}

export interface StartJobRunInput {
  virtualClusterId: string;
  clientToken: ClientToken;
  name?: string;
  executionRoleArn?: string;
  releaseLabel?: string;
  jobDriver?: JobDriver;
  configurationOverrides?: ConfigurationOverrides;
  tags?: TagMap;
  jobTemplateId?: ResourceIdString;
  jobTemplateParameters?: Record<string, string>;
  retryPolicyConfiguration?: RetryPolicyConfiguration;
}
export interface StartJobRunOutput {
  id?: ResourceIdString;
  name?: string;
  arn?: Arn;
  virtualClusterId?: ResourceIdString;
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

export interface UntagResourceInput {
  resourceArn: string;
  tagKeys: string[];
}
export interface UntagResourceOutput extends JsonObject {}

const P = {
  jobRun: "/virtualclusters/{virtualClusterId}/jobruns/{jobRunId}",
  jobTemplates: "/jobtemplates",
  jobTemplate: "/jobtemplates/{templateId}",
  endpoints: "/virtualclusters/{virtualClusterId}/endpoints",
  endpoint: "/virtualclusters/{virtualClusterId}/endpoints/{endpointId}",
  endpointCredentials: "/virtualclusters/{virtualClusterId}/endpoints/{endpointId}/credentials",
  virtualClusters: "/virtualclusters",
  virtualCluster: "/virtualclusters/{virtualClusterId}",
  jobRuns: "/virtualclusters/{virtualClusterId}/jobruns",
  tags: "/tags/{resourceArn}",
  tagKeys: "/tags/{resourceArn}#tagKeys",
} as const;

/** Every (method, path) pair exposed by this SDK, in specification order. */
export const SDK_ENDPOINTS: EndpointSpec[] = [
  { method: "DELETE", path: P.jobRun, operationId: "CancelJobRun" },
  { method: "GET", path: P.jobRun, operationId: "DescribeJobRun" },
  { method: "POST", path: P.jobTemplates, operationId: "CreateJobTemplate" },
  { method: "GET", path: P.jobTemplates, operationId: "ListJobTemplates" },
  { method: "POST", path: P.endpoints, operationId: "CreateManagedEndpoint" },
  { method: "GET", path: P.endpoints, operationId: "ListManagedEndpoints" },
  { method: "POST", path: P.virtualClusters, operationId: "CreateVirtualCluster" },
  { method: "GET", path: P.virtualClusters, operationId: "ListVirtualClusters" },
  { method: "DELETE", path: P.jobTemplate, operationId: "DeleteJobTemplate" },
  { method: "GET", path: P.jobTemplate, operationId: "DescribeJobTemplate" },
  { method: "DELETE", path: P.endpoint, operationId: "DeleteManagedEndpoint" },
  { method: "GET", path: P.endpoint, operationId: "DescribeManagedEndpoint" },
  { method: "DELETE", path: P.virtualCluster, operationId: "DeleteVirtualCluster" },
  { method: "GET", path: P.virtualCluster, operationId: "DescribeVirtualCluster" },
  { method: "POST", path: P.endpointCredentials, operationId: "GetManagedEndpointSessionCredentials" },
  { method: "GET", path: P.jobRuns, operationId: "ListJobRuns" },
  { method: "POST", path: P.jobRuns, operationId: "StartJobRun" },
  { method: "GET", path: P.tags, operationId: "ListTagsForResource" },
  { method: "POST", path: P.tags, operationId: "TagResource" },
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
 * Client for Amazon EMR Containers.
 *
 * Transport concerns (URL building, timeouts, abort signals, retries with
 * backoff) live in one place so each endpoint method stays a thin wrapper.
 */
export class EmrContainersClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: EmrContainersClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://emr-containers.${region}.amazonaws.com`).replace(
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
        if (external?.aborted !== true && RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new EmrContainersApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed,
          errorCode(parsed)
        );
      } catch (error) {
        lastError = error;
        if (error instanceof EmrContainersApiError || external?.aborted === true) {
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
    return this.send<CancelJobRunOutput>("CancelJobRun", "DELETE", P.jobRun, {
      pathParams: { virtualClusterId: input.virtualClusterId, jobRunId: input.jobRunId },
    }, options);
  }

  /** Displays detailed information about a job run. */
  describeJobRun(input: DescribeJobRunInput, options?: RequestOptions): Promise<DescribeJobRunOutput> {
    return this.send<DescribeJobRunOutput>("DescribeJobRun", "GET", P.jobRun, {
      pathParams: { virtualClusterId: input.virtualClusterId, jobRunId: input.jobRunId },
    }, options);
  }

  /** Creates a job template. */
  createJobTemplate(input: CreateJobTemplateInput, options?: RequestOptions): Promise<CreateJobTemplateOutput> {
    const { name, clientToken, jobTemplateData, tags, kmsKeyArn } = input;
    return this.send<CreateJobTemplateOutput>("CreateJobTemplate", "POST", P.jobTemplates, {
      body: { name, clientToken, jobTemplateData, tags, kmsKeyArn },
    }, options);
  }

  /** Lists job templates based on a set of parameters. */
  listJobTemplates(input: ListJobTemplatesInput = {}, options?: RequestOptions): Promise<ListJobTemplatesOutput> {
    return this.send<ListJobTemplatesOutput>("ListJobTemplates", "GET", P.jobTemplates, {
      query: {
        createdAfter: input.createdAfter,
        createdBefore: input.createdBefore,
        maxResults: input.maxResults,
        nextToken: input.nextToken,
      },
    }, options);
  }

  /** Creates a managed endpoint. */
  createManagedEndpoint(input: CreateManagedEndpointInput, options?: RequestOptions): Promise<CreateManagedEndpointOutput> {
    const { virtualClusterId, ...body } = input;
    return this.send<CreateManagedEndpointOutput>("CreateManagedEndpoint", "POST", P.endpoints, {
      pathParams: { virtualClusterId },
      body,
    }, options);
  }

  /** Lists managed endpoints based on a set of parameters. */
  listManagedEndpoints(input: ListManagedEndpointsInput, options?: RequestOptions): Promise<ListManagedEndpointsOutput> {
    return this.send<ListManagedEndpointsOutput>("ListManagedEndpoints", "GET", P.endpoints, {
      pathParams: { virtualClusterId: input.virtualClusterId },
      query: {
        createdBefore: input.createdBefore,
        createdAfter: input.createdAfter,
        types: input.types,
        states: input.states,
        maxResults: input.maxResults,
        nextToken: input.nextToken,
      },
    }, options);
  }

  /** Creates a virtual cluster. */
  createVirtualCluster(input: CreateVirtualClusterInput, options?: RequestOptions): Promise<CreateVirtualClusterOutput> {
    const { name, containerProvider, clientToken, tags } = input;
    return this.send<CreateVirtualClusterOutput>("CreateVirtualCluster", "POST", P.virtualClusters, {
      body: { name, containerProvider, clientToken, tags },
    }, options);
  }

  /** Lists information about the specified virtual cluster. */
  listVirtualClusters(input: ListVirtualClustersInput = {}, options?: RequestOptions): Promise<ListVirtualClustersOutput> {
    return this.send<ListVirtualClustersOutput>("ListVirtualClusters", "GET", P.virtualClusters, {
      query: {
        containerProviderId: input.containerProviderId,
        containerProviderType: input.containerProviderType,
        createdAfter: input.createdAfter,
        createdBefore: input.createdBefore,
        states: input.states,
        maxResults: input.maxResults,
        nextToken: input.nextToken,
      },
    }, options);
  }

  /** Deletes a job template. */
  deleteJobTemplate(input: DeleteJobTemplateInput, options?: RequestOptions): Promise<DeleteJobTemplateOutput> {
    return this.send<DeleteJobTemplateOutput>("DeleteJobTemplate", "DELETE", P.jobTemplate, {
      pathParams: { templateId: input.templateId },
    }, options);
  }

  /** Displays detailed information about a specified job template. */
  describeJobTemplate(input: DescribeJobTemplateInput, options?: RequestOptions): Promise<DescribeJobTemplateOutput> {
    return this.send<DescribeJobTemplateOutput>("DescribeJobTemplate", "GET", P.jobTemplate, {
      pathParams: { templateId: input.templateId },
    }, options);
  }

  /** Deletes a managed endpoint. */
  deleteManagedEndpoint(input: DeleteManagedEndpointInput, options?: RequestOptions): Promise<DeleteManagedEndpointOutput> {
    return this.send<DeleteManagedEndpointOutput>("DeleteManagedEndpoint", "DELETE", P.endpoint, {
      pathParams: { virtualClusterId: input.virtualClusterId, endpointId: input.endpointId },
    }, options);
  }

  /** Displays detailed information about a managed endpoint. */
  describeManagedEndpoint(input: DescribeManagedEndpointInput, options?: RequestOptions): Promise<DescribeManagedEndpointOutput> {
    return this.send<DescribeManagedEndpointOutput>("DescribeManagedEndpoint", "GET", P.endpoint, {
      pathParams: { virtualClusterId: input.virtualClusterId, endpointId: input.endpointId },
    }, options);
  }

  /** Deletes a virtual cluster. */
  deleteVirtualCluster(input: DeleteVirtualClusterInput, options?: RequestOptions): Promise<DeleteVirtualClusterOutput> {
    return this.send<DeleteVirtualClusterOutput>("DeleteVirtualCluster", "DELETE", P.virtualCluster, {
      pathParams: { virtualClusterId: input.virtualClusterId },
    }, options);
  }

  /** Displays detailed information about a specified virtual cluster. */
  describeVirtualCluster(input: DescribeVirtualClusterInput, options?: RequestOptions): Promise<DescribeVirtualClusterOutput> {
    return this.send<DescribeVirtualClusterOutput>("DescribeVirtualCluster", "GET", P.virtualCluster, {
      pathParams: { virtualClusterId: input.virtualClusterId },
    }, options);
  }

  /** Generates a session token to connect to a managed endpoint. */
  getManagedEndpointSessionCredentials(
    input: GetManagedEndpointSessionCredentialsInput,
    options?: RequestOptions
  ): Promise<GetManagedEndpointSessionCredentialsOutput> {
    const { virtualClusterId, endpointId, ...body } = input;
    return this.send<GetManagedEndpointSessionCredentialsOutput>(
      "GetManagedEndpointSessionCredentials",
      "POST",
      P.endpointCredentials,
      { pathParams: { virtualClusterId, endpointId }, body },
      options
    );
  }

  /** Lists job runs based on a set of parameters. */
  listJobRuns(input: ListJobRunsInput, options?: RequestOptions): Promise<ListJobRunsOutput> {
    return this.send<ListJobRunsOutput>("ListJobRuns", "GET", P.jobRuns, {
      pathParams: { virtualClusterId: input.virtualClusterId },
      query: {
        createdBefore: input.createdBefore,
        createdAfter: input.createdAfter,
        name: input.name,
        states: input.states,
        maxResults: input.maxResults,
        nextToken: input.nextToken,
      },
    }, options);
  }

  /** Starts a job run. */
  startJobRun(input: StartJobRunInput, options?: RequestOptions): Promise<StartJobRunOutput> {
    const { virtualClusterId, ...body } = input;
    return this.send<StartJobRunOutput>("StartJobRun", "POST", P.jobRuns, {
      pathParams: { virtualClusterId },
      body,
    }, options);
  }

  /** Lists the tags assigned to a resource. */
  listTagsForResource(input: ListTagsForResourceInput, options?: RequestOptions): Promise<ListTagsForResourceOutput> {
    return this.send<ListTagsForResourceOutput>("ListTagsForResource", "GET", P.tags, {
      pathParams: { resourceArn: input.resourceArn },
    }, options);
  }

  /** Assigns tags to a resource. */
  tagResource(input: TagResourceInput, options?: RequestOptions): Promise<TagResourceOutput> {
    return this.send<TagResourceOutput>("TagResource", "POST", P.tags, {
      pathParams: { resourceArn: input.resourceArn },
      body: { tags: input.tags },
    }, options);
  }

  /** Removes tags from a resource. */
  untagResource(input: UntagResourceInput, options?: RequestOptions): Promise<UntagResourceOutput> {
    return this.send<UntagResourceOutput>("UntagResource", "DELETE", P.tagKeys, {
      pathParams: { resourceArn: input.resourceArn },
      query: { tagKeys: input.tagKeys },
    }, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: EmrContainersClientConfig = {}): EmrContainersClient {
  return new EmrContainersClient(config);
}
