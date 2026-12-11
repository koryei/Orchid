import {
  ApiError,
  RETRYABLE_STATUS,
  TokenSource,
  asResponse,
  decodeBody,
  encodePathParam,
  redactSecrets,
  retryAfterMs,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sleep,
  type FetchLike,
} from "./http";
import { isSafeKey, type PathParams, type Query } from "./query-value";

export { ApiError, TokenSource, redactSecrets } from "./http";
export type { FetchLike } from "./http";
export type { PathParams, Query, QueryValue } from "./query-value";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** API version of the Amazon Lookout for Vision REST API. */
export const API_VERSION = "2020-11-20";

/** Every operation identifier defined by the OpenAPI document. */
export const OPERATION_IDS = [
  "CreateDataset",
  "CreateModel",
  "ListModels",
  "CreateProject",
  "ListProjects",
  "DeleteDataset",
  "DescribeDataset",
  "DeleteModel",
  "DescribeModel",
  "DeleteProject",
  "DescribeProject",
  "DescribeModelPackagingJob",
  "DetectAnomalies",
  "ListDatasetEntries",
  "UpdateDatasetEntries",
  "ListModelPackagingJobs",
  "StartModelPackagingJob",
  "ListTagsForResource",
  "TagResource",
  "StartModel",
  "StopModel",
  "UntagResource",
] as const;

/** Union of all operation identifiers of the API. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/2020-11-20/projects/{projectName}/datasets", operationId: "CreateDataset" },
  { method: "POST", path: "/2020-11-20/projects/{projectName}/models", operationId: "CreateModel" },
  { method: "GET", path: "/2020-11-20/projects/{projectName}/models", operationId: "ListModels" },
  { method: "POST", path: "/2020-11-20/projects", operationId: "CreateProject" },
  { method: "GET", path: "/2020-11-20/projects", operationId: "ListProjects" },
  {
    method: "DELETE",
    path: "/2020-11-20/projects/{projectName}/datasets/{datasetType}",
    operationId: "DeleteDataset",
  },
  {
    method: "GET",
    path: "/2020-11-20/projects/{projectName}/datasets/{datasetType}",
    operationId: "DescribeDataset",
  },
  {
    method: "DELETE",
    path: "/2020-11-20/projects/{projectName}/models/{modelVersion}",
    operationId: "DeleteModel",
  },
  {
    method: "GET",
    path: "/2020-11-20/projects/{projectName}/models/{modelVersion}",
    operationId: "DescribeModel",
  },
  { method: "DELETE", path: "/2020-11-20/projects/{projectName}", operationId: "DeleteProject" },
  { method: "GET", path: "/2020-11-20/projects/{projectName}", operationId: "DescribeProject" },
  {
    method: "GET",
    path: "/2020-11-20/projects/{projectName}/modelpackagingjobs/{jobName}",
    operationId: "DescribeModelPackagingJob",
  },
  {
    method: "POST",
    path: "/2020-11-20/projects/{projectName}/models/{modelVersion}/detect#Content-Type",
    operationId: "DetectAnomalies",
  },
  {
    method: "GET",
    path: "/2020-11-20/projects/{projectName}/datasets/{datasetType}/entries",
    operationId: "ListDatasetEntries",
  },
  {
    method: "PATCH",
    path: "/2020-11-20/projects/{projectName}/datasets/{datasetType}/entries",
    operationId: "UpdateDatasetEntries",
  },
  {
    method: "GET",
    path: "/2020-11-20/projects/{projectName}/modelpackagingjobs",
    operationId: "ListModelPackagingJobs",
  },
  {
    method: "POST",
    path: "/2020-11-20/projects/{projectName}/modelpackagingjobs",
    operationId: "StartModelPackagingJob",
  },
  { method: "GET", path: "/2020-11-20/tags/{resourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/2020-11-20/tags/{resourceArn}", operationId: "TagResource" },
  {
    method: "POST",
    path: "/2020-11-20/projects/{projectName}/models/{modelVersion}/start",
    operationId: "StartModel",
  },
  {
    method: "POST",
    path: "/2020-11-20/projects/{projectName}/models/{modelVersion}/stop",
    operationId: "StopModel",
  },
  { method: "DELETE", path: "/2020-11-20/tags/{resourceArn}#tagKeys", operationId: "UntagResource" },
];

/** A key/value pair attached to a Lookout for Vision model. */
export interface Tag {
  readonly Key: string;
  readonly Value: string;
}

