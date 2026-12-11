import {
  ApiError,
  RETRYABLE_STATUS,
  TokenSource,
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

export { ApiError, RETRYABLE_STATUS, TokenSource, redactSecrets } from "./http";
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

/** Operation identifier of an endpoint. */
export type OperationId = string;

/**
 * Every operation of the OpenAPI document as one compact row:
 * `<METHOD> <path relative to the API version> <operationId>`.
 */
const ROUTES =
  "POST projects/{projectName}/datasets CreateDataset|POST projects/{projectName}/models CreateModel|" +
  "GET projects/{projectName}/models ListModels|POST projects CreateProject|GET projects ListProjects|" +
  "DELETE projects/{projectName}/datasets/{datasetType} DeleteDataset|" +
  "GET projects/{projectName}/datasets/{datasetType} DescribeDataset|" +
  "DELETE projects/{projectName}/models/{modelVersion} DeleteModel|" +
  "GET projects/{projectName}/models/{modelVersion} DescribeModel|" +
  "DELETE projects/{projectName} DeleteProject|GET projects/{projectName} DescribeProject|" +
  "GET projects/{projectName}/modelpackagingjobs/{jobName} DescribeModelPackagingJob|" +
  "POST projects/{projectName}/models/{modelVersion}/detect#Content-Type DetectAnomalies|" +
  "GET projects/{projectName}/datasets/{datasetType}/entries ListDatasetEntries|" +
  "PATCH projects/{projectName}/datasets/{datasetType}/entries UpdateDatasetEntries|" +
  "GET projects/{projectName}/modelpackagingjobs ListModelPackagingJobs|" +
  "POST projects/{projectName}/modelpackagingjobs StartModelPackagingJob|" +
  "GET tags/{resourceArn} ListTagsForResource|POST tags/{resourceArn} TagResource|" +
  "POST projects/{projectName}/models/{modelVersion}/start StartModel|" +
  "POST projects/{projectName}/models/{modelVersion}/stop StopModel|" +
  "DELETE tags/{resourceArn}#tagKeys UntagResource";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.split("|").map((row) => {
  const [method, path, operationId] = row.split(" ") as [string, string, string];
  return { method, path: `/${API_VERSION}/${path}`, operationId };
});

/** Every operation identifier defined by the OpenAPI document. */
export const OPERATION_IDS: readonly OperationId[] = SDK_ENDPOINTS.map((e) => e.operationId);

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

function withClientToken(o: MutationOptions): Record<string, string> {
  const headers: Record<string, string> = { ...o.headers };
  if (o.clientToken !== undefined) {
    headers[CLIENT_TOKEN_HEADER] = o.clientToken;
  }
  return headers;
}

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
    const resolved = pathTemplate.split("#")[0]!.replace(/\{([^}]+)\}/g, (_m, key: string) => {
      const value = pathParams?.[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathParam(value);
    });
    const url = new URL(`${base.origin}${resolved.startsWith("/") ? resolved : `/${resolved}`}`);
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
    const args: CallArgs = { ...options, method: endpoint.method, path: endpoint.path, operationId };
    const raw: unknown = await this.call(args);
    return (raw === undefined || raw === null ? {} : raw) as TOut;
  }

  /** `POST /2020-11-20/projects/{projectName}/datasets` */
  createDataset(r: ProjectRef, input: CreateDatasetRequest, o: MutationOptions = {}): Promise<CreateDatasetResponse> {
    return this.request("CreateDataset", { ...o, pathParams: r, body: input, headers: withClientToken(o) });
  }

  /** `POST /2020-11-20/projects/{projectName}/models` */
  createModel(r: ProjectRef, input: CreateModelRequest, o: MutationOptions = {}): Promise<CreateModelResponse> {
    return this.request("CreateModel", { ...o, pathParams: r, body: input, headers: withClientToken(o) });
  }

  /** `GET /2020-11-20/projects/{projectName}/models` */
  listModels(r: ProjectRef, p: PaginationParams = {}, o: RequestOptions = {}): Promise<ListModelsResponse> {
    return this.request("ListModels", { ...o, pathParams: r, query: p });
  }

  /** `POST /2020-11-20/projects` */
  createProject(input: CreateProjectRequest, o: MutationOptions = {}): Promise<CreateProjectResponse> {
    return this.request("CreateProject", { ...o, body: input, headers: withClientToken(o) });
  }

  /** `GET /2020-11-20/projects` */
  listProjects(p: PaginationParams = {}, o: RequestOptions = {}): Promise<ListProjectsResponse> {
    return this.request("ListProjects", { ...o, query: p });
  }

  /** `DELETE /2020-11-20/projects/{projectName}/datasets/{datasetType}` */
  deleteDataset(r: DatasetRef, o: MutationOptions = {}): Promise<DeleteDatasetResponse> {
    return this.request("DeleteDataset", { ...o, pathParams: r, headers: withClientToken(o), expectEmpty: true });
  }

  /** `GET /2020-11-20/projects/{projectName}/datasets/{datasetType}` */
  describeDataset(r: DatasetRef, o: RequestOptions = {}): Promise<DescribeDatasetResponse> {
    return this.request("DescribeDataset", { ...o, pathParams: r });
  }

  /** `DELETE /2020-11-20/projects/{projectName}/models/{modelVersion}` */
  deleteModel(r: ModelRef, o: MutationOptions = {}): Promise<DeleteModelResponse> {
    return this.request("DeleteModel", { ...o, pathParams: r, headers: withClientToken(o) });
  }

  /** `GET /2020-11-20/projects/{projectName}/models/{modelVersion}` */
  describeModel(r: ModelRef, o: RequestOptions = {}): Promise<DescribeModelResponse> {
    return this.request("DescribeModel", { ...o, pathParams: r });
  }

  /** `DELETE /2020-11-20/projects/{projectName}` */
  deleteProject(r: ProjectRef, o: MutationOptions = {}): Promise<DeleteProjectResponse> {
    return this.request("DeleteProject", { ...o, pathParams: r, headers: withClientToken(o) });
  }

  /** `GET /2020-11-20/projects/{projectName}` */
  describeProject(r: ProjectRef, o: RequestOptions = {}): Promise<DescribeProjectResponse> {
    return this.request("DescribeProject", { ...o, pathParams: r });
  }

  /** `GET /2020-11-20/projects/{projectName}/modelpackagingjobs/{jobName}` */
  describeModelPackagingJob(r: PackagingJobRef, o: RequestOptions = {}): Promise<DescribeModelPackagingJobResponse> {
    return this.request("DescribeModelPackagingJob", { ...o, pathParams: r });
  }

  /** `POST /2020-11-20/projects/{projectName}/models/{modelVersion}/detect#Content-Type` */
  detectAnomalies(
    r: ModelRef,
    contentType: string,
    input: DetectAnomaliesRequest,
    o: RequestOptions = {}
  ): Promise<DetectAnomaliesResponse> {
    const headers: Record<string, string> = { "Content-Type": contentType, ...o.headers };
    return this.request("DetectAnomalies", { signal: o.signal, pathParams: r, body: input, headers });
  }

  /** `GET /2020-11-20/projects/{projectName}/datasets/{datasetType}/entries` */
  listDatasetEntries(
    r: DatasetRef,
    p: ListDatasetEntriesParams = {},
    o: RequestOptions = {}
  ): Promise<ListDatasetEntriesResponse> {
    return this.request("ListDatasetEntries", { ...o, pathParams: r, query: p });
  }

  /** `PATCH /2020-11-20/projects/{projectName}/datasets/{datasetType}/entries` */
  updateDatasetEntries(
    r: DatasetRef,
    input: UpdateDatasetEntriesRequest,
    o: MutationOptions = {}
  ): Promise<UpdateDatasetEntriesResponse> {
    return this.request("UpdateDatasetEntries", { ...o, pathParams: r, body: input, headers: withClientToken(o) });
  }

  /** `GET /2020-11-20/projects/{projectName}/modelpackagingjobs` */
  listModelPackagingJobs(
    r: ProjectRef,
    p: PaginationParams = {},
    o: RequestOptions = {}
  ): Promise<ListModelPackagingJobsResponse> {
    return this.request("ListModelPackagingJobs", { ...o, pathParams: r, query: p });
  }

  /** `POST /2020-11-20/projects/{projectName}/modelpackagingjobs` */
  startModelPackagingJob(
    r: ProjectRef,
    input: StartModelPackagingJobRequest,
    o: MutationOptions = {}
  ): Promise<StartModelPackagingJobResponse> {
    return this.request("StartModelPackagingJob", { ...o, pathParams: r, body: input, headers: withClientToken(o) });
  }

  /** `GET /2020-11-20/tags/{resourceArn}` */
  listTagsForResource(r: ResourceRef, o: RequestOptions = {}): Promise<ListTagsForResourceResponse> {
    return this.request("ListTagsForResource", { ...o, pathParams: r });
  }

  /** `POST /2020-11-20/tags/{resourceArn}` */
  tagResource(r: ResourceRef, input: TagResourceRequest, o: RequestOptions = {}): Promise<TagResourceResponse> {
    return this.request("TagResource", { ...o, pathParams: r, body: input, expectEmpty: true });
  }

  /** `POST /2020-11-20/projects/{projectName}/models/{modelVersion}/start` */
  startModel(r: ModelRef, input: StartModelRequest, o: MutationOptions = {}): Promise<StartModelResponse> {
    return this.request("StartModel", { ...o, pathParams: r, body: input, headers: withClientToken(o) });
  }

  /** `POST /2020-11-20/projects/{projectName}/models/{modelVersion}/stop` */
  stopModel(r: ModelRef, o: MutationOptions = {}): Promise<StopModelResponse> {
    return this.request("StopModel", { ...o, pathParams: r, headers: withClientToken(o) });
  }

  /** `DELETE /2020-11-20/tags/{resourceArn}#tagKeys` */
  untagResource(r: ResourceRef, tagKeys: readonly string[], o: RequestOptions = {}): Promise<UntagResourceResponse> {
    return this.request("UntagResource", { ...o, pathParams: r, query: { tagKeys }, expectEmpty: true });
  }

  /**
   * Execute one request with retries, timeouts and single-flight auth refresh.
   *
   * The bearer credential is re-read on every attempt so a retry after a 401
   * always carries the refreshed token, and the rejected token is handed to
   * {@link TokenSource.invalidate} so concurrent 401s converge on one refresh.
   */
  private async call(a: CallArgs): Promise<unknown> {
    const url = this.buildUrl(a.path, a.pathParams, a.query);
    const payload = a.body === undefined ? undefined : JSON.stringify(a.body);
    const extra = a.headers ?? {};
    let refreshed = false;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      a.signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries({ ...this.headers, ...extra })) {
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

        const response = await this.fetchFn(url, {
          method: a.method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const decoded = decodeBody(await response.text());

        if (response.ok) {
          return a.expectEmpty || decoded.value === undefined ? {} : decoded.value;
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
          redactSecrets(`HTTP ${response.status} for ${a.method} ${a.operationId}${detail}`),
          response.status,
          decoded.value
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt >= this.maxRetries) {
          throw new Error(redactSecrets(error instanceof Error ? error.message : String(error)));
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        a.signal?.removeEventListener("abort", forward);
      }
    }

    throw new Error(`Request failed: ${a.method} ${a.operationId}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const headerDelay = retryAfterMs(response.headers.get("Retry-After"));
    return headerDelay > 0 ? Math.min(headerDelay, MAX_RETRY_AFTER_MS) : this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new LookoutVisionClient(options)`. */
export function createClient(options: ClientOptions = {}): LookoutVisionClient {
  return new LookoutVisionClient(options);
}
