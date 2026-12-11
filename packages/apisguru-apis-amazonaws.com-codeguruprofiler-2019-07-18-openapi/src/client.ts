/**
 * Zero-dependency TypeScript SDK for the Amazon CodeGuru Profiler API
 * (2019-07-18).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation declared in
 * `specs/valid/apisguru-apis-amazonaws.com-codeguruprofiler-2019-07-18-openapi.json`
 * is exposed as a typed method and listed in {@link SDK_ENDPOINTS}.
 */
import {
  appendQuery,
  assertSafeHeader,
  assertSafeHeaders,
  fillPath,
  normalizeBaseUrl,
  resolveSameOrigin,
  type QueryParams,
} from "./url";

export type { QueryParams, QueryValue } from "./url";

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

/** Per-call overrides. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link CodeGuruProfilerClient}. */
export interface CodeGuruProfilerClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  signal?: AbortSignal;
  getAuthHeader?: () => string | undefined | Promise<string | undefined>;
}

/** Error thrown for every non-2xx response. */
export class CodeGuruProfilerApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "CodeGuruProfilerApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://codeguru-profiler.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const REGION_PATTERN = /^[a-z0-9-]{1,64}$/;

/* ------------------------------------------------------------------ */
/* Scalar and enum types                                               */
/* ------------------------------------------------------------------ */

/** Profiling group name. */
export type ProfilingGroupName = string;
/** ISO-8601 timestamp. */
export type Timestamp = string;
/** Aggregation period, one of `PT5M`, `PT1H` or `P1D`. */
export type AggregationPeriod = "PT5M" | "PT1H" | "P1D";
/** Duration or period expression such as `PT24H`. */
export type Period = string;
/** Opaque pagination token. */
export type PaginationToken = string;
/** Maximum page size, 1 to 1000. */
export type MaxResults = number;
/** Maximum stack depth, 1 to 10000. */
export type MaxDepth = number;
/** Revision identifier of a resource-based policy. */
export type RevisionId = string;
/** Action group of a resource-based policy. */
export type ActionGroup = "agentPermissions";
/** Metric aggregation type. */
export type MetricType = "AggregatedRelativeTotalTime";
/** Compute platform of a profiling group. */
export type ComputePlatform = "Default" | "AWSLambda";
/** Ordering of listed profile times. */
export type OrderBy = "TimestampDescending" | "TimestampAscending";
/** Event publisher supported by notification channels. */
export type EventPublisher = "AnomalyDetection";
/** Feedback polarity for an anomaly instance. */
export type FeedbackType = "Positive" | "Negative";

/* ------------------------------------------------------------------ */
/* Structured types                                                    */
/* ------------------------------------------------------------------ */

/** Key-value tag map. */
export interface TagsMap {
  [key: string]: string;
}

/** Parameters used by the profiler agent. */
export interface AgentParameters {
  [key: string]: string;
}

/** The response of `ConfigureAgent`. */
export interface AgentConfiguration {
  agentParameters?: AgentParameters;
  periodInSeconds: number;
  shouldProfile: boolean;
}

/** Specifies whether profiling is enabled for a profiling group. */
export interface AgentOrchestrationConfig {
  profilingEnabled: boolean;
}

/** Notification channel backed by an SNS topic. */
export interface Channel {
  eventPublishers: EventPublisher[];
  id?: string;
  uri: string;
}

/** Notification configuration of a profiling group. */
export interface NotificationConfiguration {
  channels?: Channel[];
}

/** Aggregation period and start time of an aggregated profile. */
export interface AggregatedProfileTime {
  period?: AggregationPeriod;
  start?: Timestamp;
}

/** Profiling status of a profiling group. */
export interface ProfilingStatus {
  latestAgentOrchestratedAt?: Timestamp;
  latestAgentProfileReportedAt?: Timestamp;
  latestAggregatedProfile?: AggregatedProfileTime;
}

/** Contains information about a profiling group. */
export interface ProfilingGroupDescription {
  agentOrchestrationConfig?: AgentOrchestrationConfig;
  arn?: string;
  computePlatform?: ComputePlatform;
  createdAt?: Timestamp;
  name?: ProfilingGroupName;
  profilingStatus?: ProfilingStatus;
  tags?: TagsMap;
  updatedAt?: Timestamp;
}

