/**
 * Zero-dependency TypeScript SDK for the Amazon Elastic Transcoder API
 * (2012-09-25).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a thin typed wrapper over one shared
 * transport that resolves the OpenAPI path template, query parameters and
 * JSON body described by
 * `specs/valid/apisguru-apis-amazonaws.com-elastictranscoder-2012-09-25-openapi.json`.
 */
import { appendQuery, fillPath, resolveSameOrigin, type QueryParams } from "./url";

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

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link ElasticTranscoderClient}. */
export interface ElasticTranscoderClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class ElasticTranscoderApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ElasticTranscoderApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://elastictranscoder.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const SERVICE_TARGET = "ElasticTranscoder_20120925";

/** Elastic Transcoder resource identifier, e.g. `1620665862771-gcwvn7`. */
export type Id = string;
/** Pipeline or preset name, limited to 40 characters. */
export type Name = string;
/** Amazon S3 bucket name. */
export type BucketName = string;
/** IAM role ARN used by the pipeline. */
export type Role = string;
/** Pagination token returned by a truncated list response. */
export type PageToken = string;
/** API error code returned by the service. */
export type ErrorCode = string;
/** Human readable API error message. */
export type ErrorMessage = string;

/** One S3 permission grant applied to transcoded files. */
export interface Permission {
  GranteeType?: "Canonical" | "Email" | "Group";
  Grantee?: string;
  Access?: Array<"FullControl" | "Read" | "ReadAcp" | "WriteAcp">;
}

/** Output bucket configuration for a pipeline. */
export interface PipelineOutputConfig {
  Bucket?: BucketName;
  StorageClass?: "Standard" | "ReducedRedundancy";
  Permissions?: Permission[];
}

/** Amazon SNS topics notified about job status changes. */
export interface Notifications {
  Progressing?: string;
  Completed?: string;
  Warning?: string;
  Error?: string;
}

/** Pipeline resource returned by the API. */
export interface Pipeline {
  Id?: Id;
  Arn?: string;
  Name?: Name;
  Status?: "Active" | "Paused";
  InputBucket?: BucketName;
  OutputBucket?: BucketName;
  Role?: Role;
  AwsKmsKeyArn?: string;
  Notifications?: Notifications;
  ContentConfig?: PipelineOutputConfig;
  ThumbnailConfig?: PipelineOutputConfig;
}

/** Warning emitted when pipeline resources live in another region. */
export interface Warning {
  Code?: ErrorCode;
  Message?: ErrorMessage;
}

/** Preset resource returned by the API. */
export interface Preset {
  Id?: Id;
  Arn?: string;
  Name?: Name;
  Description?: string;
  Container?: string;
  Audio?: JsonObject;
  Video?: JsonObject;
  Thumbnails?: JsonObject;
  Type?: "Custom" | "System";
}

/** Job resource returned by the API. */
export interface Job {
  Id?: Id;
  Arn?: string;
  PipelineId?: Id;
  Input?: JsonObject;
  Inputs?: JsonObject[];
  Output?: JsonObject;
  Outputs?: JsonObject[];
  OutputKeyPrefix?: string;
  Playlists?: JsonObject[];
  Status?: "Submitted" | "Progressing" | "Complete" | "Canceled" | "Error";
  Timing?: JsonObject;
  UserMetadata?: Record<string, string>;
}

/** Response of CancelJob. */
export interface CancelJobResponse {
  [key: string]: unknown;
}

/** Response of CreateJob. */
export interface CreateJobResponse {
  Job?: Job;
}

/** Response of ReadJob. */
export interface ReadJobResponse {
  Job?: Job;
}

/** Response of CreatePipeline. */
export interface CreatePipelineResponse {
  Pipeline?: Pipeline;
  Warnings?: Warning[];
}

/** Response of DeletePipeline. */
export interface DeletePipelineResponse {
  [key: string]: unknown;
}

/** Response of ReadPipeline. */
export interface ReadPipelineResponse {
  Pipeline?: Pipeline;
  Warnings?: Warning[];
}

/** Response of UpdatePipeline. */
export interface UpdatePipelineResponse {
  Pipeline?: Pipeline;
  Warnings?: Warning[];
}

