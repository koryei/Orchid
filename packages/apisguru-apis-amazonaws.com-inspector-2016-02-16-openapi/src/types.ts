/**
 * Type declarations for the Amazon Inspector SDK (2016-02-16).
 *
 * Everything in this module is erased at build time, so the shipped bundle
 * only contains the compact runtime in `client.ts`.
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

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for the Inspector client. */
export interface InspectorClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Amazon Resource Name. */
export type Arn = string;
/** Locale used for translated text fields. */
export type Locale = "EN_US";
/** Health state of an agent. */
export type AgentHealth = "HEALTHY" | "UNHEALTHY" | "UNKNOWN";
/** Detailed health state of an agent. */
export type AgentHealthCode = "IDLE" | "RUNNING" | "SHUTDOWN" | "UNHEALTHY" | "THROTTLED" | "UNKNOWN";
/** State of an assessment run. */
export type AssessmentRunState =
  | "CREATED"
  | "START_DATA_COLLECTION_PENDING"
  | "START_DATA_COLLECTION_IN_PROGRESS"
  | "COLLECTING_DATA"
  | "STOP_DATA_COLLECTION_PENDING"
  | "DATA_COLLECTED"
  | "START_EVALUATING_RULES_PENDING"
  | "EVALUATING_RULES"
  | "FAILED"
  | "ERROR"
  | "COMPLETED"
  | "COMPLETED_WITH_ERRORS"
  | "CANCELED";
/** Severity bucket of a finding. */
export type Severity = "Low" | "Medium" | "High" | "Informational" | "Undefined";
/** Event type that can be subscribed to through SNS. */
export type InspectorEvent =
  | "ASSESSMENT_RUN_STARTED"
  | "ASSESSMENT_RUN_COMPLETED"
  | "ASSESSMENT_RUN_STATE_CHANGED"
  | "FINDING_REPORTED"
  | "OTHER";
/** File format of a generated assessment report. */
export type ReportFileFormat = "HTML" | "PDF";
/** Kind of assessment report to generate. */
export type ReportType = "FINDING" | "FULL";
/** Generation status of an assessment report. */
export type ReportStatus = "WORK_IN_PROGRESS" | "FAILED" | "COMPLETED";
/** Generation status of an exclusions preview. */
export type PreviewStatus = "WORK_IN_PROGRESS" | "COMPLETED";
/** Action performed when stopping an assessment run. */
export type StopAction = "START_EVALUATION" | "SKIP_EVALUATION";
/** Error code reported for a failed item. */
export type FailedItemErrorCode =
  | "INVALID_ARN"
  | "DUPLICATE_ARN"
  | "ITEM_DOES_NOT_EXIST"
  | "ACCESS_DENIED"
  | "LIMIT_EXCEEDED"
  | "INTERNAL_ERROR";

/** A key/value attribute attached to findings. */
export interface Attribute {
  key: string;
  value?: string;
}

/** A key/value tag applied to an assessment template. */
export interface Tag {
  key: string;
  value?: string;
}

/** A key/value tag used to select EC2 instances for a resource group. */
export interface ResourceGroupTag {
  key: string;
  value?: string;
}

/** Details about one failed item of a batch operation. */
export interface FailedItemDetails extends JsonObject {
  failureCode: FailedItemErrorCode;
  retryable: boolean;
}

/** Map of ARNs to failure details. */
export type FailedItems = Record<string, FailedItemDetails>;

/** Inclusive timestamp window. */
export interface TimestampRange {
  beginDate?: string;
  endDate?: string;
}

/** Inclusive duration window in seconds. */
export interface DurationRange {
  minSeconds?: number;
  maxSeconds?: number;
}

/** Filter applied when listing agents of an assessment run. */
export interface AgentFilter {
  agentHealths: AgentHealth[];
  agentHealthCodes: AgentHealthCode[];
}

/** Filter applied when listing assessment runs. */
export interface AssessmentRunFilter extends JsonObject {
  namePattern?: string;
  states?: AssessmentRunState[];
  durationRange?: DurationRange;
  rulesPackageArns?: string[];
  startTimeRange?: TimestampRange;
  completionTimeRange?: TimestampRange;
  stateChangeTimeRange?: TimestampRange;
}

/** Filter applied when listing assessment targets. */
export interface AssessmentTargetFilter extends JsonObject {
  assessmentTargetNamePattern?: string;
}

/** Filter applied when listing assessment templates. */
export interface AssessmentTemplateFilter extends JsonObject {
  namePattern?: string;
  durationRange?: DurationRange;
  rulesPackageArns?: string[];
}

