/**
 * Zero-dependency TypeScript SDK for the AWS Compute Optimizer API
 * (2019-11-01).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. The service speaks the AWS JSON 1.1 protocol, so every
 * operation posts to the service root with an `X-Amz-Target` header naming the
 * operation and a JSON body carrying the request members. Every operation is a
 * thin typed wrapper over one shared transport that resolves the OpenAPI path
 * template described by
 * `specs/valid/apisguru-apis-amazonaws.com-compute-optimizer-2019-11-01-openapi.json`.
 */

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

/** Configuration for {@link ComputeOptimizerClient}. */
export interface ComputeOptimizerClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class ComputeOptimizerApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(message);
    this.name = "ComputeOptimizerApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://compute-optimizer.${DEFAULT_REGION}.amazonaws.com`;
/** Media type of the AWS JSON 1.1 protocol used by Compute Optimizer. */
export const CONTENT_TYPE = "application/x-amz-json-1.1";
const TARGET_MARKER = "#X-Amz-Target=";
const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** ISO-8601 timestamp. */
export type Timestamp = string;
/** Resource type understood by Compute Optimizer. */
export type ResourceType =
  | "Ec2Instance"
  | "AutoScalingGroup"
  | "EbsVolume"
  | "LambdaFunction"
  | "NotApplicable"
  | "EcsService";
/** Enrollment status of an account. */
export type Status = "Active" | "Inactive" | "Pending" | "Failed";
/** Scope at which a recommendation preference is defined. */
export type ScopeName = "Organization" | "AccountId" | "ResourceArn";
/** Recommendation preference that can be deleted. */
export type RecommendationPreferenceName =
  | "EnhancedInfrastructureMetrics"
  | "InferredWorkloadTypes"
  | "ExternalMetricsPreference";
/** Provider of external metrics. */
export type ExternalMetricsSource = "Datadog" | "Dynatrace" | "NewRelic" | "Instana";
/** Activation status of a preference. */
export type PreferenceStatus = "Active" | "Inactive";
/** Statistic of a projected metric. */
export type MetricStatistic = "Maximum" | "Average";
/** Export file format. */
export type FileFormat = "Csv";
/** Status of a recommendation export job. */
export type JobStatus = "Queued" | "InProgress" | "Complete" | "Failed";

/** Scope of a recommendation preference. */
export interface Scope {
  name?: ScopeName;
  value?: string;
}

/** Destination bucket and key prefix for an export job. */
export interface S3DestinationConfig {
  bucket?: string;
  keyPrefix?: string;
}

/** Destination of a completed export. */
export interface S3Destination {
  bucket?: string;
  key?: string;
  metadataKey?: string;
}

/** Export destination wrapper. */
export interface ExportDestination {
  s3?: S3Destination;
}

/** External metrics provider preference. */
export interface ExternalMetricsPreference {
  source?: ExternalMetricsSource;
}

/** Enrollment status of one organization member account. */
export interface AccountEnrollmentStatus {
  accountId?: string;
  status?: Status;
  statusReason?: string;
  lastUpdatedTimestamp?: Timestamp;
}

/** Summary of one recommendation export job. */
export interface RecommendationExportJob {
  jobId?: string;
  destination?: ExportDestination;
  resourceType?: ResourceType;
  status?: JobStatus;
  creationTimestamp?: Timestamp;
  lastUpdatedTimestamp?: Timestamp;
  failureReason?: string;
}

/** One error entry returned alongside recommendations. */
export interface GetRecommendationError {
  identifier?: string;
  code?: string;
  message?: string;
}

/** Response of DeleteRecommendationPreferences and PutRecommendationPreferences. */
export type PreferenceMutationResponse = JsonObject;

/** Response of DescribeRecommendationExportJobs. */
export interface DescribeRecommendationExportJobsResponse {
  recommendationExportJobs?: RecommendationExportJob[];
  nextToken?: string;
}

/** Response of every Export*Recommendations operation. */
export interface ExportRecommendationsResponse {
  jobId?: string;
  s3Destination?: S3Destination;
}