/** The type of a dataset: `train` or `test`. */
export type DatasetType = "train" | "test";

/** Status of a dataset. */
export type DatasetStatus =
  | "CREATE_IN_PROGRESS"
  | "CREATE_COMPLETE"
  | "CREATE_FAILED"
  | "UPDATE_IN_PROGRESS"
  | "UPDATE_COMPLETE"
  | "UPDATE_FAILED_ROLLBACK_IN_PROGRESS"
  | "UPDATE_FAILED_ROLLBACK_COMPLETE"
  | "DELETE_IN_PROGRESS"
  | "DELETE_COMPLETE"
  | "DELETE_FAILED";

/** Status of a model. */
export type ModelStatus =
  | "TRAINING"
  | "TRAINED"
  | "TRAINING_FAILED"
  | "STARTING_HOSTING"
  | "HOSTED"
  | "HOSTING_FAILED"
  | "STOPPING_HOSTING"
  | "SYSTEM_UPDATING"
  | "DELETING";

/** Hosting status of a model. */
export type ModelHostingStatus =
  | "STARTING_HOSTING"
  | "HOSTED"
  | "HOSTING_FAILED"
  | "STOPPING_HOSTING"
  | "SYSTEM_UPDATING";

/** Status of a model packaging job. */
export type ModelPackagingJobStatus = "CREATED" | "RUNNING" | "SUCCEEDED" | "FAILED";

/** An S3 location used for input or output. */
export interface S3Location {
  readonly Bucket: string;
  readonly Prefix?: string;
}

/** The S3 location where training output is saved. */
export interface OutputS3Object {
  readonly Bucket: string;
  readonly Key: string;
}

/** Evaluation performance of a trained model. */
export interface ModelPerformance {
  readonly F1Score?: number;
  readonly Recall?: number;
  readonly Precision?: number;
}

/** Metadata about a dataset. */
export interface DatasetMetadata {
  readonly DatasetType?: DatasetType;
  readonly CreationTimestamp?: string;
  readonly Status?: DatasetStatus;
  readonly StatusMessage?: string;
}

/** Statistics about the images of a dataset. */
export interface DatasetImageStats {
  readonly Total?: number;
  readonly Labeled?: number;
  readonly Normal?: number;
  readonly Anomaly?: number;
}

/** Full description of a dataset. */
export interface DatasetDescription {
  readonly ProjectName?: string;
  readonly DatasetType?: DatasetType;
  readonly CreationTimestamp?: string;
  readonly LastUpdatedTimestamp?: string;
  readonly Status?: DatasetStatus;
  readonly StatusMessage?: string;
  readonly ImageStats?: DatasetImageStats;
}

/** Metadata about a project. */
export interface ProjectMetadata {
  readonly ProjectArn?: string;
  readonly ProjectName?: string;
  readonly CreationTimestamp?: string;
}

/** Full description of a project. */
export interface ProjectDescription {
  readonly ProjectArn?: string;
  readonly ProjectName?: string;
  readonly CreationTimestamp?: string;
  readonly Datasets?: readonly DatasetMetadata[];
}

/** Metadata about a model version. */
export interface ModelMetadata {
  readonly CreationTimestamp?: string;
  readonly ModelVersion?: string;
  readonly ModelArn?: string;
  readonly Description?: string;
  readonly Status?: ModelStatus;
  readonly StatusMessage?: string;
  readonly Performance?: ModelPerformance;
}

/** Configuration of the location where training results are stored. */
export interface OutputConfig {
  readonly S3Location: S3Location;
}

