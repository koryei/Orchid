/**
 * Zero-dependency TypeScript SDK for the Amazon CodeGuru Profiler API
 * (2019-07-18).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation declared in
 * `specs/valid/apisguru-apis-amazonaws.com-codeguruprofiler-2019-07-18-openapi.json`
 * is listed in {@link SDK_ENDPOINTS} and exposed as a typed method.
 *
 * The whole endpoint surface is described by one compact route table
 * ({@link ROWS}); the typed methods, {@link SDK_ENDPOINTS} and the request
 * dispatch are all derived from it, which keeps the bundle small without
 * losing 100% OpenAPI endpoint parity.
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

/** Service endpoint host for one AWS region. */
function serviceHost(region: string): string {
  return `https://codeguru-profiler.${region}.amazonaws.com`;
}

export const DEFAULT_BASE_URL = serviceHost(DEFAULT_REGION);

/* ------------------------------------------------------------------ */
/* Scalar and enum types                                               */
/* ------------------------------------------------------------------ */

export type ProfilingGroupName = string;
export type Timestamp = string;
export type AggregationPeriod = "PT5M" | "PT1H" | "P1D";
export type Period = string;
export type PaginationToken = string;
export type MaxResults = number;
export type MaxDepth = number;
export type RevisionId = string;
export type ActionGroup = "agentPermissions";
export type MetricType = "AggregatedRelativeTotalTime";
export type ComputePlatform = "Default" | "AWSLambda";
export type OrderBy = "TimestampDescending" | "TimestampAscending";
export type EventPublisher = "AnomalyDetection";
export type FeedbackType = "Positive" | "Negative";

/* ------------------------------------------------------------------ */
/* Structured types                                                    */
/* ------------------------------------------------------------------ */

export interface TagsMap {
  [key: string]: string;
}

export interface AgentParameters {
  [key: string]: string;
}

export interface AgentConfiguration {
  agentParameters?: AgentParameters;
  periodInSeconds: number;
  shouldProfile: boolean;
}

export interface AgentOrchestrationConfig {
  profilingEnabled: boolean;
}

export interface Channel {
  eventPublishers: EventPublisher[];
  id?: string;
  uri: string;
}

export interface NotificationConfiguration {
  channels?: Channel[];
}

export interface AggregatedProfileTime {
  period?: AggregationPeriod;
  start?: Timestamp;
}

export interface ProfilingStatus {
  latestAgentOrchestratedAt?: Timestamp;
  latestAgentProfileReportedAt?: Timestamp;
  latestAggregatedProfile?: AggregatedProfileTime;
}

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

export interface FrameMetric {
  frameName: string;
  threadStates: string[];
  type: MetricType;
}

export interface FrameMetricDatum {
  frameMetric: FrameMetric;
  values: number[];
}

export interface TimestampStructure {
  value: Timestamp;
}

export interface ProfileTime {
  start?: Timestamp;
}

export interface Metric {
  frameName: string;
  threadStates: string[];
  type: MetricType;
}

export interface UserFeedback {
  type: FeedbackType;
}

export interface AnomalyInstance {
  endTime?: Timestamp;
  id: string;
  startTime: Timestamp;
  userFeedback?: UserFeedback;
}

export interface Anomaly {
  instances: AnomalyInstance[];
  metric: Metric;
  reason: string;
}

export interface Match {
  frameAddress?: string;
  targetFramesIndex?: number;
  thresholdBreachValue?: number;
}

export interface Pattern {
  countersToAggregate?: string[];
  description?: string;
  id?: string;
  name?: string;
  resolutionSteps?: string;
  targetFrames?: string[][];
  thresholdPercent?: number;
}

export interface Recommendation {
  allMatchesCount: number;
  allMatchesSum: number;
  endTime: Timestamp;
  pattern: Pattern;
  startTime: Timestamp;
  topMatches: Match[];
}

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
/* Route table                                                         */
/* ------------------------------------------------------------------ */

/** Shared path prefix of the profiling group resources. */
const PG = "/profilingGroups/{profilingGroupName}";
/** Shared path prefix of the account-level analysis resources. */
const INTERNAL = "/internal/profilingGroups/{profilingGroupName}";

