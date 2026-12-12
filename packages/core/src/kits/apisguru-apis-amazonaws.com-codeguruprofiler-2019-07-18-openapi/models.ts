/**
 * Domain model of the Amazon CodeGuru Profiler API (2019-07-18), shared
 * through @factory/core.
 *
 * Only type declarations live here: scalars, enums, structured types and the
 * request/response payloads of every operation. The transport, the endpoint
 * table and the MCP surface import them, so the package itself keeps no
 * duplicated vocabulary.
 */

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of the SDK endpoint manifest. */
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

/** Typed method surface of the client, one method per route-table row. */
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