/** Full description of a model version. */
export interface ModelDescription {
  readonly ModelVersion?: string;
  readonly ModelArn?: string;
  readonly CreationTimestamp?: string;
  readonly Description?: string;
  readonly Status?: ModelStatus;
  readonly StatusMessage?: string;
  readonly Performance?: ModelPerformance;
  readonly OutputConfig?: OutputConfig;
  readonly EvaluationManifest?: OutputS3Object;
  readonly EvaluationResult?: OutputS3Object;
  readonly EvaluationEndTimestamp?: string;
  readonly KmsKeyId?: string;
  readonly MinInferenceUnits?: number;
  readonly MaxInferenceUnits?: number;
}

/** Metadata of a model packaging job. */
export interface ModelPackagingJobMetadata {
  readonly JobName?: string;
  readonly ProjectName?: string;
  readonly ModelVersion?: string;
  readonly ModelPackagingJobDescription?: string;
  readonly ModelPackagingMethod?: string;
  readonly Status?: ModelPackagingJobStatus;
  readonly StatusMessage?: string;
  readonly CreationTimestamp?: string;
  readonly LastUpdatedTimestamp?: string;
}

/** Target platform of a Greengrass component. */
export interface TargetPlatform {
  readonly Os: "LINUX";
  readonly Arch: "ARM64" | "X86_64";
  readonly Accelerator?: "NVIDIA";
}

/** Configuration of an AWS IoT Greengrass component. */
export interface GreengrassConfiguration {
  readonly CompilerOptions?: string;
  readonly TargetDevice?: "jetson_xavier";
  readonly TargetPlatform?: TargetPlatform;
  readonly S3OutputLocation: S3Location;
  readonly ComponentName: string;
  readonly ComponentVersion?: string;
  readonly ComponentDescription?: string;
  readonly Tags?: readonly Tag[];
}

/** Configuration of a model packaging job. */
export interface ModelPackagingConfiguration {
  readonly Greengrass: GreengrassConfiguration;
}

/** Output details of a model packaging job. */
export interface GreengrassOutputDetails {
  readonly ComponentVersionArn?: string;
  readonly ComponentName?: string;
  readonly ComponentVersion?: string;
}

/** Full description of a model packaging job. */
export interface ModelPackagingDescription {
  readonly JobName?: string;
  readonly ProjectName?: string;
  readonly ModelVersion?: string;
  readonly ModelPackagingConfiguration?: ModelPackagingConfiguration;
  readonly ModelPackagingJobDescription?: string;
  readonly ModelPackagingMethod?: string;
  readonly ModelPackagingOutputDetails?: { readonly Greengrass?: GreengrassOutputDetails };
  readonly Status?: ModelPackagingJobStatus;
  readonly StatusMessage?: string;
  readonly CreationTimestamp?: string;
  readonly LastUpdatedTimestamp?: string;
}

/** Pixel mask information for an anomaly type. */
export interface PixelAnomaly {
  readonly TotalPercentageArea?: number;
  readonly Color?: string;
}

/** Information about an anomaly type found by a segmentation model. */
export interface Anomaly {
  readonly Name?: string;
  readonly PixelAnomaly?: PixelAnomaly;
}

/** Result of a `DetectAnomalies` call. */
export interface DetectAnomalyResult {
  readonly Source?: { readonly Type?: string };
  readonly IsAnomalous?: boolean;
  readonly Confidence?: number;
  readonly Anomalies?: readonly Anomaly[];
  readonly AnomalyMask?: string;
}

/** Response of `CreateDataset`. */
export interface CreateDatasetResponse {
  readonly DatasetMetadata?: DatasetMetadata;
}

/** Response of `CreateModel`. */
export interface CreateModelResponse {
  readonly ModelMetadata?: ModelMetadata;
}

/** Response of `ListModels`. */
export interface ListModelsResponse {
  readonly Models?: readonly ModelMetadata[];
  readonly NextToken?: string;
}

/** Response of `CreateProject`. */
export interface CreateProjectResponse {
  readonly ProjectMetadata?: ProjectMetadata;
}