/** Response of GetAutoScalingGroupRecommendations. */
export interface GetAutoScalingGroupRecommendationsResponse {
  nextToken?: string;
  autoScalingGroupRecommendations?: JsonObject[];
  errors?: GetRecommendationError[];
}

/** Response of GetEBSVolumeRecommendations. */
export interface GetEBSVolumeRecommendationsResponse {
  nextToken?: string;
  volumeRecommendations?: JsonObject[];
  errors?: GetRecommendationError[];
}

/** Response of GetEC2InstanceRecommendations. */
export interface GetEC2InstanceRecommendationsResponse {
  nextToken?: string;
  instanceRecommendations?: JsonObject[];
  errors?: GetRecommendationError[];
}

/** Response of GetECSServiceRecommendations. */
export interface GetECSServiceRecommendationsResponse {
  nextToken?: string;
  ecsServiceRecommendations?: JsonObject[];
  errors?: GetRecommendationError[];
}

/** Response of GetLambdaFunctionRecommendations. */
export interface GetLambdaFunctionRecommendationsResponse {
  nextToken?: string;
  lambdaFunctionRecommendations?: JsonObject[];
}

/** Response of the projected-metrics operations. */
export interface GetProjectedMetricsResponse {
  recommendedOptionProjectedMetrics?: JsonObject[];
}

/** Response of GetRecommendationSummaries. */
export interface GetRecommendationSummariesResponse {
  nextToken?: string;
  recommendationSummaries?: JsonObject[];
}

/** Response of GetRecommendationPreferences. */
export interface GetRecommendationPreferencesResponse {
  nextToken?: string;
  recommendationPreferencesDetails?: JsonObject[];
}

/** Response of GetEnrollmentStatus. */
export interface GetEnrollmentStatusResponse {
  status?: Status;
  statusReason?: string;
  memberAccountsEnrolled?: boolean;
  lastUpdatedTimestamp?: Timestamp;
  numberOfMemberAccountsOptedIn?: number;
}

/** Response of GetEnrollmentStatusesForOrganization. */
export interface GetEnrollmentStatusesForOrganizationResponse {
  accountEnrollmentStatuses?: AccountEnrollmentStatus[];
  nextToken?: string;
}

/** Response of GetEffectiveRecommendationPreferences. */
export interface GetEffectiveRecommendationPreferencesResponse {
  enhancedInfrastructureMetrics?: PreferenceStatus;
  externalMetricsPreference?: ExternalMetricsPreference;
}

/** Response of UpdateEnrollmentStatus. */
export interface UpdateEnrollmentStatusResponse {
  status?: Status;
  statusReason?: string;
}

/** Request of DeleteRecommendationPreferences. */
export interface DeleteRecommendationPreferencesRequest {
  resourceType: ResourceType;
  scope?: Scope;
  recommendationPreferenceNames: RecommendationPreferenceName[];
}

/** Request of DescribeRecommendationExportJobs. */
export interface DescribeRecommendationExportJobsRequest {
  jobIds?: string[];
  filters?: JsonObject[];
  nextToken?: string;
  maxResults?: number;
}

/** Request shared by the Export*Recommendations operations. */
export interface ExportRecommendationsRequest {
  accountIds?: string[];
  filters?: JsonObject[];
  fieldsToExport?: string[];
  s3DestinationConfig: S3DestinationConfig;
  fileFormat?: FileFormat;
  includeMemberAccounts?: boolean;
  recommendationPreferences?: JsonObject;
}

/** Request of GetAutoScalingGroupRecommendations. */
export interface GetAutoScalingGroupRecommendationsRequest {
  accountIds?: string[];
  autoScalingGroupArns?: string[];
  nextToken?: string;
  maxResults?: number;
  filters?: JsonObject[];
  recommendationPreferences?: JsonObject;
}

/** Request of GetEBSVolumeRecommendations. */
export interface GetEBSVolumeRecommendationsRequest {
  volumeArns?: string[];
  nextToken?: string;
  maxResults?: number;
  filters?: JsonObject[];
  accountIds?: string[];
}

