/**
 * Zero-dependency TypeScript SDK for the AWS CodePipeline API (2015-07-09).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. CodePipeline speaks the AWS JSON 1.1 protocol: every
 * operation is a JSON POST whose `X-Amz-Target` header selects the action,
 * matching the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-codepipeline-2015-07-09-openapi.json`.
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

const PATH = (operationId: string): string => `/#X-Amz-Target=${TARGET_PREFIX}.${operationId}`;

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "POST", path: PATH("AcknowledgeJob"), operationId: "AcknowledgeJob" },
  { method: "POST", path: PATH("AcknowledgeThirdPartyJob"), operationId: "AcknowledgeThirdPartyJob" },
  { method: "POST", path: PATH("CreateCustomActionType"), operationId: "CreateCustomActionType" },
  { method: "POST", path: PATH("CreatePipeline"), operationId: "CreatePipeline" },
  { method: "POST", path: PATH("DeleteCustomActionType"), operationId: "DeleteCustomActionType" },
  { method: "POST", path: PATH("DeletePipeline"), operationId: "DeletePipeline" },
  { method: "POST", path: PATH("DeleteWebhook"), operationId: "DeleteWebhook" },
  {
    method: "POST",
    path: PATH("DeregisterWebhookWithThirdParty"),
    operationId: "DeregisterWebhookWithThirdParty",
  },
  { method: "POST", path: PATH("DisableStageTransition"), operationId: "DisableStageTransition" },
  { method: "POST", path: PATH("EnableStageTransition"), operationId: "EnableStageTransition" },
  { method: "POST", path: PATH("GetActionType"), operationId: "GetActionType" },
  { method: "POST", path: PATH("GetJobDetails"), operationId: "GetJobDetails" },
  { method: "POST", path: PATH("GetPipeline"), operationId: "GetPipeline" },
  { method: "POST", path: PATH("GetPipelineExecution"), operationId: "GetPipelineExecution" },
  { method: "POST", path: PATH("GetPipelineState"), operationId: "GetPipelineState" },
  { method: "POST", path: PATH("GetThirdPartyJobDetails"), operationId: "GetThirdPartyJobDetails" },
  { method: "POST", path: PATH("ListActionExecutions"), operationId: "ListActionExecutions" },
  { method: "POST", path: PATH("ListActionTypes"), operationId: "ListActionTypes" },
  { method: "POST", path: PATH("ListPipelineExecutions"), operationId: "ListPipelineExecutions" },
  { method: "POST", path: PATH("ListPipelines"), operationId: "ListPipelines" },
  { method: "POST", path: PATH("ListTagsForResource"), operationId: "ListTagsForResource" },
  { method: "POST", path: PATH("ListWebhooks"), operationId: "ListWebhooks" },
  { method: "POST", path: PATH("PollForJobs"), operationId: "PollForJobs" },
  { method: "POST", path: PATH("PollForThirdPartyJobs"), operationId: "PollForThirdPartyJobs" },
  { method: "POST", path: PATH("PutActionRevision"), operationId: "PutActionRevision" },
  { method: "POST", path: PATH("PutApprovalResult"), operationId: "PutApprovalResult" },
  { method: "POST", path: PATH("PutJobFailureResult"), operationId: "PutJobFailureResult" },
  { method: "POST", path: PATH("PutJobSuccessResult"), operationId: "PutJobSuccessResult" },
  {
    method: "POST",
    path: PATH("PutThirdPartyJobFailureResult"),
    operationId: "PutThirdPartyJobFailureResult",
  },
  {
    method: "POST",
    path: PATH("PutThirdPartyJobSuccessResult"),
    operationId: "PutThirdPartyJobSuccessResult",
  },
  { method: "POST", path: PATH("PutWebhook"), operationId: "PutWebhook" },
  {
    method: "POST",
    path: PATH("RegisterWebhookWithThirdParty"),
    operationId: "RegisterWebhookWithThirdParty",
  },
  { method: "POST", path: PATH("RetryStageExecution"), operationId: "RetryStageExecution" },
  { method: "POST", path: PATH("StartPipelineExecution"), operationId: "StartPipelineExecution" },
  { method: "POST", path: PATH("StopPipelineExecution"), operationId: "StopPipelineExecution" },
  { method: "POST", path: PATH("TagResource"), operationId: "TagResource" },
  { method: "POST", path: PATH("UntagResource"), operationId: "UntagResource" },
  { method: "POST", path: PATH("UpdateActionType"), operationId: "UpdateActionType" },
  { method: "POST", path: PATH("UpdatePipeline"), operationId: "UpdatePipeline" },
] as const;

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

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
 * Client for the AWS CodePipeline API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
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
    return resolveSameOrigin(this.baseUrl, path);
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
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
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

  /** Returns information about a job and whether the job worker received it. */
  acknowledgeJob(body: AcknowledgeJobInput, options?: RequestOptions): Promise<OperationOutput> {
    return this.request("AcknowledgeJob", PATH("AcknowledgeJob"), body, options);
  }

  /** Confirms a job worker received a third party job. */
  acknowledgeThirdPartyJob(
    body: AcknowledgeThirdPartyJobInput,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.request(
      "AcknowledgeThirdPartyJob",
      PATH("AcknowledgeThirdPartyJob"),
      body,
      options
    );
  }

  /** Creates a custom action usable by every pipeline in the account. */
  createCustomActionType(
    body: CreateCustomActionTypeInput,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.request("CreateCustomActionType", PATH("CreateCustomActionType"), body, options);
  }

  /** Creates a pipeline. */
  createPipeline(
    body: CreatePipelineInput,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.request("CreatePipeline", PATH("CreatePipeline"), body, options);
  }

  /** Marks a custom action as deleted. */
  deleteCustomActionType(
    body: DeleteCustomActionTypeInput,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.request("DeleteCustomActionType", PATH("DeleteCustomActionType"), body, options);
  }

  /** Deletes the specified pipeline. */
  deletePipeline(
    body: DeletePipelineInput,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.request("DeletePipeline", PATH("DeletePipeline"), body, options);
  }

  /** Deletes a webhook by name. */
  deleteWebhook(body: DeleteWebhookInput, options?: RequestOptions): Promise<OperationOutput> {
    return this.request("DeleteWebhook", PATH("DeleteWebhook"), body, options);
  }

  /** Removes the connection between a webhook and its third party tool. */
  deregisterWebhookWithThirdParty(
    body: DeregisterWebhookWithThirdPartyInput = {},
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.request(
      "DeregisterWebhookWithThirdParty",
      PATH("DeregisterWebhookWithThirdParty"),
      body,
      options
    );
  }

  /** Prevents artifacts from transitioning to the next stage. */
  disableStageTransition(
    body: DisableStageTransitionInput,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.request("DisableStageTransition", PATH("DisableStageTransition"), body, options);
  }

  /** Enables artifacts to transition to a stage. */
  enableStageTransition(
    body: EnableStageTransitionInput,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.request("EnableStageTransition", PATH("EnableStageTransition"), body, options);
  }

  /** Returns information about an externally provided action type. */
  getActionType(body: GetActionTypeInput, options?: RequestOptions): Promise<OperationOutput> {
    return this.request("GetActionType", PATH("GetActionType"), body, options);
  }

  /** Returns information about a job. */
  getJobDetails(body: GetJobDetailsInput, options?: RequestOptions): Promise<OperationOutput> {
    return this.request("GetJobDetails", PATH("GetJobDetails"), body, options);
  }

  /** Returns the structure and metadata of a pipeline. */
  getPipeline(body: GetPipelineInput, options?: RequestOptions): Promise<OperationOutput> {
    return this.request("GetPipeline", PATH("GetPipeline"), body, options);
  }

  /** Returns information about one execution of a pipeline. */
  getPipelineExecution(
    body: GetPipelineExecutionInput,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.request("GetPipelineExecution", PATH("GetPipelineExecution"), body, options);
  }

  /** Returns the current state of the stages and actions of a pipeline. */
  getPipelineState(
    body: GetPipelineStateInput,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.request("GetPipelineState", PATH("GetPipelineState"), body, options);
  }

  /** Returns the details of a third party job. */
  getThirdPartyJobDetails(
    body: GetThirdPartyJobDetailsInput,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.request(
      "GetThirdPartyJobDetails",
      PATH("GetThirdPartyJobDetails"),
      body,
      options
    );
  }

  /** Lists the action executions that have occurred in a pipeline. */
  listActionExecutions(
    body: ListActionExecutionsInput,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    const path = appendQuery(PATH("ListActionExecutions"), {
      maxResults: body.maxResults,
      nextToken: body.nextToken,
    });
    return this.request("ListActionExecutions", path, body, options);
  }

  /** Gets a summary of all action types associated with the account. */
  listActionTypes(
    body: ListActionTypesInput = {},
    options?: RequestOptions
  ): Promise<OperationOutput> {
    const path = appendQuery(PATH("ListActionTypes"), { nextToken: body.nextToken });
    return this.request("ListActionTypes", path, body, options);
  }

  /** Gets a summary of the most recent executions for a pipeline. */
  listPipelineExecutions(
    body: ListPipelineExecutionsInput,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    const path = appendQuery(PATH("ListPipelineExecutions"), {
      maxResults: body.maxResults,
      nextToken: body.nextToken,
    });
    return this.request("ListPipelineExecutions", path, body, options);
  }

  /** Gets a summary of every pipeline in the account. */
  listPipelines(
    body: ListPipelinesInput = {},
    options?: RequestOptions
  ): Promise<OperationOutput> {
    const path = appendQuery(PATH("ListPipelines"), {
      maxResults: body.maxResults,
      nextToken: body.nextToken,
    });
    return this.request("ListPipelines", path, body, options);
  }

  /** Gets the tags attached to a resource. */
  listTagsForResource(
    body: ListTagsForResourceInput,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    const path = appendQuery(PATH("ListTagsForResource"), {
      maxResults: body.maxResults,
      nextToken: body.nextToken,
    });
    return this.request("ListTagsForResource", path, body, options);
  }

  /** Lists the webhooks registered in this Region for this account. */
  listWebhooks(body: ListWebhooksInput = {}, options?: RequestOptions): Promise<OperationOutput> {
    const path = appendQuery(PATH("ListWebhooks"), {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
    return this.request("ListWebhooks", path, body, options);
  }

  /** Returns information about jobs a custom action can act on. */
  pollForJobs(body: PollForJobsInput, options?: RequestOptions): Promise<OperationOutput> {
    return this.request("PollForJobs", PATH("PollForJobs"), body, options);
  }

  /** Determines whether there are third party jobs for a job worker. */
  pollForThirdPartyJobs(
    body: PollForThirdPartyJobsInput,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.request("PollForThirdPartyJobs", PATH("PollForThirdPartyJobs"), body, options);
  }

  /** Provides information about new revisions to a source. */
  putActionRevision(
    body: PutActionRevisionInput,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.request("PutActionRevision", PATH("PutActionRevision"), body, options);
  }

  /** Provides the response to a manual approval request. */
  putApprovalResult(
    body: PutApprovalResultInput,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.request("PutApprovalResult", PATH("PutApprovalResult"), body, options);
  }

  /** Reports the failure of a job to the pipeline. */
  putJobFailureResult(
    body: PutJobFailureResultInput,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.request("PutJobFailureResult", PATH("PutJobFailureResult"), body, options);
  }

  /** Reports the success of a job to the pipeline. */
  putJobSuccessResult(
    body: PutJobSuccessResultInput,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.request("PutJobSuccessResult", PATH("PutJobSuccessResult"), body, options);
  }

  /** Reports the failure of a third party job. */
  putThirdPartyJobFailureResult(
    body: PutThirdPartyJobFailureResultInput,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.request(
      "PutThirdPartyJobFailureResult",
      PATH("PutThirdPartyJobFailureResult"),
      body,
      options
    );
  }

  /** Reports the success of a third party job. */
  putThirdPartyJobSuccessResult(
    body: PutThirdPartyJobSuccessResultInput,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.request(
      "PutThirdPartyJobSuccessResult",
      PATH("PutThirdPartyJobSuccessResult"),
      body,
      options
    );
  }

  /** Defines a webhook and returns its unique URL. */
  putWebhook(body: PutWebhookInput, options?: RequestOptions): Promise<OperationOutput> {
    return this.request("PutWebhook", PATH("PutWebhook"), body, options);
  }

  /** Configures the connection between a webhook and an external tool. */
  registerWebhookWithThirdParty(
    body: RegisterWebhookWithThirdPartyInput = {},
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.request(
      "RegisterWebhookWithThirdParty",
      PATH("RegisterWebhookWithThirdParty"),
      body,
      options
    );
  }

  /** Retries the last failed actions in a stage. */
  retryStageExecution(
    body: RetryStageExecutionInput,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.request("RetryStageExecution", PATH("RetryStageExecution"), body, options);
  }

  /** Starts the specified pipeline. */
  startPipelineExecution(
    body: StartPipelineExecutionInput,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.request("StartPipelineExecution", PATH("StartPipelineExecution"), body, options);
  }

  /** Stops the specified pipeline execution. */
  stopPipelineExecution(
    body: StopPipelineExecutionInput,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.request("StopPipelineExecution", PATH("StopPipelineExecution"), body, options);
  }

  /** Adds or modifies the tags of a resource. */
  tagResource(body: TagResourceInput, options?: RequestOptions): Promise<OperationOutput> {
    return this.request("TagResource", PATH("TagResource"), body, options);
  }

  /** Removes tags from a resource. */
  untagResource(body: UntagResourceInput, options?: RequestOptions): Promise<OperationOutput> {
    return this.request("UntagResource", PATH("UntagResource"), body, options);
  }

  /** Updates an action type created with a supported integration model. */
  updateActionType(
    body: UpdateActionTypeInput,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.request("UpdateActionType", PATH("UpdateActionType"), body, options);
  }

  /** Updates a pipeline with edits or changes to its structure. */
  updatePipeline(
    body: UpdatePipelineInput,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.request("UpdatePipeline", PATH("UpdatePipeline"), body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: CodePipelineClientConfig = {}): CodePipelineClient {
  return new CodePipelineClient(config);
}