/** Response of `ListProjects`. */
export interface ListProjectsResponse {
  readonly Projects?: readonly ProjectMetadata[];
  readonly NextToken?: string;
}

/** Response of `DeleteDataset`. */
export type DeleteDatasetResponse = Record<string, never>;

/** Response of `DescribeDataset`. */
export interface DescribeDatasetResponse {
  readonly DatasetDescription?: DatasetDescription;
}

/** Response of `DeleteModel`. */
export interface DeleteModelResponse {
  readonly ModelArn?: string;
}

/** Response of `DescribeModel`. */
export interface DescribeModelResponse {
  readonly ModelDescription?: ModelDescription;
}

/** Response of `DeleteProject`. */
export interface DeleteProjectResponse {
  readonly ProjectArn?: string;
}

/** Response of `DescribeProject`. */
export interface DescribeProjectResponse {
  readonly ProjectDescription?: ProjectDescription;
}

/** Response of `DescribeModelPackagingJob`. */
export interface DescribeModelPackagingJobResponse {
  readonly ModelPackagingDescription?: ModelPackagingDescription;
}

/** Response of `DetectAnomalies`. */
export interface DetectAnomaliesResponse {
  readonly DetectAnomalyResult?: DetectAnomalyResult;
}

/** Response of `ListDatasetEntries`. */
export interface ListDatasetEntriesResponse {
  readonly DatasetEntries?: readonly string[];
  readonly NextToken?: string;
}

/** Response of `UpdateDatasetEntries`. */
export interface UpdateDatasetEntriesResponse {
  readonly Status?: DatasetStatus;
}

/** Response of `ListModelPackagingJobs`. */
export interface ListModelPackagingJobsResponse {
  readonly ModelPackagingJobs?: readonly ModelPackagingJobMetadata[];
  readonly NextToken?: string;
}

/** Response of `StartModelPackagingJob`. */
export interface StartModelPackagingJobResponse {
  readonly JobName?: string;
}

/** Response of `ListTagsForResource`. */
export interface ListTagsForResourceResponse {
  readonly Tags?: readonly Tag[];
}

/** Response of `TagResource`. */
export type TagResourceResponse = Record<string, never>;

/** Response of `StartModel`. */
export interface StartModelResponse {
  readonly Status?: ModelHostingStatus;
}

/** Response of `StopModel`. */
export interface StopModelResponse {
  readonly Status?: ModelHostingStatus;
}

/** Response of `UntagResource`. */
export type UntagResourceResponse = Record<string, never>;

/** Location of the manifest used by `CreateDataset`. */
export interface DatasetGroundTruthManifest {
  readonly S3Object?: {
    readonly Bucket: string;
    readonly Key: string;
    readonly VersionId?: string;
  };
}

/** Source of a dataset. */
export interface DatasetSource {
  readonly GroundTruthManifest?: DatasetGroundTruthManifest;
}

/** Body of `CreateDataset`. */
export interface CreateDatasetRequest {
  readonly DatasetType: DatasetType;
  readonly DatasetSource?: DatasetSource;
}

/** Body of `CreateModel`. */
export interface CreateModelRequest {
  readonly Description?: string;
  readonly OutputConfig: OutputConfig;
  readonly KmsKeyId?: string;
  readonly Tags?: readonly Tag[];
}

/** Body of `CreateProject`. */
export interface CreateProjectRequest {
  readonly ProjectName: string;
}

/** Body of `DetectAnomalies`. */
export interface DetectAnomaliesRequest {
  readonly Body: string;
}

/** Body of `UpdateDatasetEntries`. */
export interface UpdateDatasetEntriesRequest {
  readonly Changes: string;
}

/** Body of `StartModelPackagingJob`. */
export interface StartModelPackagingJobRequest {
  readonly ModelVersion: string;
  readonly JobName?: string;
  readonly Configuration: ModelPackagingConfiguration;
  readonly Description?: string;
}

/** Body of `TagResource`. */
export interface TagResourceRequest {
  readonly Tags: readonly Tag[];
}