/** The frame name, metric type and thread states used to derive a metric. */
export interface FrameMetric {
  frameName: string;
  threadStates: string[];
  type: MetricType;
}

/** Information about a frame metric and its values. */
export interface FrameMetricDatum {
  frameMetric: FrameMetric;
  values: number[];
}

/** A timestamp wrapper used in time series responses. */
export interface TimestampStructure {
  value: Timestamp;
}

/** Start time of an available profile. */
export interface ProfileTime {
  start?: Timestamp;
}

/** Details about a metric that triggered a recommendation. */
export interface Metric {
  frameName: string;
  threadStates: string[];
  type: MetricType;
}

/** Feedback submitted by a user for an anomaly instance. */
export interface UserFeedback {
  type: FeedbackType;
}

/** The specific duration in which a metric is flagged as anomalous. */
export interface AnomalyInstance {
  endTime?: Timestamp;
  id: string;
  startTime: Timestamp;
  userFeedback?: UserFeedback;
}

/** Details about an anomaly in a specific metric of an application profile. */
export interface Anomaly {
  instances: AnomalyInstance[];
  metric: Metric;
  reason: string;
}

/** The part of a profile that contains a recommendation found during analysis. */
export interface Match {
  frameAddress?: string;
  targetFramesIndex?: number;
  thresholdBreachValue?: number;
}

/** A set of rules used to make a recommendation during an analysis. */
export interface Pattern {
  countersToAggregate?: string[];
  description?: string;
  id?: string;
  name?: string;
  resolutionSteps?: string;
  targetFrames?: string[][];
  thresholdPercent?: number;
}

/** A potential improvement found from analysing the profiling data. */
export interface Recommendation {
  allMatchesCount: number;
  allMatchesSum: number;
  endTime: Timestamp;
  pattern: Pattern;
  startTime: Timestamp;
  topMatches: Match[];
}

/** Information about potential recommendations from analysis of profiling data. */
export interface FindingsReportSummary {
  id?: string;
  profileEndTime?: Timestamp;
  profileStartTime?: Timestamp;
  profilingGroupName?: string;
  totalNumberOfFindings?: number;
}

/* ------------------------------------------------------------------ */
/* Request and response payloads                                       */
/* ------------------------------------------------------------------ */

export interface AddNotificationChannelsRequest extends JsonObject {
  channels: Channel[];
}

export interface AddNotificationChannelsResponse extends JsonObject {
  notificationConfiguration?: NotificationConfiguration;
}

export interface GetNotificationConfigurationResponse extends JsonObject {
  notificationConfiguration: NotificationConfiguration;
}

export interface BatchGetFrameMetricDataRequest extends JsonObject {
  frameMetrics?: FrameMetric[];
}

export interface BatchGetFrameMetricDataQuery {
  endTime?: Timestamp;
  period?: Period;
  startTime?: Timestamp;
  targetResolution?: AggregationPeriod;
}

export interface BatchGetFrameMetricDataResponse extends JsonObject {
  endTime: Timestamp;
  endTimes: TimestampStructure[];
  frameMetricData: FrameMetricDatum[];
  resolution: AggregationPeriod;
  startTime: Timestamp;
  unprocessedEndTimes: Record<string, TimestampStructure[]>;
}

export interface ConfigureAgentRequest extends JsonObject {
  fleetInstanceId?: string;
  metadata?: Record<string, string>;
}

export interface ConfigureAgentResponse extends JsonObject {
  configuration: AgentConfiguration;
}

export interface CreateProfilingGroupRequest extends JsonObject {
  profilingGroupName: ProfilingGroupName;
  agentOrchestrationConfig?: AgentOrchestrationConfig;
  computePlatform?: ComputePlatform;
  tags?: TagsMap;
}

export interface CreateProfilingGroupResponse extends JsonObject {
  profilingGroup: ProfilingGroupDescription;
}

export interface DeleteProfilingGroupResponse extends JsonObject {}

