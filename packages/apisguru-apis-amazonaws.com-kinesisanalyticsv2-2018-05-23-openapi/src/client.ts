/**
 * Zero-dependency TypeScript SDK for the Amazon Kinesis Analytics API
 * (kinesisanalyticsv2, 2018-05-23).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation declared in
 * `specs/valid/apisguru-apis-amazonaws.com-kinesisanalyticsv2-2018-05-23-openapi.json`
 * is exposed as a typed method and listed in {@link SDK_ENDPOINTS}.
 */
import { UnsafeInputError, redact, safeStringify, sanitizeHeaders } from "./guard";
import { resolveSameOrigin, sanitizePath } from "./url";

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

/** Configuration for {@link KinesisAnalyticsClient}. */
export interface KinesisAnalyticsClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class KinesisAnalyticsApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "KinesisAnalyticsApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://kinesisanalytics.${DEFAULT_REGION}.amazonaws.com`;
/** The `X-Amz-Target` service prefix used by every operation. */
export const TARGET_PREFIX = "KinesisAnalytics_20180523";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const OPERATION_ID = /^[A-Za-z][A-Za-z0-9]{0,127}$/;
const CREDENTIAL_HEADERS = [
  "authorization",
  "x-amz-security-token",
  "x-amz-credential",
  "cookie",
  "proxy-authorization",
];

/** The application name. */
export type ApplicationName = string;
/** The application version ID. */
export type ApplicationVersionId = number;
/** An ARN identifying an application or another resource. */
export type ResourceARN = string;
/** The runtime environment of the application. */
export type RuntimeEnvironment =
  | "SQL-1_0"
  | "FLINK-1_6"
  | "FLINK-1_8"
  | "ZEPPELIN-FLINK-1_0"
  | "FLINK-1_11"
  | "FLINK-1_13"
  | "ZEPPELIN-FLINK-2_0"
  | "FLINK-1_15"
  | "ZEPPELIN-FLINK-3_0";
/** The status of an application. */
export type ApplicationStatus =
  | "DELETING"
  | "STARTING"
  | "STOPPING"
  | "READY"
  | "RUNNING"
  | "UPDATING"
  | "AUTOSCALING"
  | "FORCE_STOPPING"
  | "ROLLING_BACK"
  | "MAINTENANCE"
  | "ROLLED_BACK";
/** The mode of an application. */
export type ApplicationMode = "STREAMING" | "INTERACTIVE";
/** An in-application stream name. */
export type InAppStreamName = string;
/** An in-application table name. */
export type InAppTableName = string;
/** A configuration identifier. */
export type Id = string;
/** A pagination token. */
export type NextToken = string;
/** An RFC 3339 timestamp. */
export type Timestamp = string;

/** A key-value pair assigned to an application. */
export interface Tag {
  Key: string;
  Value?: string;
}

/** A list of tags. */
export type Tags = Tag[];

/** A reference to a Maven artifact. */
export interface MavenReference {
  GroupId: string;
  ArtifactId: string;
  Version: string;
}

/** An Amazon S3 object location. */
export interface S3ContentLocation {
  BucketARN: string;
  FileKey: string;
  ObjectVersion?: string;
}

/** A custom artifact (dependency JAR or UDF JAR). */
export interface CustomArtifactConfiguration {
  ArtifactType: "UDF" | "DEPENDENCY_JAR";
  S3ContentLocation?: S3ContentLocation;
  MavenReference?: MavenReference;
}

/** The customer artifacts of a Studio notebook. */
export type CustomArtifactsConfigurationList = CustomArtifactConfiguration[];

/** A CloudWatch log stream option. */
export interface CloudWatchLoggingOption {
  LogStreamARN: string;
}

/** A list of CloudWatch logging options. */
export type CloudWatchLoggingOptions = CloudWatchLoggingOption[];

/** Describes the execution property groups of an application. */
export interface PropertyGroup {
  PropertyGroupId: string;
  PropertyMap: Record<string, string>;
}

/** The execution properties of a Flink-based application. */
export interface EnvironmentProperties {
  PropertyGroups: PropertyGroup[];
}

/** The maintenance configuration of an application. */
export interface ApplicationMaintenanceConfigurationUpdate {
  ApplicationMaintenanceWindowStartTimeUpdate: string;
}

/** The summary of an application. */
export interface ApplicationSummary {
  ApplicationName: ApplicationName;
  ApplicationARN: ResourceARN;
  ApplicationStatus: ApplicationStatus;
  ApplicationVersionId: ApplicationVersionId;
  RuntimeEnvironment: RuntimeEnvironment;
  ApplicationMode?: ApplicationMode;
}