/** Body of `StartModel`. */
export interface StartModelRequest {
  readonly MinInferenceUnits: number;
  readonly MaxInferenceUnits?: number;
}

/** Pagination parameters shared by list operations. */
export interface PaginationParams extends Query {
  readonly nextToken?: string;
  readonly maxResults?: number;
  readonly MaxResults?: string;
  readonly NextToken?: string;
}

/** Query parameters of `ListDatasetEntries`. */
export interface ListDatasetEntriesParams extends PaginationParams {
  readonly labeled?: boolean;
  readonly anomalyClass?: string;
  readonly createdBefore?: string;
  readonly createdAfter?: string;
  readonly sourceRefContains?: string;
}

/** Constructor options for {@link LookoutVisionClient}. */
export interface ClientOptions {
  /** API base URL, defaults to the regional Lookout for Vision endpoint. */
  readonly baseUrl?: string;
  /** AWS region used to derive the default base URL (default `us-east-1`). */
  readonly region?: string;
  /** Extra headers merged into every request. */
  readonly headers?: Readonly<Record<string, string>>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  readonly timeoutMs?: number;
  /** Retries for 429/500/502/503/504 and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  readonly baseDelayMs?: number;
  /** Optional bearer credential provider, refreshed single-flight on 401. */
  readonly tokenProvider?: () => Promise<string>;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly headers?: Readonly<Record<string, string>>;
}

/** Per-call options for mutating operations accepting an idempotency token. */
export interface MutationOptions extends RequestOptions {
  readonly clientToken?: string;
}

/** Options accepted by {@link LookoutVisionClient.request}. */
export interface DispatchOptions extends RequestOptions {
  readonly pathParams?: PathParams;
  readonly query?: Query;
  readonly body?: unknown;
  readonly expectEmpty?: boolean;
}

const DEFAULT_REGION = "us-east-1";
const CLIENT_TOKEN_HEADER = "X-Amzn-Client-Token";
const MAX_RETRY_AFTER_MS = 2_000;

function defaultBaseUrl(region: string): string {
  return `https://lookoutvision.${region}.amazonaws.com`;
}

interface CallArgs {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly pathParams?: PathParams;
  readonly query?: Query;
  readonly body?: unknown;
  readonly headers?: Readonly<Record<string, string>>;
  readonly signal?: AbortSignal;
  readonly expectEmpty?: boolean;
}

/** Path parameters of the project-scoped operations. */
export type ProjectRef = { readonly projectName: string };

/** Path parameters of the dataset-scoped operations. */
export type DatasetRef = { readonly projectName: string; readonly datasetType: DatasetType | string };

/** Path parameters of the model-scoped operations. */
export type ModelRef = { readonly projectName: string; readonly modelVersion: string };

/** Path parameters of the model packaging job operations. */
export type PackagingJobRef = { readonly projectName: string; readonly jobName: string };

/** Path parameters of the tagging operations. */
export type ResourceRef = { readonly resourceArn: string };

/**
 * Typed client for the Amazon Lookout for Vision API.
 *
 * @example
 * const client = new LookoutVisionClient({ region: "eu-west-1" });
 * const { Projects } = await client.listProjects({ maxResults: 10 });
 */
