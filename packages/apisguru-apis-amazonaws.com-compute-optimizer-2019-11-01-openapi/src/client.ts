/**
 * Zero-dependency TypeScript SDK for the AWS Compute Optimizer API
 * (2019-11-01).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. The service speaks the AWS JSON 1.1 protocol, so every
 * operation posts to the service root with an `X-Amz-Target` header naming the
 * operation and a JSON body carrying the request members.
 *
 * Every outbound request is origin-locked and sanitised: path traversal in
 * path/query values, CRLF header injection, prototype-polluted JSON bodies and
 * oversized or deeply nested payloads are refused before the network is hit.
 */
import { createGuardedFetch } from "./guarded-fetch";
import {
  assertSafeBaseUrl,
  assertSafeRegion,
  hasTraversal,
  redactSecrets,
  sanitizeHeaders,
  sanitizePathValue,
  sanitizePayload,
} from "./security";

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
    super(redactSecrets(message));
    this.name = "ComputeOptimizerApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

export const DEFAULT_REGION = "us-east-1";
const SERVICE_HOST = "compute-optimizer";
const AWS_DOMAIN = ".amazonaws.com";
export const DEFAULT_BASE_URL = `https://${SERVICE_HOST}.${DEFAULT_REGION}${AWS_DOMAIN}`;
/** Media type of the AWS JSON 1.1 protocol used by Compute Optimizer. */
export const CONTENT_TYPE = "application/x-amz-json-1.1";
const TARGET_MARKER = "#X-Amz-Target=";
const TARGET_PREFIX = "ComputeOptimizerService.";
const PATH_PREFIX = `/${TARGET_MARKER}${TARGET_PREFIX}`;
const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const FOREIGN_ORIGIN = "Refusing to send a request to a foreign origin";
const TRAVERSAL = "Refusing to resolve a path traversal sequence";
/** Keys that would pollute an object prototype if they reached a JSON body. */
const PROTO_KEYS = new Set(["__proto__", "constructor", "prototype"]);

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
export type QueryValue =
  | string
  | number
  | boolean
  | undefined
  | null
  | ReadonlyArray<string | number>;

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
  return {
    path: path.length === 0 ? "/" : path,
    target: template.slice(at + TARGET_MARKER.length),
  };
}

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute,
 * backslash-smuggled or traversal paths that would escape the base origin.
 *
 * @throws Error when the resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = assertSafeBaseUrl(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error(FOREIGN_ORIGIN);
  }
  if (hasTraversal(relative)) {
    throw new Error(TRAVERSAL);
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error(FOREIGN_ORIGIN);
  }
  return url.toString();
}

/**
 * Appends query parameters to `path`. `undefined`, `null` and empty string
 * values are dropped; array values are appended once per element. Every value
 * is sanitised against traversal and CRLF injection.
 */
export function appendQuery(path: string, params: QueryParams): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    sanitizePathValue(key, key);
    if (Array.isArray(value)) {
      for (const item of value) {
        search.append(key, sanitizePathValue(key, String(item)));
      }
      continue;
    }
    search.append(key, sanitizePathValue(key, String(value)));
  }
  const qs = search.toString();
  if (qs.length === 0) {
    return path;
  }
  return `${path}${path.includes("?") ? "&" : "?"}${qs}`;
}

/** Operation names of every endpoint exposed by this SDK, in spec order. */
const OPERATIONS = [
  "DeleteRecommendationPreferences",
  "DescribeRecommendationExportJobs",
  "ExportAutoScalingGroupRecommendations",
  "ExportEBSVolumeRecommendations",
  "ExportEC2InstanceRecommendations",
  "ExportECSServiceRecommendations",
  "ExportLambdaFunctionRecommendations",
  "GetAutoScalingGroupRecommendations",
  "GetEBSVolumeRecommendations",
  "GetEC2InstanceRecommendations",
  "GetEC2RecommendationProjectedMetrics",
  "GetECSServiceRecommendationProjectedMetrics",
  "GetECSServiceRecommendations",
  "GetEffectiveRecommendationPreferences",
  "GetEnrollmentStatus",
  "GetEnrollmentStatusesForOrganization",
  "GetLambdaFunctionRecommendations",
  "GetRecommendationPreferences",
  "GetRecommendationSummaries",
  "PutRecommendationPreferences",
  "UpdateEnrollmentStatus",
] as const;

