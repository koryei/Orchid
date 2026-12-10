/**
 * Zero-dependency TypeScript SDK for Amazon Simple Workflow Service (2012-01-25).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController. SWF speaks
 * the AWS JSON 1.0 protocol: every operation is an HTTP POST whose action is
 * named by the `X-Amz-Target` header. Each operation maps 1:1 to an entry of
 * the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-swf-2012-01-25-openapi.json`.
 */
import { appendQuery, resolveSameOrigin } from "./url";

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

/** Query parameters shared by the paginated SWF visibility operations. */
export interface PaginationQuery {
  maximumPageSize?: string | number;
  nextPageToken?: string;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
  query?: PaginationQuery;
}

/** Configuration for {@link SwfClient}. */
export interface SwfClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response from SWF. */
export class SwfApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "SwfApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const JSON_CONTENT_TYPE = "application/x-amz-json-1.0";
export const TARGET_PREFIX = "SimpleWorkflowService";

/** Builds the regional SWF endpoint URL. */
export function regionEndpoint(region: string = DEFAULT_REGION): string {
  return `https://swf.${region}.amazonaws.com`;
}

export const DEFAULT_BASE_URL = regionEndpoint();

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Empty SWF response body type for operations documented without content. */
export type EmptyResponse = JsonObject | undefined;

/** Identifies a workflow execution. */
export interface WorkflowExecution extends JsonObject {
  workflowId: string;
  runId: string;
}

/** Identifies an activity type or workflow type. */
export interface TypeRef extends JsonObject {
  name: string;
  version: string;
}

/** A task list name. */
export interface TaskList extends JsonObject {
  name: string;
}

/** Count of workflow executions returned by the count operations. */
export interface WorkflowExecutionCount extends JsonObject {
  count: number;
  truncated?: boolean;
}

/** Count of pending tasks in a task list. */
export interface PendingTaskCount extends JsonObject {
  count: number;
  truncated?: boolean;
}

/** Detailed information about an activity type. */
export interface ActivityTypeDetail extends JsonObject {
  typeInfo: JsonObject;
  configuration: JsonObject;
}

/** Detailed information about a domain. */
export interface DomainDetail extends JsonObject {
  domainInfo: JsonObject;
  configuration: JsonObject;
}

/** Detailed information about a workflow execution. */
export interface WorkflowExecutionDetail extends JsonObject {
  executionInfo: JsonObject;
  executionConfiguration: JsonObject;
  openCounts: JsonObject;
}

/** Detailed information about a workflow type. */
export interface WorkflowTypeDetail extends JsonObject {
  typeInfo: JsonObject;
  configuration: JsonObject;
}

/** Paginated workflow history. */
export interface History extends JsonObject {
  events: JsonObject[];
  nextPageToken?: string;
}

/** Paginated activity type information. */
export interface ActivityTypeInfos extends JsonObject {
  typeInfos: JsonObject[];
  nextPageToken?: string;
}

/** Paginated workflow execution information. */
export interface WorkflowExecutionInfos extends JsonObject {
  executionInfos: JsonObject[];
  nextPageToken?: string;
}

/** Paginated domain information. */
export interface DomainInfos extends JsonObject {
  domainInfos: JsonObject[];
  nextPageToken?: string;
}

/** Paginated workflow type information. */
export interface WorkflowTypeInfos extends JsonObject {
  typeInfos: JsonObject[];
  nextPageToken?: string;
}

/** Tags attached to a domain. */
export interface ListTagsForResourceOutput extends JsonObject {
  tags?: Array<{ key: string; value: string }>;
}

/** An activity task handed to a worker. */
export interface ActivityTask extends JsonObject {
  taskToken: string;
  activityId: string;
  startedEventId: number;
  workflowExecution: WorkflowExecution;
  activityType: TypeRef;
}

/** A decision task handed to a decider. */
export interface DecisionTask extends JsonObject {
  taskToken: string;
  startedEventId: number;
  workflowExecution: WorkflowExecution;
  workflowType: TypeRef;
  events: JsonObject[];
}

/** Status information about an activity task. */
export interface ActivityTaskStatus extends JsonObject {
  cancelRequested: boolean;
}

