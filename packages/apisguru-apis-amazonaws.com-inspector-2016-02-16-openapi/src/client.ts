/**
 * Zero-dependency TypeScript SDK for the Amazon Inspector API (2016-02-16).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController. Every
 * operation declared in
 * `specs/valid/apisguru-apis-amazonaws.com-inspector-2016-02-16-openapi.json`
 * is exposed as a typed method and listed in {@link SDK_ENDPOINTS}.
 */
import { appendQuery, resolveSameOrigin, type QueryValue } from "./url";
import { makeAbortError, throwIfAborted } from "./abort";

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

/** Configuration for {@link InspectorClient}. */
export interface InspectorClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class InspectorApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly operationId: string;

  constructor(message: string, status: number, body: unknown, operationId: string) {
    super(message);
    this.name = "InspectorApiError";
    this.status = status;
    this.body = body;
    this.operationId = operationId;
  }
}

export const SERVICE_NAME = "inspector";
export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://inspector.${DEFAULT_REGION}.amazonaws.com`;
/** AWS JSON 1.1 wire protocol content type used by Amazon Inspector. */
export const CONTENT_TYPE = "application/x-amz-json-1.1";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/* -------------------------------------------------------------------------- */
/* Primitive types                                                             */
/* -------------------------------------------------------------------------- */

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

/* -------------------------------------------------------------------------- */
/* Endpoint manifest                                                           */
/* -------------------------------------------------------------------------- */

const TARGET_PREFIX = "InspectorService.";

function endpoint(operationId: string): EndpointSpec {
  return { method: "POST", path: `/#X-Amz-Target=${TARGET_PREFIX}${operationId}`, operationId };
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  endpoint("AddAttributesToFindings"),
  endpoint("CreateAssessmentTarget"),
  endpoint("CreateAssessmentTemplate"),
  endpoint("CreateExclusionsPreview"),
  endpoint("CreateResourceGroup"),
  endpoint("DeleteAssessmentRun"),
  endpoint("DeleteAssessmentTarget"),
  endpoint("DeleteAssessmentTemplate"),
  endpoint("DescribeAssessmentRuns"),
  endpoint("DescribeAssessmentTargets"),
  endpoint("DescribeAssessmentTemplates"),
  endpoint("DescribeCrossAccountAccessRole"),
  endpoint("DescribeExclusions"),
  endpoint("DescribeFindings"),
  endpoint("DescribeResourceGroups"),
  endpoint("DescribeRulesPackages"),
  endpoint("GetAssessmentReport"),
  endpoint("GetExclusionsPreview"),
  endpoint("GetTelemetryMetadata"),
  endpoint("ListAssessmentRunAgents"),
  endpoint("ListAssessmentRuns"),
  endpoint("ListAssessmentTargets"),
  endpoint("ListAssessmentTemplates"),
  endpoint("ListEventSubscriptions"),
  endpoint("ListExclusions"),
  endpoint("ListFindings"),
  endpoint("ListRulesPackages"),
  endpoint("ListTagsForResource"),
  endpoint("PreviewAgents"),
  endpoint("RegisterCrossAccountAccessRole"),
  endpoint("RemoveAttributesFromFindings"),
  endpoint("SetTagsForResource"),
  endpoint("StartAssessmentRun"),
  endpoint("StopAssessmentRun"),
  endpoint("SubscribeToEvent"),
  endpoint("UnsubscribeFromEvent"),
  endpoint("UpdateAssessmentTarget"),
];

/** Union of the declared endpoint entries. */
export type SdkEndpoint = EndpointSpec;

/* -------------------------------------------------------------------------- */
/* Transport helpers                                                           */
/* -------------------------------------------------------------------------- */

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
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return Math.min(baseDelayMs * (attempt + 1), 2000);
}

/* -------------------------------------------------------------------------- */
/* Client                                                                      */
/* -------------------------------------------------------------------------- */

/**
 * Client for the Amazon Inspector API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so every endpoint method stays a thin typed wrapper.
 */