/** The summary of one application version. */
export interface ApplicationVersionSummary {
  ApplicationVersionId: ApplicationVersionId;
  ApplicationStatus: ApplicationStatus;
}

/** Details of an application snapshot. */
export interface SnapshotDetails {
  SnapshotName: string;
  SnapshotStatus: "CREATING" | "READY" | "DELETING" | "FAILED";
  ApplicationVersionId: ApplicationVersionId;
  SnapshotCreationTimestamp?: Timestamp;
}

/** The description of an application. */
export interface ApplicationDetail extends JsonObject {
  ApplicationARN: ResourceARN;
  ApplicationName: ApplicationName;
  RuntimeEnvironment: RuntimeEnvironment;
  ApplicationStatus: ApplicationStatus;
  ApplicationVersionId: ApplicationVersionId;
}

/** The creation parameters of an application. */
export interface CreateApplicationRequest extends JsonObject {
  ApplicationName: ApplicationName;
  RuntimeEnvironment: RuntimeEnvironment;
  ServiceExecutionRole: string;
  ApplicationDescription?: string;
  ApplicationMode?: ApplicationMode;
  Tags?: Tags;
}

/** The body of an application update. */
export interface UpdateApplicationRequest extends JsonObject {
  ApplicationName: ApplicationName;
  CurrentApplicationVersionId?: ApplicationVersionId;
  ConditionalToken?: string;
}

/** The body of a rollback request. */
export interface RollbackApplicationRequest extends JsonObject {
  ApplicationName: ApplicationName;
  CurrentApplicationVersionId: ApplicationVersionId;
}

/** The body of a presigned URL request. */
export interface CreateApplicationPresignedUrlRequest extends JsonObject {
  ApplicationName: ApplicationName;
  UrlType: "FLINK_DASHBOARD_URL" | "ZEPPELIN_UI_URL";
  SessionExpirationDurationInSeconds?: number;
}

/** The body of a snapshot creation request. */
export interface CreateApplicationSnapshotRequest extends JsonObject {
  ApplicationName: ApplicationName;
  SnapshotName: string;
}

/** The body of a snapshot deletion request. */
export interface DeleteApplicationSnapshotRequest extends JsonObject {
  ApplicationName: ApplicationName;
  SnapshotName: string;
  SnapshotCreationTimestamp: Timestamp;
}

/** The body of a snapshot description request. */
export interface DescribeApplicationSnapshotRequest extends JsonObject {
  ApplicationName: ApplicationName;
  SnapshotName: string;
}

/** The body of a snapshot listing request. */
export interface ListApplicationSnapshotsRequest extends JsonObject {
  ApplicationName: ApplicationName;
  Limit?: number;
  NextToken?: NextToken;
}

/** The body of an application listing request. */
export interface ListApplicationsRequest extends JsonObject {
  Limit?: number;
  NextToken?: NextToken;
}

/** The body of a version listing request. */
export interface ListApplicationVersionsRequest extends JsonObject {
  ApplicationName: ApplicationName;
  Limit?: number;
  NextToken?: NextToken;
}

/** The body of a version description request. */
export interface DescribeApplicationVersionRequest extends JsonObject {
  ApplicationName: ApplicationName;
  ApplicationVersionId: ApplicationVersionId;
}

/** The body of a tag listing request. */
export interface ListTagsForResourceRequest extends JsonObject {
  ResourceARN: ResourceARN;
}

/** The body of a tag request. */
export interface TagResourceRequest extends JsonObject {
  ResourceARN: ResourceARN;
  Tags: Tags;
}

/** The body of an untag request. */
export interface UntagResourceRequest extends JsonObject {
  ResourceARN: ResourceARN;
  TagKeys: string[];
}

/** Response carrying an application detail. */
export interface ApplicationDetailResponse extends JsonObject {
  ApplicationDetail: ApplicationDetail;
}

/** Response of the create-application operation. */
export type CreateApplicationResponse = ApplicationDetailResponse;
/** Response of the describe-application operation. */
export type DescribeApplicationResponse = ApplicationDetailResponse;
/** Response of the rollback-application operation. */
export type RollbackApplicationResponse = ApplicationDetailResponse;
/** Response of the update-application operation. */
export type UpdateApplicationResponse = ApplicationDetailResponse;

/** Response of the describe-application-version operation. */
export interface DescribeApplicationVersionResponse extends JsonObject {
  ApplicationVersionDetail?: ApplicationDetail;
}