/** Filter applied when listing findings. */
export interface FindingFilter extends JsonObject {
  agentIds?: string[];
  autoScalingGroups?: string[];
  ruleNames?: string[];
  severities?: Severity[];
  rulesPackageArns?: string[];
  attributes?: Attribute[];
  userAttributes?: Attribute[];
  creationTimeRange?: TimestampRange;
}

/** Pagination inputs shared by every paginated operation. */
export interface PaginationInput {
  maxResults?: number;
  nextToken?: string;
}

/** Union of the declared endpoint entries. */
export type SdkEndpoint = EndpointSpec;

/* -------------------------------------------------------------------------- */
/* Request and response types                                                  */
/* -------------------------------------------------------------------------- */

export interface AddAttributesToFindingsRequest extends JsonObject {
  findingArns: Arn[];
  attributes: Attribute[];
}
export interface AddAttributesToFindingsResponse extends JsonObject {
  failedItems: FailedItems;
}

export interface CreateAssessmentTargetRequest extends JsonObject {
  assessmentTargetName: string;
  resourceGroupArn?: Arn;
}
export interface CreateAssessmentTargetResponse extends JsonObject {
  assessmentTargetArn: Arn;
}

export interface CreateAssessmentTemplateRequest extends JsonObject {
  assessmentTargetArn: Arn;
  assessmentTemplateName: string;
  durationInSeconds: number;
  rulesPackageArns: Arn[];
  userAttributesForFindings?: Attribute[];
}
export interface CreateAssessmentTemplateResponse extends JsonObject {
  assessmentTemplateArn: Arn;
}

export interface CreateExclusionsPreviewRequest extends JsonObject {
  assessmentTemplateArn: Arn;
}
export interface CreateExclusionsPreviewResponse extends JsonObject {
  previewToken: string;
}

export interface CreateResourceGroupRequest extends JsonObject {
  resourceGroupTags: ResourceGroupTag[];
}
export interface CreateResourceGroupResponse extends JsonObject {
  resourceGroupArn: Arn;
}

export interface DeleteAssessmentRunRequest extends JsonObject {
  assessmentRunArn: Arn;
}

export interface DeleteAssessmentTargetRequest extends JsonObject {
  assessmentTargetArn: Arn;
}

export interface DeleteAssessmentTemplateRequest extends JsonObject {
  assessmentTemplateArn: Arn;
}

export interface DescribeAssessmentRunsRequest extends JsonObject {
  assessmentRunArns: Arn[];
}
export interface DescribeAssessmentRunsResponse extends JsonObject {
  assessmentRuns: JsonObject[];
  failedItems: FailedItems;
}

export interface DescribeAssessmentTargetsRequest extends JsonObject {
  assessmentTargetArns: Arn[];
}
export interface DescribeAssessmentTargetsResponse extends JsonObject {
  assessmentTargets: JsonObject[];
  failedItems: FailedItems;
}

export interface DescribeAssessmentTemplatesRequest extends JsonObject {
  assessmentTemplateArns: Arn[];
}
export interface DescribeAssessmentTemplatesResponse extends JsonObject {
  assessmentTemplates: JsonObject[];
  failedItems: FailedItems;
}

export interface DescribeCrossAccountAccessRoleResponse extends JsonObject {
  roleArn: Arn;
  valid: boolean;
  registeredAt: string;
}

export interface DescribeExclusionsRequest extends JsonObject {
  exclusionArns: Arn[];
  locale?: Locale;
}
export interface DescribeExclusionsResponse extends JsonObject {
  exclusions: Record<string, JsonObject>;
  failedItems: FailedItems;
}

export interface DescribeFindingsRequest extends JsonObject {
  findingArns: Arn[];
  locale?: Locale;
}
export interface DescribeFindingsResponse extends JsonObject {
  findings: JsonObject[];
  failedItems: FailedItems;
}

export interface DescribeResourceGroupsRequest extends JsonObject {
  resourceGroupArns: Arn[];
}
export interface DescribeResourceGroupsResponse extends JsonObject {
  resourceGroups: JsonObject[];
  failedItems: FailedItems;
}

export interface DescribeRulesPackagesRequest extends JsonObject {
  rulesPackageArns: Arn[];
  locale?: Locale;
}
export interface DescribeRulesPackagesResponse extends JsonObject {
  rulesPackages: JsonObject[];
  failedItems: FailedItems;
}

export interface GetAssessmentReportRequest extends JsonObject {
  assessmentRunArn: Arn;
  reportFileFormat: ReportFileFormat;
  reportType: ReportType;
}
export interface GetAssessmentReportResponse extends JsonObject {
  status: ReportStatus;
  url?: string;
}