/** Request of GetEC2InstanceRecommendations. */
export interface GetEC2InstanceRecommendationsRequest {
  instanceArns?: string[];
  nextToken?: string;
  maxResults?: number;
  filters?: JsonObject[];
  accountIds?: string[];
  recommendationPreferences?: JsonObject;
}

/** Request of GetEC2RecommendationProjectedMetrics. */
export interface GetEC2RecommendationProjectedMetricsRequest {
  instanceArn: string;
  stat: MetricStatistic;
  period: number;
  startTime: Timestamp;
  endTime: Timestamp;
  recommendationPreferences?: JsonObject;
}

/** Request of GetECSServiceRecommendationProjectedMetrics. */
export interface GetECSServiceRecommendationProjectedMetricsRequest {
  serviceArn: string;
  stat: MetricStatistic;
  period: number;
  startTime: Timestamp;
  endTime: Timestamp;
}

/** Request of GetECSServiceRecommendations. */
export interface GetECSServiceRecommendationsRequest {
  serviceArns?: string[];
  nextToken?: string;
  maxResults?: number;
  filters?: JsonObject[];
  accountIds?: string[];
}

/** Request of GetEffectiveRecommendationPreferences. */
export interface GetEffectiveRecommendationPreferencesRequest {
  resourceArn: string;
}

/** Request of GetEnrollmentStatus. */
export interface GetEnrollmentStatusRequest {
  [key: string]: never;
}

/** Request of GetEnrollmentStatusesForOrganization. */
export interface GetEnrollmentStatusesForOrganizationRequest {
  filters?: JsonObject[];
  nextToken?: string;
  maxResults?: number;
}

/** Request of GetLambdaFunctionRecommendations. */
export interface GetLambdaFunctionRecommendationsRequest {
  functionArns?: string[];
  accountIds?: string[];
  filters?: JsonObject[];
  nextToken?: string;
  maxResults?: number;
}

/** Request of GetRecommendationPreferences. */
export interface GetRecommendationPreferencesRequest {
  resourceType: ResourceType;
  scope?: Scope;
  nextToken?: string;
  maxResults?: number;
}

/** Request of GetRecommendationSummaries. */
export interface GetRecommendationSummariesRequest {
  accountIds?: string[];
  nextToken?: string;
  maxResults?: number;
}

/** Request of PutRecommendationPreferences. */
export interface PutRecommendationPreferencesRequest {
  resourceType: ResourceType;
  scope?: Scope;
  enhancedInfrastructureMetrics?: PreferenceStatus;
  inferredWorkloadTypes?: PreferenceStatus;
  externalMetricsPreference?: ExternalMetricsPreference;
}

/** Request of UpdateEnrollmentStatus. */
export interface UpdateEnrollmentStatusRequest {
  status: Status;
  includeMemberAccounts?: boolean;
}

/** Query value types accepted by {@link appendQuery}. */
export type QueryValue = string | number | boolean | undefined | null | ReadonlyArray<string | number>;

/** Query parameter bag accepted by {@link appendQuery}. */
export type QueryParams = Record<string, QueryValue>;

/** Result of splitting an `X-Amz-Target` path template. */
export interface TargetParts {
  /** The HTTP path portion of the template. */
  readonly path: string;
  /** The operation target sent in the `X-Amz-Target` header, when present. */
  readonly target: string | undefined;
}

/**
 * Splits an OpenAPI path template such as
 * `/#X-Amz-Target=ComputeOptimizerService.GetEnrollmentStatus` into the HTTP
 * path (`/`) and the AWS JSON target
 * (`ComputeOptimizerService.GetEnrollmentStatus`).
 */
export function splitTarget(template: string): TargetParts {
  const at = template.indexOf(TARGET_MARKER);
  if (at < 0) {
    return { path: template, target: undefined };
  }
  const path = template.slice(0, at);
  return { path: path.length === 0 ? "/" : path, target: template.slice(at + TARGET_MARKER.length) };
}

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin.
 *
 * @throws Error when the resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

/**
 * Appends query parameters to `path`. `undefined`, `null` and empty string
 * values are dropped; array values are appended once per element.
 */