/** Response of the presigned URL operation. */
export interface CreateApplicationPresignedUrlResponse extends JsonObject {
  AuthorizedUrl?: string;
}

/** Response of the snapshot description operation. */
export interface DescribeApplicationSnapshotResponse extends JsonObject {
  SnapshotDetails: SnapshotDetails;
}

/** Response of the snapshot listing operation. */
export interface ListApplicationSnapshotsResponse extends JsonObject {
  SnapshotSummaries?: SnapshotDetails[];
  NextToken?: NextToken;
}

/** Response of the application listing operation. */
export interface ListApplicationsResponse extends JsonObject {
  ApplicationSummaries: ApplicationSummary[];
  NextToken?: NextToken;
}

/** Response of the version listing operation. */
export interface ListApplicationVersionsResponse extends JsonObject {
  ApplicationVersionSummaries?: ApplicationVersionSummary[];
  NextToken?: NextToken;
}

/** Response of the tag listing operation. */
export interface ListTagsForResourceResponse extends JsonObject {
  Tags?: Tags;
}

/** Response of the maintenance configuration update operation. */
export interface UpdateApplicationMaintenanceConfigurationResponse extends JsonObject {
  ApplicationARN?: ResourceARN;
}

/** Response of an operation whose 200 body is empty. */
export type EmptyResponse = undefined;

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  {
    method: "POST",
    path: "/#X-Amz-Target=KinesisAnalytics_20180523.AddApplicationCloudWatchLoggingOption",
    operationId: "AddApplicationCloudWatchLoggingOption",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=KinesisAnalytics_20180523.AddApplicationInput",
    operationId: "AddApplicationInput",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=KinesisAnalytics_20180523.AddApplicationInputProcessingConfiguration",
    operationId: "AddApplicationInputProcessingConfiguration",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=KinesisAnalytics_20180523.AddApplicationOutput",
    operationId: "AddApplicationOutput",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=KinesisAnalytics_20180523.AddApplicationReferenceDataSource",
    operationId: "AddApplicationReferenceDataSource",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=KinesisAnalytics_20180523.AddApplicationVpcConfiguration",
    operationId: "AddApplicationVpcConfiguration",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=KinesisAnalytics_20180523.CreateApplication",
    operationId: "CreateApplication",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=KinesisAnalytics_20180523.CreateApplicationPresignedUrl",
    operationId: "CreateApplicationPresignedUrl",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=KinesisAnalytics_20180523.CreateApplicationSnapshot",
    operationId: "CreateApplicationSnapshot",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=KinesisAnalytics_20180523.DeleteApplication",
    operationId: "DeleteApplication",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=KinesisAnalytics_20180523.DeleteApplicationCloudWatchLoggingOption",
    operationId: "DeleteApplicationCloudWatchLoggingOption",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=KinesisAnalytics_20180523.DeleteApplicationInputProcessingConfiguration",
    operationId: "DeleteApplicationInputProcessingConfiguration",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=KinesisAnalytics_20180523.DeleteApplicationOutput",
    operationId: "DeleteApplicationOutput",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=KinesisAnalytics_20180523.DeleteApplicationReferenceDataSource",
    operationId: "DeleteApplicationReferenceDataSource",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=KinesisAnalytics_20180523.DeleteApplicationSnapshot",
    operationId: "DeleteApplicationSnapshot",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=KinesisAnalytics_20180523.DeleteApplicationVpcConfiguration",
    operationId: "DeleteApplicationVpcConfiguration",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=KinesisAnalytics_20180523.DescribeApplication",
    operationId: "DescribeApplication",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=KinesisAnalytics_20180523.DescribeApplicationSnapshot",
    operationId: "DescribeApplicationSnapshot",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=KinesisAnalytics_20180523.DescribeApplicationVersion",
    operationId: "DescribeApplicationVersion",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=KinesisAnalytics_20180523.DiscoverInputSchema",
    operationId: "DiscoverInputSchema",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=KinesisAnalytics_20180523.ListApplicationSnapshots",
    operationId: "ListApplicationSnapshots",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=KinesisAnalytics_20180523.ListApplicationVersions",
    operationId: "ListApplicationVersions",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=KinesisAnalytics_20180523.ListApplications",
    operationId: "ListApplications",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=KinesisAnalytics_20180523.ListTagsForResource",
    operationId: "ListTagsForResource",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=KinesisAnalytics_20180523.RollbackApplication",
    operationId: "RollbackApplication",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=KinesisAnalytics_20180523.StartApplication",
    operationId: "StartApplication",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=KinesisAnalytics_20180523.StopApplication",
    operationId: "StopApplication",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=KinesisAnalytics_20180523.TagResource",
    operationId: "TagResource",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=KinesisAnalytics_20180523.UntagResource",
    operationId: "UntagResource",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=KinesisAnalytics_20180523.UpdateApplication",
    operationId: "UpdateApplication",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=KinesisAnalytics_20180523.UpdateApplicationMaintenanceConfiguration",
    operationId: "UpdateApplicationMaintenanceConfiguration",
  },
] as const satisfies readonly EndpointSpec[];

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/** Builds the JSON-protocol path for an operation. */
export function operationPath(operationId: string): string {
  if (!OPERATION_ID.test(operationId)) {
    throw new UnsafeInputError("operationId must be a plain identifier");
  }
  return `/#X-Amz-Target=${TARGET_PREFIX}.${operationId}`;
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
 * Client for the Amazon Kinesis Analytics API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so every endpoint method stays a thin, typed wrapper.
 */
export class KinesisAnalyticsClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: KinesisAnalyticsClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://kinesisanalytics.${region}.amazonaws.com`
    ).replace(/\/+$/, "");
    this.defaultHeaders = {
      "Content-Type": "application/x-amz-json-1.1",
      Accept: "application/json",
      ...sanitizeHeaders(config.headers),
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** The configured service origin, without a trailing slash. */
  get origin(): string {
    return this.baseUrl;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, sanitizePath(path));
  }

  private async request<T>(
    operationId: string,
    body: JsonObject | undefined,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(operationPath(operationId));
    const payload = safeStringify(body ?? {});
    const extraHeaders = sanitizeHeaders(options?.headers);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("X-Amz-Target", `${TARGET_PREFIX}.${operationId}`);
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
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
        throw new KinesisAnalyticsApiError(
          redact(`HTTP ${response.status} for ${operationId}`),
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof KinesisAnalyticsApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        const message = error instanceof Error ? redact(error.message) : "request failed";
        throw new Error(redact(`${operationId}: ${message}`));
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /** Adds a CloudWatch log stream to an application. */
  addApplicationCloudWatchLoggingOption(
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>("AddApplicationCloudWatchLoggingOption", body, options);
  }

  /** Adds a streaming source to a SQL-based application. */
  addApplicationInput(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("AddApplicationInput", body, options);
  }

  /** Adds an input processing configuration to a SQL-based application. */
  addApplicationInputProcessingConfiguration(
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "AddApplicationInputProcessingConfiguration",
      body,
      options
    );
  }

  /** Adds an external destination to a SQL-based application. */
  addApplicationOutput(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("AddApplicationOutput", body, options);
  }

  /** Adds a reference data source to a SQL-based application. */
  addApplicationReferenceDataSource(
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>("AddApplicationReferenceDataSource", body, options);
  }

  /** Adds a VPC configuration to an application. */
  addApplicationVpcConfiguration(
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>("AddApplicationVpcConfiguration", body, options);
  }

  /** Creates a Kinesis Data Analytics application. */
  createApplication(
    body: CreateApplicationRequest,
    options?: RequestOptions
  ): Promise<CreateApplicationResponse> {
    return this.request<CreateApplicationResponse>("CreateApplication", body, options);
  }

  /** Creates a presigned URL used to connect to an application's extension. */
  createApplicationPresignedUrl(
    body: CreateApplicationPresignedUrlRequest,
    options?: RequestOptions
  ): Promise<CreateApplicationPresignedUrlResponse> {
    return this.request<CreateApplicationPresignedUrlResponse>(
      "CreateApplicationPresignedUrl",
      body,
      options
    );
  }

  /** Creates a snapshot of the application's state data. */
  createApplicationSnapshot(
    body: CreateApplicationSnapshotRequest,
    options?: RequestOptions
  ): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("CreateApplicationSnapshot", body, options);
  }

  /** Deletes an application, halting execution first. */
  deleteApplication(body: JsonObject, options?: RequestOptions): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("DeleteApplication", body, options);
  }

  /** Deletes a CloudWatch log stream from an application. */
  deleteApplicationCloudWatchLoggingOption(
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "DeleteApplicationCloudWatchLoggingOption",
      body,
      options
    );
  }

  /** Deletes an input processing configuration from an input. */
  deleteApplicationInputProcessingConfiguration(
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "DeleteApplicationInputProcessingConfiguration",
      body,
      options
    );
  }

  /** Deletes an output destination configuration from an application. */
  deleteApplicationOutput(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("DeleteApplicationOutput", body, options);
  }

  /** Deletes a reference data source configuration from an application. */
  deleteApplicationReferenceDataSource(
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>("DeleteApplicationReferenceDataSource", body, options);
  }

  /** Deletes a snapshot of application state. */
  deleteApplicationSnapshot(
    body: DeleteApplicationSnapshotRequest,
    options?: RequestOptions
  ): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("DeleteApplicationSnapshot", body, options);
  }

  /** Removes a VPC configuration from an application. */
  deleteApplicationVpcConfiguration(
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>("DeleteApplicationVpcConfiguration", body, options);
  }

  /** Returns information about a specific application. */
  describeApplication(
    body: JsonObject,
    options?: RequestOptions
  ): Promise<DescribeApplicationResponse> {
    return this.request<DescribeApplicationResponse>("DescribeApplication", body, options);
  }

  /** Returns information about a snapshot of application state data. */
  describeApplicationSnapshot(
    body: DescribeApplicationSnapshotRequest,
    options?: RequestOptions
  ): Promise<DescribeApplicationSnapshotResponse> {
    return this.request<DescribeApplicationSnapshotResponse>(
      "DescribeApplicationSnapshot",
      body,
      options
    );
  }

  /** Describes a specified version of the application. */
  describeApplicationVersion(
    body: DescribeApplicationVersionRequest,
    options?: RequestOptions
  ): Promise<DescribeApplicationVersionResponse> {
    return this.request<DescribeApplicationVersionResponse>(
      "DescribeApplicationVersion",
      body,
      options
    );
  }

  /** Infers a schema from sample records on a streaming source or S3 object. */
  discoverInputSchema(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("DiscoverInputSchema", body, options);
  }

  /** Lists information about the current application snapshots. */
  listApplicationSnapshots(
    body: ListApplicationSnapshotsRequest,
    options?: RequestOptions
  ): Promise<ListApplicationSnapshotsResponse> {
    return this.request<ListApplicationSnapshotsResponse>(
      "ListApplicationSnapshots",
      body,
      options
    );
  }

  /** Lists all versions of the specified application. */
  listApplicationVersions(
    body: ListApplicationVersionsRequest,
    options?: RequestOptions
  ): Promise<ListApplicationVersionsResponse> {
    return this.request<ListApplicationVersionsResponse>(
      "ListApplicationVersions",
      body,
      options
    );
  }

  /** Returns a list of applications in the account. */
  listApplications(
    body: ListApplicationsRequest = {},
    options?: RequestOptions
  ): Promise<ListApplicationsResponse> {
    return this.request<ListApplicationsResponse>("ListApplications", body, options);
  }

  /** Retrieves the key-value tags assigned to an application. */
  listTagsForResource(
    body: ListTagsForResourceRequest,
    options?: RequestOptions
  ): Promise<ListTagsForResourceResponse> {
    return this.request<ListTagsForResourceResponse>("ListTagsForResource", body, options);
  }

  /** Reverts the application to the previous running version. */
  rollbackApplication(
    body: RollbackApplicationRequest,
    options?: RequestOptions
  ): Promise<RollbackApplicationResponse> {
    return this.request<RollbackApplicationResponse>("RollbackApplication", body, options);
  }

  /** Starts the specified application. */
  startApplication(body: JsonObject, options?: RequestOptions): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("StartApplication", body, options);
  }

  /** Stops the application from processing data. */
  stopApplication(body: JsonObject, options?: RequestOptions): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("StopApplication", body, options);
  }

  /** Adds one or more key-value tags to an application. */
  tagResource(body: TagResourceRequest, options?: RequestOptions): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("TagResource", body, options);
  }

  /** Removes one or more tags from an application. */
  untagResource(body: UntagResourceRequest, options?: RequestOptions): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("UntagResource", body, options);
  }

  /** Updates an existing application. */
  updateApplication(
    body: UpdateApplicationRequest,
    options?: RequestOptions
  ): Promise<UpdateApplicationResponse> {
    return this.request<UpdateApplicationResponse>("UpdateApplication", body, options);
  }

  /** Updates the maintenance configuration of an application. */
  updateApplicationMaintenanceConfiguration(
    body: JsonObject,
    options?: RequestOptions
  ): Promise<UpdateApplicationMaintenanceConfigurationResponse> {
    return this.request<UpdateApplicationMaintenanceConfigurationResponse>(
      "UpdateApplicationMaintenanceConfiguration",
      body,
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(
  config: KinesisAnalyticsClientConfig = {}
): KinesisAnalyticsClient {
  return new KinesisAnalyticsClient(config);
}