export interface DescribeProfilingGroupResponse extends JsonObject {
  profilingGroup: ProfilingGroupDescription;
}

export interface UpdateProfilingGroupRequest extends JsonObject {
  agentOrchestrationConfig: AgentOrchestrationConfig;
}

export interface UpdateProfilingGroupResponse extends JsonObject {
  profilingGroup: ProfilingGroupDescription;
}

export interface GetFindingsReportAccountSummaryQuery {
  dailyReportsOnly?: boolean;
  maxResults?: MaxResults;
  nextToken?: PaginationToken;
}

export interface GetFindingsReportAccountSummaryResponse extends JsonObject {
  nextToken?: PaginationToken;
  reportSummaries: FindingsReportSummary[];
}

export interface GetPolicyResponse extends JsonObject {
  policy: string;
  revisionId: RevisionId;
}

export interface GetProfileQuery {
  accept?: string;
  endTime?: Timestamp;
  maxDepth?: MaxDepth;
  period?: Period;
  startTime?: Timestamp;
}

export interface GetProfileResponse extends JsonObject {
  profile: string;
}

export interface GetRecommendationsQuery {
  endTime: Timestamp;
  locale?: string;
  startTime: Timestamp;
}

export interface GetRecommendationsResponse extends JsonObject {
  anomalies: Anomaly[];
  profileEndTime: Timestamp;
  profileStartTime: Timestamp;
  profilingGroupName: ProfilingGroupName;
  recommendations: Recommendation[];
}

export interface ListFindingsReportsQuery {
  endTime: Timestamp;
  startTime: Timestamp;
  dailyReportsOnly?: boolean;
  maxResults?: MaxResults;
  nextToken?: PaginationToken;
}

export interface ListFindingsReportsResponse extends JsonObject {
  findingsReportSummaries: FindingsReportSummary[];
  nextToken?: PaginationToken;
}

export interface ListProfileTimesQuery {
  endTime: Timestamp;
  period: AggregationPeriod;
  startTime: Timestamp;
  maxResults?: MaxResults;
  nextToken?: PaginationToken;
  orderBy?: OrderBy;
}

export interface ListProfileTimesResponse extends JsonObject {
  nextToken?: PaginationToken;
  profileTimes: ProfileTime[];
}

export interface ListProfilingGroupsQuery {
  includeDescription?: boolean;
  maxResults?: MaxResults;
  nextToken?: PaginationToken;
}

export interface ListProfilingGroupsResponse extends JsonObject {
  nextToken?: PaginationToken;
  profilingGroupNames: ProfilingGroupName[];
  profilingGroups?: ProfilingGroupDescription[];
}

export interface ListTagsForResourceResponse extends JsonObject {
  tags?: TagsMap;
}

export interface TagResourceRequest extends JsonObject {
  tags: TagsMap;
}

export interface TagResourceResponse extends JsonObject {}

export interface PostAgentProfileRequest extends JsonObject {
  agentProfile: string;
}

export interface PostAgentProfileQuery {
  profileToken?: PaginationToken;
}

export interface PostAgentProfileResponse extends JsonObject {}

export interface PutPermissionRequest extends JsonObject {
  principals: string[];
  revisionId?: RevisionId;
}

export interface PutPermissionResponse extends JsonObject {
  policy: string;
  revisionId: RevisionId;
}

export interface RemoveNotificationChannelResponse extends JsonObject {
  notificationConfiguration?: NotificationConfiguration;
}

export interface RemovePermissionQuery {
  revisionId: RevisionId;
}

export interface RemovePermissionResponse extends JsonObject {
  policy: string;
  revisionId: RevisionId;
}

export interface SubmitFeedbackRequest extends JsonObject {
  type: FeedbackType;
  comment?: string;
}

export interface SubmitFeedbackResponse extends JsonObject {}

export interface UntagResourceResponse extends JsonObject {}

/* ------------------------------------------------------------------ */
/* Endpoint manifest                                                   */
/* ------------------------------------------------------------------ */