/** Response of UpdatePipelineNotifications. */
export interface UpdatePipelineNotificationsResponse {
  Pipeline?: Pipeline;
}

/** Response of UpdatePipelineStatus. */
export interface UpdatePipelineStatusResponse {
  Pipeline?: Pipeline;
}

/** Response of ListPipelines. */
export interface ListPipelinesResponse {
  Pipelines?: Pipeline[];
  NextPageToken?: PageToken;
}

/** Response of CreatePreset. */
export interface CreatePresetResponse {
  Preset?: Preset;
  Warning?: string;
}

/** Response of DeletePreset. */
export interface DeletePresetResponse {
  [key: string]: unknown;
}

/** Response of ReadPreset. */
export interface ReadPresetResponse {
  Preset?: Preset;
}

/** Response of ListPresets. */
export interface ListPresetsResponse {
  Presets?: Preset[];
  NextPageToken?: PageToken;
}

/** Response of ListJobsByPipeline. */
export interface ListJobsByPipelineResponse {
  Jobs?: Job[];
  NextPageToken?: PageToken;
}

/** Response of ListJobsByStatus. */
export interface ListJobsByStatusResponse {
  Jobs?: Job[];
  NextPageToken?: PageToken;
}

/** Response of TestRole. */
export interface TestRoleResponse {
  Success?: string;
  Messages?: string[];
}

/** Request body of CreateJob. */
export interface CreateJobRequest {
  PipelineId: Id;
  Input?: JsonObject;
  Inputs?: JsonObject[];
  Output?: JsonObject;
  Outputs?: JsonObject[];
  OutputKeyPrefix?: string;
  Playlists?: JsonObject[];
  UserMetadata?: Record<string, string>;
}

/** Request body of CreatePipeline. */
export interface CreatePipelineRequest {
  Name: Name;
  InputBucket: BucketName;
  Role: Role;
  OutputBucket?: BucketName;
  AwsKmsKeyArn?: string;
  Notifications?: Notifications;
  ContentConfig?: PipelineOutputConfig;
  ThumbnailConfig?: PipelineOutputConfig;
}

/** Request body of UpdatePipeline. */
export interface UpdatePipelineRequest {
  Name?: Name;
  InputBucket?: BucketName;
  Role?: Role;
  AwsKmsKeyArn?: string;
  Notifications?: Notifications;
  ContentConfig?: PipelineOutputConfig;
  ThumbnailConfig?: PipelineOutputConfig;
}

/** Request body of CreatePreset. */
export interface CreatePresetRequest {
  Name: Name;
  Container: string;
  Description?: string;
  Video?: JsonObject;
  Audio?: JsonObject;
  Thumbnails?: JsonObject;
}

/** Request body of TestRole. */
export interface TestRoleRequest {
  Role: Role;
  InputBucket: BucketName;
  OutputBucket: BucketName;
  Topics: string[];
}

/** Query parameters shared by every list operation. */
export interface ListOptions {
  Ascending?: "true" | "false";
  PageToken?: PageToken;
}

interface CallOptions {
  pathParams?: Record<string, string | number | boolean | undefined>;
  query?: QueryParams;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "DELETE", path: "/2012-09-25/jobs/{Id}", operationId: "CancelJob" },
  { method: "GET", path: "/2012-09-25/jobs/{Id}", operationId: "ReadJob" },
  { method: "POST", path: "/2012-09-25/jobs", operationId: "CreateJob" },
  { method: "POST", path: "/2012-09-25/pipelines", operationId: "CreatePipeline" },
  { method: "GET", path: "/2012-09-25/pipelines", operationId: "ListPipelines" },
  { method: "POST", path: "/2012-09-25/presets", operationId: "CreatePreset" },
  { method: "GET", path: "/2012-09-25/presets", operationId: "ListPresets" },
  { method: "DELETE", path: "/2012-09-25/pipelines/{Id}", operationId: "DeletePipeline" },
  { method: "GET", path: "/2012-09-25/pipelines/{Id}", operationId: "ReadPipeline" },
  { method: "PUT", path: "/2012-09-25/pipelines/{Id}", operationId: "UpdatePipeline" },
  { method: "DELETE", path: "/2012-09-25/presets/{Id}", operationId: "DeletePreset" },
  { method: "GET", path: "/2012-09-25/presets/{Id}", operationId: "ReadPreset" },
  {
    method: "GET",
    path: "/2012-09-25/jobsByPipeline/{PipelineId}",
    operationId: "ListJobsByPipeline",
  },
  { method: "GET", path: "/2012-09-25/jobsByStatus/{Status}", operationId: "ListJobsByStatus" },
  { method: "POST", path: "/2012-09-25/roleTests", operationId: "TestRole" },
  {
    method: "POST",
    path: "/2012-09-25/pipelines/{Id}/notifications",
    operationId: "UpdatePipelineNotifications",
  },
  {
    method: "POST",
    path: "/2012-09-25/pipelines/{Id}/status",
    operationId: "UpdatePipelineStatus",
  },
];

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
 * Client for the Amazon Elastic Transcoder API.
 *
 * Transport concerns (origin locking, timeouts, abort signals, retry with
 * backoff) live in one place so each endpoint method stays a thin, typed
 * wrapper.
 */
