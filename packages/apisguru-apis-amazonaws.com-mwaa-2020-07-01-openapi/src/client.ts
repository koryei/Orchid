/**
 * Zero-dependency TypeScript SDK for the Amazon Managed Workflows for Apache
 * Airflow (MWAA) API, version 2020-07-01.
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation declared in
 * `specs/valid/apisguru-apis-amazonaws.com-mwaa-2020-07-01-openapi.json` is
 * exposed as a typed method and listed in {@link SDK_ENDPOINTS}.
 */
import {
  RETRYABLE_STATUS,
  appendQuery,
  backoffMs,
  parseBody,
  resolveSameOrigin,
  segment,
  sleep,
} from "./http";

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

/** Configuration for {@link MwaaClient}. */
export interface MwaaClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class MwaaApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "MwaaApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://airflow.${DEFAULT_REGION}.amazonaws.com`;

/** The name of an Amazon MWAA environment. */
export type EnvironmentName = string;
/** The ARN of an Amazon MWAA environment. */
export type EnvironmentArn = string;
/** An IAM role ARN. */
export type IamRoleArn = string;
/** An Amazon S3 bucket ARN. */
export type S3BucketArn = string;
/** A KMS key id, ARN or alias. */
export type KmsKey = string;
/** A relative S3 object path. */
export type RelativePath = string;
/** An S3 object version id. */
export type S3ObjectVersion = string;
/** An Apache Airflow version string. */
export type AirflowVersion = string;
/** An MWAA environment class such as mw1.small. */
export type EnvironmentClass = string;
/** A tag key. */
export type TagKey = string;
/** A tag value. */
export type TagValue = string;
/** A map of tag keys to tag values. */
export type TagMap = Record<string, TagValue>;
/** A pagination token. */
export type NextToken = string;
/** An ISO-8601 timestamp. */
export type Timestamp = string;
/** A DNS hostname. */
export type Hostname = string;
/** An opaque login token. */
export type Token = string;
/** A single Airflow configuration option value. */
export type ConfigValue = string;

/** Lifecycle state of an environment. */
export type EnvironmentStatus =
  | "CREATING"
  | "CREATE_FAILED"
  | "AVAILABLE"
  | "UPDATING"
  | "DELETING"
  | "DELETED"
  | "UNAVAILABLE"
  | "UPDATE_FAILED"
  | "ROLLING_BACK"
  | "CREATING_SNAPSHOT";

/** CloudWatch log level for a log type. */
export type LoggingLevel = "CRITICAL" | "ERROR" | "WARNING" | "INFO" | "DEBUG";

/** Outcome of the last environment update. */
export type UpdateStatus = "SUCCESS" | "PENDING" | "FAILED";

/** Web server access mode. */
export type WebserverAccessMode = "PRIVATE_ONLY" | "PUBLIC_ONLY";

/** CloudWatch metric unit. */
export type Unit =
  | "Seconds"
  | "Microseconds"
  | "Milliseconds"
  | "Bytes"
  | "Kilobytes"
  | "Megabytes"
  | "Gigabytes"
  | "Terabytes"
  | "Bits"
  | "Kilobits"
  | "Megabits"
  | "Gigabits"
  | "Terabits"
  | "Percent"
  | "Count"
  | "Bytes/Second"
  | "Kilobytes/Second"
  | "Megabytes/Second"
  | "Gigabytes/Second"
  | "Terabytes/Second"
  | "Bits/Second"
  | "Kilobits/Second"
  | "Megabits/Second"
  | "Gigabits/Second"
  | "Terabits/Second"
  | "Count/Second"
  | "None";

/** Enables a log type and sets its level. */
export interface ModuleLoggingConfigurationInput {
  Enabled: boolean;
  LogLevel: LoggingLevel;
}

/** Log types to send to CloudWatch Logs, as supplied by the caller. */
export interface LoggingConfigurationInput {
  DagProcessingLogs?: ModuleLoggingConfigurationInput;
  SchedulerLogs?: ModuleLoggingConfigurationInput;
  TaskLogs?: ModuleLoggingConfigurationInput;
  WebserverLogs?: ModuleLoggingConfigurationInput;
  WorkerLogs?: ModuleLoggingConfigurationInput;
}

/** Published state of one log type. */
export interface ModuleLoggingConfiguration {
  CloudWatchLogGroupArn?: string;
  Enabled?: boolean;
  LogLevel?: LoggingLevel;
}

