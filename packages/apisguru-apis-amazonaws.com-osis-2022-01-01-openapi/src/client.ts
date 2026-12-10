/**
 * Zero-dependency TypeScript SDK for the Amazon OpenSearch Ingestion API
 * (2022-01-01).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a thin typed wrapper over one
 * (method, path) pair of the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-osis-2022-01-01-openapi.json`.
 */
import { appendQuery, resolveSameOrigin } from "./url";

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

/** Configuration for {@link OsisClient}. */
export interface OsisClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class OsisApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "OsisApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://osis.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Name of an ingestion pipeline (`[a-z][a-z0-9-]+`, 3-28 chars). */
export type PipelineName = string;
/** Amazon Resource Name of a pipeline. */
export type PipelineArn = string;
/** Opaque pagination token. */
export type NextToken = string;
/** Capacity of a pipeline in Ingestion Compute Units (1-96). */
export type PipelineUnits = number;
/** Data Prepper pipeline configuration in YAML. */
export type PipelineConfigurationBody = string;

/** Lifecycle state of a pipeline. */
export type PipelineStatus =
  | "CREATING"
  | "ACTIVE"
  | "UPDATING"
  | "DELETING"
  | "CREATE_FAILED"
  | "UPDATE_FAILED"
  | "STARTING"
  | "START_FAILED"
  | "STOPPING"
  | "STOPPED";

/** A tag (key-value pair) for a pipeline. */
export interface Tag {
  Key: string;
  Value: string;
}

/** CloudWatch Logs destination for pipeline logs. */
export interface CloudWatchLogDestination {
  LogGroup: string;
}

/** Log publishing settings for a pipeline. */
export interface LogPublishingOptions {
  IsLoggingEnabled?: boolean;
  CloudWatchLogDestination?: CloudWatchLogDestination;
}

/** Subnets and security groups for a pipeline VPC endpoint. */
export interface VpcOptions {
  SubnetIds: string[];
  SecurityGroupIds?: string[];
}

/** Why a pipeline has its current status. */
export interface PipelineStatusReason {
  Description?: string;
}

/** A VPC endpoint that has access to a pipeline. */
export interface VpcEndpoint {
  VpcEndpointId?: string;
  VpcId?: string;
  VpcOptions?: VpcOptions;
}

/** Information about an existing pipeline. */
export interface Pipeline {
  PipelineName?: string;
  PipelineArn?: string;
  MinUnits?: number;
  MaxUnits?: number;
  Status?: PipelineStatus;
  StatusReason?: PipelineStatusReason;
  PipelineConfigurationBody?: string;
  CreatedAt?: string;
  LastUpdatedAt?: string;
  IngestEndpointUrls?: string[];
  LogPublishingOptions?: LogPublishingOptions;
  VpcEndpoints?: VpcEndpoint[];
}

/** Summary information for a pipeline. */
export interface PipelineSummary {
  Status?: PipelineStatus;
  StatusReason?: PipelineStatusReason;
  PipelineName?: string;
  PipelineArn?: string;
  MinUnits?: number;
  MaxUnits?: number;
  CreatedAt?: string;
  LastUpdatedAt?: string;
}

/** One stage of a pipeline configuration change. */
export interface ChangeProgressStage {
  Name?: string;
  Status?: string;
  Description?: string;
  LastUpdatedAt?: string;
}

/** Progress details of a pipeline configuration change. */
export interface ChangeProgressStatus {
  StartTime?: string;
  Status?: string;
  TotalNumberOfStages?: number;
  ChangeProgressStages?: ChangeProgressStage[];
}

/** Container for an OpenSearch Ingestion blueprint. */
export interface PipelineBlueprint {
  BlueprintName?: string;
  PipelineConfigurationBody?: string;
}

/** Summary of an available blueprint. */
export interface PipelineBlueprintSummary {
  BlueprintName?: string;
}

/** A validation message from a ValidatePipeline request. */
export interface ValidationMessage {
  Message?: string;
}

export interface CreatePipelineRequest extends JsonObject {
  PipelineName: PipelineName;
  MinUnits: PipelineUnits;
  MaxUnits: PipelineUnits;
  PipelineConfigurationBody: PipelineConfigurationBody;
  LogPublishingOptions?: LogPublishingOptions;
  VpcOptions?: VpcOptions;
  Tags?: Tag[];
}

export interface CreatePipelineResponse extends JsonObject {
  Pipeline?: Pipeline;
}

export interface DeletePipelineResponse extends JsonObject {}

export interface GetPipelineResponse extends JsonObject {
  Pipeline?: Pipeline;
}

export interface GetPipelineBlueprintResponse extends JsonObject {
  Blueprint?: PipelineBlueprint;
}

export interface GetPipelineChangeProgressResponse extends JsonObject {
  ChangeProgressStatuses?: ChangeProgressStatus[];
}

export interface ListPipelineBlueprintsResponse extends JsonObject {
  Blueprints?: PipelineBlueprintSummary[];
}