export class InspectorClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: InspectorClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://inspector.${region}.amazonaws.com`).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  private pathFor(operationId: string): string {
    return `/#X-Amz-Target=${TARGET_PREFIX}${operationId}`;
  }

  private async request<T>(
    operationId: string,
    method: string,
    path: string,
    body: unknown,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      throwIfAborted(external);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("X-Amz-Target", `${TARGET_PREFIX}${operationId}`);
        if (payload !== undefined) {
          headers.set("Content-Type", CONTENT_TYPE);
        }
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          if (/[\r\n]/.test(value)) {
            throw new Error("Invalid CRLF sequence in header value");
          }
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
        throw new InspectorApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed,
          operationId
        );
      } catch (error) {
        lastError = error;
        if (error instanceof InspectorApiError) {
          throw error;
        }
        if ((error as Error).name === "AbortError") {
          throw external?.aborted === true ? makeAbortError() : error;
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

  private invoke<T>(operationId: string, body: unknown, options?: RequestOptions): Promise<T> {
    return this.request<T>(operationId, "POST", this.pathFor(operationId), body, options);
  }

  private invokePaginated<T>(
    operationId: string,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<T> {
    const { maxResults, nextToken, ...rest } = body;
    const path = appendQuery(this.pathFor(operationId), {
      maxResults: maxResults as QueryValue,
      nextToken: nextToken as QueryValue,
    });
    return this.request<T>(operationId, "POST", path, rest, options);
  }

  /** Assigns attributes (key and value pairs) to the specified findings. */
  addAttributesToFindings(
    body: AddAttributesToFindingsRequest,
    options?: RequestOptions
  ): Promise<AddAttributesToFindingsResponse> {
    return this.invoke("AddAttributesToFindings", body, options);
  }

  /** Creates a new assessment target from a resource group ARN. */
  createAssessmentTarget(
    body: CreateAssessmentTargetRequest,
    options?: RequestOptions
  ): Promise<CreateAssessmentTargetResponse> {
    return this.invoke("CreateAssessmentTarget", body, options);
  }

  /** Creates an assessment template for the specified assessment target. */
  createAssessmentTemplate(
    body: CreateAssessmentTemplateRequest,
    options?: RequestOptions
  ): Promise<CreateAssessmentTemplateResponse> {
    return this.invoke("CreateAssessmentTemplate", body, options);
  }

  /** Starts generation of an exclusions preview for an assessment template. */
  createExclusionsPreview(
    body: CreateExclusionsPreviewRequest,
    options?: RequestOptions
  ): Promise<CreateExclusionsPreviewResponse> {
    return this.invoke("CreateExclusionsPreview", body, options);
  }

  /** Creates a resource group from a set of tags. */
  createResourceGroup(
    body: CreateResourceGroupRequest,
    options?: RequestOptions
  ): Promise<CreateResourceGroupResponse> {
    return this.invoke("CreateResourceGroup", body, options);
  }

  /** Deletes the specified assessment run. */
  deleteAssessmentRun(body: DeleteAssessmentRunRequest, options?: RequestOptions): Promise<void> {
    return this.invoke<void>("DeleteAssessmentRun", body, options);
  }

  /** Deletes the specified assessment target. */
  deleteAssessmentTarget(
    body: DeleteAssessmentTargetRequest,
    options?: RequestOptions
  ): Promise<void> {
    return this.invoke<void>("DeleteAssessmentTarget", body, options);
  }

  /** Deletes the specified assessment template. */
  deleteAssessmentTemplate(
    body: DeleteAssessmentTemplateRequest,
    options?: RequestOptions
  ): Promise<void> {
    return this.invoke<void>("DeleteAssessmentTemplate", body, options);
  }

  /** Describes the assessment runs with the given ARNs. */
  describeAssessmentRuns(
    body: DescribeAssessmentRunsRequest,
    options?: RequestOptions
  ): Promise<DescribeAssessmentRunsResponse> {
    return this.invoke("DescribeAssessmentRuns", body, options);
  }

  /** Describes the assessment targets with the given ARNs. */
  describeAssessmentTargets(
    body: DescribeAssessmentTargetsRequest,
    options?: RequestOptions
  ): Promise<DescribeAssessmentTargetsResponse> {
    return this.invoke("DescribeAssessmentTargets", body, options);
  }

  /** Describes the assessment templates with the given ARNs. */
  describeAssessmentTemplates(
    body: DescribeAssessmentTemplatesRequest,
    options?: RequestOptions
  ): Promise<DescribeAssessmentTemplatesResponse> {
    return this.invoke("DescribeAssessmentTemplates", body, options);
  }

  /** Describes the IAM role that lets Amazon Inspector access the account. */
  describeCrossAccountAccessRole(
    options?: RequestOptions
  ): Promise<DescribeCrossAccountAccessRoleResponse> {
    return this.invoke("DescribeCrossAccountAccessRole", undefined, options);
  }

  /** Describes the exclusions with the given ARNs. */
  describeExclusions(
    body: DescribeExclusionsRequest,
    options?: RequestOptions
  ): Promise<DescribeExclusionsResponse> {
    return this.invoke("DescribeExclusions", body, options);
  }

  /** Describes the findings with the given ARNs. */
  describeFindings(
    body: DescribeFindingsRequest,
    options?: RequestOptions
  ): Promise<DescribeFindingsResponse> {
    return this.invoke("DescribeFindings", body, options);
  }

  /** Describes the resource groups with the given ARNs. */
  describeResourceGroups(
    body: DescribeResourceGroupsRequest,
    options?: RequestOptions
  ): Promise<DescribeResourceGroupsResponse> {
    return this.invoke("DescribeResourceGroups", body, options);
  }

  /** Describes the rules packages with the given ARNs. */
  describeRulesPackages(
    body: DescribeRulesPackagesRequest,
    options?: RequestOptions
  ): Promise<DescribeRulesPackagesResponse> {
    return this.invoke("DescribeRulesPackages", body, options);
  }

  /** Produces an assessment report for the specified assessment run. */
  getAssessmentReport(
    body: GetAssessmentReportRequest,
    options?: RequestOptions
  ): Promise<GetAssessmentReportResponse> {
    return this.invoke("GetAssessmentReport", body, options);
  }

  /** Retrieves the exclusions preview for a preview token. */
  getExclusionsPreview(
    body: GetExclusionsPreviewRequest,
    options?: RequestOptions
  ): Promise<GetExclusionsPreviewResponse> {
    return this.invokePaginated("GetExclusionsPreview", body, options);
  }

  /** Returns the telemetry data collected for an assessment run. */
  getTelemetryMetadata(
    body: GetTelemetryMetadataRequest,
    options?: RequestOptions
  ): Promise<GetTelemetryMetadataResponse> {
    return this.invoke("GetTelemetryMetadata", body, options);
  }

  /** Lists the agents of the specified assessment run. */
  listAssessmentRunAgents(
    body: ListAssessmentRunAgentsRequest,
    options?: RequestOptions
  ): Promise<ListAssessmentRunAgentsResponse> {
    return this.invokePaginated("ListAssessmentRunAgents", body, options);
  }

  /** Lists the assessment runs of the specified assessment templates. */
  listAssessmentRuns(
    body: ListAssessmentRunsRequest = {},
    options?: RequestOptions
  ): Promise<ListAssessmentRunsResponse> {
    return this.invokePaginated("ListAssessmentRuns", body, options);
  }

  /** Lists the assessment target ARNs in this account and region. */
  listAssessmentTargets(
    body: ListAssessmentTargetsRequest = {},
    options?: RequestOptions
  ): Promise<ListAssessmentTargetsResponse> {
    return this.invokePaginated("ListAssessmentTargets", body, options);
  }

  /** Lists the assessment templates of the specified assessment targets. */
  listAssessmentTemplates(
    body: ListAssessmentTemplatesRequest = {},
    options?: RequestOptions
  ): Promise<ListAssessmentTemplatesResponse> {
    return this.invokePaginated("ListAssessmentTemplates", body, options);
  }

  /** Lists the event subscriptions of an assessment template. */
  listEventSubscriptions(
    body: ListEventSubscriptionsRequest = {},
    options?: RequestOptions
  ): Promise<ListEventSubscriptionsResponse> {
    return this.invokePaginated("ListEventSubscriptions", body, options);
  }

  /** Lists the exclusions generated by an assessment run. */
  listExclusions(
    body: ListExclusionsRequest,
    options?: RequestOptions
  ): Promise<ListExclusionsResponse> {
    return this.invokePaginated("ListExclusions", body, options);
  }

  /** Lists findings generated by the specified assessment runs. */
  listFindings(
    body: ListFindingsRequest = {},
    options?: RequestOptions
  ): Promise<ListFindingsResponse> {
    return this.invokePaginated("ListFindings", body, options);
  }

  /** Lists all available rules packages. */
  listRulesPackages(
    body: ListRulesPackagesRequest = {},
    options?: RequestOptions
  ): Promise<ListRulesPackagesResponse> {
    return this.invokePaginated("ListRulesPackages", body, options);
  }

  /** Lists the tags of an assessment template. */
  listTagsForResource(
    body: ListTagsForResourceRequest,
    options?: RequestOptions
  ): Promise<ListTagsForResourceResponse> {
    return this.invoke("ListTagsForResource", body, options);
  }

  /** Previews the agents installed on the assessment target's instances. */
  previewAgents(
    body: PreviewAgentsRequest,
    options?: RequestOptions
  ): Promise<PreviewAgentsResponse> {
    return this.invokePaginated("PreviewAgents", body, options);
  }

  /** Registers the IAM role used by Amazon Inspector. */
  registerCrossAccountAccessRole(
    body: RegisterCrossAccountAccessRoleRequest,
    options?: RequestOptions
  ): Promise<void> {
    return this.invoke<void>("RegisterCrossAccountAccessRole", body, options);
  }

  /** Removes attributes from the specified findings. */
  removeAttributesFromFindings(
    body: RemoveAttributesFromFindingsRequest,
    options?: RequestOptions
  ): Promise<RemoveAttributesFromFindingsResponse> {
    return this.invoke("RemoveAttributesFromFindings", body, options);
  }

  /** Sets tags on an assessment template. */
  setTagsForResource(body: SetTagsForResourceRequest, options?: RequestOptions): Promise<void> {
    return this.invoke<void>("SetTagsForResource", body, options);
  }

  /** Starts an assessment run for an assessment template. */
  startAssessmentRun(
    body: StartAssessmentRunRequest,
    options?: RequestOptions
  ): Promise<StartAssessmentRunResponse> {
    return this.invoke("StartAssessmentRun", body, options);
  }

  /** Stops the specified assessment run. */
  stopAssessmentRun(body: StopAssessmentRunRequest, options?: RequestOptions): Promise<void> {
    return this.invoke<void>("StopAssessmentRun", body, options);
  }

  /** Subscribes to an Inspector event on an SNS topic. */
  subscribeToEvent(body: SubscribeToEventRequest, options?: RequestOptions): Promise<void> {
    return this.invoke<void>("SubscribeToEvent", body, options);
  }

  /** Unsubscribes from an Inspector event on an SNS topic. */
  unsubscribeFromEvent(body: UnsubscribeFromEventRequest, options?: RequestOptions): Promise<void> {
    return this.invoke<void>("UnsubscribeFromEvent", body, options);
  }

  /** Updates the specified assessment target. */
  updateAssessmentTarget(
    body: UpdateAssessmentTargetRequest,
    options?: RequestOptions
  ): Promise<void> {
    return this.invoke<void>("UpdateAssessmentTarget", body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: InspectorClientConfig = {}): InspectorClient {
  return new InspectorClient(config);
}