/** Run identifier of a newly started workflow execution. */
export interface Run extends JsonObject {
  runId?: string;
}

export interface CountClosedWorkflowExecutionsInput extends JsonObject {
  domain: string;
}
export interface CountOpenWorkflowExecutionsInput extends JsonObject {
  domain: string;
  startTimeFilter: JsonObject;
}
export interface CountPendingActivityTasksInput extends JsonObject {
  domain: string;
  taskList: TaskList;
}
export interface CountPendingDecisionTasksInput extends JsonObject {
  domain: string;
  taskList: TaskList;
}
export interface DeprecateActivityTypeInput extends JsonObject {
  domain: string;
  activityType: TypeRef;
}
export interface DeprecateDomainInput extends JsonObject {
  name: string;
}
export interface DeprecateWorkflowTypeInput extends JsonObject {
  domain: string;
  workflowType: TypeRef;
}
export interface DescribeActivityTypeInput extends JsonObject {
  domain: string;
  activityType: TypeRef;
}
export interface DescribeDomainInput extends JsonObject {
  name: string;
}
export interface DescribeWorkflowExecutionInput extends JsonObject {
  domain: string;
  execution: WorkflowExecution;
}
export interface DescribeWorkflowTypeInput extends JsonObject {
  domain: string;
  workflowType: TypeRef;
}
export interface GetWorkflowExecutionHistoryInput extends JsonObject {
  domain: string;
  execution: WorkflowExecution;
}
export interface ListActivityTypesInput extends JsonObject {
  domain: string;
  registrationStatus: string;
}
export interface ListClosedWorkflowExecutionsInput extends JsonObject {
  domain: string;
}
export interface ListDomainsInput extends JsonObject {
  registrationStatus: string;
}
export interface ListOpenWorkflowExecutionsInput extends JsonObject {
  domain: string;
  startTimeFilter: JsonObject;
}
export interface ListTagsForResourceInput extends JsonObject {
  resourceArn: string;
}
export interface ListWorkflowTypesInput extends JsonObject {
  domain: string;
  registrationStatus: string;
}
export interface PollForActivityTaskInput extends JsonObject {
  domain: string;
  taskList: TaskList;
}
export interface PollForDecisionTaskInput extends JsonObject {
  domain: string;
  taskList: TaskList;
}
export interface RecordActivityTaskHeartbeatInput extends JsonObject {
  taskToken: string;
}
export interface RegisterActivityTypeInput extends JsonObject {
  domain: string;
  name: string;
  version: string;
}
export interface RegisterDomainInput extends JsonObject {
  name: string;
  workflowExecutionRetentionPeriodInDays: string;
}
export interface RegisterWorkflowTypeInput extends JsonObject {
  domain: string;
  name: string;
  version: string;
}
export interface RequestCancelWorkflowExecutionInput extends JsonObject {
  domain: string;
  workflowId: string;
}
export interface RespondActivityTaskCanceledInput extends JsonObject {
  taskToken: string;
}
export interface RespondActivityTaskCompletedInput extends JsonObject {
  taskToken: string;
}
export interface RespondActivityTaskFailedInput extends JsonObject {
  taskToken: string;
}
export interface RespondDecisionTaskCompletedInput extends JsonObject {
  taskToken: string;
}
export interface SignalWorkflowExecutionInput extends JsonObject {
  domain: string;
  workflowId: string;
  signalName: string;
}
export interface StartWorkflowExecutionInput extends JsonObject {
  domain: string;
  workflowId: string;
  workflowType: TypeRef;
}
export interface TagResourceInput extends JsonObject {
  resourceArn: string;
  tags: Array<{ key: string; value: string }>;
}
export interface TerminateWorkflowExecutionInput extends JsonObject {
  domain: string;
  workflowId: string;
}
export interface UndeprecateActivityTypeInput extends JsonObject {
  domain: string;
  activityType: TypeRef;
}
export interface UndeprecateDomainInput extends JsonObject {
  name: string;
}
export interface UndeprecateWorkflowTypeInput extends JsonObject {
  domain: string;
  workflowType: TypeRef;
}
export interface UntagResourceInput extends JsonObject {
  resourceArn: string;
  tagKeys: string[];
}