/**
 * One compact route row: HTTP method, spec path, operation id, the trailing
 * argument slots of the generated method, and an optional header override.
 *
 * Slots: `b` JSON body, `q` query object, `t` client token query parameter,
 * `k` repeated tag-key query parameter. Header overrides: `a` moves an
 * `accept` query value into the Accept header, `c` forces a JSON content type.
 */
type Row = readonly [m: string, path: string, id: string, slots?: string, header?: string];

/**
 * Every operation of the specification, in spec order. The typed client
 * methods, {@link SDK_ENDPOINTS} and the request dispatch all derive from this
 * single table.
 */
const ROWS: readonly Row[] = [
  ["POST", `${PG}/notificationConfiguration`, "AddNotificationChannels", "b"],
  ["GET", `${PG}/notificationConfiguration`, "GetNotificationConfiguration"],
  ["POST", `${PG}/frames/-/metrics`, "BatchGetFrameMetricData", "bq"],
  ["POST", `${PG}/configureAgent`, "ConfigureAgent", "b"],
  ["POST", "/profilingGroups#clientToken", "CreateProfilingGroup", "tb"],
  ["DELETE", PG, "DeleteProfilingGroup"],
  ["GET", PG, "DescribeProfilingGroup"],
  ["PUT", PG, "UpdateProfilingGroup", "b"],
  ["GET", "/internal/findingsReports", "GetFindingsReportAccountSummary", "q"],
  ["GET", `${PG}/policy`, "GetPolicy"],
  ["GET", `${PG}/profile`, "GetProfile", "q", "a"],
  ["GET", `${INTERNAL}/recommendations#endTime&startTime`, "GetRecommendations", "q"],
  ["GET", `${INTERNAL}/findingsReports#endTime&startTime`, "ListFindingsReports", "q"],
  ["GET", `${PG}/profileTimes#endTime&period&startTime`, "ListProfileTimes", "q"],
  ["GET", "/profilingGroups", "ListProfilingGroups", "q"],
  ["GET", "/tags/{resourceArn}", "ListTagsForResource"],
  ["POST", "/tags/{resourceArn}", "TagResource", "b"],
  ["POST", `${PG}/agentProfile#Content-Type`, "PostAgentProfile", "bq", "c"],
  ["PUT", `${PG}/policy/{actionGroup}`, "PutPermission", "b"],
  ["DELETE", `${PG}/notificationConfiguration/{channelId}`, "RemoveNotificationChannel"],
  ["DELETE", `${PG}/policy/{actionGroup}#revisionId`, "RemovePermission", "q"],
  ["POST", `${INTERNAL}/anomalies/{anomalyInstanceId}/feedback`, "SubmitFeedback", "b"],
  ["DELETE", "/tags/{resourceArn}#tagKeys", "UntagResource", "k"],
];

/** Every (method, path) pair exposed by this SDK, in spec order. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** One entry of {@link SDK_ENDPOINTS}. */
export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/* ------------------------------------------------------------------ */
/* Transport                                                           */
/* ------------------------------------------------------------------ */

/** Arguments of one dispatched request. */
interface CallInit {
  p?: Record<string, string | number | boolean>;
  q?: QueryParams;
  b?: unknown;
  o?: RequestOptions;
}