/** Published log types of an environment. */
export interface LoggingConfiguration {
  DagProcessingLogs?: ModuleLoggingConfiguration;
  SchedulerLogs?: ModuleLoggingConfiguration;
  TaskLogs?: ModuleLoggingConfiguration;
  WebserverLogs?: ModuleLoggingConfiguration;
  WorkerLogs?: ModuleLoggingConfiguration;
}

/** VPC networking components of an environment. */
export interface NetworkConfiguration {
  SecurityGroupIds?: string[];
  SubnetIds?: string[];
}

/** VPC networking components accepted by UpdateEnvironment. */
export interface UpdateNetworkConfigurationInput {
  SecurityGroupIds: string[];
}

/** The error encountered by the last update. */
export interface UpdateError {
  ErrorCode?: string;
  ErrorMessage?: string;
}

/** Status of the last update on an environment. */
export interface LastUpdate {
  CreatedAt?: Timestamp;
  Error?: UpdateError;
  Source?: string;
  Status?: UpdateStatus;
}

/** Full description of an environment. */
export interface Environment {
  AirflowConfigurationOptions?: Record<string, ConfigValue>;
  AirflowVersion?: AirflowVersion;
  Arn?: EnvironmentArn;
  CreatedAt?: Timestamp;
  DagS3Path?: RelativePath;
  EnvironmentClass?: EnvironmentClass;
  ExecutionRoleArn?: IamRoleArn;
  KmsKey?: KmsKey;
  LastUpdate?: LastUpdate;
  LoggingConfiguration?: LoggingConfiguration;
  MaxWorkers?: number;
  MinWorkers?: number;
  Name?: EnvironmentName;
  NetworkConfiguration?: NetworkConfiguration;
  PluginsS3ObjectVersion?: S3ObjectVersion;
  PluginsS3Path?: RelativePath;
  RequirementsS3ObjectVersion?: S3ObjectVersion;
  RequirementsS3Path?: RelativePath;
  Schedulers?: number;
  ServiceRoleArn?: IamRoleArn;
  SourceBucketArn?: S3BucketArn;
  StartupScriptS3ObjectVersion?: string;
  StartupScriptS3Path?: string;
  Status?: EnvironmentStatus;
  Tags?: TagMap;
  WebserverAccessMode?: WebserverAccessMode;
  WebserverUrl?: string;
  WeeklyMaintenanceWindowStart?: string;
}

/** Body of CreateEnvironment. */
export interface CreateEnvironmentInput extends JsonObject {
  DagS3Path: RelativePath;
  ExecutionRoleArn: IamRoleArn;
  NetworkConfiguration: NetworkConfiguration;
  SourceBucketArn: S3BucketArn;
  AirflowConfigurationOptions?: Record<string, ConfigValue>;
  AirflowVersion?: AirflowVersion;
  EnvironmentClass?: EnvironmentClass;
  KmsKey?: KmsKey;
  LoggingConfiguration?: LoggingConfigurationInput;
  MaxWorkers?: number;
  MinWorkers?: number;
  PluginsS3ObjectVersion?: S3ObjectVersion;
  PluginsS3Path?: RelativePath;
  RequirementsS3ObjectVersion?: S3ObjectVersion;
  RequirementsS3Path?: RelativePath;
  Schedulers?: number;
  StartupScriptS3ObjectVersion?: S3ObjectVersion;
  StartupScriptS3Path?: RelativePath;
  Tags?: TagMap;
  WebserverAccessMode?: WebserverAccessMode;
  WeeklyMaintenanceWindowStart?: string;
}

/** Body of UpdateEnvironment. */
export interface UpdateEnvironmentInput extends JsonObject {
  AirflowConfigurationOptions?: Record<string, ConfigValue>;
  AirflowVersion?: AirflowVersion;
  DagS3Path?: RelativePath;
  EnvironmentClass?: EnvironmentClass;
  ExecutionRoleArn?: IamRoleArn;
  LoggingConfiguration?: LoggingConfigurationInput;
  MaxWorkers?: number;
  MinWorkers?: number;
  NetworkConfiguration?: UpdateNetworkConfigurationInput;
  PluginsS3ObjectVersion?: S3ObjectVersion;
  PluginsS3Path?: RelativePath;
  RequirementsS3ObjectVersion?: S3ObjectVersion;
  RequirementsS3Path?: RelativePath;
  Schedulers?: number;
  SourceBucketArn?: S3BucketArn;
  StartupScriptS3ObjectVersion?: S3ObjectVersion;
  StartupScriptS3Path?: RelativePath;
  WebserverAccessMode?: WebserverAccessMode;
  WeeklyMaintenanceWindowStart?: string;
}

