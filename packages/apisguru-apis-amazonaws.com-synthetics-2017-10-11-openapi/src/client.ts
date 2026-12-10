/**
 * Zero-dependency TypeScript SDK for the Amazon CloudWatch Synthetics API
 * (2017-10-11).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation maps to one entry of {@link SDK_ENDPOINTS},
 * mirroring the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-synthetics-2017-10-11-openapi.json`.
 */
import { appendQuery, fillPath, resolveSameOrigin } from "./url";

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

/** Configuration for {@link SyntheticsClient}. */
export interface SyntheticsClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class SyntheticsApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "SyntheticsApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://synthetics.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** The name of a canary. */
export type CanaryName = string;
/** Amazon Resource Name of a canary, group or any tagged resource. */
export type ResourceArn = string;
/** The name, ARN or ID of a group. */
export type GroupIdentifier = string;
/** Opaque pagination token. */
export type Token = string;
/** ISO-8601 timestamp. */
export type Timestamp = string;
/** Current lifecycle state of a canary. */
export type CanaryState =
  | "CREATING"
  | "READY"
  | "STARTING"
  | "RUNNING"
  | "UPDATING"
  | "STOPPING"
  | "STOPPED"
  | "ERROR"
  | "DELETING";
/** Current state of a canary run. */
export type CanaryRunState = "RUNNING" | "PASSED" | "FAILED";
/** Reason code for a canary run state. */
export type CanaryRunStateReasonCode = "CANARY_FAILURE" | "EXECUTION_FAILURE";
/** Encryption mode for canary artifacts. */
export type EncryptionMode = "SSE_S3" | "SSE_KMS";

/** A map of tag keys to tag values. */
export interface TagMap {
  [key: string]: string;
}

/** Encryption-at-rest settings for artifacts stored in Amazon S3. */
export interface S3EncryptionConfig extends JsonObject {
  EncryptionMode?: EncryptionMode;
  KmsKeyArn?: string;
}

/** Artifact configuration for a canary. */
export interface ArtifactConfig extends JsonObject {
  S3Encryption?: S3EncryptionConfig;
}

/** Script code of a canary. */
export interface CanaryCode extends JsonObject {
  Handler: string;
  S3Bucket?: string;
  S3Key?: string;
  S3Version?: string;
  ZipFile?: string;
}

/** Schedule of a canary. */
export interface CanarySchedule extends JsonObject {
  Expression: string;
  DurationInSeconds?: number;
}

/** Run configuration of a canary. */
export interface CanaryRunConfig extends JsonObject {
  ActiveTracing?: boolean;
  EnvironmentVariables?: Record<string, string>;
  MemoryInMB?: number;
  TimeoutInSeconds?: number;
}

/** VPC configuration of a canary. */
export interface VpcConfig extends JsonObject {
  SecurityGroupIds?: string[];
  SubnetIds?: string[];
}

/** Baseline screenshot used for visual monitoring. */
export interface BaseScreenshot extends JsonObject {
  ScreenshotName: string;
  IgnoreCoordinates?: string[];
}

/** Visual reference configuration for a canary. */
export interface VisualReference extends JsonObject {
  BaseCanaryRunId: string;
  BaseScreenshots?: BaseScreenshot[];
}

/** Full description of one canary. */
export interface Canary extends JsonObject {
  Id?: string;
  Name?: CanaryName;
  Code?: JsonObject;
  ExecutionRoleArn?: string;
  Schedule?: JsonObject;
  RunConfig?: JsonObject;
  SuccessRetentionPeriodInDays?: number;
  FailureRetentionPeriodInDays?: number;
  Status?: JsonObject;
  Timeline?: JsonObject;
  ArtifactS3Location?: string;
  EngineArn?: string;
  RuntimeVersion?: string;
  VpcConfig?: JsonObject;
  VisualReference?: JsonObject;
  Tags?: TagMap;
  ArtifactConfig?: ArtifactConfig;
}

/** Details of one canary run. */
export interface CanaryRun extends JsonObject {
  Id?: string;
  Name?: CanaryName;
  Status?: JsonObject;
  Timeline?: JsonObject;
  ArtifactS3Location?: string;
}

/** Most recent run of a canary. */
export interface CanaryLastRun extends JsonObject {
  CanaryName?: CanaryName;
  LastRun?: CanaryRun;
}