export interface GetExclusionsPreviewRequest extends JsonObject, PaginationInput {
  assessmentTemplateArn: Arn;
  previewToken: string;
  locale?: Locale;
}
export interface GetExclusionsPreviewResponse extends JsonObject {
  previewStatus: PreviewStatus;
  exclusionPreviews?: JsonObject[];
  nextToken?: string;
}

export interface GetTelemetryMetadataRequest extends JsonObject {
  assessmentRunArn: Arn;
}
export interface GetTelemetryMetadataResponse extends JsonObject {
  telemetryMetadata: JsonObject[];
}

export interface ListAssessmentRunAgentsRequest extends JsonObject, PaginationInput {
  assessmentRunArn: Arn;
  filter?: AgentFilter;
}
export interface ListAssessmentRunAgentsResponse extends JsonObject {
  assessmentRunAgents: JsonObject[];
  nextToken?: string;
}

export interface ListAssessmentRunsRequest extends JsonObject, PaginationInput {
  assessmentTemplateArns?: Arn[];
  filter?: AssessmentRunFilter;
}
export interface ListAssessmentRunsResponse extends JsonObject {
  assessmentRunArns: Arn[];
  nextToken?: string;
}

export interface ListAssessmentTargetsRequest extends JsonObject, PaginationInput {
  filter?: AssessmentTargetFilter;
}
export interface ListAssessmentTargetsResponse extends JsonObject {
  assessmentTargetArns: Arn[];
  nextToken?: string;
}

export interface ListAssessmentTemplatesRequest extends JsonObject, PaginationInput {
  assessmentTargetArns?: Arn[];
  filter?: AssessmentTemplateFilter;
}
export interface ListAssessmentTemplatesResponse extends JsonObject {
  assessmentTemplateArns: Arn[];
  nextToken?: string;
}

export interface ListEventSubscriptionsRequest extends JsonObject, PaginationInput {
  resourceArn?: Arn;
}
export interface ListEventSubscriptionsResponse extends JsonObject {
  subscriptions: JsonObject[];
  nextToken?: string;
}

export interface ListExclusionsRequest extends JsonObject, PaginationInput {
  assessmentRunArn: Arn;
}
export interface ListExclusionsResponse extends JsonObject {
  exclusionArns: Arn[];
  nextToken?: string;
}

export interface ListFindingsRequest extends JsonObject, PaginationInput {
  assessmentRunArns?: Arn[];
  filter?: FindingFilter;
}
export interface ListFindingsResponse extends JsonObject {
  findingArns: Arn[];
  nextToken?: string;
}

export interface ListRulesPackagesRequest extends JsonObject, PaginationInput {}
export interface ListRulesPackagesResponse extends JsonObject {
  rulesPackageArns: Arn[];
  nextToken?: string;
}

export interface ListTagsForResourceRequest extends JsonObject {
  resourceArn: Arn;
}
export interface ListTagsForResourceResponse extends JsonObject {
  tags: Tag[];
}

export interface PreviewAgentsRequest extends JsonObject, PaginationInput {
  previewAgentsArn: Arn;
}
export interface PreviewAgentsResponse extends JsonObject {
  agentPreviews: JsonObject[];
  nextToken?: string;
}

export interface RegisterCrossAccountAccessRoleRequest extends JsonObject {
  roleArn: Arn;
}

export interface RemoveAttributesFromFindingsRequest extends JsonObject {
  findingArns: Arn[];
  attributeKeys: string[];
}
export interface RemoveAttributesFromFindingsResponse extends JsonObject {
  failedItems: FailedItems;
}

export interface SetTagsForResourceRequest extends JsonObject {
  resourceArn: Arn;
  tags?: Tag[];
}

export interface StartAssessmentRunRequest extends JsonObject {
  assessmentTemplateArn: Arn;
  assessmentRunName?: string;
}
export interface StartAssessmentRunResponse extends JsonObject {
  assessmentRunArn: Arn;
}

export interface StopAssessmentRunRequest extends JsonObject {
  assessmentRunArn: Arn;
  stopAction?: StopAction;
}

export interface SubscribeToEventRequest extends JsonObject {
  resourceArn: Arn;
  event: InspectorEvent;
  topicArn: Arn;
}

export interface UnsubscribeFromEventRequest extends JsonObject {
  resourceArn: Arn;
  event: InspectorEvent;
  topicArn: Arn;
}

export interface UpdateAssessmentTargetRequest extends JsonObject {
  assessmentTargetArn: Arn;
  assessmentTargetName: string;
  resourceGroupArn?: Arn;
}