/** Path template of one operation. */
function pathOf(operationId: string): string {
  return PATH_PREFIX + operationId;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATIONS.map((operationId) => ({
  method: "POST",
  path: pathOf(operationId),
  operationId,
}));

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/** Request members that travel as query parameters instead of the JSON body. */
const PAGINATION_KEYS = ["maxResults", "nextToken"] as const;
const QUERY_KEYS: Record<string, readonly string[]> = {
  DescribeRecommendationExportJobs: PAGINATION_KEYS,
  GetEnrollmentStatusesForOrganization: PAGINATION_KEYS,
  GetLambdaFunctionRecommendations: PAGINATION_KEYS,
  GetRecommendationPreferences: PAGINATION_KEYS,
  GetRecommendationSummaries: PAGINATION_KEYS,
};

interface CallOptions {
  query?: QueryParams;
  body?: Record<string, unknown>;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

function parseBody(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text.length === 0 ? undefined : text;
  }
}

function errorCode(body: unknown): string | undefined {
  const value = (body as Record<string, unknown> | null | undefined)?.["__type"];
  return typeof value === "string" ? value : undefined;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return 50 * (attempt + 1);
}

/**
 * Client for the AWS Compute Optimizer API.
 *
 * Transport concerns (origin locking, header sanitisation, payload
 * sanitisation, timeouts, abort signals, retry with backoff) live in one place
 * so each endpoint method stays a thin, typed wrapper.
 */
export class ComputeOptimizerClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: ComputeOptimizerClientConfig = {}) {
    assertSafeRegion(config.region);
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = config.baseUrl ?? `https://${SERVICE_HOST}.${region}${AWS_DOMAIN}`;
    const origin = assertSafeBaseUrl(this.baseUrl).origin;
    this.defaultHeaders = {
      Accept: "application/json",
      ...sanitizeHeaders(config.headers),
    };
    this.fetchImpl = createGuardedFetch(config.fetch ?? globalThis.fetch, {
      allowedOrigin: origin,
    });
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