/** Body of TagResource. */
export interface TagResourceInput extends JsonObject {
  Tags: TagMap;
}

/** One CloudWatch metric dimension. */
export interface Dimension {
  Name: string;
  Value: string;
}

/** Statistical values of a metric. */
export interface StatisticSet {
  Maximum?: number;
  Minimum?: number;
  SampleCount?: number;
  Sum?: number;
}

/** One metric datum to publish. */
export interface MetricDatum extends JsonObject {
  MetricName: string;
  Timestamp: Timestamp;
  Dimensions?: Dimension[];
  StatisticValues?: StatisticSet;
  Unit?: Unit;
  Value?: number;
}

/** Body of PublishMetrics. */
export interface PublishMetricsInput extends JsonObject {
  MetricData: MetricDatum[];
}

/** Query parameters of ListEnvironments. */
export interface ListEnvironmentsQuery {
  MaxResults?: number;
  NextToken?: NextToken;
}

/** Response of CreateCliToken. */
export interface CreateCliTokenResponse extends JsonObject {
  CliToken?: Token;
  WebServerHostname?: Hostname;
}

/** Response of CreateWebLoginToken. */
export interface CreateWebLoginTokenResponse extends JsonObject {
  WebServerHostname?: Hostname;
  WebToken?: Token;
}

/** Response of CreateEnvironment. */
export interface CreateEnvironmentOutput extends JsonObject {
  Arn?: EnvironmentArn;
}

/** Response of DeleteEnvironment. */
export type DeleteEnvironmentOutput = JsonObject;

/** Response of GetEnvironment. */
export interface GetEnvironmentOutput extends JsonObject {
  Environment?: Environment;
}

/** Response of UpdateEnvironment. */
export interface UpdateEnvironmentOutput extends JsonObject {
  Arn?: EnvironmentArn;
}

/** Response of ListEnvironments. */
export interface ListEnvironmentsOutput extends JsonObject {
  Environments: EnvironmentName[];
  NextToken?: NextToken;
}

/** Response of ListTagsForResource. */
export interface ListTagsForResourceOutput extends JsonObject {
  Tags?: TagMap;
}

/** Response of TagResource. */
export type TagResourceOutput = JsonObject;

/** Response of UntagResource. */
export type UntagResourceOutput = JsonObject;