/** Every (method, path) pair exposed by this SDK, in spec order. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "POST",
    path: "/profilingGroups/{profilingGroupName}/notificationConfiguration",
    operationId: "AddNotificationChannels",
  },
  {
    method: "GET",
    path: "/profilingGroups/{profilingGroupName}/notificationConfiguration",
    operationId: "GetNotificationConfiguration",
  },
  {
    method: "POST",
    path: "/profilingGroups/{profilingGroupName}/frames/-/metrics",
    operationId: "BatchGetFrameMetricData",
  },
  {
    method: "POST",
    path: "/profilingGroups/{profilingGroupName}/configureAgent",
    operationId: "ConfigureAgent",
  },
  { method: "POST", path: "/profilingGroups#clientToken", operationId: "CreateProfilingGroup" },
  {
    method: "DELETE",
    path: "/profilingGroups/{profilingGroupName}",
    operationId: "DeleteProfilingGroup",
  },
  {
    method: "GET",
    path: "/profilingGroups/{profilingGroupName}",
    operationId: "DescribeProfilingGroup",
  },
  {
    method: "PUT",
    path: "/profilingGroups/{profilingGroupName}",
    operationId: "UpdateProfilingGroup",
  },
  {
    method: "GET",
    path: "/internal/findingsReports",
    operationId: "GetFindingsReportAccountSummary",
  },
  { method: "GET", path: "/profilingGroups/{profilingGroupName}/policy", operationId: "GetPolicy" },
  {
    method: "GET",
    path: "/profilingGroups/{profilingGroupName}/profile",
    operationId: "GetProfile",
  },
  {
    method: "GET",
    path: "/internal/profilingGroups/{profilingGroupName}/recommendations#endTime&startTime",
    operationId: "GetRecommendations",
  },
  {
    method: "GET",
    path: "/internal/profilingGroups/{profilingGroupName}/findingsReports#endTime&startTime",
    operationId: "ListFindingsReports",
  },
  {
    method: "GET",
    path: "/profilingGroups/{profilingGroupName}/profileTimes#endTime&period&startTime",
    operationId: "ListProfileTimes",
  },
  { method: "GET", path: "/profilingGroups", operationId: "ListProfilingGroups" },
  { method: "GET", path: "/tags/{resourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{resourceArn}", operationId: "TagResource" },
  {
    method: "POST",
    path: "/profilingGroups/{profilingGroupName}/agentProfile#Content-Type",
    operationId: "PostAgentProfile",
  },
  {
    method: "PUT",
    path: "/profilingGroups/{profilingGroupName}/policy/{actionGroup}",
    operationId: "PutPermission",
  },
  {
    method: "DELETE",
    path: "/profilingGroups/{profilingGroupName}/notificationConfiguration/{channelId}",
    operationId: "RemoveNotificationChannel",
  },
  {
    method: "DELETE",
    path: "/profilingGroups/{profilingGroupName}/policy/{actionGroup}#revisionId",
    operationId: "RemovePermission",
  },
  {
    method: "POST",
    path: "/internal/profilingGroups/{profilingGroupName}/anomalies/{anomalyInstanceId}/feedback",
    operationId: "SubmitFeedback",
  },
  { method: "DELETE", path: "/tags/{resourceArn}#tagKeys", operationId: "UntagResource" },
];

/** One entry of {@link SDK_ENDPOINTS}. */
export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/* ------------------------------------------------------------------ */
/* Transport                                                           */
/* ------------------------------------------------------------------ */

interface RequestInit2 {
  pathParams?: Record<string, string | number | boolean>;
  query?: QueryParams;
  body?: unknown;
  options?: RequestOptions;
}

/** Maximum number of characters kept from an upstream error body. */
const MAX_ERROR_BODY_CHARS = 4096;

/**
 * Redacts anything that looks like a credential from `text`, so tokens can
 * never leak through error messages or parsed error bodies.
 */
