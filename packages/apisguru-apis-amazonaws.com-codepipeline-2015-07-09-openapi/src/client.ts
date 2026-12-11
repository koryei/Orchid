/**
 * Zero-dependency TypeScript SDK for the AWS CodePipeline API (2015-07-09).
 *
 * Pure Web Standards only: fetch, URL, URLSearchParams, Headers and
 * AbortController. CodePipeline speaks the AWS JSON 1.1 protocol, so every
 * operation is a JSON POST whose `X-Amz-Target` header selects the action.
 * That makes the whole surface one generic transport plus a table of
 * operation names, which keeps the bundle tiny and the code honest.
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

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link CodePipelineClient}. */
export interface CodePipelineClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class CodePipelineApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "CodePipelineApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://codepipeline.${DEFAULT_REGION}.amazonaws.com`;
export const TARGET_PREFIX = "CodePipeline_20150709";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/;
const ENCODED_TRAVERSAL = /%(?:2e|2f|5c|00|0d|0a)/i;
const EMBEDDED_SCHEME = /^[A-Za-z][A-Za-z0-9+.-]*:\/\//;

/**
 * Refuses paths that could escape the configured origin: protocol-relative
 * paths, embedded schemes, backslashes, control characters, encoded
 * separators and any `..` segment, also when double-encoded.
 */