/** One canary runtime version. */
export interface RuntimeVersion extends JsonObject {
  VersionName?: string;
  Description?: string;
  ReleaseDate?: Timestamp;
  DeprecationDate?: Timestamp;
}

/** One canary group. */
export interface Group extends JsonObject {
  Id?: string;
  Name?: string;
  Arn?: string;
  Tags?: TagMap;
  CreatedTime?: Timestamp;
  LastModifiedTime?: Timestamp;
}

/** Summary of one canary group. */
export interface GroupSummary extends JsonObject {
  Id?: string;
  Name?: string;
  Arn?: string;
}

/** Body of CreateCanary. */
export interface CreateCanaryRequest extends JsonObject {
  Name: CanaryName;
  Code: CanaryCode;
  ArtifactS3Location: string;
  ExecutionRoleArn: string;
  Schedule: CanarySchedule;
  RuntimeVersion: string;
  ArtifactConfig?: ArtifactConfig;
  FailureRetentionPeriodInDays?: number;
  RunConfig?: CanaryRunConfig;
  SuccessRetentionPeriodInDays?: number;
  Tags?: TagMap;
  VpcConfig?: VpcConfig;
}

export interface CreateCanaryResponse extends JsonObject {
  Canary?: Canary;
}

/** Body of UpdateCanary. */
export interface UpdateCanaryRequest extends JsonObject {
  ArtifactConfig?: ArtifactConfig;
  ArtifactS3Location?: string;
  Code?: CanaryCode;
  ExecutionRoleArn?: string;
  FailureRetentionPeriodInDays?: number;
  RunConfig?: CanaryRunConfig;
  RuntimeVersion?: string;
  Schedule?: CanarySchedule;
  SuccessRetentionPeriodInDays?: number;
  VisualReference?: VisualReference;
  VpcConfig?: VpcConfig;
}

export type UpdateCanaryResponse = JsonObject;

export interface GetCanaryResponse extends JsonObject {
  Canary?: Canary;
}

export type DeleteCanaryResponse = JsonObject;

export interface CreateGroupRequest extends JsonObject {
  Name: string;
  Tags?: TagMap;
}

export interface CreateGroupResponse extends JsonObject {
  Group?: Group;
}

export interface GetGroupResponse extends JsonObject {
  Group?: Group;
}

export type DeleteGroupResponse = JsonObject;

export interface AssociateResourceRequest extends JsonObject {
  ResourceArn: ResourceArn;
}

export type AssociateResourceResponse = JsonObject;
export type DisassociateResourceResponse = JsonObject;

/** Body of DescribeCanaries. */
export interface DescribeCanariesRequest extends JsonObject {
  MaxResults?: number;
  Names?: CanaryName[];
  NextToken?: Token;
}

export interface DescribeCanariesResponse extends JsonObject {
  Canaries?: Canary[];
  NextToken?: Token;
}

/** Body of DescribeCanariesLastRun. */
export interface DescribeCanariesLastRunRequest extends JsonObject {
  MaxResults?: number;
  Names?: CanaryName[];
  NextToken?: Token;
}

export interface DescribeCanariesLastRunResponse extends JsonObject {
  CanariesLastRun?: CanaryLastRun[];
  NextToken?: Token;
}

/** Body of DescribeRuntimeVersions. */
export interface DescribeRuntimeVersionsRequest extends JsonObject {
  MaxResults?: number;
  NextToken?: Token;
}

export interface DescribeRuntimeVersionsResponse extends JsonObject {
  RuntimeVersions?: RuntimeVersion[];
  NextToken?: Token;
}

/** Body of GetCanaryRuns. */
export interface GetCanaryRunsRequest extends JsonObject {
  MaxResults?: number;
  NextToken?: Token;
}

export interface GetCanaryRunsResponse extends JsonObject {
  CanaryRuns?: CanaryRun[];
  NextToken?: Token;
}

/** Body of ListAssociatedGroups. */
export interface ListAssociatedGroupsRequest extends JsonObject {
  MaxResults?: number;
  NextToken?: Token;
}

export interface ListAssociatedGroupsResponse extends JsonObject {
  Groups?: GroupSummary[];
  NextToken?: Token;
}