export interface ListPipelinesQuery {
  maxResults?: number;
  nextToken?: NextToken;
  MaxResults?: number;
  NextToken?: NextToken;
}

export interface ListPipelinesResponse extends JsonObject {
  NextToken?: NextToken;
  Pipelines?: PipelineSummary[];
}

export interface ListTagsForResourceResponse extends JsonObject {
  Tags?: Tag[];
}

export interface StartPipelineResponse extends JsonObject {
  Pipeline?: Pipeline;
}

export interface StopPipelineResponse extends JsonObject {
  Pipeline?: Pipeline;
}

export interface TagResourceRequest extends JsonObject {
  Tags: Tag[];
}

export interface TagResourceResponse extends JsonObject {}

export interface UntagResourceRequest extends JsonObject {
  TagKeys: string[];
}

export interface UntagResourceResponse extends JsonObject {}

export interface UpdatePipelineRequest extends JsonObject {
  MinUnits?: PipelineUnits;
  MaxUnits?: PipelineUnits;
  PipelineConfigurationBody?: PipelineConfigurationBody;
  LogPublishingOptions?: LogPublishingOptions;
}

export interface UpdatePipelineResponse extends JsonObject {
  Pipeline?: Pipeline;
}

export interface ValidatePipelineRequest extends JsonObject {
  PipelineConfigurationBody: PipelineConfigurationBody;
}

export interface ValidatePipelineResponse extends JsonObject {
  isValid?: boolean;
  Errors?: ValidationMessage[];
}

/** Every (method, path) pair exposed by this SDK, exactly as in the spec. */
export const SDK_ENDPOINTS = [
  { method: "POST", path: "/2022-01-01/osis/createPipeline", operationId: "CreatePipeline" },
  {
    method: "DELETE",
    path: "/2022-01-01/osis/deletePipeline/{PipelineName}",
    operationId: "DeletePipeline",
  },
  { method: "GET", path: "/2022-01-01/osis/getPipeline/{PipelineName}", operationId: "GetPipeline" },
  {
    method: "GET",
    path: "/2022-01-01/osis/getPipelineBlueprint/{BlueprintName}",
    operationId: "GetPipelineBlueprint",
  },
  {
    method: "GET",
    path: "/2022-01-01/osis/getPipelineChangeProgress/{PipelineName}",
    operationId: "GetPipelineChangeProgress",
  },
  {
    method: "POST",
    path: "/2022-01-01/osis/listPipelineBlueprints",
    operationId: "ListPipelineBlueprints",
  },
  { method: "GET", path: "/2022-01-01/osis/listPipelines", operationId: "ListPipelines" },
  {
    method: "GET",
    path: "/2022-01-01/osis/listTagsForResource/#arn",
    operationId: "ListTagsForResource",
  },
  {
    method: "PUT",
    path: "/2022-01-01/osis/startPipeline/{PipelineName}",
    operationId: "StartPipeline",
  },
  { method: "PUT", path: "/2022-01-01/osis/stopPipeline/{PipelineName}", operationId: "StopPipeline" },
  { method: "POST", path: "/2022-01-01/osis/tagResource/#arn", operationId: "TagResource" },
  { method: "POST", path: "/2022-01-01/osis/untagResource/#arn", operationId: "UntagResource" },
  {
    method: "PUT",
    path: "/2022-01-01/osis/updatePipeline/{PipelineName}",
    operationId: "UpdatePipeline",
  },
  {
    method: "POST",
    path: "/2022-01-01/osis/validatePipeline",
    operationId: "ValidatePipeline",
  },
] as const;

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

const ROOT = "/2022-01-01/osis";