export function appendQuery(path: string, params: QueryParams): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        search.append(key, String(item));
      }
      continue;
    }
    search.append(key, String(value));
  }
  const qs = search.toString();
  if (qs.length === 0) {
    return path;
  }
  return `${path}${path.includes("?") ? "&" : "?"}${qs}`;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "POST",
    path: "/#X-Amz-Target=ComputeOptimizerService.DeleteRecommendationPreferences",
    operationId: "DeleteRecommendationPreferences",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ComputeOptimizerService.DescribeRecommendationExportJobs",
    operationId: "DescribeRecommendationExportJobs",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ComputeOptimizerService.ExportAutoScalingGroupRecommendations",
    operationId: "ExportAutoScalingGroupRecommendations",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ComputeOptimizerService.ExportEBSVolumeRecommendations",
    operationId: "ExportEBSVolumeRecommendations",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ComputeOptimizerService.ExportEC2InstanceRecommendations",
    operationId: "ExportEC2InstanceRecommendations",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ComputeOptimizerService.ExportECSServiceRecommendations",
    operationId: "ExportECSServiceRecommendations",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ComputeOptimizerService.ExportLambdaFunctionRecommendations",
    operationId: "ExportLambdaFunctionRecommendations",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ComputeOptimizerService.GetAutoScalingGroupRecommendations",
    operationId: "GetAutoScalingGroupRecommendations",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ComputeOptimizerService.GetEBSVolumeRecommendations",
    operationId: "GetEBSVolumeRecommendations",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ComputeOptimizerService.GetEC2InstanceRecommendations",
    operationId: "GetEC2InstanceRecommendations",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ComputeOptimizerService.GetEC2RecommendationProjectedMetrics",
    operationId: "GetEC2RecommendationProjectedMetrics",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ComputeOptimizerService.GetECSServiceRecommendationProjectedMetrics",
    operationId: "GetECSServiceRecommendationProjectedMetrics",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ComputeOptimizerService.GetECSServiceRecommendations",
    operationId: "GetECSServiceRecommendations",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ComputeOptimizerService.GetEffectiveRecommendationPreferences",
    operationId: "GetEffectiveRecommendationPreferences",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ComputeOptimizerService.GetEnrollmentStatus",
    operationId: "GetEnrollmentStatus",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ComputeOptimizerService.GetEnrollmentStatusesForOrganization",
    operationId: "GetEnrollmentStatusesForOrganization",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ComputeOptimizerService.GetLambdaFunctionRecommendations",
    operationId: "GetLambdaFunctionRecommendations",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ComputeOptimizerService.GetRecommendationPreferences",
    operationId: "GetRecommendationPreferences",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ComputeOptimizerService.GetRecommendationSummaries",
    operationId: "GetRecommendationSummaries",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ComputeOptimizerService.PutRecommendationPreferences",
    operationId: "PutRecommendationPreferences",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ComputeOptimizerService.UpdateEnrollmentStatus",
    operationId: "UpdateEnrollmentStatus",
  },
];

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

interface CallOptions {
  query?: QueryParams;
  body?: JsonObject;
  headers?: Record<string, string>;
  signal?: AbortSignal;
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

function errorCode(body: unknown): string | undefined {
  if (typeof body !== "object" || body === null) {
    return undefined;
  }
  const value = (body as Record<string, unknown>)["__type"];
  return typeof value === "string" ? value : undefined;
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
 * Client for the AWS Compute Optimizer API.
 *
 * Transport concerns (origin locking, timeouts, abort signals, retry with
 * backoff) live in one place so each endpoint method stays a thin, typed
 * wrapper.
 */
export class ComputeOptimizerClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: ComputeOptimizerClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://compute-optimizer.${region}.amazonaws.com`
    ).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a concrete request path against the configured base URL. */
  buildUrl(template: string, query?: QueryParams): string {
    const parts = splitTarget(template);
    return resolveSameOrigin(this.baseUrl, appendQuery(parts.path, query ?? {}));
  }

  /** Returns the `X-Amz-Target` value encoded in an OpenAPI path template. */
  targetFor(template: string): string | undefined {
    return splitTarget(template).target;
  }