export class LookoutVisionClient {
  readonly baseUrl: string;
  readonly region: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly tokens: TokenSource | null;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.region = options.region ?? DEFAULT_REGION;
    this.baseUrl = options.baseUrl ?? defaultBaseUrl(this.region);
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.tokens = options.tokenProvider ? new TokenSource(options.tokenProvider) : null;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * Path templates are expanded with {@link encodePathParam} and any
   * `#fragment` marker carried by the OpenAPI path is dropped from the request
   * target (its values travel as query parameters or headers).
   */
  buildUrl(pathTemplate: string, pathParams?: PathParams, query?: Query): URL {
    const base = new URL(this.baseUrl.endsWith("/") ? this.baseUrl : `${this.baseUrl}/`);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    if (base.username !== "" || base.password !== "") {
      throw new Error("URL credentials are not allowed (SSRF blocked)");
    }
    const rawPath = pathTemplate.split("#")[0] ?? pathTemplate;
    const resolved = rawPath.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams?.[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathParam(value);
    });
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (!isSafeKey(key) || value === undefined || value === null || value === "") {
        continue;
      }
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
      } else {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Low-level typed dispatch for any operation in {@link SDK_ENDPOINTS}. */
  async request<TOut = Record<string, unknown>>(
    operationId: OperationId,
    options: DispatchOptions = {}
  ): Promise<TOut> {
    const endpoint = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!endpoint) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    const args: CallArgs = {
      method: endpoint.method,
      path: endpoint.path,
      operationId,
      pathParams: options.pathParams,
      query: options.query,
      body: options.body,
      headers: options.headers,
      signal: options.signal,
      expectEmpty: options.expectEmpty,
    };
    return asResponse<TOut>(await this.call(args));
  }

  /** `POST /2020-11-20/projects/{projectName}/datasets` */
  async createDataset(
    ref: ProjectRef,
    input: CreateDatasetRequest,
    options: MutationOptions = {}
  ): Promise<CreateDatasetResponse> {
    return this.request("CreateDataset", {
      ...options,
      pathParams: ref,
      body: input,
      headers: withClientToken(options),
    });
  }

  /** `POST /2020-11-20/projects/{projectName}/models` */
  async createModel(
    ref: ProjectRef,
    input: CreateModelRequest,
    options: MutationOptions = {}
  ): Promise<CreateModelResponse> {
    return this.request("CreateModel", {
      ...options,
      pathParams: ref,
      body: input,
      headers: withClientToken(options),
    });
  }

  /** `GET /2020-11-20/projects/{projectName}/models` */
  async listModels(
    ref: ProjectRef,
    params: PaginationParams = {},
    options: RequestOptions = {}
  ): Promise<ListModelsResponse> {
    return this.request("ListModels", { ...options, pathParams: ref, query: params });
  }

  /** `POST /2020-11-20/projects` */
  async createProject(
    input: CreateProjectRequest,
    options: MutationOptions = {}
  ): Promise<CreateProjectResponse> {
    return this.request("CreateProject", {
      ...options,
      body: input,
      headers: withClientToken(options),
    });
  }

  /** `GET /2020-11-20/projects` */
  async listProjects(
    params: PaginationParams = {},
    options: RequestOptions = {}
  ): Promise<ListProjectsResponse> {
    return this.request("ListProjects", { ...options, query: params });
  }

  /** `DELETE /2020-11-20/projects/{projectName}/datasets/{datasetType}` */
  async deleteDataset(
    ref: DatasetRef,
    options: MutationOptions = {}
  ): Promise<DeleteDatasetResponse> {
    return this.request("DeleteDataset", {
      ...options,
      pathParams: ref,
      headers: withClientToken(options),
      expectEmpty: true,
    });
  }

  /** `GET /2020-11-20/projects/{projectName}/datasets/{datasetType}` */
  async describeDataset(
    ref: DatasetRef,
    options: RequestOptions = {}
  ): Promise<DescribeDatasetResponse> {
    return this.request("DescribeDataset", { ...options, pathParams: ref });
  }

  /** `DELETE /2020-11-20/projects/{projectName}/models/{modelVersion}` */
  async deleteModel(ref: ModelRef, options: MutationOptions = {}): Promise<DeleteModelResponse> {
    return this.request("DeleteModel", {
      ...options,
      pathParams: ref,
      headers: withClientToken(options),
    });
  }

  /** `GET /2020-11-20/projects/{projectName}/models/{modelVersion}` */
  async describeModel(
    ref: ModelRef,
    options: RequestOptions = {}
  ): Promise<DescribeModelResponse> {
    return this.request("DescribeModel", { ...options, pathParams: ref });
  }

  /** `DELETE /2020-11-20/projects/{projectName}` */
  async deleteProject(
    ref: ProjectRef,
    options: MutationOptions = {}
  ): Promise<DeleteProjectResponse> {
    return this.request("DeleteProject", {
      ...options,
      pathParams: ref,
      headers: withClientToken(options),
    });
  }

  /** `GET /2020-11-20/projects/{projectName}` */
  async describeProject(
    ref: ProjectRef,
    options: RequestOptions = {}
  ): Promise<DescribeProjectResponse> {
    return this.request("DescribeProject", { ...options, pathParams: ref });
  }

  /** `GET /2020-11-20/projects/{projectName}/modelpackagingjobs/{jobName}` */
  async describeModelPackagingJob(
    ref: PackagingJobRef,
    options: RequestOptions = {}
  ): Promise<DescribeModelPackagingJobResponse> {
    return this.request("DescribeModelPackagingJob", { ...options, pathParams: ref });
  }

  /** `POST /2020-11-20/projects/{projectName}/models/{modelVersion}/detect#Content-Type` */
  async detectAnomalies(
    ref: ModelRef,
    contentType: string,
    input: DetectAnomaliesRequest,
    options: RequestOptions = {}
  ): Promise<DetectAnomaliesResponse> {
    const headers: Record<string, string> = { "Content-Type": contentType, ...options.headers };
    return this.request("DetectAnomalies", {
      signal: options.signal,
      pathParams: ref,
      body: input,
      headers,
    });
  }

  /** `GET /2020-11-20/projects/{projectName}/datasets/{datasetType}/entries` */
  async listDatasetEntries(
    ref: DatasetRef,
    params: ListDatasetEntriesParams = {},
    options: RequestOptions = {}
  ): Promise<ListDatasetEntriesResponse> {
    return this.request("ListDatasetEntries", { ...options, pathParams: ref, query: params });
  }

  /** `PATCH /2020-11-20/projects/{projectName}/datasets/{datasetType}/entries` */
  async updateDatasetEntries(
    ref: DatasetRef,
    input: UpdateDatasetEntriesRequest,
    options: MutationOptions = {}
  ): Promise<UpdateDatasetEntriesResponse> {
    return this.request("UpdateDatasetEntries", {
      ...options,
      pathParams: ref,
      body: input,
      headers: withClientToken(options),
    });
  }

  /** `GET /2020-11-20/projects/{projectName}/modelpackagingjobs` */
  async listModelPackagingJobs(
    ref: ProjectRef,
    params: PaginationParams = {},
    options: RequestOptions = {}
  ): Promise<ListModelPackagingJobsResponse> {
    return this.request("ListModelPackagingJobs", { ...options, pathParams: ref, query: params });
  }

  /** `POST /2020-11-20/projects/{projectName}/modelpackagingjobs` */
  async startModelPackagingJob(
    ref: ProjectRef,
    input: StartModelPackagingJobRequest,
    options: MutationOptions = {}
  ): Promise<StartModelPackagingJobResponse> {
    return this.request("StartModelPackagingJob", {
      ...options,
      pathParams: ref,
      body: input,
      headers: withClientToken(options),
    });
  }

  /** `GET /2020-11-20/tags/{resourceArn}` */
  async listTagsForResource(
    ref: ResourceRef,
    options: RequestOptions = {}
  ): Promise<ListTagsForResourceResponse> {
    return this.request("ListTagsForResource", { ...options, pathParams: ref });
  }

  /** `POST /2020-11-20/tags/{resourceArn}` */
  async tagResource(
    ref: ResourceRef,
    input: TagResourceRequest,
    options: RequestOptions = {}
  ): Promise<TagResourceResponse> {
    return this.request("TagResource", {
      ...options,
      pathParams: ref,
      body: input,
      expectEmpty: true,
    });
  }

  /** `POST /2020-11-20/projects/{projectName}/models/{modelVersion}/start` */
  async startModel(
    ref: ModelRef,
    input: StartModelRequest,
    options: MutationOptions = {}
  ): Promise<StartModelResponse> {
    return this.request("StartModel", {
      ...options,
      pathParams: ref,
      body: input,
      headers: withClientToken(options),
    });
  }

  /** `POST /2020-11-20/projects/{projectName}/models/{modelVersion}/stop` */
  async stopModel(ref: ModelRef, options: MutationOptions = {}): Promise<StopModelResponse> {
    return this.request("StopModel", {
      ...options,
      pathParams: ref,
      headers: withClientToken(options),
    });
  }

  /** `DELETE /2020-11-20/tags/{resourceArn}#tagKeys` */
  async untagResource(
    ref: ResourceRef,
    tagKeys: readonly string[],
    options: RequestOptions = {}
  ): Promise<UntagResourceResponse> {
    return this.request("UntagResource", {
      ...options,
      pathParams: ref,
      query: { tagKeys },
      expectEmpty: true,
    });
  }

  /**
   * Execute one request with retries, timeouts and single-flight auth refresh.
   *
   * The bearer credential is re-read on every attempt so a retry after a 401
   * always carries the refreshed token, and the rejected token is handed to
   * {@link TokenSource.invalidate} so concurrent 401s converge on one refresh.
   */
  private async call(args: CallArgs): Promise<unknown> {
    const url = this.buildUrl(args.path, args.pathParams, args.query);
    const payload = args.body === undefined ? undefined : JSON.stringify(args.body);
    const extraHeaders = args.headers ?? {};
    let lastError: unknown = null;
    let refreshed = false;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      let timer: ReturnType<typeof setTimeout> | undefined;
      let onAbort: (() => void) | undefined;
      const aborted = new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => {
          controller.abort();
          reject(new Error(`Request timed out after ${this.timeoutMs}ms`));
        }, this.timeoutMs);
        onAbort = () => {
          controller.abort();
          reject(new Error("Request aborted"));
        };
        if (args.signal?.aborted === true) {
          onAbort();
          return;
        }
        args.signal?.addEventListener("abort", onAbort, { once: true });
      });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries({ ...this.headers, ...extraHeaders })) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined && !headers.has("Content-Type")) {
          headers.set("Content-Type", "application/json");
        }
        let bearer: string | null = null;
        if (this.tokens !== null && !headers.has("Authorization")) {
          bearer = await this.tokens.get();
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${bearer}`));
        }

        const response = await Promise.race([
          this.fetchFn(url, {
            method: args.method,
            headers,
            body: payload,
            signal: controller.signal,
          }),
          aborted,
        ]);
        const decoded = decodeBody(await response.text());

        if (response.ok) {
          if (args.expectEmpty || decoded.value === undefined) {
            return {};
          }
          return decoded.value;
        }
        if (response.status === 401 && this.tokens !== null && !refreshed) {
          refreshed = true;
          this.tokens.invalidate(bearer ?? undefined);
          continue;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        const detail = decoded.isJson ? "" : ` (non-JSON body: ${String(decoded.value).slice(0, 80)})`;
        throw new ApiError(
          redactSecrets(`HTTP ${response.status} for ${args.method} ${args.operationId}${detail}`),
          response.status,
          decoded.value
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw new Error(redactSecrets(error instanceof Error ? error.message : String(error)));
      } finally {
        if (timer !== undefined) {
          clearTimeout(timer);
        }
        if (onAbort !== undefined) {
          args.signal?.removeEventListener("abort", onAbort);
        }
      }
    }

    if (lastError instanceof Error) {
      throw new Error(redactSecrets(lastError.message));
    }
    throw new Error(`Request failed: ${args.method} ${args.operationId}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const headerDelay = retryAfterMs(response.headers.get("Retry-After"));
    if (headerDelay > 0) {
      return Math.min(headerDelay, MAX_RETRY_AFTER_MS);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

function withClientToken(options: MutationOptions): Record<string, string> {
  const headers: Record<string, string> = { ...options.headers };
  if (options.clientToken !== undefined) {
    headers[CLIENT_TOKEN_HEADER] = options.clientToken;
  }
  return headers;
}

/** Convenience factory mirroring `new LookoutVisionClient(options)`. */
export function createClient(options: ClientOptions = {}): LookoutVisionClient {
  return new LookoutVisionClient(options);
}