/** Operation ids in OpenAPI document order. */
export const OPERATION_IDS = [
  "CountClosedWorkflowExecutions",
  "CountOpenWorkflowExecutions",
  "CountPendingActivityTasks",
  "CountPendingDecisionTasks",
  "DeprecateActivityType",
  "DeprecateDomain",
  "DeprecateWorkflowType",
  "DescribeActivityType",
  "DescribeDomain",
  "DescribeWorkflowExecution",
  "DescribeWorkflowType",
  "GetWorkflowExecutionHistory",
  "ListActivityTypes",
  "ListClosedWorkflowExecutions",
  "ListDomains",
  "ListOpenWorkflowExecutions",
  "ListTagsForResource",
  "ListWorkflowTypes",
  "PollForActivityTask",
  "PollForDecisionTask",
  "RecordActivityTaskHeartbeat",
  "RegisterActivityType",
  "RegisterDomain",
  "RegisterWorkflowType",
  "RequestCancelWorkflowExecution",
  "RespondActivityTaskCanceled",
  "RespondActivityTaskCompleted",
  "RespondActivityTaskFailed",
  "RespondDecisionTaskCompleted",
  "SignalWorkflowExecution",
  "StartWorkflowExecution",
  "TagResource",
  "TerminateWorkflowExecution",
  "UndeprecateActivityType",
  "UndeprecateDomain",
  "UndeprecateWorkflowType",
  "UntagResource",
] as const;

/** An operation id supported by this SDK. */
export type SwfOperation = (typeof OPERATION_IDS)[number];

/** Returns the OpenAPI path for an operation id. */
export function targetPath(operationId: string): string {
  return `/#X-Amz-Target=${TARGET_PREFIX}.${operationId}`;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: ReadonlyArray<EndpointSpec> = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: targetPath(operationId),
  operationId,
}));