/** Maximum number of characters kept from an upstream error body. */
const MAX_ERROR_BODY_CHARS = 4096;
const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const REGION_PATTERN = /^[a-z0-9-]{1,64}$/;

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
    return redactSecrets(text.slice(0, MAX_ERROR_BODY_CHARS));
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
 * Client for Amazon CodeGuru Profiler.
 *
 * Transport concerns (origin locking, header validation, timeouts, abort
 * signals, retry with exponential backoff and single-flight auth refresh) live
 * in {@link CodeGuruProfilerClient.send}, so each endpoint method stays a thin
 * typed wrapper around one route-table row.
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
    const region = config.region ?? DEFAULT_REGION;
    if (!REGION_PATTERN.test(region)) {
      throw new Error("Invalid AWS region");
    }
    this.baseUrl = normalizeBaseUrl(config.baseUrl ?? serviceHost(region));
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    assertSafeHeaders(this.defaultHeaders);
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;
    this.signal = config.signal;
    this.getAuthHeader = config.getAuthHeader;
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
    const withQuery = appendQuery(fillPath(path, pathParams), query);
    const hashAt = withQuery.indexOf("#");
    return resolveSameOrigin(this.baseUrl, hashAt < 0 ? withQuery : withQuery.slice(0, hashAt));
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

  /**
   * Dispatches one route-table row by operation id. `params` carries the path
   * placeholders of the row, `init` the body, query and per-call overrides.
   */
  call<T>(
    operationId: string,
    params: Record<string, string | number | boolean> = {},
    init: CallInit = {}
  ): Promise<T> {
    const row = ROWS.find((candidate) => candidate[2] === operationId);
    return row === undefined
      ? Promise.reject(new Error(`Unknown operation: ${operationId}`))
      : this.send<T>(operationId, row, { ...init, p: params });
  }

  private async send<T>(operationId: string, row: Row, init: CallInit): Promise<T> {
    const url = this.buildUrl(row[1], init.p, init.q);
    const payload = init.b === undefined ? undefined : JSON.stringify(init.b);
    const extraHeaders = init.o?.headers ?? {};
    assertSafeHeaders(extraHeaders);
    const external = init.o?.signal ?? this.signal;

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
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
          method: row[0],
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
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
        if (error instanceof CodeGuruProfilerApiError || attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(backoffMs(attempt, this.baseDelayMs, null));
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: CodeGuruProfilerClientConfig = {}): CodeGuruProfilerClient {
  return new CodeGuruProfilerClient(config);
}

/* ------------------------------------------------------------------ */
/* Typed endpoint surface                                              */
/* ------------------------------------------------------------------ */

/**
 * The typed endpoint surface of {@link CodeGuruProfilerClient}. Every method
 * is a thin wrapper around one route-table row; the implementation is attached
 * to the class prototype from {@link ROWS} below.
 */
export interface CodeGuruProfilerEndpoints {
  addNotificationChannels(
    profilingGroupName: ProfilingGroupName,
    body: AddNotificationChannelsRequest,
    options?: RequestOptions
  ): Promise<AddNotificationChannelsResponse>;
  getNotificationConfiguration(
    profilingGroupName: ProfilingGroupName,
    options?: RequestOptions
  ): Promise<GetNotificationConfigurationResponse>;
  batchGetFrameMetricData(
    profilingGroupName: ProfilingGroupName,
    body?: BatchGetFrameMetricDataRequest,
    query?: BatchGetFrameMetricDataQuery,
    options?: RequestOptions
  ): Promise<BatchGetFrameMetricDataResponse>;
  configureAgent(
    profilingGroupName: ProfilingGroupName,
    body?: ConfigureAgentRequest,
    options?: RequestOptions
  ): Promise<ConfigureAgentResponse>;
  createProfilingGroup(
    clientToken: string,
    body: CreateProfilingGroupRequest,
    options?: RequestOptions
  ): Promise<CreateProfilingGroupResponse>;
  deleteProfilingGroup(
    profilingGroupName: ProfilingGroupName,
    options?: RequestOptions
  ): Promise<DeleteProfilingGroupResponse>;
  describeProfilingGroup(
    profilingGroupName: ProfilingGroupName,
    options?: RequestOptions
  ): Promise<DescribeProfilingGroupResponse>;
  updateProfilingGroup(
    profilingGroupName: ProfilingGroupName,
    body: UpdateProfilingGroupRequest,
    options?: RequestOptions
  ): Promise<UpdateProfilingGroupResponse>;
  getFindingsReportAccountSummary(
    query?: GetFindingsReportAccountSummaryQuery,
    options?: RequestOptions
  ): Promise<GetFindingsReportAccountSummaryResponse>;
  getPolicy(
    profilingGroupName: ProfilingGroupName,
    options?: RequestOptions
  ): Promise<GetPolicyResponse>;
  getProfile(
    profilingGroupName: ProfilingGroupName,
    query?: GetProfileQuery,
    options?: RequestOptions
  ): Promise<GetProfileResponse>;
  getRecommendations(
    profilingGroupName: ProfilingGroupName,
    query: GetRecommendationsQuery,
    options?: RequestOptions
  ): Promise<GetRecommendationsResponse>;
  listFindingsReports(
    profilingGroupName: ProfilingGroupName,
    query: ListFindingsReportsQuery,
    options?: RequestOptions
  ): Promise<ListFindingsReportsResponse>;
  listProfileTimes(
    profilingGroupName: ProfilingGroupName,
    query: ListProfileTimesQuery,
    options?: RequestOptions
  ): Promise<ListProfileTimesResponse>;
  listProfilingGroups(
    query?: ListProfilingGroupsQuery,
    options?: RequestOptions
  ): Promise<ListProfilingGroupsResponse>;
  listTagsForResource(
    resourceArn: string,
    options?: RequestOptions
  ): Promise<ListTagsForResourceResponse>;
  tagResource(
    resourceArn: string,
    body: TagResourceRequest,
    options?: RequestOptions
  ): Promise<TagResourceResponse>;
  postAgentProfile(
    profilingGroupName: ProfilingGroupName,
    body: PostAgentProfileRequest,
    query?: PostAgentProfileQuery,
    options?: RequestOptions
  ): Promise<PostAgentProfileResponse>;
  putPermission(
    profilingGroupName: ProfilingGroupName,
    actionGroup: ActionGroup,
    body: PutPermissionRequest,
    options?: RequestOptions
  ): Promise<PutPermissionResponse>;
  removeNotificationChannel(
    profilingGroupName: ProfilingGroupName,
    channelId: string,
    options?: RequestOptions
  ): Promise<RemoveNotificationChannelResponse>;
  removePermission(
    profilingGroupName: ProfilingGroupName,
    actionGroup: ActionGroup,
    query: RemovePermissionQuery,
    options?: RequestOptions
  ): Promise<RemovePermissionResponse>;
  submitFeedback(
    profilingGroupName: ProfilingGroupName,
    anomalyInstanceId: string,
    body: SubmitFeedbackRequest,
    options?: RequestOptions
  ): Promise<SubmitFeedbackResponse>;
  untagResource(
    resourceArn: string,
    tagKeys: string[],
    options?: RequestOptions
  ): Promise<UntagResourceResponse>;
}

/** The client also exposes every typed endpoint method. */
export interface CodeGuruProfilerClient extends CodeGuruProfilerEndpoints {}

type EndpointMethod = (this: CodeGuruProfilerClient, ...args: unknown[]) => Promise<unknown>;

/**
 * Attaches one typed method per route-table row, so the whole endpoint surface
 * is generated from {@link ROWS} instead of being written out by hand.
 *
 * Every method accepts, in order: the path placeholders of its row, then the
 * client token / tag keys / JSON body / query object enabled by the row's
 * slots, and finally the per-call {@link RequestOptions}.
 */
const prototype = CodeGuruProfilerClient.prototype as unknown as Record<string, EndpointMethod>;

for (const [method, path, id, slots = "", header] of ROWS) {
  const names = Array.from(path.matchAll(/\{([^}]+)\}/g), (match) => match[1] as string);
  prototype[id.charAt(0).toLowerCase() + id.slice(1)] = function (
    this: CodeGuruProfilerClient,
    ...args: unknown[]
  ): Promise<unknown> {
    let index = 0;
    const params: Record<string, string | number | boolean> = {};
    for (const name of names) {
      params[name] = args[index++] as string;
    }
    const init: CallInit = {};
    if (slots.includes("t")) init.q = { clientToken: args[index++] as string };
    if (slots.includes("k")) init.q = { tagKeys: args[index++] as string[] };
    if (slots.includes("b")) init.b = args[index++];
    if (slots.includes("q")) init.q = args[index++] as QueryParams;
    let overrides = args[index] as RequestOptions | undefined;
    if (header === "a") {
      const { accept, ...rest } = (init.q ?? {}) as Record<string, unknown>;
      init.q = rest;
      if (accept !== undefined) {
        overrides = { ...overrides, headers: { Accept: accept as string, ...overrides?.headers } };
      }
    }
    if (header === "c") {
      overrides = {
        ...overrides,
        headers: { "Content-Type": "application/json", ...overrides?.headers },
      };
    }
    init.o = overrides;
    return this.call(id, params, init);
  };
}