/** Encodes one path segment, refusing separators and traversal sequences. */
export function encodePathSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (value.includes("/") || value.includes("\\") || value.includes("..") || /[\r\n]/.test(value)) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  return encodeURIComponent(value);
}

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
 * Client for the Amazon OpenSearch Ingestion API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class OsisClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: OsisClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://osis.${region}.amazonaws.com`).replace(/\/+$/, "");
    this.defaultHeaders = {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  private async request<T>(
    operationId: string,
    method: string,
    path: string,
    body?: JsonObject,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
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
        headers.set("X-Amz-Target", `Osis.${operationId}`);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new OsisApiError(`HTTP ${response.status} for ${operationId}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof OsisApiError) {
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

  /** Creates an OpenSearch Ingestion pipeline. */
  createPipeline(
    body: CreatePipelineRequest,
    options?: RequestOptions
  ): Promise<CreatePipelineResponse> {
    return this.request<CreatePipelineResponse>(
      "CreatePipeline",
      "POST",
      `${ROOT}/createPipeline`,
      body,
      options
    );
  }

  /** Deletes an OpenSearch Ingestion pipeline. */
  deletePipeline(
    pipelineName: PipelineName,
    options?: RequestOptions
  ): Promise<DeletePipelineResponse> {
    return this.request<DeletePipelineResponse>(
      "DeletePipeline",
      "DELETE",
      `${ROOT}/deletePipeline/${encodePathSegment(pipelineName)}`,
      undefined,
      options
    );
  }

  /** Retrieves information about a pipeline. */
  getPipeline(pipelineName: PipelineName, options?: RequestOptions): Promise<GetPipelineResponse> {
    return this.request<GetPipelineResponse>(
      "GetPipeline",
      "GET",
      `${ROOT}/getPipeline/${encodePathSegment(pipelineName)}`,
      undefined,
      options
    );
  }

  /** Retrieves a pipeline blueprint. */
  getPipelineBlueprint(
    blueprintName: string,
    options?: RequestOptions
  ): Promise<GetPipelineBlueprintResponse> {
    return this.request<GetPipelineBlueprintResponse>(
      "GetPipelineBlueprint",
      "GET",
      `${ROOT}/getPipelineBlueprint/${encodePathSegment(blueprintName)}`,
      undefined,
      options
    );
  }

  /** Returns progress information for the current change on a pipeline. */
  getPipelineChangeProgress(
    pipelineName: PipelineName,
    options?: RequestOptions
  ): Promise<GetPipelineChangeProgressResponse> {
    return this.request<GetPipelineChangeProgressResponse>(
      "GetPipelineChangeProgress",
      "GET",
      `${ROOT}/getPipelineChangeProgress/${encodePathSegment(pipelineName)}`,
      undefined,
      options
    );
  }

  /** Retrieves all available blueprints for Data Prepper. */
  listPipelineBlueprints(
    body: JsonObject = {},
    options?: RequestOptions
  ): Promise<ListPipelineBlueprintsResponse> {
    return this.request<ListPipelineBlueprintsResponse>(
      "ListPipelineBlueprints",
      "POST",
      `${ROOT}/listPipelineBlueprints`,
      body,
      options
    );
  }

  /** Lists all pipelines in the current account and region. */
  listPipelines(
    query: ListPipelinesQuery = {},
    options?: RequestOptions
  ): Promise<ListPipelinesResponse> {
    const path = appendQuery(`${ROOT}/listPipelines`, {
      maxResults: query.maxResults,
      nextToken: query.nextToken,
      MaxResults: query.MaxResults,
      NextToken: query.NextToken,
    });
    return this.request<ListPipelinesResponse>("ListPipelines", "GET", path, undefined, options);
  }

  /** Lists all tags associated with a pipeline. */
  listTagsForResource(
    arn: PipelineArn,
    options?: RequestOptions
  ): Promise<ListTagsForResourceResponse> {
    const path = appendQuery(`${ROOT}/listTagsForResource/`, { arn });
    return this.request<ListTagsForResourceResponse>(
      "ListTagsForResource",
      "GET",
      path,
      undefined,
      options
    );
  }

  /** Starts a pipeline. */
  startPipeline(
    pipelineName: PipelineName,
    options?: RequestOptions
  ): Promise<StartPipelineResponse> {
    return this.request<StartPipelineResponse>(
      "StartPipeline",
      "PUT",
      `${ROOT}/startPipeline/${encodePathSegment(pipelineName)}`,
      undefined,
      options
    );
  }

  /** Stops a pipeline. */
  stopPipeline(pipelineName: PipelineName, options?: RequestOptions): Promise<StopPipelineResponse> {
    return this.request<StopPipelineResponse>(
      "StopPipeline",
      "PUT",
      `${ROOT}/stopPipeline/${encodePathSegment(pipelineName)}`,
      undefined,
      options
    );
  }

  /** Tags a pipeline. */
  tagResource(
    arn: PipelineArn,
    body: TagResourceRequest,
    options?: RequestOptions
  ): Promise<TagResourceResponse> {
    const path = appendQuery(`${ROOT}/tagResource/`, { arn });
    return this.request<TagResourceResponse>("TagResource", "POST", path, body, options);
  }

  /** Removes one or more tags from a pipeline. */
  untagResource(
    arn: PipelineArn,
    body: UntagResourceRequest,
    options?: RequestOptions
  ): Promise<UntagResourceResponse> {
    const path = appendQuery(`${ROOT}/untagResource/`, { arn });
    return this.request<UntagResourceResponse>("UntagResource", "POST", path, body, options);
  }

  /** Updates a pipeline. */
  updatePipeline(
    pipelineName: PipelineName,
    body: UpdatePipelineRequest,
    options?: RequestOptions
  ): Promise<UpdatePipelineResponse> {
    return this.request<UpdatePipelineResponse>(
      "UpdatePipeline",
      "PUT",
      `${ROOT}/updatePipeline/${encodePathSegment(pipelineName)}`,
      body,
      options
    );
  }

  /** Checks whether a pipeline configuration is valid prior to creation. */
  validatePipeline(
    body: ValidatePipelineRequest,
    options?: RequestOptions
  ): Promise<ValidatePipelineResponse> {
    return this.request<ValidatePipelineResponse>(
      "ValidatePipeline",
      "POST",
      `${ROOT}/validatePipeline`,
      body,
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: OsisClientConfig = {}): OsisClient {
  return new OsisClient(config);
}