export function redactSecrets(text: string): string {
  return text
    .replace(/(AWS4-HMAC-SHA256\s+)[^\s"',;]+/gi, "$1[redacted]")
    .replace(/\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]+/gi, "$1 [redacted]")
    .replace(
      /\b(X-Amz-(?:Security-Token|Signature|Credential)|Authorization|Cookie|Set-Cookie|X-Api-Key)(["']?\s*[:=]\s*["']?)[^\s"',;]+/gi,
      "$1$2[redacted]"
    );
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    const clipped = text.length > MAX_ERROR_BODY_CHARS ? text.slice(0, MAX_ERROR_BODY_CHARS) : text;
    return redactSecrets(clipped);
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

function regionOf(region: string): string {
  if (!REGION_PATTERN.test(region)) {
    throw new Error("Invalid AWS region");
  }
  return region;
}

/**
 * Client for Amazon CodeGuru Profiler.
 *
 * Transport concerns (origin locking, header validation, timeouts, abort
 * signals, retry with exponential backoff and single-flight auth refresh) live
 * in {@link CodeGuruProfilerClient.request}, so each endpoint method stays a
 * thin typed wrapper.
 */
export class CodeGuruProfilerClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly signal: AbortSignal | undefined;
  private readonly getAuthHeader:
    | (() => string | undefined | Promise<string | undefined>)
    | undefined;
  private pendingAuth: Promise<string | undefined> | null = null;

  constructor(config: CodeGuruProfilerClientConfig = {}) {
    const region = regionOf(config.region ?? DEFAULT_REGION);
    this.baseUrl = normalizeBaseUrl(
      config.baseUrl ?? `https://codeguru-profiler.${region}.amazonaws.com`
    );
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    assertSafeHeaders(this.defaultHeaders);
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;
    this.signal = config.signal;
    this.getAuthHeader = config.getAuthHeader;
  }

  /** The single origin every request from this client is locked to. */
  get origin(): string {
    return new URL(this.baseUrl).origin;
  }

  /**
   * Builds the absolute request URL for an endpoint path.
   *
   * Path placeholders are filled from `pathParams`, query values are appended,
   * and a spec path fragment (for example `#clientToken`) is dropped because it
   * is never sent on the wire.
   */
  buildUrl(
    path: string,
    pathParams: Record<string, string | number | boolean> = {},
    query: QueryParams = {}
  ): string {
    const filled = fillPath(path, pathParams);
    const withQuery = appendQuery(filled, query);
    const hashAt = withQuery.indexOf("#");
    const withoutFragment = hashAt < 0 ? withQuery : withQuery.slice(0, hashAt);
    return resolveSameOrigin(this.baseUrl, withoutFragment);
  }

  /**
   * Resolves the auth header at most once per in-flight refresh: concurrent
   * callers share the same promise, so a racing refresh can never observe a
   * stale or half-written token.
   */
  private authHeader(): Promise<string | undefined> {
    if (this.getAuthHeader === undefined) {
      return Promise.resolve(undefined);
    }
    if (this.pendingAuth === null) {
      this.pendingAuth = Promise.resolve()
        .then(() => this.getAuthHeader?.())
        .then((value) => (value === undefined || value.length === 0 ? undefined : value))
        .finally(() => {
          this.pendingAuth = null;
        });
    }
    return this.pendingAuth;
  }

  private async request<T>(
    operationId: string,
    method: string,
    path: string,
    init: RequestInit2 = {}
  ): Promise<T> {
    const url = this.buildUrl(path, init.pathParams, init.query);
    const payload = init.body === undefined ? undefined : JSON.stringify(init.body);
    const extraHeaders = init.options?.headers ?? {};
    assertSafeHeaders(extraHeaders);
    const external = init.options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.defaultHeaders)) {
          headers.set(key, value);
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, value);
        }
        const auth = await this.authHeader();
        if (auth !== undefined) {
          assertSafeHeader("Authorization", auth);
          headers.set("Authorization", auth);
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
          await sleep(backoffMs(attempt, this.baseDelayMs, response.headers.get("Retry-After")));
          continue;
        }
        throw new CodeGuruProfilerApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof CodeGuruProfilerApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, this.baseDelayMs, null));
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

  /* ---------------------------- endpoints ---------------------------- */

  /** Adds up to two anomaly notification channels to a profiling group. */
  addNotificationChannels(
    profilingGroupName: ProfilingGroupName,
    body: AddNotificationChannelsRequest,
    options?: RequestOptions
  ): Promise<AddNotificationChannelsResponse> {
    return this.request<AddNotificationChannelsResponse>(
      "AddNotificationChannels",
      "POST",
      "/profilingGroups/{profilingGroupName}/notificationConfiguration",
      { pathParams: { profilingGroupName }, body, options }
    );
  }

  /** Returns the anomaly notification configuration of a profiling group. */
  getNotificationConfiguration(
    profilingGroupName: ProfilingGroupName,
    options?: RequestOptions
  ): Promise<GetNotificationConfigurationResponse> {
    return this.request<GetNotificationConfigurationResponse>(
      "GetNotificationConfiguration",
      "GET",
      "/profilingGroups/{profilingGroupName}/notificationConfiguration",
      { pathParams: { profilingGroupName }, options }
    );
  }

  /** Returns a time series of values for a list of frame metrics. */
  batchGetFrameMetricData(
    profilingGroupName: ProfilingGroupName,
    body: BatchGetFrameMetricDataRequest = {},
    query: BatchGetFrameMetricDataQuery = {},
    options?: RequestOptions
  ): Promise<BatchGetFrameMetricDataResponse> {
    return this.request<BatchGetFrameMetricDataResponse>(
      "BatchGetFrameMetricData",
      "POST",
      "/profilingGroups/{profilingGroupName}/frames/-/metrics",
      {
        pathParams: { profilingGroupName },
        query: {
          endTime: query.endTime,
          period: query.period,
          startTime: query.startTime,
          targetResolution: query.targetResolution,
        },
        body,
        options,
      }
    );
  }

  /** Reports agent state and receives remote configuration updates. */
  configureAgent(
    profilingGroupName: ProfilingGroupName,
    body: ConfigureAgentRequest = {},
    options?: RequestOptions
  ): Promise<ConfigureAgentResponse> {
    return this.request<ConfigureAgentResponse>(
      "ConfigureAgent",
      "POST",
      "/profilingGroups/{profilingGroupName}/configureAgent",
      { pathParams: { profilingGroupName }, body, options }
    );
  }

  /** Creates a profiling group. */
  createProfilingGroup(
    clientToken: string,
    body: CreateProfilingGroupRequest,
    options?: RequestOptions
  ): Promise<CreateProfilingGroupResponse> {
    return this.request<CreateProfilingGroupResponse>(
      "CreateProfilingGroup",
      "POST",
      "/profilingGroups#clientToken",
      { query: { clientToken }, body, options }
    );
  }

  /** Deletes a profiling group. */
  deleteProfilingGroup(
    profilingGroupName: ProfilingGroupName,
    options?: RequestOptions
  ): Promise<DeleteProfilingGroupResponse> {
    return this.request<DeleteProfilingGroupResponse>(
      "DeleteProfilingGroup",
      "DELETE",
      "/profilingGroups/{profilingGroupName}",
      { pathParams: { profilingGroupName }, options }
    );
  }

  /** Returns information about a profiling group. */
  describeProfilingGroup(
    profilingGroupName: ProfilingGroupName,
    options?: RequestOptions
  ): Promise<DescribeProfilingGroupResponse> {
    return this.request<DescribeProfilingGroupResponse>(
      "DescribeProfilingGroup",
      "GET",
      "/profilingGroups/{profilingGroupName}",
      { pathParams: { profilingGroupName }, options }
    );
  }

  /** Updates a profiling group. */
  updateProfilingGroup(
    profilingGroupName: ProfilingGroupName,
    body: UpdateProfilingGroupRequest,
    options?: RequestOptions
  ): Promise<UpdateProfilingGroupResponse> {
    return this.request<UpdateProfilingGroupResponse>(
      "UpdateProfilingGroup",
      "PUT",
      "/profilingGroups/{profilingGroupName}",
      { pathParams: { profilingGroupName }, body, options }
    );
  }

  /** Returns analysis result summaries for all profiling groups in the account. */
  getFindingsReportAccountSummary(
    query: GetFindingsReportAccountSummaryQuery = {},
    options?: RequestOptions
  ): Promise<GetFindingsReportAccountSummaryResponse> {
    return this.request<GetFindingsReportAccountSummaryResponse>(
      "GetFindingsReportAccountSummary",
      "GET",
      "/internal/findingsReports",
      {
        query: {
          dailyReportsOnly: query.dailyReportsOnly,
          maxResults: query.maxResults,
          nextToken: query.nextToken,
        },
        options,
      }
    );
  }

  /** Returns the JSON-formatted resource-based policy on a profiling group. */
  getPolicy(
    profilingGroupName: ProfilingGroupName,
    options?: RequestOptions
  ): Promise<GetPolicyResponse> {
    return this.request<GetPolicyResponse>(
      "GetPolicy",
      "GET",
      "/profilingGroups/{profilingGroupName}/policy",
      { pathParams: { profilingGroupName }, options }
    );
  }

  /** Gets the aggregated profile of a profiling group for a time range. */
  getProfile(
    profilingGroupName: ProfilingGroupName,
    query: GetProfileQuery = {},
    options?: RequestOptions
  ): Promise<GetProfileResponse> {
    return this.request<GetProfileResponse>(
      "GetProfile",
      "GET",
      "/profilingGroups/{profilingGroupName}/profile",
      {
        pathParams: { profilingGroupName },
        query: {
          endTime: query.endTime,
          maxDepth: query.maxDepth,
          period: query.period,
          startTime: query.startTime,
        },
        options:
          query.accept === undefined
            ? options
            : { ...options, headers: { Accept: query.accept, ...options?.headers } },
      }
    );
  }

  /** Returns recommendations and anomalies for a profiling group time period. */
  getRecommendations(
    profilingGroupName: ProfilingGroupName,
    query: GetRecommendationsQuery,
    options?: RequestOptions
  ): Promise<GetRecommendationsResponse> {
    return this.request<GetRecommendationsResponse>(
      "GetRecommendations",
      "GET",
      "/internal/profilingGroups/{profilingGroupName}/recommendations#endTime&startTime",
      {
        pathParams: { profilingGroupName },
        query: { endTime: query.endTime, locale: query.locale, startTime: query.startTime },
        options,
      }
    );
  }

  /** Lists the available findings reports for a profiling group and time range. */
  listFindingsReports(
    profilingGroupName: ProfilingGroupName,
    query: ListFindingsReportsQuery,
    options?: RequestOptions
  ): Promise<ListFindingsReportsResponse> {
    return this.request<ListFindingsReportsResponse>(
      "ListFindingsReports",
      "GET",
      "/internal/profilingGroups/{profilingGroupName}/findingsReports#endTime&startTime",
      {
        pathParams: { profilingGroupName },
        query: {
          dailyReportsOnly: query.dailyReportsOnly,
          endTime: query.endTime,
          maxResults: query.maxResults,
          nextToken: query.nextToken,
          startTime: query.startTime,
        },
        options,
      }
    );
  }

  /** Lists the start times of available aggregated profiles for a period. */
  listProfileTimes(
    profilingGroupName: ProfilingGroupName,
    query: ListProfileTimesQuery,
    options?: RequestOptions
  ): Promise<ListProfileTimesResponse> {
    return this.request<ListProfileTimesResponse>(
      "ListProfileTimes",
      "GET",
      "/profilingGroups/{profilingGroupName}/profileTimes#endTime&period&startTime",
      {
        pathParams: { profilingGroupName },
        query: {
          endTime: query.endTime,
          maxResults: query.maxResults,
          nextToken: query.nextToken,
          orderBy: query.orderBy,
          period: query.period,
          startTime: query.startTime,
        },
        options,
      }
    );
  }

  /** Returns a list of profiling groups. */
  listProfilingGroups(
    query: ListProfilingGroupsQuery = {},
    options?: RequestOptions
  ): Promise<ListProfilingGroupsResponse> {
    return this.request<ListProfilingGroupsResponse>(
      "ListProfilingGroups",
      "GET",
      "/profilingGroups",
      {
        query: {
          includeDescription: query.includeDescription,
          maxResults: query.maxResults,
          nextToken: query.nextToken,
        },
        options,
      }
    );
  }

  /** Returns the tags assigned to a resource. */
  listTagsForResource(
    resourceArn: string,
    options?: RequestOptions
  ): Promise<ListTagsForResourceResponse> {
    return this.request<ListTagsForResourceResponse>(
      "ListTagsForResource",
      "GET",
      "/tags/{resourceArn}",
      { pathParams: { resourceArn }, options }
    );
  }

  /** Assigns one or more tags to a resource. */
  tagResource(
    resourceArn: string,
    body: TagResourceRequest,
    options?: RequestOptions
  ): Promise<TagResourceResponse> {
    return this.request<TagResourceResponse>("TagResource", "POST", "/tags/{resourceArn}", {
      pathParams: { resourceArn },
      body,
      options,
    });
  }

  /** Submits profiling data to the aggregated profile of a profiling group. */
  postAgentProfile(
    profilingGroupName: ProfilingGroupName,
    body: PostAgentProfileRequest,
    query: PostAgentProfileQuery = {},
    options?: RequestOptions
  ): Promise<PostAgentProfileResponse> {
    return this.request<PostAgentProfileResponse>(
      "PostAgentProfile",
      "POST",
      "/profilingGroups/{profilingGroupName}/agentProfile#Content-Type",
      {
        pathParams: { profilingGroupName },
        query: { profileToken: query.profileToken },
        body,
        options: {
          ...options,
          headers: { "Content-Type": "application/json", ...options?.headers },
        },
      }
    );
  }

  /** Adds permissions to a profiling group resource-based policy. */
  putPermission(
    profilingGroupName: ProfilingGroupName,
    actionGroup: ActionGroup,
    body: PutPermissionRequest,
    options?: RequestOptions
  ): Promise<PutPermissionResponse> {
    return this.request<PutPermissionResponse>(
      "PutPermission",
      "PUT",
      "/profilingGroups/{profilingGroupName}/policy/{actionGroup}",
      { pathParams: { profilingGroupName, actionGroup }, body, options }
    );
  }

  /** Removes one anomaly notification channel from a profiling group. */
  removeNotificationChannel(
    profilingGroupName: ProfilingGroupName,
    channelId: string,
    options?: RequestOptions
  ): Promise<RemoveNotificationChannelResponse> {
    return this.request<RemoveNotificationChannelResponse>(
      "RemoveNotificationChannel",
      "DELETE",
      "/profilingGroups/{profilingGroupName}/notificationConfiguration/{channelId}",
      { pathParams: { profilingGroupName, channelId }, options }
    );
  }

  /** Removes permissions from a profiling group resource-based policy. */
  removePermission(
    profilingGroupName: ProfilingGroupName,
    actionGroup: ActionGroup,
    query: RemovePermissionQuery,
    options?: RequestOptions
  ): Promise<RemovePermissionResponse> {
    return this.request<RemovePermissionResponse>(
      "RemovePermission",
      "DELETE",
      "/profilingGroups/{profilingGroupName}/policy/{actionGroup}#revisionId",
      {
        pathParams: { profilingGroupName, actionGroup },
        query: { revisionId: query.revisionId },
        options,
      }
    );
  }

  /** Sends feedback about whether a detected anomaly is useful. */
  submitFeedback(
    profilingGroupName: ProfilingGroupName,
    anomalyInstanceId: string,
    body: SubmitFeedbackRequest,
    options?: RequestOptions
  ): Promise<SubmitFeedbackResponse> {
    return this.request<SubmitFeedbackResponse>(
      "SubmitFeedback",
      "POST",
      "/internal/profilingGroups/{profilingGroupName}/anomalies/{anomalyInstanceId}/feedback",
      { pathParams: { profilingGroupName, anomalyInstanceId }, body, options }
    );
  }

  /** Removes one or more tags from a resource. */
  untagResource(
    resourceArn: string,
    tagKeys: string[],
    options?: RequestOptions
  ): Promise<UntagResourceResponse> {
    return this.request<UntagResourceResponse>(
      "UntagResource",
      "DELETE",
      "/tags/{resourceArn}#tagKeys",
      { pathParams: { resourceArn }, query: { tagKeys }, options }
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: CodeGuruProfilerClientConfig = {}): CodeGuruProfilerClient {
  return new CodeGuruProfilerClient(config);
}