  /** Dispatches one operation, moving pagination members into the query. */
  private call<T>(operationId: string, input: object, options?: RequestOptions): Promise<T> {
    const raw: Record<string, unknown> = { ...input };
    for (const key of Object.keys(raw)) {
      if (PROTO_KEYS.has(key)) {
        delete raw[key];
      }
    }
    const body: Record<string, unknown> = sanitizePayload(raw);
    const query: QueryParams = {};
    for (const key of QUERY_KEYS[operationId] ?? []) {
      query[key] = body[key] as QueryValue;
      delete body[key];
    }
    return this.request<T>("POST", operationId, pathOf(operationId), {
      query,
      body,
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  private async request<T>(
    method: string,
    operationId: string,
    template: string,
    options: CallOptions = {}
  ): Promise<T> {
    const target = splitTarget(template).target;
    const url = this.buildUrl(template, options.query);
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    const external = options.signal ?? this.signal;

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      let retryAfter: string | null = null;
      try {
        const headers = new Headers({
          ...this.defaultHeaders,
          ...sanitizeHeaders(options.headers),
        });
        if (target !== undefined) {
          headers.set("X-Amz-Target", sanitizePathValue("X-Amz-Target", target));
        }
        if (payload !== undefined) {
          headers.set("Content-Type", CONTENT_TYPE);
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
          retryAfter = response.headers.get("Retry-After");
        } else {
          throw new ComputeOptimizerApiError(
            `HTTP ${response.status} for ${operationId}`,
            response.status,
            parsed,
            errorCode(parsed)
          );
        }
      } catch (error) {
        if (error instanceof ComputeOptimizerApiError) {
          throw error;
        }
        if (attempt >= this.maxRetries) {
          const detail = error instanceof Error ? error.message : "request failed";
          throw new Error(redactSecrets(`${operationId}: ${detail}`));
        }
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
      await sleep(backoffMs(attempt, retryAfter));
    }
  }

  /** Deletes a recommendation preference, such as enhanced infrastructure metrics. */
  deleteRecommendationPreferences(
    input: DeleteRecommendationPreferencesRequest,
    options?: RequestOptions
  ): Promise<PreferenceMutationResponse> {
    return this.call<PreferenceMutationResponse>("DeleteRecommendationPreferences", input, options);
  }

  /** Describes recommendation export jobs created in the last seven days. */
  describeRecommendationExportJobs(
    input: DescribeRecommendationExportJobsRequest = {},
    options?: RequestOptions
  ): Promise<DescribeRecommendationExportJobsResponse> {
    return this.call<DescribeRecommendationExportJobsResponse>(
      "DescribeRecommendationExportJobs",
      input,
      options
    );
  }

  /** Exports Auto Scaling group recommendations to an Amazon S3 bucket. */
  exportAutoScalingGroupRecommendations(
    input: ExportRecommendationsRequest,
    options?: RequestOptions
  ): Promise<ExportRecommendationsResponse> {
    return this.call<ExportRecommendationsResponse>(
      "ExportAutoScalingGroupRecommendations",
      input,
      options
    );
  }

  /** Exports Amazon EBS volume recommendations to an Amazon S3 bucket. */
  exportEBSVolumeRecommendations(
    input: ExportRecommendationsRequest,
    options?: RequestOptions
  ): Promise<ExportRecommendationsResponse> {
    return this.call<ExportRecommendationsResponse>("ExportEBSVolumeRecommendations", input, options);
  }

  /** Exports Amazon EC2 instance recommendations to an Amazon S3 bucket. */
  exportEC2InstanceRecommendations(
    input: ExportRecommendationsRequest,
    options?: RequestOptions
  ): Promise<ExportRecommendationsResponse> {
    return this.call<ExportRecommendationsResponse>(
      "ExportEC2InstanceRecommendations",
      input,
      options
    );
  }

  /** Exports Amazon ECS service recommendations to an Amazon S3 bucket. */
  exportECSServiceRecommendations(
    input: ExportRecommendationsRequest,
    options?: RequestOptions
  ): Promise<ExportRecommendationsResponse> {
    return this.call<ExportRecommendationsResponse>(
      "ExportECSServiceRecommendations",
      input,
      options
    );
  }

  /** Exports Lambda function recommendations to an Amazon S3 bucket. */
  exportLambdaFunctionRecommendations(
    input: ExportRecommendationsRequest,
    options?: RequestOptions
  ): Promise<ExportRecommendationsResponse> {
    return this.call<ExportRecommendationsResponse>(
      "ExportLambdaFunctionRecommendations",
      input,
      options
    );
  }

  /** Returns Auto Scaling group recommendations. */
  getAutoScalingGroupRecommendations(
    input: GetAutoScalingGroupRecommendationsRequest = {},
    options?: RequestOptions
  ): Promise<GetAutoScalingGroupRecommendationsResponse> {
    return this.call<GetAutoScalingGroupRecommendationsResponse>(
      "GetAutoScalingGroupRecommendations",
      input,
      options
    );
  }

  /** Returns Amazon EBS volume recommendations. */
  getEBSVolumeRecommendations(
    input: GetEBSVolumeRecommendationsRequest = {},
    options?: RequestOptions
  ): Promise<GetEBSVolumeRecommendationsResponse> {
    return this.call<GetEBSVolumeRecommendationsResponse>(
      "GetEBSVolumeRecommendations",
      input,
      options
    );
  }

  /** Returns Amazon EC2 instance recommendations. */
  getEC2InstanceRecommendations(
    input: GetEC2InstanceRecommendationsRequest = {},
    options?: RequestOptions
  ): Promise<GetEC2InstanceRecommendationsResponse> {
    return this.call<GetEC2InstanceRecommendationsResponse>(
      "GetEC2InstanceRecommendations",
      input,
      options
    );
  }

  /** Returns the projected utilization metrics of Amazon EC2 instance recommendations. */
  getEC2RecommendationProjectedMetrics(
    input: GetEC2RecommendationProjectedMetricsRequest,
    options?: RequestOptions
  ): Promise<GetProjectedMetricsResponse> {
    return this.call<GetProjectedMetricsResponse>(
      "GetEC2RecommendationProjectedMetrics",
      input,
      options
    );
  }

  /** Returns the projected metrics of Amazon ECS service recommendations. */
  getECSServiceRecommendationProjectedMetrics(
    input: GetECSServiceRecommendationProjectedMetricsRequest,
    options?: RequestOptions
  ): Promise<GetProjectedMetricsResponse> {
    return this.call<GetProjectedMetricsResponse>(
      "GetECSServiceRecommendationProjectedMetrics",
      input,
      options
    );
  }

  /** Returns Amazon ECS service recommendations. */
  getECSServiceRecommendations(
    input: GetECSServiceRecommendationsRequest = {},
    options?: RequestOptions
  ): Promise<GetECSServiceRecommendationsResponse> {
    return this.call<GetECSServiceRecommendationsResponse>(
      "GetECSServiceRecommendations",
      input,
      options
    );
  }

  /** Returns the recommendation preferences in effect for a given resource. */
  getEffectiveRecommendationPreferences(
    input: GetEffectiveRecommendationPreferencesRequest,
    options?: RequestOptions
  ): Promise<GetEffectiveRecommendationPreferencesResponse> {
    return this.call<GetEffectiveRecommendationPreferencesResponse>(
      "GetEffectiveRecommendationPreferences",
      input,
      options
    );
  }

  /** Returns the enrollment (opt in) status of the account. */
  getEnrollmentStatus(
    input: GetEnrollmentStatusRequest = {},
    options?: RequestOptions
  ): Promise<GetEnrollmentStatusResponse> {
    return this.call<GetEnrollmentStatusResponse>("GetEnrollmentStatus", input, options);
  }

  /** Returns the enrollment statuses of organization member accounts. */
  getEnrollmentStatusesForOrganization(
    input: GetEnrollmentStatusesForOrganizationRequest = {},
    options?: RequestOptions
  ): Promise<GetEnrollmentStatusesForOrganizationResponse> {
    return this.call<GetEnrollmentStatusesForOrganizationResponse>(
      "GetEnrollmentStatusesForOrganization",
      input,
      options
    );
  }

  /** Returns Lambda function recommendations. */
  getLambdaFunctionRecommendations(
    input: GetLambdaFunctionRecommendationsRequest = {},
    options?: RequestOptions
  ): Promise<GetLambdaFunctionRecommendationsResponse> {
    return this.call<GetLambdaFunctionRecommendationsResponse>(
      "GetLambdaFunctionRecommendations",
      input,
      options
    );
  }

  /** Returns existing recommendation preferences. */
  getRecommendationPreferences(
    input: GetRecommendationPreferencesRequest,
    options?: RequestOptions
  ): Promise<GetRecommendationPreferencesResponse> {
    return this.call<GetRecommendationPreferencesResponse>(
      "GetRecommendationPreferences",
      input,
      options
    );
  }

  /** Returns the optimization findings for an account. */
  getRecommendationSummaries(
    input: GetRecommendationSummariesRequest = {},
    options?: RequestOptions
  ): Promise<GetRecommendationSummariesResponse> {
    return this.call<GetRecommendationSummariesResponse>(
      "GetRecommendationSummaries",
      input,
      options
    );
  }

  /** Creates or updates a recommendation preference. */
  putRecommendationPreferences(
    input: PutRecommendationPreferencesRequest,
    options?: RequestOptions
  ): Promise<PreferenceMutationResponse> {
    return this.call<PreferenceMutationResponse>("PutRecommendationPreferences", input, options);
  }

  /** Updates the enrollment (opt in and opt out) status of an account. */
  updateEnrollmentStatus(
    input: UpdateEnrollmentStatusRequest,
    options?: RequestOptions
  ): Promise<UpdateEnrollmentStatusResponse> {
    return this.call<UpdateEnrollmentStatusResponse>("UpdateEnrollmentStatus", input, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: ComputeOptimizerClientConfig = {}): ComputeOptimizerClient {
  return new ComputeOptimizerClient(config);
}