export type SdkEndpoint = EndpointSpec;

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
 * Client for the Amazon Simple Workflow Service API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class SwfClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: SwfClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? regionEndpoint(region)).replace(/\/+$/, "");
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

  private async invoke<T>(
    operationId: string,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<T> {
    const query = options?.query ?? {};
    const path = appendQuery(targetPath(operationId), {
      maximumPageSize: query.maximumPageSize,
      nextPageToken: query.nextPageToken,
    });
    const url = this.buildUrl(path);
    const payload = JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("Content-Type", JSON_CONTENT_TYPE);
        headers.set("X-Amz-Target", `${TARGET_PREFIX}.${operationId}`);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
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
        throw new SwfApiError(`HTTP ${response.status} for ${operationId}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof SwfApiError) {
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

  /** Returns the number of closed workflow executions matching the filters. */
  countClosedWorkflowExecutions(
    input: CountClosedWorkflowExecutionsInput,
    options?: RequestOptions
  ): Promise<WorkflowExecutionCount> {
    return this.invoke("CountClosedWorkflowExecutions", input, options);
  }

  /** Returns the number of open workflow executions matching the filters. */
  countOpenWorkflowExecutions(
    input: CountOpenWorkflowExecutionsInput,
    options?: RequestOptions
  ): Promise<WorkflowExecutionCount> {
    return this.invoke("CountOpenWorkflowExecutions", input, options);
  }

  /** Returns the estimated number of activity tasks in a task list. */
  countPendingActivityTasks(
    input: CountPendingActivityTasksInput,
    options?: RequestOptions
  ): Promise<PendingTaskCount> {
    return this.invoke("CountPendingActivityTasks", input, options);
  }

  /** Returns the estimated number of decision tasks in a task list. */
  countPendingDecisionTasks(
    input: CountPendingDecisionTasksInput,
    options?: RequestOptions
  ): Promise<PendingTaskCount> {
    return this.invoke("CountPendingDecisionTasks", input, options);
  }

  /** Deprecates an activity type so no new tasks of that type are created. */
  deprecateActivityType(
    input: DeprecateActivityTypeInput,
    options?: RequestOptions
  ): Promise<EmptyResponse> {
    return this.invoke("DeprecateActivityType", input, options);
  }

  /** Deprecates a domain and every type registered in it. */
  deprecateDomain(input: DeprecateDomainInput, options?: RequestOptions): Promise<EmptyResponse> {
    return this.invoke("DeprecateDomain", input, options);
  }

  /** Deprecates a workflow type so no new executions of that type start. */
  deprecateWorkflowType(
    input: DeprecateWorkflowTypeInput,
    options?: RequestOptions
  ): Promise<EmptyResponse> {
    return this.invoke("DeprecateWorkflowType", input, options);
  }

  /** Returns information about an activity type. */
  describeActivityType(
    input: DescribeActivityTypeInput,
    options?: RequestOptions
  ): Promise<ActivityTypeDetail> {
    return this.invoke("DescribeActivityType", input, options);
  }

  /** Returns information about a domain. */
  describeDomain(input: DescribeDomainInput, options?: RequestOptions): Promise<DomainDetail> {
    return this.invoke("DescribeDomain", input, options);
  }

  /** Returns information about a workflow execution. */
  describeWorkflowExecution(
    input: DescribeWorkflowExecutionInput,
    options?: RequestOptions
  ): Promise<WorkflowExecutionDetail> {
    return this.invoke("DescribeWorkflowExecution", input, options);
  }

  /** Returns information about a workflow type. */
  describeWorkflowType(
    input: DescribeWorkflowTypeInput,
    options?: RequestOptions
  ): Promise<WorkflowTypeDetail> {
    return this.invoke("DescribeWorkflowType", input, options);
  }

  /** Returns the paginated history of a workflow execution. */
  getWorkflowExecutionHistory(
    input: GetWorkflowExecutionHistoryInput,
    options?: RequestOptions
  ): Promise<History> {
    return this.invoke("GetWorkflowExecutionHistory", input, options);
  }

  /** Lists registered activity types matching the filters. */
  listActivityTypes(
    input: ListActivityTypesInput,
    options?: RequestOptions
  ): Promise<ActivityTypeInfos> {
    return this.invoke("ListActivityTypes", input, options);
  }

  /** Lists closed workflow executions matching the filters. */
  listClosedWorkflowExecutions(
    input: ListClosedWorkflowExecutionsInput,
    options?: RequestOptions
  ): Promise<WorkflowExecutionInfos> {
    return this.invoke("ListClosedWorkflowExecutions", input, options);
  }

  /** Lists the domains registered in the account. */
  listDomains(input: ListDomainsInput, options?: RequestOptions): Promise<DomainInfos> {
    return this.invoke("ListDomains", input, options);
  }

  /** Lists open workflow executions matching the filters. */
  listOpenWorkflowExecutions(
    input: ListOpenWorkflowExecutionsInput,
    options?: RequestOptions
  ): Promise<WorkflowExecutionInfos> {
    return this.invoke("ListOpenWorkflowExecutions", input, options);
  }

  /** Lists the tags attached to a domain. */
  listTagsForResource(
    input: ListTagsForResourceInput,
    options?: RequestOptions
  ): Promise<ListTagsForResourceOutput> {
    return this.invoke("ListTagsForResource", input, options);
  }

  /** Lists workflow types registered in a domain. */
  listWorkflowTypes(
    input: ListWorkflowTypesInput,
    options?: RequestOptions
  ): Promise<WorkflowTypeInfos> {
    return this.invoke("ListWorkflowTypes", input, options);
  }

  /** Long-polls for an activity task from a task list. */
  pollForActivityTask(
    input: PollForActivityTaskInput,
    options?: RequestOptions
  ): Promise<ActivityTask> {
    return this.invoke("PollForActivityTask", input, options);
  }

  /** Long-polls for a decision task from a task list. */
  pollForDecisionTask(
    input: PollForDecisionTaskInput,
    options?: RequestOptions
  ): Promise<DecisionTask> {
    return this.invoke("PollForDecisionTask", input, options);
  }

  /** Reports progress or checks for cancellation of an activity task. */
  recordActivityTaskHeartbeat(
    input: RecordActivityTaskHeartbeatInput,
    options?: RequestOptions
  ): Promise<ActivityTaskStatus> {
    return this.invoke("RecordActivityTaskHeartbeat", input, options);
  }

  /** Registers a new activity type in a domain. */
  registerActivityType(
    input: RegisterActivityTypeInput,
    options?: RequestOptions
  ): Promise<EmptyResponse> {
    return this.invoke("RegisterActivityType", input, options);
  }

  /** Registers a new domain. */
  registerDomain(input: RegisterDomainInput, options?: RequestOptions): Promise<EmptyResponse> {
    return this.invoke("RegisterDomain", input, options);
  }

  /** Registers a new workflow type in a domain. */
  registerWorkflowType(
    input: RegisterWorkflowTypeInput,
    options?: RequestOptions
  ): Promise<EmptyResponse> {
    return this.invoke("RegisterWorkflowType", input, options);
  }

  /** Requests cancellation of a running workflow execution. */
  requestCancelWorkflowExecution(
    input: RequestCancelWorkflowExecutionInput,
    options?: RequestOptions
  ): Promise<EmptyResponse> {
    return this.invoke("RequestCancelWorkflowExecution", input, options);
  }

  /** Marks an activity task as canceled. */
  respondActivityTaskCanceled(
    input: RespondActivityTaskCanceledInput,
    options?: RequestOptions
  ): Promise<EmptyResponse> {
    return this.invoke("RespondActivityTaskCanceled", input, options);
  }

  /** Marks an activity task as completed. */
  respondActivityTaskCompleted(
    input: RespondActivityTaskCompletedInput,
    options?: RequestOptions
  ): Promise<EmptyResponse> {
    return this.invoke("RespondActivityTaskCompleted", input, options);
  }

  /** Marks an activity task as failed. */
  respondActivityTaskFailed(
    input: RespondActivityTaskFailedInput,
    options?: RequestOptions
  ): Promise<EmptyResponse> {
    return this.invoke("RespondActivityTaskFailed", input, options);
  }

  /** Completes a decision task with the decisions the decider made. */
  respondDecisionTaskCompleted(
    input: RespondDecisionTaskCompletedInput,
    options?: RequestOptions
  ): Promise<EmptyResponse> {
    return this.invoke("RespondDecisionTaskCompleted", input, options);
  }

  /** Delivers a named signal to a workflow execution. */
  signalWorkflowExecution(
    input: SignalWorkflowExecutionInput,
    options?: RequestOptions
  ): Promise<EmptyResponse> {
    return this.invoke("SignalWorkflowExecution", input, options);
  }

  /** Starts an execution of a workflow type. */
  startWorkflowExecution(
    input: StartWorkflowExecutionInput,
    options?: RequestOptions
  ): Promise<Run> {
    return this.invoke("StartWorkflowExecution", input, options);
  }

  /** Adds a tag to a domain. */
  tagResource(input: TagResourceInput, options?: RequestOptions): Promise<EmptyResponse> {
    return this.invoke("TagResource", input, options);
  }

  /** Terminates a running workflow execution. */
  terminateWorkflowExecution(
    input: TerminateWorkflowExecutionInput,
    options?: RequestOptions
  ): Promise<EmptyResponse> {
    return this.invoke("TerminateWorkflowExecution", input, options);
  }

  /** Undeprecates a previously deprecated activity type. */
  undeprecateActivityType(
    input: UndeprecateActivityTypeInput,
    options?: RequestOptions
  ): Promise<EmptyResponse> {
    return this.invoke("UndeprecateActivityType", input, options);
  }

  /** Undeprecates a previously deprecated domain. */
  undeprecateDomain(
    input: UndeprecateDomainInput,
    options?: RequestOptions
  ): Promise<EmptyResponse> {
    return this.invoke("UndeprecateDomain", input, options);
  }

  /** Undeprecates a previously deprecated workflow type. */
  undeprecateWorkflowType(
    input: UndeprecateWorkflowTypeInput,
    options?: RequestOptions
  ): Promise<EmptyResponse> {
    return this.invoke("UndeprecateWorkflowType", input, options);
  }

  /** Removes a tag from a domain. */
  untagResource(input: UntagResourceInput, options?: RequestOptions): Promise<EmptyResponse> {
    return this.invoke("UntagResource", input, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: SwfClientConfig = {}): SwfClient {
  return new SwfClient(config);
}