/** Response of PublishMetrics. */
export type PublishMetricsOutput = JsonObject;

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "POST", path: "/clitoken/{Name}", operationId: "CreateCliToken" },
  { method: "PUT", path: "/environments/{Name}", operationId: "CreateEnvironment" },
  { method: "DELETE", path: "/environments/{Name}", operationId: "DeleteEnvironment" },
  { method: "GET", path: "/environments/{Name}", operationId: "GetEnvironment" },
  { method: "PATCH", path: "/environments/{Name}", operationId: "UpdateEnvironment" },
  { method: "POST", path: "/webtoken/{Name}", operationId: "CreateWebLoginToken" },
  { method: "GET", path: "/environments", operationId: "ListEnvironments" },
  { method: "GET", path: "/tags/{ResourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{ResourceArn}", operationId: "TagResource" },
  {
    method: "POST",
    path: "/metrics/environments/{EnvironmentName}",
    operationId: "PublishMetrics",
  },
  { method: "DELETE", path: "/tags/{ResourceArn}#tagKeys", operationId: "UntagResource" },
] as const satisfies readonly EndpointSpec[];

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/**
 * Client for the Amazon MWAA API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class MwaaClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: MwaaClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://airflow.${region}.amazonaws.com`).replace(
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

  /** The configured service origin, without a trailing slash. */
  get origin(): string {
    return this.baseUrl;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  private async request<T>(
    operationId: string,
    method: string,
    path: string,
    body: JsonObject | undefined,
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
        throw new MwaaApiError(`HTTP ${response.status} for ${operationId}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof MwaaApiError) {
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

  /** Creates a CLI token for the Airflow CLI. */
  createCliToken(name: EnvironmentName, options?: RequestOptions): Promise<CreateCliTokenResponse> {
    return this.request<CreateCliTokenResponse>(
      "CreateCliToken",
      "POST",
      `/clitoken/${segment(name)}`,
      undefined,
      options
    );
  }

  /** Creates an Amazon MWAA environment. */
  createEnvironment(
    name: EnvironmentName,
    body: CreateEnvironmentInput,
    options?: RequestOptions
  ): Promise<CreateEnvironmentOutput> {
    return this.request<CreateEnvironmentOutput>(
      "CreateEnvironment",
      "PUT",
      `/environments/${segment(name)}`,
      body,
      options
    );
  }

  /** Deletes an Amazon MWAA environment. */
  deleteEnvironment(
    name: EnvironmentName,
    options?: RequestOptions
  ): Promise<DeleteEnvironmentOutput> {
    return this.request<DeleteEnvironmentOutput>(
      "DeleteEnvironment",
      "DELETE",
      `/environments/${segment(name)}`,
      undefined,
      options
    );
  }

  /** Describes an Amazon MWAA environment. */
  getEnvironment(name: EnvironmentName, options?: RequestOptions): Promise<GetEnvironmentOutput> {
    return this.request<GetEnvironmentOutput>(
      "GetEnvironment",
      "GET",
      `/environments/${segment(name)}`,
      undefined,
      options
    );
  }

  /** Updates an Amazon MWAA environment. */
  updateEnvironment(
    name: EnvironmentName,
    body: UpdateEnvironmentInput,
    options?: RequestOptions
  ): Promise<UpdateEnvironmentOutput> {
    return this.request<UpdateEnvironmentOutput>(
      "UpdateEnvironment",
      "PATCH",
      `/environments/${segment(name)}`,
      body,
      options
    );
  }

  /** Creates a web login token for the Airflow web UI. */
  createWebLoginToken(
    name: EnvironmentName,
    options?: RequestOptions
  ): Promise<CreateWebLoginTokenResponse> {
    return this.request<CreateWebLoginTokenResponse>(
      "CreateWebLoginToken",
      "POST",
      `/webtoken/${segment(name)}`,
      undefined,
      options
    );
  }

  /** Lists the Amazon MWAA environments. */
  listEnvironments(
    query: ListEnvironmentsQuery = {},
    options?: RequestOptions
  ): Promise<ListEnvironmentsOutput> {
    const path = appendQuery("/environments", {
      MaxResults: query.MaxResults,
      NextToken: query.NextToken,
    });
    return this.request<ListEnvironmentsOutput>("ListEnvironments", "GET", path, undefined, options);
  }

  /** Lists the tag pairs associated to an environment. */
  listTagsForResource(
    resourceArn: EnvironmentArn,
    options?: RequestOptions
  ): Promise<ListTagsForResourceOutput> {
    return this.request<ListTagsForResourceOutput>(
      "ListTagsForResource",
      "GET",
      `/tags/${segment(resourceArn)}`,
      undefined,
      options
    );
  }

  /** Associates tag pairs to an environment. */
  tagResource(
    resourceArn: EnvironmentArn,
    body: TagResourceInput,
    options?: RequestOptions
  ): Promise<TagResourceOutput> {
    return this.request<TagResourceOutput>(
      "TagResource",
      "POST",
      `/tags/${segment(resourceArn)}`,
      body,
      options
    );
  }

  /** Publishes environment health metrics to CloudWatch. */
  publishMetrics(
    environmentName: EnvironmentName,
    body: PublishMetricsInput,
    options?: RequestOptions
  ): Promise<PublishMetricsOutput> {
    return this.request<PublishMetricsOutput>(
      "PublishMetrics",
      "POST",
      `/metrics/environments/${segment(environmentName)}`,
      body,
      options
    );
  }

  /** Removes tag pairs from an environment. */
  untagResource(
    resourceArn: EnvironmentArn,
    tagKeys: readonly TagKey[],
    options?: RequestOptions
  ): Promise<UntagResourceOutput> {
    const path = appendQuery(`/tags/${segment(resourceArn)}#tagKeys`, { tagKeys });
    return this.request<UntagResourceOutput>(
      "UntagResource",
      "DELETE",
      path,
      undefined,
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: MwaaClientConfig = {}): MwaaClient {
  return new MwaaClient(config);
}