export class ElasticTranscoderClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: ElasticTranscoderClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://elastictranscoder.${region}.amazonaws.com`
    ).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a concrete request path against the configured base URL. */
  buildUrl(path: string, query?: QueryParams): string {
    return resolveSameOrigin(this.baseUrl, appendQuery(path, query ?? {}));
  }

  /** Executes one operation described by an OpenAPI path template. */
  private async request<T>(
    method: string,
    operationId: string,
    template: string,
    options: CallOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(fillPath(template, options.pathParams ?? {}), options.query);
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    const external = options.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("X-Amz-Target", SERVICE_TARGET);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, value);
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
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new ElasticTranscoderApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof ElasticTranscoderApiError) {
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

  /** Cancels an unfinished job that still has the Submitted status. */
  cancelJob(id: Id, options?: RequestOptions): Promise<CancelJobResponse> {
    return this.request<CancelJobResponse>("DELETE", "CancelJob", "/2012-09-25/jobs/{Id}", {
      pathParams: { Id: id },
      ...options,
    });
  }

  /** Returns detailed information about a job. */
  readJob(id: Id, options?: RequestOptions): Promise<ReadJobResponse> {
    return this.request<ReadJobResponse>("GET", "ReadJob", "/2012-09-25/jobs/{Id}", {
      pathParams: { Id: id },
      ...options,
    });
  }

  /** Creates a transcoding job from a pipeline, an input and one or more outputs. */
  createJob(input: CreateJobRequest, options?: RequestOptions): Promise<CreateJobResponse> {
    return this.request<CreateJobResponse>("POST", "CreateJob", "/2012-09-25/jobs", {
      body: input,
      ...options,
    });
  }

  /** Creates a pipeline with the supplied settings. */
  createPipeline(
    input: CreatePipelineRequest,
    options?: RequestOptions
  ): Promise<CreatePipelineResponse> {
    return this.request<CreatePipelineResponse>(
      "POST",
      "CreatePipeline",
      "/2012-09-25/pipelines",
      { body: input, ...options }
    );
  }

  /** Lists the pipelines associated with the current AWS account. */
  listPipelines(input: ListOptions = {}, options?: RequestOptions): Promise<ListPipelinesResponse> {
    return this.request<ListPipelinesResponse>("GET", "ListPipelines", "/2012-09-25/pipelines", {
      query: { Ascending: input.Ascending, PageToken: input.PageToken },
      ...options,
    });
  }

  /** Creates a preset with the supplied audio, video and thumbnail settings. */
  createPreset(
    input: CreatePresetRequest,
    options?: RequestOptions
  ): Promise<CreatePresetResponse> {
    return this.request<CreatePresetResponse>("POST", "CreatePreset", "/2012-09-25/presets", {
      body: input,
      ...options,
    });
  }

  /** Lists the default presets plus the presets added in this region. */
  listPresets(input: ListOptions = {}, options?: RequestOptions): Promise<ListPresetsResponse> {
    return this.request<ListPresetsResponse>("GET", "ListPresets", "/2012-09-25/presets", {
      query: { Ascending: input.Ascending, PageToken: input.PageToken },
      ...options,
    });
  }

  /** Removes a pipeline that has never been used or contains no active jobs. */
  deletePipeline(id: Id, options?: RequestOptions): Promise<DeletePipelineResponse> {
    return this.request<DeletePipelineResponse>(
      "DELETE",
      "DeletePipeline",
      "/2012-09-25/pipelines/{Id}",
      { pathParams: { Id: id }, ...options }
    );
  }

  /** Returns detailed information about a pipeline. */
  readPipeline(id: Id, options?: RequestOptions): Promise<ReadPipelineResponse> {
    return this.request<ReadPipelineResponse>("GET", "ReadPipeline", "/2012-09-25/pipelines/{Id}", {
      pathParams: { Id: id },
      ...options,
    });
  }

  /** Updates the settings of a pipeline. */
  updatePipeline(
    id: Id,
    input: UpdatePipelineRequest,
    options?: RequestOptions
  ): Promise<UpdatePipelineResponse> {
    return this.request<UpdatePipelineResponse>(
      "PUT",
      "UpdatePipeline",
      "/2012-09-25/pipelines/{Id}",
      { pathParams: { Id: id }, body: input, ...options }
    );
  }

  /** Removes a preset that was added in this region. */
  deletePreset(id: Id, options?: RequestOptions): Promise<DeletePresetResponse> {
    return this.request<DeletePresetResponse>("DELETE", "DeletePreset", "/2012-09-25/presets/{Id}", {
      pathParams: { Id: id },
      ...options,
    });
  }

  /** Returns detailed information about a preset. */
  readPreset(id: Id, options?: RequestOptions): Promise<ReadPresetResponse> {
    return this.request<ReadPresetResponse>("GET", "ReadPreset", "/2012-09-25/presets/{Id}", {
      pathParams: { Id: id },
      ...options,
    });
  }

  /** Lists every job currently queued in a pipeline. */
  listJobsByPipeline(
    pipelineId: Id,
    input: ListOptions = {},
    options?: RequestOptions
  ): Promise<ListJobsByPipelineResponse> {
    return this.request<ListJobsByPipelineResponse>(
      "GET",
      "ListJobsByPipeline",
      "/2012-09-25/jobsByPipeline/{PipelineId}",
      {
        pathParams: { PipelineId: pipelineId },
        query: { Ascending: input.Ascending, PageToken: input.PageToken },
        ...options,
      }
    );
  }

  /** Lists every job that currently has the given status. */
  listJobsByStatus(
    status: string,
    input: ListOptions = {},
    options?: RequestOptions
  ): Promise<ListJobsByStatusResponse> {
    return this.request<ListJobsByStatusResponse>(
      "GET",
      "ListJobsByStatus",
      "/2012-09-25/jobsByStatus/{Status}",
      {
        pathParams: { Status: status },
        query: { Ascending: input.Ascending, PageToken: input.PageToken },
        ...options,
      }
    );
  }

  /** Tests whether an IAM role can read the buckets and publish to the topics. */
  testRole(input: TestRoleRequest, options?: RequestOptions): Promise<TestRoleResponse> {
    return this.request<TestRoleResponse>("POST", "TestRole", "/2012-09-25/roleTests", {
      body: input,
      ...options,
    });
  }

  /** Updates the Amazon SNS notifications configured for a pipeline. */
  updatePipelineNotifications(
    id: Id,
    input: { Notifications: Notifications },
    options?: RequestOptions
  ): Promise<UpdatePipelineNotificationsResponse> {
    return this.request<UpdatePipelineNotificationsResponse>(
      "POST",
      "UpdatePipelineNotifications",
      "/2012-09-25/pipelines/{Id}/notifications",
      { pathParams: { Id: id }, body: input, ...options }
    );
  }

  /** Pauses or reactivates a pipeline. */
  updatePipelineStatus(
    id: Id,
    input: { Status: "Active" | "Paused" },
    options?: RequestOptions
  ): Promise<UpdatePipelineStatusResponse> {
    return this.request<UpdatePipelineStatusResponse>(
      "POST",
      "UpdatePipelineStatus",
      "/2012-09-25/pipelines/{Id}/status",
      { pathParams: { Id: id }, body: input, ...options }
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(
  config: ElasticTranscoderClientConfig = {}
): ElasticTranscoderClient {
  return new ElasticTranscoderClient(config);
}