  private async request<T>(
    method: string,
    operationId: string,
    template: string,
    options: CallOptions = {}
  ): Promise<T> {
    const target = this.targetFor(template);
    const url = this.buildUrl(template, options.query);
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
        if (target !== undefined) {
          headers.set("X-Amz-Target", target);
        }
        if (payload !== undefined) {
          headers.set("Content-Type", CONTENT_TYPE);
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
        throw new ComputeOptimizerApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed,
          errorCode(parsed)
        );
      } catch (error) {
        lastError = error;
        if (error instanceof ComputeOptimizerApiError) {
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

  /** Deletes a recommendation preference, such as enhanced infrastructure metrics. */
  deleteRecommendationPreferences(
    input: DeleteRecommendationPreferencesRequest,
    options?: RequestOptions
  ): Promise<PreferenceMutationResponse> {
    return this.request<PreferenceMutationResponse>(
      "POST",
      "DeleteRecommendationPreferences",
      "/#X-Amz-Target=ComputeOptimizerService.DeleteRecommendationPreferences",
      { body: { ...input }, ...options }
    );
  }

  /** Describes recommendation export jobs created in the last seven days. */
  describeRecommendationExportJobs(
    input: DescribeRecommendationExportJobsRequest = {},
    options?: RequestOptions
  ): Promise<DescribeRecommendationExportJobsResponse> {
    const { maxResults, nextToken, ...body } = input;
    return this.request<DescribeRecommendationExportJobsResponse>(
      "POST",
      "DescribeRecommendationExportJobs",
      "/#X-Amz-Target=ComputeOptimizerService.DescribeRecommendationExportJobs",
      { query: { maxResults, nextToken }, body, ...options }
    );
  }

  /** Exports Auto Scaling group recommendations to an Amazon S3 bucket. */
  exportAutoScalingGroupRecommendations(
    input: ExportRecommendationsRequest,
    options?: RequestOptions
  ): Promise<ExportRecommendationsResponse> {
    return this.request<ExportRecommendationsResponse>(
      "POST",
      "ExportAutoScalingGroupRecommendations",
      "/#X-Amz-Target=ComputeOptimizerService.ExportAutoScalingGroupRecommendations",
      { body: { ...input }, ...options }
    );
  }

  /** Exports Amazon EBS volume recommendations to an Amazon S3 bucket. */
  exportEBSVolumeRecommendations(
    input: ExportRecommendationsRequest,
    options?: RequestOptions
  ): Promise<ExportRecommendationsResponse> {
    return this.request<ExportRecommendationsResponse>(
      "POST",
      "ExportEBSVolumeRecommendations",
      "/#X-Amz-Target=ComputeOptimizerService.ExportEBSVolumeRecommendations",
      { body: { ...input }, ...options }
    );
  }

  /** Exports Amazon EC2 instance recommendations to an Amazon S3 bucket. */
  exportEC2InstanceRecommendations(
    input: ExportRecommendationsRequest,
    options?: RequestOptions
  ): Promise<ExportRecommendationsResponse> {
    return this.request<ExportRecommendationsResponse>(
      "POST",
      "ExportEC2InstanceRecommendations",
      "/#X-Amz-Target=ComputeOptimizerService.ExportEC2InstanceRecommendations",
      { body: { ...input }, ...options }
    );
  }

  /** Exports Amazon ECS service recommendations to an Amazon S3 bucket. */
  exportECSServiceRecommendations(
    input: ExportRecommendationsRequest,
    options?: RequestOptions
  ): Promise<ExportRecommendationsResponse> {
    return this.request<ExportRecommendationsResponse>(
      "POST",
      "ExportECSServiceRecommendations",
      "/#X-Amz-Target=ComputeOptimizerService.ExportECSServiceRecommendations",
      { body: { ...input }, ...options }
    );
  }

  /** Exports Lambda function recommendations to an Amazon S3 bucket. */
  exportLambdaFunctionRecommendations(
    input: ExportRecommendationsRequest,
    options?: RequestOptions
  ): Promise<ExportRecommendationsResponse> {
    return this.request<ExportRecommendationsResponse>(
      "POST",
      "ExportLambdaFunctionRecommendations",
      "/#X-Amz-Target=ComputeOptimizerService.ExportLambdaFunctionRecommendations",
      { body: { ...input }, ...options }
    );
  }

  /** Returns Auto Scaling group recommendations. */
  getAutoScalingGroupRecommendations(
    input: GetAutoScalingGroupRecommendationsRequest = {},
    options?: RequestOptions
  ): Promise<GetAutoScalingGroupRecommendationsResponse> {
    return this.request<GetAutoScalingGroupRecommendationsResponse>(
      "POST",
      "GetAutoScalingGroupRecommendations",
      "/#X-Amz-Target=ComputeOptimizerService.GetAutoScalingGroupRecommendations",
      { body: { ...input }, ...options }
    );
  }

  /** Returns Amazon EBS volume recommendations. */
  getEBSVolumeRecommendations(
    input: GetEBSVolumeRecommendationsRequest = {},
    options?: RequestOptions
  ): Promise<GetEBSVolumeRecommendationsResponse> {
    return this.request<GetEBSVolumeRecommendationsResponse>(
      "POST",
      "GetEBSVolumeRecommendations",
      "/#X-Amz-Target=ComputeOptimizerService.GetEBSVolumeRecommendations",
      { body: { ...input }, ...options }
    );
  }

  /** Returns Amazon EC2 instance recommendations. */
  getEC2InstanceRecommendations(
    input: GetEC2InstanceRecommendationsRequest = {},
    options?: RequestOptions
  ): Promise<GetEC2InstanceRecommendationsResponse> {
    return this.request<GetEC2InstanceRecommendationsResponse>(
      "POST",
      "GetEC2InstanceRecommendations",
      "/#X-Amz-Target=ComputeOptimizerService.GetEC2InstanceRecommendations",
      { body: { ...input }, ...options }
    );
  }

  /** Returns the projected utilization metrics of Amazon EC2 instance recommendations. */
  getEC2RecommendationProjectedMetrics(
    input: GetEC2RecommendationProjectedMetricsRequest,
    options?: RequestOptions
  ): Promise<GetProjectedMetricsResponse> {
    return this.request<GetProjectedMetricsResponse>(
      "POST",
      "GetEC2RecommendationProjectedMetrics",
      "/#X-Amz-Target=ComputeOptimizerService.GetEC2RecommendationProjectedMetrics",
      { body: { ...input }, ...options }
    );
  }

  /** Returns the projected metrics of Amazon ECS service recommendations. */
  getECSServiceRecommendationProjectedMetrics(
    input: GetECSServiceRecommendationProjectedMetricsRequest,
    options?: RequestOptions
  ): Promise<GetProjectedMetricsResponse> {
    return this.request<GetProjectedMetricsResponse>(
      "POST",
      "GetECSServiceRecommendationProjectedMetrics",
      "/#X-Amz-Target=ComputeOptimizerService.GetECSServiceRecommendationProjectedMetrics",
      { body: { ...input }, ...options }
    );
  }

  /** Returns Amazon ECS service recommendations. */
  getECSServiceRecommendations(
    input: GetECSServiceRecommendationsRequest = {},
    options?: RequestOptions
  ): Promise<GetECSServiceRecommendationsResponse> {
    return this.request<GetECSServiceRecommendationsResponse>(
      "POST",
      "GetECSServiceRecommendations",
      "/#X-Amz-Target=ComputeOptimizerService.GetECSServiceRecommendations",
      { body: { ...input }, ...options }
    );
  }

  /** Returns the recommendation preferences in effect for a given resource. */
  getEffectiveRecommendationPreferences(
    input: GetEffectiveRecommendationPreferencesRequest,
    options?: RequestOptions
  ): Promise<GetEffectiveRecommendationPreferencesResponse> {
    return this.request<GetEffectiveRecommendationPreferencesResponse>(
      "POST",
      "GetEffectiveRecommendationPreferences",
      "/#X-Amz-Target=ComputeOptimizerService.GetEffectiveRecommendationPreferences",
      { body: { ...input }, ...options }
    );
  }

  /** Returns the enrollment (opt in) status of the account. */
  getEnrollmentStatus(
    input: GetEnrollmentStatusRequest = {},
    options?: RequestOptions
  ): Promise<GetEnrollmentStatusResponse> {
    return this.request<GetEnrollmentStatusResponse>(
      "POST",
      "GetEnrollmentStatus",
      "/#X-Amz-Target=ComputeOptimizerService.GetEnrollmentStatus",
      { body: { ...input }, ...options }
    );
  }

  /** Returns the enrollment statuses of organization member accounts. */
  getEnrollmentStatusesForOrganization(
    input: GetEnrollmentStatusesForOrganizationRequest = {},
    options?: RequestOptions
  ): Promise<GetEnrollmentStatusesForOrganizationResponse> {
    const { maxResults, nextToken, ...body } = input;
    return this.request<GetEnrollmentStatusesForOrganizationResponse>(
      "POST",
      "GetEnrollmentStatusesForOrganization",
      "/#X-Amz-Target=ComputeOptimizerService.GetEnrollmentStatusesForOrganization",
      { query: { maxResults, nextToken }, body, ...options }
    );
  }

  /** Returns Lambda function recommendations. */
  getLambdaFunctionRecommendations(
    input: GetLambdaFunctionRecommendationsRequest = {},
    options?: RequestOptions
  ): Promise<GetLambdaFunctionRecommendationsResponse> {
    const { maxResults, nextToken, ...body } = input;
    return this.request<GetLambdaFunctionRecommendationsResponse>(
      "POST",
      "GetLambdaFunctionRecommendations",
      "/#X-Amz-Target=ComputeOptimizerService.GetLambdaFunctionRecommendations",
      { query: { maxResults, nextToken }, body, ...options }
    );
  }

  /** Returns existing recommendation preferences. */
  getRecommendationPreferences(
    input: GetRecommendationPreferencesRequest,
    options?: RequestOptions
  ): Promise<GetRecommendationPreferencesResponse> {
    const { maxResults, nextToken, ...body } = input;
    return this.request<GetRecommendationPreferencesResponse>(
      "POST",
      "GetRecommendationPreferences",
      "/#X-Amz-Target=ComputeOptimizerService.GetRecommendationPreferences",
      { query: { maxResults, nextToken }, body, ...options }
    );
  }

  /** Returns the optimization findings for an account. */
  getRecommendationSummaries(
    input: GetRecommendationSummariesRequest = {},
    options?: RequestOptions
  ): Promise<GetRecommendationSummariesResponse> {
    const { maxResults, nextToken, ...body } = input;
    return this.request<GetRecommendationSummariesResponse>(
      "POST",
      "GetRecommendationSummaries",
      "/#X-Amz-Target=ComputeOptimizerService.GetRecommendationSummaries",
      { query: { maxResults, nextToken }, body, ...options }
    );
  }

  /** Creates or updates a recommendation preference. */
  putRecommendationPreferences(
    input: PutRecommendationPreferencesRequest,
    options?: RequestOptions
  ): Promise<PreferenceMutationResponse> {
    return this.request<PreferenceMutationResponse>(
      "POST",
      "PutRecommendationPreferences",
      "/#X-Amz-Target=ComputeOptimizerService.PutRecommendationPreferences",
      { body: { ...input }, ...options }
    );
  }

  /** Updates the enrollment (opt in and opt out) status of an account. */
  updateEnrollmentStatus(
    input: UpdateEnrollmentStatusRequest,
    options?: RequestOptions
  ): Promise<UpdateEnrollmentStatusResponse> {
    return this.request<UpdateEnrollmentStatusResponse>(
      "POST",
      "UpdateEnrollmentStatus",
      "/#X-Amz-Target=ComputeOptimizerService.UpdateEnrollmentStatus",
      { body: { ...input }, ...options }
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(
  config: ComputeOptimizerClientConfig = {}
): ComputeOptimizerClient {
  return new ComputeOptimizerClient(config);
}