/** Body of ListGroupResources. */
export interface ListGroupResourcesRequest extends JsonObject {
  MaxResults?: number;
  NextToken?: Token;
}

export interface ListGroupResourcesResponse extends JsonObject {
  Resources?: string[];
  NextToken?: Token;
}

/** Body of ListGroups. */
export interface ListGroupsRequest extends JsonObject {
  MaxResults?: number;
  NextToken?: Token;
}

export interface ListGroupsResponse extends JsonObject {
  Groups?: GroupSummary[];
  NextToken?: Token;
}

export interface ListTagsForResourceResponse extends JsonObject {
  Tags?: TagMap;
}

export interface TagResourceRequest extends JsonObject {
  Tags: TagMap;
}

export type TagResourceResponse = JsonObject;
export type UntagResourceResponse = JsonObject;
export type StartCanaryResponse = JsonObject;
export type StopCanaryResponse = JsonObject;

/** Pagination parameters shared by every paginated operation. */
export interface PaginationParams {
  MaxResults?: number;
  NextToken?: Token;
}

/** Every (method, path) pair exposed by this SDK, exactly as the OpenAPI spec declares them. */
export const SDK_ENDPOINTS = [
  { method: "PATCH", path: "/group/{groupIdentifier}/associate", operationId: "AssociateResource" },
  { method: "POST", path: "/canary", operationId: "CreateCanary" },
  { method: "POST", path: "/group", operationId: "CreateGroup" },
  { method: "DELETE", path: "/canary/{name}", operationId: "DeleteCanary" },
  { method: "DELETE", path: "/group/{groupIdentifier}", operationId: "DeleteGroup" },
  { method: "POST", path: "/canaries", operationId: "DescribeCanaries" },
  { method: "POST", path: "/canaries/last-run", operationId: "DescribeCanariesLastRun" },
  { method: "POST", path: "/runtime-versions", operationId: "DescribeRuntimeVersions" },
  { method: "PATCH", path: "/group/{groupIdentifier}/disassociate", operationId: "DisassociateResource" },
  { method: "GET", path: "/canary/{name}", operationId: "GetCanary" },
  { method: "POST", path: "/canary/{name}/runs", operationId: "GetCanaryRuns" },
  { method: "GET", path: "/group/{groupIdentifier}", operationId: "GetGroup" },
  { method: "POST", path: "/resource/{resourceArn}/groups", operationId: "ListAssociatedGroups" },
  { method: "POST", path: "/group/{groupIdentifier}/resources", operationId: "ListGroupResources" },
  { method: "POST", path: "/groups", operationId: "ListGroups" },
  { method: "GET", path: "/tags/{resourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/canary/{name}/start", operationId: "StartCanary" },
  { method: "POST", path: "/canary/{name}/stop", operationId: "StopCanary" },
  { method: "POST", path: "/tags/{resourceArn}", operationId: "TagResource" },
  { method: "DELETE", path: "/tags/{resourceArn}#tagKeys", operationId: "UntagResource" },
  { method: "PATCH", path: "/canary/{name}", operationId: "UpdateCanary" },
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

interface RequestInit_ {
  method: string;
  path: string;
  body?: JsonObject;
}

/**
 * Client for the Amazon CloudWatch Synthetics API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so every endpoint method stays a thin, typed wrapper.
 */
export class SyntheticsClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: SyntheticsClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://synthetics.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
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
    const hashAt = path.indexOf("#");
    const requestPath = hashAt < 0 ? path : path.slice(0, hashAt);
    return resolveSameOrigin(this.baseUrl, requestPath);
  }

  private async request<T>(init: RequestInit_, options?: RequestOptions): Promise<T> {
    const url = this.buildUrl(init.path);
    const payload = init.body === undefined ? undefined : JSON.stringify(init.body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const fetchInit: RequestInit = {
          method: init.method,
          headers,
          signal: controller.signal,
        };
        if (payload !== undefined) {
          fetchInit.body = payload;
        }
        const response = await this.fetchImpl(url, fetchInit);
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new SyntheticsApiError(
          `HTTP ${response.status} for ${init.method} ${init.path}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof SyntheticsApiError) {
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

  /** Associates a canary with a group. */
  associateResource(
    groupIdentifier: GroupIdentifier,
    body: AssociateResourceRequest,
    options?: RequestOptions
  ): Promise<AssociateResourceResponse> {
    return this.request<AssociateResourceResponse>(
      {
        method: "PATCH",
        path: fillPath("/group/{groupIdentifier}/associate", { groupIdentifier }),
        body,
      },
      options
    );
  }

  /** Creates a canary. */
  createCanary(body: CreateCanaryRequest, options?: RequestOptions): Promise<CreateCanaryResponse> {
    return this.request<CreateCanaryResponse>({ method: "POST", path: "/canary", body }, options);
  }

  /** Creates a group. */
  createGroup(
    body: CreateGroupRequest,
    options?: RequestOptions
  ): Promise<CreateGroupResponse> {
    return this.request<CreateGroupResponse>({ method: "POST", path: "/group", body }, options);
  }

  /** Permanently deletes the specified canary. */
  deleteCanary(
    name: CanaryName,
    params: { deleteLambda?: boolean } = {},
    options?: RequestOptions
  ): Promise<DeleteCanaryResponse> {
    const path = appendQuery(fillPath("/canary/{name}", { name }), {
      deleteLambda: params.deleteLambda,
    });
    return this.request<DeleteCanaryResponse>({ method: "DELETE", path }, options);
  }

  /** Deletes a group. */
  deleteGroup(
    groupIdentifier: GroupIdentifier,
    options?: RequestOptions
  ): Promise<DeleteGroupResponse> {
    return this.request<DeleteGroupResponse>(
      { method: "DELETE", path: fillPath("/group/{groupIdentifier}", { groupIdentifier }) },
      options
    );
  }

  /** Returns a list of the canaries in your account with full details. */
  describeCanaries(
    body: DescribeCanariesRequest = {},
    params: PaginationParams = {},
    options?: RequestOptions
  ): Promise<DescribeCanariesResponse> {
    const path = appendQuery("/canaries", {
      MaxResults: params.MaxResults,
      NextToken: params.NextToken,
    });
    return this.request<DescribeCanariesResponse>({ method: "POST", path, body }, options);
  }

  /** Returns information from the most recent run of each canary. */
  describeCanariesLastRun(
    body: DescribeCanariesLastRunRequest = {},
    params: PaginationParams = {},
    options?: RequestOptions
  ): Promise<DescribeCanariesLastRunResponse> {
    const path = appendQuery("/canaries/last-run", {
      MaxResults: params.MaxResults,
      NextToken: params.NextToken,
    });
    return this.request<DescribeCanariesLastRunResponse>(
      { method: "POST", path, body },
      options
    );
  }

  /** Returns a list of canary runtime versions. */
  describeRuntimeVersions(
    body: DescribeRuntimeVersionsRequest = {},
    params: PaginationParams = {},
    options?: RequestOptions
  ): Promise<DescribeRuntimeVersionsResponse> {
    const path = appendQuery("/runtime-versions", {
      MaxResults: params.MaxResults,
      NextToken: params.NextToken,
    });
    return this.request<DescribeRuntimeVersionsResponse>(
      { method: "POST", path, body },
      options
    );
  }

  /** Removes a canary from a group. */
  disassociateResource(
    groupIdentifier: GroupIdentifier,
    body: AssociateResourceRequest,
    options?: RequestOptions
  ): Promise<DisassociateResourceResponse> {
    return this.request<DisassociateResourceResponse>(
      {
        method: "PATCH",
        path: fillPath("/group/{groupIdentifier}/disassociate", { groupIdentifier }),
        body,
      },
      options
    );
  }

  /** Retrieves complete information about one canary. */
  getCanary(name: CanaryName, options?: RequestOptions): Promise<GetCanaryResponse> {
    return this.request<GetCanaryResponse>(
      { method: "GET", path: fillPath("/canary/{name}", { name }) },
      options
    );
  }

  /** Retrieves a list of runs for a specified canary. */
  getCanaryRuns(
    name: CanaryName,
    body: GetCanaryRunsRequest = {},
    params: PaginationParams = {},
    options?: RequestOptions
  ): Promise<GetCanaryRunsResponse> {
    const path = appendQuery(fillPath("/canary/{name}/runs", { name }), {
      MaxResults: params.MaxResults,
      NextToken: params.NextToken,
    });
    return this.request<GetCanaryRunsResponse>({ method: "POST", path, body }, options);
  }

  /** Returns information about one group. */
  getGroup(
    groupIdentifier: GroupIdentifier,
    options?: RequestOptions
  ): Promise<GetGroupResponse> {
    return this.request<GetGroupResponse>(
      { method: "GET", path: fillPath("/group/{groupIdentifier}", { groupIdentifier }) },
      options
    );
  }

  /** Returns the groups a canary is associated with. */
  listAssociatedGroups(
    resourceArn: ResourceArn,
    body: ListAssociatedGroupsRequest = {},
    params: PaginationParams = {},
    options?: RequestOptions
  ): Promise<ListAssociatedGroupsResponse> {
    const path = appendQuery(fillPath("/resource/{resourceArn}/groups", { resourceArn }), {
      MaxResults: params.MaxResults,
      NextToken: params.NextToken,
    });
    return this.request<ListAssociatedGroupsResponse>({ method: "POST", path, body }, options);
  }

  /** Returns the ARNs of the canaries associated with a group. */
  listGroupResources(
    groupIdentifier: GroupIdentifier,
    body: ListGroupResourcesRequest = {},
    params: PaginationParams = {},
    options?: RequestOptions
  ): Promise<ListGroupResourcesResponse> {
    const path = appendQuery(fillPath("/group/{groupIdentifier}/resources", { groupIdentifier }), {
      MaxResults: params.MaxResults,
      NextToken: params.NextToken,
    });
    return this.request<ListGroupResourcesResponse>({ method: "POST", path, body }, options);
  }

  /** Returns a list of all groups in the account. */
  listGroups(
    body: ListGroupsRequest = {},
    params: PaginationParams = {},
    options?: RequestOptions
  ): Promise<ListGroupsResponse> {
    const path = appendQuery("/groups", {
      MaxResults: params.MaxResults,
      NextToken: params.NextToken,
    });
    return this.request<ListGroupsResponse>({ method: "POST", path, body }, options);
  }

  /** Displays the tags associated with a canary or group. */
  listTagsForResource(
    resourceArn: ResourceArn,
    options?: RequestOptions
  ): Promise<ListTagsForResourceResponse> {
    return this.request<ListTagsForResourceResponse>(
      { method: "GET", path: fillPath("/tags/{resourceArn}", { resourceArn }) },
      options
    );
  }

  /** Runs a canary that has already been created. */
  startCanary(name: CanaryName, options?: RequestOptions): Promise<StartCanaryResponse> {
    return this.request<StartCanaryResponse>(
      { method: "POST", path: fillPath("/canary/{name}/start", { name }) },
      options
    );
  }

  /** Stops the canary to prevent all future runs. */
  stopCanary(name: CanaryName, options?: RequestOptions): Promise<StopCanaryResponse> {
    return this.request<StopCanaryResponse>(
      { method: "POST", path: fillPath("/canary/{name}/stop", { name }) },
      options
    );
  }

  /** Assigns one or more tags (key-value pairs) to a canary or group. */
  tagResource(
    resourceArn: ResourceArn,
    body: TagResourceRequest,
    options?: RequestOptions
  ): Promise<TagResourceResponse> {
    return this.request<TagResourceResponse>(
      { method: "POST", path: fillPath("/tags/{resourceArn}", { resourceArn }), body },
      options
    );
  }

  /** Removes one or more tags from the specified resource. */
  untagResource(
    resourceArn: ResourceArn,
    tagKeys: string[],
    options?: RequestOptions
  ): Promise<UntagResourceResponse> {
    const base = fillPath("/tags/{resourceArn}", { resourceArn });
    const path = appendQuery(`${base}#tagKeys`, { tagKeys });
    return this.request<UntagResourceResponse>({ method: "DELETE", path }, options);
  }

  /** Updates the configuration of a canary that has already been created. */
  updateCanary(
    name: CanaryName,
    body: UpdateCanaryRequest,
    options?: RequestOptions
  ): Promise<UpdateCanaryResponse> {
    return this.request<UpdateCanaryResponse>(
      { method: "PATCH", path: fillPath("/canary/{name}", { name }), body },
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: SyntheticsClientConfig = {}): SyntheticsClient {
  return new SyntheticsClient(config);
}