function guardPath(path: string): void {
  const cut = path.search(/[?#]/);
  const head = cut < 0 ? path : path.slice(0, cut);
  let decoded = head;
  for (let round = 0; round < 3; round += 1) {
    const next = decodeURIComponent(decoded);
    if (next === decoded) {
      break;
    }
    decoded = next;
  }
  if (
    CONTROL_CHARACTERS.test(head) ||
    head.startsWith("//") ||
    head.includes("\\") ||
    ENCODED_TRAVERSAL.test(head) ||
    EMBEDDED_SCHEME.test(head) ||
    EMBEDDED_SCHEME.test(head.replace(/^\/+/, "")) ||
    decoded.startsWith("//") ||
    decoded.includes("\\") ||
    decoded.split("/").includes("..")
  ) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
}

/** Appends defined, non-empty parameters as a query string before the fragment. */
function withQuery(path: string, params: Record<string, string | number | undefined>): string {
  const entries = Object.entries(params).filter(([, value]) => value !== undefined && value !== "");
  if (entries.length === 0) {
    return path;
  }
  const query = new URLSearchParams(entries.map(([key, value]) => [key, String(value)])).toString();
  const cut = path.indexOf("#");
  const head = cut < 0 ? path : path.slice(0, cut);
  const tail = cut < 0 ? "" : path.slice(cut);
  return `${head}${head.includes("?") ? "&" : "?"}${query}${tail}`;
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

function backoff(attempt: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  return Number.isFinite(seconds) && seconds > 0 ? Math.min(seconds * 1000, 2000) : 50 * (attempt + 1);
}

const target = (operationId: string): string => `/#X-Amz-Target=${TARGET_PREFIX}.${operationId}`;

/** Every operation of the service, one per row. */
const OPERATIONS = [
  "AcknowledgeJob",
  "AcknowledgeThirdPartyJob",
  "CreateCustomActionType",
  "CreatePipeline",
  "DeleteCustomActionType",
  "DeletePipeline",
  "DeleteWebhook",
  "DeregisterWebhookWithThirdParty",
  "DisableStageTransition",
  "EnableStageTransition",
  "GetActionType",
  "GetJobDetails",
  "GetPipeline",
  "GetPipelineExecution",
  "GetPipelineState",
  "GetThirdPartyJobDetails",
  "ListActionExecutions",
  "ListActionTypes",
  "ListPipelineExecutions",
  "ListPipelines",
  "ListTagsForResource",
  "ListWebhooks",
  "PollForJobs",
  "PollForThirdPartyJobs",
  "PutActionRevision",
  "PutApprovalResult",
  "PutJobFailureResult",
  "PutJobSuccessResult",
  "PutThirdPartyJobFailureResult",
  "PutThirdPartyJobSuccessResult",
  "PutWebhook",
  "RegisterWebhookWithThirdParty",
  "RetryStageExecution",
  "StartPipelineExecution",
  "StopPipelineExecution",
  "TagResource",
  "UntagResource",
  "UpdateActionType",
  "UpdatePipeline",
] as const;

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATIONS.map((operationId) => ({
  method: "POST",
  path: target(operationId),
  operationId,
}));

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/** Name of a pipeline, unique per account. */
export type PipelineName = string;
/** Name of a stage inside a pipeline. */
export type StageName = string;
/** Name of an action inside a stage. */
export type ActionName = string;
/** Unique system-generated job identifier. */
export type JobId = string;
/** Opaque pagination token. */
export type NextToken = string;
/** Amazon Resource Name of a CodePipeline resource. */
export type ResourceArn = string;
/** Key/value metadata attached to a resource. */
export type Tag = { key: string; value: string };
/** Category of an action. */
export type ActionCategory = "Source" | "Build" | "Deploy" | "Test" | "Invoke" | "Approval";
/** Creator of an action type. */
export type ActionOwner = "AWS" | "ThirdParty" | "Custom";
/** Transition direction between stages. */
export type StageTransitionType = "Inbound" | "Outbound";
/** Status of a job. */
export type JobStatus =
  | "Created"
  | "Queued"
  | "Dispatched"
  | "InProgress"
  | "TimedOut"
  | "Succeeded"
  | "Failed";

/** Identifies an action type by category, owner, provider and version. */
export interface ActionTypeId extends JsonObject {
  category: ActionCategory;
  owner: ActionOwner;
  provider: string;
  version: string;
}

/** Details about one input or output artifact of an action type. */
export interface ArtifactDetails extends JsonObject {
  minimumCount: number;
  maximumCount: number;
}

/** A pipeline stage declaration. */
export interface StageDeclaration extends JsonObject {
  name: StageName;
  actions: JsonObject[];
  blockers?: JsonObject[];
}

/** Full pipeline declaration accepted by create and update operations. */
export interface PipelineDeclaration extends JsonObject {
  name: PipelineName;
  roleArn: string;
  stages: StageDeclaration[];
}

/** Revision of an action, used when reporting a new source revision. */
export interface ActionRevision extends JsonObject {
  revisionId: string;
  revisionChangeId: string;
  created: string;
}

/** Result of a manual approval decision. */
export interface ApprovalResult extends JsonObject {
  summary: string;
  status: "Approved" | "Rejected";
}

/** Details about a job failure. */
export interface FailureDetails extends JsonObject {
  type: string;
  message: string;
  externalExecutionId?: string;
}

/** Definition of a webhook bound to a pipeline source action. */
export interface WebhookDefinition extends JsonObject {
  name: string;
  targetPipeline: PipelineName;
  targetAction: ActionName;
  filters: JsonObject[];
  authentication: "GITHUB_HMAC" | "IP" | "UNAUTHENTICATED";
  authenticationConfiguration: JsonObject;
}

export interface AcknowledgeJobInput extends JsonObject {
  jobId: JobId;
  nonce: string;
}

export interface AcknowledgeThirdPartyJobInput extends JsonObject {
  jobId: string;
  nonce: string;
  clientToken: string;
}

export interface CreateCustomActionTypeInput extends JsonObject {
  category: ActionCategory;
  provider: string;
  version: string;
  settings?: JsonObject;
  configurationProperties?: JsonObject[];
  inputArtifactDetails: ArtifactDetails;
  outputArtifactDetails: ArtifactDetails;
  tags?: Tag[];
}

export interface CreatePipelineInput extends JsonObject {
  pipeline: PipelineDeclaration;
  tags?: Tag[];
}

export interface DeleteCustomActionTypeInput extends JsonObject {
  category: ActionCategory;
  provider: string;
  version: string;
}

export interface DeletePipelineInput extends JsonObject {
  name: PipelineName;
}

export interface DeleteWebhookInput extends JsonObject {
  name: string;
}

export interface DisableStageTransitionInput extends JsonObject {
  pipelineName: PipelineName;
  stageName: StageName;
  transitionType: StageTransitionType;
  reason: string;
}

export interface EnableStageTransitionInput extends JsonObject {
  pipelineName: PipelineName;
  stageName: StageName;
  transitionType: StageTransitionType;
}

export interface GetActionTypeInput extends JsonObject {
  category: ActionCategory;
  owner: ActionOwner;
  provider: string;
  version: string;
}

export interface GetJobDetailsInput extends JsonObject {
  jobId: JobId;
}

export interface GetPipelineInput extends JsonObject {
  name: PipelineName;
  version?: number;
}

export interface GetPipelineExecutionInput extends JsonObject {
  pipelineName: PipelineName;
  pipelineExecutionId: string;
}

export interface GetPipelineStateInput extends JsonObject {
  name: PipelineName;
}

export interface GetThirdPartyJobDetailsInput extends JsonObject {
  jobId: string;
  clientToken: string;
}

export interface ListActionExecutionsInput extends JsonObject {
  pipelineName: PipelineName;
  filter?: JsonObject;
  maxResults?: number;
  nextToken?: NextToken;
}

export interface ListActionTypesInput extends JsonObject {
  actionOwnerFilter?: ActionOwner;
  nextToken?: NextToken;
  regionFilter?: string;
}

export interface ListPipelineExecutionsInput extends JsonObject {
  pipelineName: PipelineName;
  maxResults?: number;
  nextToken?: NextToken;
}

export interface ListPipelinesInput extends JsonObject {
  nextToken?: NextToken;
  maxResults?: number;
}

export interface ListTagsForResourceInput extends JsonObject {
  resourceArn: ResourceArn;
  nextToken?: NextToken;
  maxResults?: number;
}

export interface ListWebhooksInput extends JsonObject {
  NextToken?: NextToken;
  MaxResults?: number;
}

export interface PollForJobsInput extends JsonObject {
  actionTypeId: ActionTypeId;
  maxBatchSize?: number;
  queryParam?: Record<string, string>;
}

export interface PollForThirdPartyJobsInput extends JsonObject {
  actionTypeId: ActionTypeId;
  maxBatchSize?: number;
}

export interface PutActionRevisionInput extends JsonObject {
  pipelineName: PipelineName;
  stageName: StageName;
  actionName: ActionName;
  actionRevision: ActionRevision;
}

export interface PutApprovalResultInput extends JsonObject {
  pipelineName: PipelineName;
  stageName: StageName;
  actionName: ActionName;
  result: ApprovalResult;
  token: string;
}

export interface PutJobFailureResultInput extends JsonObject {
  jobId: JobId;
  failureDetails: FailureDetails;
}

export interface PutJobSuccessResultInput extends JsonObject {
  jobId: JobId;
  currentRevision?: JsonObject;
  continuationToken?: string;
  executionDetails?: JsonObject;
  outputVariables?: Record<string, string>;
}

export interface PutThirdPartyJobFailureResultInput extends JsonObject {
  jobId: string;
  clientToken: string;
  failureDetails: FailureDetails;
}

export interface PutThirdPartyJobSuccessResultInput extends JsonObject {
  jobId: string;
  clientToken: string;
  currentRevision?: JsonObject;
  continuationToken?: string;
  executionDetails?: JsonObject;
}

export interface PutWebhookInput extends JsonObject {
  webhook: WebhookDefinition;
  tags?: Tag[];
}

export interface RegisterWebhookWithThirdPartyInput extends JsonObject {
  webhookName?: string;
}

export interface DeregisterWebhookWithThirdPartyInput extends JsonObject {
  webhookName?: string;
}

export interface RetryStageExecutionInput extends JsonObject {
  pipelineName: PipelineName;
  stageName: StageName;
  pipelineExecutionId: string;
  retryMode: "FAILED_ACTIONS";
}

export interface StartPipelineExecutionInput extends JsonObject {
  name: PipelineName;
  clientRequestToken?: string;
}

export interface StopPipelineExecutionInput extends JsonObject {
  pipelineName: PipelineName;
  pipelineExecutionId: string;
  abandon?: boolean;
  reason?: string;
}

export interface TagResourceInput extends JsonObject {
  resourceArn: ResourceArn;
  tags: Tag[];
}

export interface UntagResourceInput extends JsonObject {
  resourceArn: ResourceArn;
  tagKeys: string[];
}

export interface UpdateActionTypeInput extends JsonObject {
  actionType: JsonObject;
}

export interface UpdatePipelineInput extends JsonObject {
  pipeline: PipelineDeclaration;
}

/** Generic operation output: the service returns a JSON document. */
export type OperationOutput = JsonObject;

/**
 * Client for the AWS CodePipeline API.
 *
 * Transport concerns (origin locking, timeouts, abort signals, retry with
 * backoff) live in one place; each endpoint method is a thin typed wrapper.
 */
export class CodePipelineClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: CodePipelineClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://codepipeline.${region}.amazonaws.com`).replace(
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

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    const base = new URL(this.baseUrl);
    const relative = path.startsWith("/") ? path : `/${path}`;
    guardPath(relative);
    const url = new URL(`${base.origin}${relative}`);
    if (url.origin !== base.origin || url.protocol !== base.protocol) {
      throw new Error("Refusing to send a request to a foreign origin");
    }
    return url.toString();
  }

  private async request<T>(
    operationId: string,
    path: string,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<T> {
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
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoff(attempt, response.headers.get("Retry-After")));
          continue;
        }
        throw new CodePipelineApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof CodePipelineApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoff(attempt, null));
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

  /** Returns information about a job and whether the job worker received it. */
  acknowledgeJob(body: AcknowledgeJobInput, options?: RequestOptions): Promise<OperationOutput> {
    return this.request("AcknowledgeJob", target("AcknowledgeJob"), body, options);
  }

  /** Confirms a job worker received a third party job. */
  acknowledgeThirdPartyJob(body: AcknowledgeThirdPartyJobInput, options?: RequestOptions): Promise<OperationOutput> {
    return this.request("AcknowledgeThirdPartyJob", target("AcknowledgeThirdPartyJob"), body, options);
  }

  /** Creates a custom action usable by every pipeline in the account. */
  createCustomActionType(body: CreateCustomActionTypeInput, options?: RequestOptions): Promise<OperationOutput> {
    return this.request("CreateCustomActionType", target("CreateCustomActionType"), body, options);
  }

  /** Creates a pipeline. */
  createPipeline(body: CreatePipelineInput, options?: RequestOptions): Promise<OperationOutput> {
    return this.request("CreatePipeline", target("CreatePipeline"), body, options);
  }

  /** Marks a custom action as deleted. */
  deleteCustomActionType(body: DeleteCustomActionTypeInput, options?: RequestOptions): Promise<OperationOutput> {
    return this.request("DeleteCustomActionType", target("DeleteCustomActionType"), body, options);
  }

  /** Deletes the specified pipeline. */
  deletePipeline(body: DeletePipelineInput, options?: RequestOptions): Promise<OperationOutput> {
    return this.request("DeletePipeline", target("DeletePipeline"), body, options);
  }

  /** Deletes a webhook by name. */
  deleteWebhook(body: DeleteWebhookInput, options?: RequestOptions): Promise<OperationOutput> {
    return this.request("DeleteWebhook", target("DeleteWebhook"), body, options);
  }

  /** Removes the connection between a webhook and its third party tool. */
  deregisterWebhookWithThirdParty(body: DeregisterWebhookWithThirdPartyInput = {}, options?: RequestOptions): Promise<OperationOutput> {
    return this.request("DeregisterWebhookWithThirdParty", target("DeregisterWebhookWithThirdParty"), body, options);
  }

  /** Prevents artifacts from transitioning to the next stage. */
  disableStageTransition(body: DisableStageTransitionInput, options?: RequestOptions): Promise<OperationOutput> {
    return this.request("DisableStageTransition", target("DisableStageTransition"), body, options);
  }

  /** Enables artifacts to transition to a stage. */
  enableStageTransition(body: EnableStageTransitionInput, options?: RequestOptions): Promise<OperationOutput> {
    return this.request("EnableStageTransition", target("EnableStageTransition"), body, options);
  }

  /** Returns information about an externally provided action type. */
  getActionType(body: GetActionTypeInput, options?: RequestOptions): Promise<OperationOutput> {
    return this.request("GetActionType", target("GetActionType"), body, options);
  }

  /** Returns information about a job. */
  getJobDetails(body: GetJobDetailsInput, options?: RequestOptions): Promise<OperationOutput> {
    return this.request("GetJobDetails", target("GetJobDetails"), body, options);
  }

  /** Returns the structure and metadata of a pipeline. */
  getPipeline(body: GetPipelineInput, options?: RequestOptions): Promise<OperationOutput> {
    return this.request("GetPipeline", target("GetPipeline"), body, options);
  }

  /** Returns information about one execution of a pipeline. */
  getPipelineExecution(body: GetPipelineExecutionInput, options?: RequestOptions): Promise<OperationOutput> {
    return this.request("GetPipelineExecution", target("GetPipelineExecution"), body, options);
  }

  /** Returns the current state of the stages and actions of a pipeline. */
  getPipelineState(body: GetPipelineStateInput, options?: RequestOptions): Promise<OperationOutput> {
    return this.request("GetPipelineState", target("GetPipelineState"), body, options);
  }

  /** Returns the details of a third party job. */
  getThirdPartyJobDetails(body: GetThirdPartyJobDetailsInput, options?: RequestOptions): Promise<OperationOutput> {
    return this.request("GetThirdPartyJobDetails", target("GetThirdPartyJobDetails"), body, options);
  }

  /** Lists the action executions that have occurred in a pipeline. */
  listActionExecutions(body: ListActionExecutionsInput, options?: RequestOptions): Promise<OperationOutput> {
    const path = withQuery(target("ListActionExecutions"), { maxResults: body.maxResults, nextToken: body.nextToken });
    return this.request("ListActionExecutions", path, body, options);
  }

  /** Gets a summary of all action types associated with the account. */
  listActionTypes(body: ListActionTypesInput = {}, options?: RequestOptions): Promise<OperationOutput> {
    const path = withQuery(target("ListActionTypes"), { nextToken: body.nextToken });
    return this.request("ListActionTypes", path, body, options);
  }

  /** Gets a summary of the most recent executions for a pipeline. */
  listPipelineExecutions(body: ListPipelineExecutionsInput, options?: RequestOptions): Promise<OperationOutput> {
    const path = withQuery(target("ListPipelineExecutions"), { maxResults: body.maxResults, nextToken: body.nextToken });
    return this.request("ListPipelineExecutions", path, body, options);
  }

  /** Gets a summary of every pipeline in the account. */
  listPipelines(body: ListPipelinesInput = {}, options?: RequestOptions): Promise<OperationOutput> {
    const path = withQuery(target("ListPipelines"), { maxResults: body.maxResults, nextToken: body.nextToken });
    return this.request("ListPipelines", path, body, options);
  }

  /** Gets the tags attached to a resource. */
  listTagsForResource(body: ListTagsForResourceInput, options?: RequestOptions): Promise<OperationOutput> {
    const path = withQuery(target("ListTagsForResource"), { maxResults: body.maxResults, nextToken: body.nextToken });
    return this.request("ListTagsForResource", path, body, options);
  }

  /** Lists the webhooks registered in this Region for this account. */
  listWebhooks(body: ListWebhooksInput = {}, options?: RequestOptions): Promise<OperationOutput> {
    const path = withQuery(target("ListWebhooks"), { MaxResults: body.MaxResults, NextToken: body.NextToken });
    return this.request("ListWebhooks", path, body, options);
  }

  /** Returns information about jobs a custom action can act on. */
  pollForJobs(body: PollForJobsInput, options?: RequestOptions): Promise<OperationOutput> {
    return this.request("PollForJobs", target("PollForJobs"), body, options);
  }

  /** Determines whether there are third party jobs for a job worker. */
  pollForThirdPartyJobs(body: PollForThirdPartyJobsInput, options?: RequestOptions): Promise<OperationOutput> {
    return this.request("PollForThirdPartyJobs", target("PollForThirdPartyJobs"), body, options);
  }

  /** Provides information about new revisions to a source. */
  putActionRevision(body: PutActionRevisionInput, options?: RequestOptions): Promise<OperationOutput> {
    return this.request("PutActionRevision", target("PutActionRevision"), body, options);
  }

  /** Provides the response to a manual approval request. */
  putApprovalResult(body: PutApprovalResultInput, options?: RequestOptions): Promise<OperationOutput> {
    return this.request("PutApprovalResult", target("PutApprovalResult"), body, options);
  }

  /** Reports the failure of a job to the pipeline. */
  putJobFailureResult(body: PutJobFailureResultInput, options?: RequestOptions): Promise<OperationOutput> {
    return this.request("PutJobFailureResult", target("PutJobFailureResult"), body, options);
  }

  /** Reports the success of a job to the pipeline. */
  putJobSuccessResult(body: PutJobSuccessResultInput, options?: RequestOptions): Promise<OperationOutput> {
    return this.request("PutJobSuccessResult", target("PutJobSuccessResult"), body, options);
  }

  /** Reports the failure of a third party job. */
  putThirdPartyJobFailureResult(body: PutThirdPartyJobFailureResultInput, options?: RequestOptions): Promise<OperationOutput> {
    return this.request("PutThirdPartyJobFailureResult", target("PutThirdPartyJobFailureResult"), body, options);
  }

  /** Reports the success of a third party job. */
  putThirdPartyJobSuccessResult(body: PutThirdPartyJobSuccessResultInput, options?: RequestOptions): Promise<OperationOutput> {
    return this.request("PutThirdPartyJobSuccessResult", target("PutThirdPartyJobSuccessResult"), body, options);
  }

  /** Defines a webhook and returns its unique URL. */
  putWebhook(body: PutWebhookInput, options?: RequestOptions): Promise<OperationOutput> {
    return this.request("PutWebhook", target("PutWebhook"), body, options);
  }

  /** Configures the connection between a webhook and an external tool. */
  registerWebhookWithThirdParty(body: RegisterWebhookWithThirdPartyInput = {}, options?: RequestOptions): Promise<OperationOutput> {
    return this.request("RegisterWebhookWithThirdParty", target("RegisterWebhookWithThirdParty"), body, options);
  }

  /** Retries the last failed actions in a stage. */
  retryStageExecution(body: RetryStageExecutionInput, options?: RequestOptions): Promise<OperationOutput> {
    return this.request("RetryStageExecution", target("RetryStageExecution"), body, options);
  }

  /** Starts the specified pipeline. */
  startPipelineExecution(body: StartPipelineExecutionInput, options?: RequestOptions): Promise<OperationOutput> {
    return this.request("StartPipelineExecution", target("StartPipelineExecution"), body, options);
  }

  /** Stops the specified pipeline execution. */
  stopPipelineExecution(body: StopPipelineExecutionInput, options?: RequestOptions): Promise<OperationOutput> {
    return this.request("StopPipelineExecution", target("StopPipelineExecution"), body, options);
  }

  /** Adds or modifies the tags of a resource. */
  tagResource(body: TagResourceInput, options?: RequestOptions): Promise<OperationOutput> {
    return this.request("TagResource", target("TagResource"), body, options);
  }

  /** Removes tags from a resource. */
  untagResource(body: UntagResourceInput, options?: RequestOptions): Promise<OperationOutput> {
    return this.request("UntagResource", target("UntagResource"), body, options);
  }

  /** Updates an action type created with a supported integration model. */
  updateActionType(body: UpdateActionTypeInput, options?: RequestOptions): Promise<OperationOutput> {
    return this.request("UpdateActionType", target("UpdateActionType"), body, options);
  }

  /** Updates a pipeline with edits or changes to its structure. */
  updatePipeline(body: UpdatePipelineInput, options?: RequestOptions): Promise<OperationOutput> {
    return this.request("UpdatePipeline", target("UpdatePipeline"), body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: CodePipelineClientConfig = {}): CodePipelineClient {
  return new CodePipelineClient(config);
}
