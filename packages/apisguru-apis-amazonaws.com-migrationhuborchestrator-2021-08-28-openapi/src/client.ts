/**
 * Zero-dependency TypeScript SDK for the AWS Migration Hub Orchestrator API
 * (migrationhuborchestrator, 2021-08-28).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation declared in
 * `specs/valid/apisguru-apis-amazonaws.com-migrationhuborchestrator-2021-08-28-openapi.json`
 * is exposed as a typed method and listed in {@link SDK_ENDPOINTS}.
 *
 * Hostile input is treated as hostile: request paths are origin-locked, path
 * parameters cannot escape their segment, header names/values are validated,
 * request and response bodies are size/depth bounded and prototype-safe, and
 * error messages are redacted before they escape the client.
 */
import { appendQuery, assertSafeOrigin, resolveSameOrigin, stripFragment } from "./url";
import { assertSafeHeader } from "./headers";
import { assertBoundedPayload, sanitizeJsonValue } from "./guard";
import { parseJsonSafely } from "./parse";
import { redactMessage } from "./redact";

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

/** Configuration for {@link MigrationHubOrchestratorClient}. */
export interface MigrationHubOrchestratorClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class MigrationHubOrchestratorApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "MigrationHubOrchestratorApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://migrationhub-orchestrator.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** The ID of a migration workflow, step group or step. */
export type EntityId = string;
/** The Amazon Resource Name of a resource. */
export type ResourceArn = string;
/** A pagination token. */
export type NextToken = string;
/** The maximum number of results returned by a list operation. */
export type MaxResults = number;
/** A tag key. */
export type TagKey = string;
/** A tag value. */
export type TagValue = string;
/** An RFC 3339 timestamp. */
export type Timestamp = string;
/** A free-form string value. */
export type StringValue = string;

/** The status of a migration workflow. */
export type MigrationWorkflowStatusEnum =
  | "CREATING"
  | "NOT_STARTED"
  | "CREATION_FAILED"
  | "STARTING"
  | "IN_PROGRESS"
  | "WORKFLOW_FAILED"
  | "PAUSED"
  | "PAUSING"
  | "PAUSING_FAILED"
  | "USER_ATTENTION_REQUIRED"
  | "DELETING"
  | "DELETION_FAILED"
  | "DELETED"
  | "COMPLETED";

/** The status of a step group. */
export type StepGroupStatus =
  | "AWAITING_DEPENDENCIES"
  | "READY"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "FAILED"
  | "PAUSED"
  | "PAUSING"
  | "USER_ATTENTION_REQUIRED";

/** The status of a workflow step. */
export type StepStatus =
  | "AWAITING_DEPENDENCIES"
  | "READY"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "FAILED"
  | "PAUSED"
  | "USER_ATTENTION_REQUIRED";

/** The action type of a step. */
export type StepActionType = "MANUAL" | "AUTOMATED";

/** The data type of a step or template input. */
export type DataType = "STRING" | "INTEGER" | "STRINGLIST" | "STRINGMAP";

/** The owner of a step or step group. */
export type Owner = "AWS_MANAGED" | "CUSTOM";

/** The source or target environment of a script. */
export type RunEnvironment = "AWS" | "ONPREMISE";

/** The servers on which to run a script. */
export type TargetType = "SINGLE" | "ALL" | "NONE";

/** The health of a plugin. */
export type PluginHealth = "HEALTHY" | "UNHEALTHY";

/** The status of a template. */
export type TemplateStatus = "CREATED";

/** A map of string keys to string values. */
export type StringMap = Record<string, StringValue>;

/** A list of string members. */
export type StringList = StringValue[];

/** An input value supplied to a workflow step. */
export interface StepInput {
  integerValue?: number;
  stringValue?: StringValue;
  listOfStringsValue?: StringList;
  mapOfStringValue?: StringMap;
}

/** A map of input parameter names to their values. */
export type StepInputParameters = Record<string, StepInput>;

/** The script location for a particular operating system. */
export interface PlatformScriptKey {
  linux?: string;
  windows?: string;
}

/** A command to run on a particular operating system. */
export interface PlatformCommand {
  linux?: string;
  windows?: string;
}

/** The custom script configuration of a workflow step. */
export interface WorkflowStepAutomationConfiguration {
  scriptLocationS3Bucket?: string;
  scriptLocationS3Key?: PlatformScriptKey;
  command?: PlatformCommand;
  runEnvironment?: RunEnvironment;
  targetType?: TargetType;
}

/** The output of a workflow step. */
export interface WorkflowStepOutput {
  name?: string;
  dataType?: DataType;
  required?: boolean;
  value?: {
    integerValue?: number;
    stringValue?: StringValue;
    listOfStringValue?: StringList;
  };
}

/** An AWS service used by a migration workflow. */
export interface Tool {
  name?: string;
  url?: string;
}

/** The summary of a Migration Hub Orchestrator plugin. */
export interface PluginSummary {
  pluginId?: string;
  hostname?: string;
  status?: PluginHealth;
  ipAddress?: string;
  version?: string;
  registeredTime?: string;
}

/** The summary of a migration workflow. */
export interface MigrationWorkflowSummary {
  id?: EntityId;
  name?: string;
  templateId?: string;
  adsApplicationConfigurationName?: string;
  status?: MigrationWorkflowStatusEnum;
  creationTime?: Timestamp;
  endTime?: Timestamp;
  statusMessage?: string;
  completedSteps?: number;
  totalSteps?: number;
}

/** The summary of a template. */
export interface TemplateSummary {
  id?: string;
  name?: string;
  arn?: ResourceArn;
  description?: string;
}

/** The summary of a step group in a template. */
export interface TemplateStepGroupSummary {
  id?: string;
  name?: string;
  previous?: StringList;
  next?: StringList;
}

/** The summary of a step in a template. */
export interface TemplateStepSummary {
  id?: string;
  stepGroupId?: string;
  templateId?: string;
  name?: string;
  stepActionType?: StepActionType;
  targetType?: TargetType;
  owner?: Owner;
  previous?: StringList;
  next?: StringList;
}

/** The summary of a step group in a workflow. */
export interface WorkflowStepGroupSummary {
  id?: EntityId;
  name?: string;
  owner?: Owner;
  status?: StepGroupStatus;
  previous?: StringList;
  next?: StringList;
}

/** The summary of a step in a migration workflow. */
export interface WorkflowStepSummary {
  stepId?: string;
  name?: string;
  stepActionType?: StepActionType;
  owner?: Owner;
  previous?: StringList;
  next?: StringList;
  status?: StepStatus;
  statusMessage?: string;
  noOfSrvCompleted?: number;
  noOfSrvFailed?: number;
  totalNoOfSrv?: number;
  description?: string;
  scriptLocation?: string;
}

/** An input parameter declared by a template. */
export interface TemplateInput {
  inputName?: string;
  dataType?: DataType;
  required?: boolean;
}

/** The output declared by a template step. */
export interface StepOutput {
  name?: string;
  dataType?: DataType;
  required?: boolean;
}

/** The custom script configuration of a template step. */
export interface StepAutomationConfiguration {
  scriptLocationS3Bucket?: string;
  scriptLocationS3Key?: PlatformScriptKey;
  command?: PlatformCommand;
  runEnvironment?: RunEnvironment;
  targetType?: TargetType;
}

/** Body of CreateWorkflow. */
export interface CreateWorkflowRequest extends JsonObject {
  name: string;
  description?: string;
  templateId: string;
  applicationConfigurationId: string;
  inputParameters: StepInputParameters;
  stepTargets?: StringList;
  tags?: StringMap;
}

/** Body of UpdateWorkflow. */
export interface UpdateWorkflowRequest extends JsonObject {
  name?: string;
  description?: string;
  inputParameters?: StepInputParameters;
  stepTargets?: StringList;
}

/** Body of CreateWorkflowStep. */
export interface CreateWorkflowStepRequest extends JsonObject {
  name: string;
  stepGroupId: string;
  workflowId: string;
  stepActionType: StepActionType;
  description?: string;
  workflowStepAutomationConfiguration?: WorkflowStepAutomationConfiguration;
  stepTarget?: StringList;
  outputs?: WorkflowStepOutput[];
  previous?: StringList;
  next?: StringList;
}

/** Body of UpdateWorkflowStep. */
export interface UpdateWorkflowStepRequest extends JsonObject {
  stepGroupId: string;
  workflowId: string;
  name?: string;
  description?: string;
  stepActionType?: StepActionType;
  workflowStepAutomationConfiguration?: WorkflowStepAutomationConfiguration;
  stepTarget?: StringList;
  outputs?: WorkflowStepOutput[];
  previous?: StringList;
  next?: StringList;
  status?: StepStatus;
}

/** Body of CreateWorkflowStepGroup. */
export interface CreateWorkflowStepGroupRequest extends JsonObject {
  workflowId: string;
  name: string;
  description?: string;
  next?: StringList;
  previous?: StringList;
}

/** Body of UpdateWorkflowStepGroup. */
export interface UpdateWorkflowStepGroupRequest extends JsonObject {
  name?: string;
  description?: string;
  next?: StringList;
  previous?: StringList;
}

/** Body of TagResource. */
export interface TagResourceRequest extends JsonObject {
  tags: Record<string, TagValue>;
}

/** Query parameters of ListWorkflows. */
export interface ListWorkflowsQuery {
  maxResults?: MaxResults;
  nextToken?: NextToken;
  templateId?: string;
  adsApplicationConfigurationName?: string;
  status?: MigrationWorkflowStatusEnum;
  name?: string;
}

/** Query parameters of ListPlugins. */
export interface PaginatedQuery {
  maxResults?: MaxResults;
  nextToken?: NextToken;
}

/** Query parameters of ListTemplates. */
export interface ListTemplatesQuery extends PaginatedQuery {
  name?: string;
}

/** Query parameters of UntagResource. */
export interface UntagResourceQuery {
  tagKeys: readonly TagKey[];
}

/** Response of CreateWorkflow. */
export interface CreateWorkflowResponse extends JsonObject {
  id?: EntityId;
  arn?: ResourceArn;
  name?: string;
  description?: string;
  templateId?: string;
  adsApplicationConfigurationId?: string;
  workflowInputs?: StepInputParameters;
  stepTargets?: StringList;
  status?: MigrationWorkflowStatusEnum;
  creationTime?: Timestamp;
  tags?: StringMap;
}

/** Response of UpdateWorkflow. */
export interface UpdateWorkflowResponse extends JsonObject {
  id?: EntityId;
  arn?: ResourceArn;
  name?: string;
  description?: string;
  templateId?: string;
  adsApplicationConfigurationId?: string;
  workflowInputs?: StepInputParameters;
  stepTargets?: StringList;
  status?: MigrationWorkflowStatusEnum;
  creationTime?: Timestamp;
  lastModifiedTime?: Timestamp;
  tags?: StringMap;
}

/** Response of GetWorkflow. */
export interface GetWorkflowResponse extends JsonObject {
  id?: EntityId;
  arn?: ResourceArn;
  name?: string;
  description?: string;
  templateId?: string;
  adsApplicationConfigurationId?: string;
  adsApplicationName?: string;
  status?: MigrationWorkflowStatusEnum;
  statusMessage?: string;
  creationTime?: Timestamp;
  lastStartTime?: Timestamp;
  lastStopTime?: Timestamp;
  lastModifiedTime?: Timestamp;
  endTime?: Timestamp;
  tools?: Tool[];
  totalSteps?: number;
  completedSteps?: number;
  workflowInputs?: StepInputParameters;
  tags?: StringMap;
  workflowBucket?: string;
}

/** Response of DeleteWorkflow. */
export interface DeleteWorkflowResponse extends JsonObject {
  id?: EntityId;
  arn?: ResourceArn;
  status?: MigrationWorkflowStatusEnum;
}

/** Response of StartWorkflow. */
export interface StartWorkflowResponse extends JsonObject {
  id?: EntityId;
  arn?: ResourceArn;
  status?: MigrationWorkflowStatusEnum;
  statusMessage?: string;
  lastStartTime?: Timestamp;
}

/** Response of StopWorkflow. */
export interface StopWorkflowResponse extends JsonObject {
  id?: EntityId;
  arn?: ResourceArn;
  status?: MigrationWorkflowStatusEnum;
  statusMessage?: string;
  lastStopTime?: Timestamp;
}

/** Response of CreateWorkflowStep. */
export interface CreateWorkflowStepResponse extends JsonObject {
  id?: string;
  stepGroupId?: string;
  workflowId?: string;
  name?: string;
}

/** Response of UpdateWorkflowStep. */
export interface UpdateWorkflowStepResponse extends JsonObject {
  id?: string;
  stepGroupId?: string;
  workflowId?: string;
  name?: string;
}

/** Response of GetWorkflowStep. */
export interface GetWorkflowStepResponse extends JsonObject {
  name?: string;
  stepGroupId?: string;
  workflowId?: string;
  stepId?: string;
  description?: string;
  stepActionType?: StepActionType;
  owner?: Owner;
  workflowStepAutomationConfiguration?: WorkflowStepAutomationConfiguration;
  stepTarget?: StringList;
  outputs?: WorkflowStepOutput[];
  previous?: StringList;
  next?: StringList;
  status?: StepStatus;
  statusMessage?: string;
  scriptOutputLocation?: string;
  creationTime?: Timestamp;
  lastStartTime?: Timestamp;
  endTime?: Timestamp;
  noOfSrvCompleted?: number;
  noOfSrvFailed?: number;
  totalNoOfSrv?: number;
}

/** Response of RetryWorkflowStep. */
export interface RetryWorkflowStepResponse extends JsonObject {
  stepGroupId?: string;
  workflowId?: string;
  id?: string;
  status?: StepStatus;
}

/** Response of CreateWorkflowStepGroup. */
export interface CreateWorkflowStepGroupResponse extends JsonObject {
  workflowId?: string;
  name?: string;
  id?: string;
  description?: string;
  tools?: Tool[];
  next?: StringList;
  previous?: StringList;
  creationTime?: Timestamp;
}

/** Response of UpdateWorkflowStepGroup. */
export interface UpdateWorkflowStepGroupResponse extends JsonObject {
  workflowId?: string;
  name?: string;
  id?: string;
  description?: string;
  tools?: Tool[];
  next?: StringList;
  previous?: StringList;
  lastModifiedTime?: Timestamp;
}

/** Response of GetWorkflowStepGroup. */
export interface GetWorkflowStepGroupResponse extends JsonObject {
  id?: EntityId;
  workflowId?: string;
  name?: string;
  description?: string;
  status?: StepGroupStatus;
  owner?: Owner;
  creationTime?: Timestamp;
  lastModifiedTime?: Timestamp;
  endTime?: Timestamp;
  tools?: Tool[];
  previous?: StringList;
  next?: StringList;
}

/** Response of GetTemplate. */
export interface GetTemplateResponse extends JsonObject {
  id?: string;
  name?: string;
  description?: string;
  inputs?: TemplateInput[];
  tools?: Tool[];
  status?: TemplateStatus;
  creationTime?: Timestamp;
}

/** Response of GetTemplateStep. */
export interface GetTemplateStepResponse extends JsonObject {
  id?: string;
  stepGroupId?: string;
  templateId?: string;
  name?: string;
  description?: string;
  stepActionType?: StepActionType;
  creationTime?: string;
  previous?: StringList;
  next?: StringList;
  outputs?: StepOutput[];
  stepAutomationConfiguration?: StepAutomationConfiguration;
}

/** Response of GetTemplateStepGroup. */
export interface GetTemplateStepGroupResponse extends JsonObject {
  templateId?: string;
  id?: string;
  name?: string;
  description?: string;
  status?: StepGroupStatus;
  creationTime?: Timestamp;
  lastModifiedTime?: Timestamp;
  tools?: Tool[];
  previous?: StringList;
  next?: StringList;
}

/** Response of ListPlugins. */
export interface ListPluginsResponse extends JsonObject {
  nextToken?: NextToken;
  plugins?: PluginSummary[];
}

/** Response of ListTagsForResource. */
export interface ListTagsForResourceResponse extends JsonObject {
  tags?: Record<string, TagValue>;
}

/** Response of ListTemplateStepGroups. */
export interface ListTemplateStepGroupsResponse extends JsonObject {
  nextToken?: NextToken;
  templateStepGroupSummary: TemplateStepGroupSummary[];
}

/** Response of ListTemplateSteps. */
export interface ListTemplateStepsResponse extends JsonObject {
  nextToken?: NextToken;
  templateStepSummaryList?: TemplateStepSummary[];
}

/** Response of ListTemplates. */
export interface ListTemplatesResponse extends JsonObject {
  nextToken?: NextToken;
  templateSummary: TemplateSummary[];
}

/** Response of ListWorkflowStepGroups. */
export interface ListWorkflowStepGroupsResponse extends JsonObject {
  nextToken?: NextToken;
  workflowStepGroupsSummary: WorkflowStepGroupSummary[];
}

/** Response of ListWorkflowSteps. */
export interface ListWorkflowStepsResponse extends JsonObject {
  nextToken?: NextToken;
  workflowStepsSummary: WorkflowStepSummary[];
}

/** Response of ListWorkflows. */
export interface ListWorkflowsResponse extends JsonObject {
  nextToken?: NextToken;
  migrationWorkflowSummary: MigrationWorkflowSummary[];
}

/** Response of the operations that return an empty body. */
export type EmptyResponse = undefined;

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "POST", path: "/migrationworkflow/", operationId: "CreateWorkflow" },
  { method: "POST", path: "/workflowstep", operationId: "CreateWorkflowStep" },
  { method: "POST", path: "/workflowstepgroups", operationId: "CreateWorkflowStepGroup" },
  { method: "DELETE", path: "/migrationworkflow/{id}", operationId: "DeleteWorkflow" },
  { method: "GET", path: "/migrationworkflow/{id}", operationId: "GetWorkflow" },
  { method: "POST", path: "/migrationworkflow/{id}", operationId: "UpdateWorkflow" },
  {
    method: "DELETE",
    path: "/workflowstep/{id}#stepGroupId&workflowId",
    operationId: "DeleteWorkflowStep",
  },
  {
    method: "DELETE",
    path: "/workflowstepgroup/{id}#workflowId",
    operationId: "DeleteWorkflowStepGroup",
  },
  {
    method: "GET",
    path: "/workflowstepgroup/{id}#workflowId",
    operationId: "GetWorkflowStepGroup",
  },
  {
    method: "POST",
    path: "/workflowstepgroup/{id}#workflowId",
    operationId: "UpdateWorkflowStepGroup",
  },
  { method: "GET", path: "/migrationworkflowtemplate/{id}", operationId: "GetTemplate" },
  {
    method: "GET",
    path: "/templatestep/{id}#templateId&stepGroupId",
    operationId: "GetTemplateStep",
  },
  {
    method: "GET",
    path: "/templates/{templateId}/stepgroups/{id}",
    operationId: "GetTemplateStepGroup",
  },
  {
    method: "GET",
    path: "/workflowstep/{id}#workflowId&stepGroupId",
    operationId: "GetWorkflowStep",
  },
  { method: "GET", path: "/plugins", operationId: "ListPlugins" },
  { method: "GET", path: "/tags/{resourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{resourceArn}", operationId: "TagResource" },
  {
    method: "GET",
    path: "/templatestepgroups/{templateId}",
    operationId: "ListTemplateStepGroups",
  },
  {
    method: "GET",
    path: "/templatesteps#templateId&stepGroupId",
    operationId: "ListTemplateSteps",
  },
  { method: "GET", path: "/migrationworkflowtemplates", operationId: "ListTemplates" },
  {
    method: "GET",
    path: "/workflowstepgroups#workflowId",
    operationId: "ListWorkflowStepGroups",
  },
  {
    method: "GET",
    path: "/workflow/{workflowId}/workflowstepgroups/{stepGroupId}/workflowsteps",
    operationId: "ListWorkflowSteps",
  },
  { method: "GET", path: "/migrationworkflows", operationId: "ListWorkflows" },
  {
    method: "POST",
    path: "/retryworkflowstep/{id}#workflowId&stepGroupId",
    operationId: "RetryWorkflowStep",
  },
  { method: "POST", path: "/migrationworkflow/{id}/start", operationId: "StartWorkflow" },
  { method: "POST", path: "/migrationworkflow/{id}/stop", operationId: "StopWorkflow" },
  { method: "DELETE", path: "/tags/{resourceArn}#tagKeys", operationId: "UntagResource" },
  { method: "POST", path: "/workflowstep/{id}", operationId: "UpdateWorkflowStep" },
] as const satisfies readonly EndpointSpec[];

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/**
 * Encodes a single path segment so it can never escape its slot: `..`, `/`,
 * `\`, `%2e%2e`, `%2f` and control characters all become inert text.
 */
function segment(value: string): string {
  return encodeURIComponent(value).replace(/[!'()*]/g, (char) => {
    return `%${char.charCodeAt(0).toString(16).toUpperCase()}`;
  });
}

/** Fills `{name}` placeholders of a templated path with encoded values. */
function template(path: string, params: Record<string, string>): string {
  return stripFragment(path).replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return segment(value);
  });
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

/** Validates and copies caller supplied headers. @throws Error on injection. */
function safeHeaders(headers: Record<string, string> | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [name, value] of Object.entries(headers ?? {})) {
    assertSafeHeader(name, value);
    out[name] = value;
  }
  return out;
}

/**
 * Client for the AWS Migration Hub Orchestrator API.
 *
 * Transport concerns (origin locking, timeouts, abort signals, retry with
 * backoff, redaction) live in one place so each endpoint method stays a thin,
 * typed wrapper.
 */
export class MigrationHubOrchestratorClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: MigrationHubOrchestratorClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    const baseUrl = config.baseUrl ?? `https://migrationhub-orchestrator.${region}.amazonaws.com`;
    this.baseUrl = assertSafeOrigin(baseUrl).origin;
    this.defaultHeaders = {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...safeHeaders(config.headers),
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** The configured service origin, without a trailing slash. */
  get origin(): string {
    return this.baseUrl;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  private async request<T>(
    operationId: string,
    method: string,
    path: string,
    body: JsonObject | undefined,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
    let payload: string | undefined;
    if (body !== undefined) {
      assertBoundedPayload(body);
      payload = JSON.stringify(sanitizeJsonValue(body));
    }
    const extraHeaders = safeHeaders(options?.headers);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("X-Amz-Target", `MigrationHubOrchestrator.${operationId}`);
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, value);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchImpl(url, init);
        const text = await response.text();
        const parsed = parseJsonSafely(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new MigrationHubOrchestratorApiError(
          redactMessage(`HTTP ${response.status} for ${operationId}`),
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof MigrationHubOrchestratorApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        const message = error instanceof Error ? error.message : String(error);
        throw new Error(redactMessage(message));
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    const fallback = lastError instanceof Error ? lastError.message : String(lastError);
    throw new Error(redactMessage(fallback));
  }

  /** Create a workflow to orchestrate your migrations. */
  createWorkflow(
    body: CreateWorkflowRequest,
    options?: RequestOptions
  ): Promise<CreateWorkflowResponse> {
    return this.request<CreateWorkflowResponse>(
      "CreateWorkflow",
      "POST",
      "/migrationworkflow/",
      body,
      options
    );
  }

  /** Create a step in the migration workflow. */
  createWorkflowStep(
    body: CreateWorkflowStepRequest,
    options?: RequestOptions
  ): Promise<CreateWorkflowStepResponse> {
    return this.request<CreateWorkflowStepResponse>(
      "CreateWorkflowStep",
      "POST",
      "/workflowstep",
      body,
      options
    );
  }

  /** Create a step group in a migration workflow. */
  createWorkflowStepGroup(
    body: CreateWorkflowStepGroupRequest,
    options?: RequestOptions
  ): Promise<CreateWorkflowStepGroupResponse> {
    return this.request<CreateWorkflowStepGroupResponse>(
      "CreateWorkflowStepGroup",
      "POST",
      "/workflowstepgroups",
      body,
      options
    );
  }

  /** Delete a migration workflow. */
  deleteWorkflow(id: EntityId, options?: RequestOptions): Promise<DeleteWorkflowResponse> {
    return this.request<DeleteWorkflowResponse>(
      "DeleteWorkflow",
      "DELETE",
      template("/migrationworkflow/{id}", { id }),
      undefined,
      options
    );
  }

  /** Get a migration workflow. */
  getWorkflow(id: EntityId, options?: RequestOptions): Promise<GetWorkflowResponse> {
    return this.request<GetWorkflowResponse>(
      "GetWorkflow",
      "GET",
      template("/migrationworkflow/{id}", { id }),
      undefined,
      options
    );
  }

  /** Update a migration workflow. */
  updateWorkflow(
    id: EntityId,
    body: UpdateWorkflowRequest,
    options?: RequestOptions
  ): Promise<UpdateWorkflowResponse> {
    return this.request<UpdateWorkflowResponse>(
      "UpdateWorkflow",
      "POST",
      template("/migrationworkflow/{id}", { id }),
      body,
      options
    );
  }

  /** Delete a step in a migration workflow. */
  deleteWorkflowStep(
    id: EntityId,
    query: { stepGroupId: EntityId; workflowId: EntityId },
    options?: RequestOptions
  ): Promise<EmptyResponse> {
    const path = appendQuery(template("/workflowstep/{id}", { id }), {
      stepGroupId: query.stepGroupId,
      workflowId: query.workflowId,
    });
    return this.request<EmptyResponse>("DeleteWorkflowStep", "DELETE", path, undefined, options);
  }

  /** Delete a step group in a migration workflow. */
  deleteWorkflowStepGroup(
    id: EntityId,
    query: { workflowId: EntityId },
    options?: RequestOptions
  ): Promise<EmptyResponse> {
    const path = appendQuery(template("/workflowstepgroup/{id}", { id }), {
      workflowId: query.workflowId,
    });
    return this.request<EmptyResponse>(
      "DeleteWorkflowStepGroup",
      "DELETE",
      path,
      undefined,
      options
    );
  }

  /** Get the step group of a migration workflow. */
  getWorkflowStepGroup(
    id: EntityId,
    query: { workflowId: EntityId },
    options?: RequestOptions
  ): Promise<GetWorkflowStepGroupResponse> {
    const path = appendQuery(template("/workflowstepgroup/{id}", { id }), {
      workflowId: query.workflowId,
    });
    return this.request<GetWorkflowStepGroupResponse>(
      "GetWorkflowStepGroup",
      "GET",
      path,
      undefined,
      options
    );
  }

  /** Update the step group in a migration workflow. */
  updateWorkflowStepGroup(
    id: EntityId,
    query: { workflowId: EntityId },
    body: UpdateWorkflowStepGroupRequest,
    options?: RequestOptions
  ): Promise<UpdateWorkflowStepGroupResponse> {
    const path = appendQuery(template("/workflowstepgroup/{id}", { id }), {
      workflowId: query.workflowId,
    });
    return this.request<UpdateWorkflowStepGroupResponse>(
      "UpdateWorkflowStepGroup",
      "POST",
      path,
      body,
      options
    );
  }

  /** Get the template you want to use for creating a migration workflow. */
  getTemplate(id: string, options?: RequestOptions): Promise<GetTemplateResponse> {
    return this.request<GetTemplateResponse>(
      "GetTemplate",
      "GET",
      template("/migrationworkflowtemplate/{id}", { id }),
      undefined,
      options
    );
  }

  /** Get a specific step in a template. */
  getTemplateStep(
    id: EntityId,
    query: { templateId: string; stepGroupId: EntityId },
    options?: RequestOptions
  ): Promise<GetTemplateStepResponse> {
    const path = appendQuery(template("/templatestep/{id}", { id }), {
      templateId: query.templateId,
      stepGroupId: query.stepGroupId,
    });
    return this.request<GetTemplateStepResponse>("GetTemplateStep", "GET", path, undefined, options);
  }

  /** Get a step group in a template. */
  getTemplateStepGroup(
    templateId: string,
    id: EntityId,
    options?: RequestOptions
  ): Promise<GetTemplateStepGroupResponse> {
    return this.request<GetTemplateStepGroupResponse>(
      "GetTemplateStepGroup",
      "GET",
      template("/templates/{templateId}/stepgroups/{id}", { templateId, id }),
      undefined,
      options
    );
  }

  /** Get a step in the migration workflow. */
  getWorkflowStep(
    id: EntityId,
    query: { workflowId: EntityId; stepGroupId: EntityId },
    options?: RequestOptions
  ): Promise<GetWorkflowStepResponse> {
    const path = appendQuery(template("/workflowstep/{id}", { id }), {
      workflowId: query.workflowId,
      stepGroupId: query.stepGroupId,
    });
    return this.request<GetWorkflowStepResponse>(
      "GetWorkflowStep",
      "GET",
      path,
      undefined,
      options
    );
  }

  /** List AWS Migration Hub Orchestrator plugins. */
  listPlugins(query: PaginatedQuery = {}, options?: RequestOptions): Promise<ListPluginsResponse> {
    const path = appendQuery("/plugins", {
      maxResults: query.maxResults,
      nextToken: query.nextToken,
    });
    return this.request<ListPluginsResponse>("ListPlugins", "GET", path, undefined, options);
  }

  /** List the tags added to a resource. */
  listTagsForResource(
    resourceArn: ResourceArn,
    options?: RequestOptions
  ): Promise<ListTagsForResourceResponse> {
    return this.request<ListTagsForResourceResponse>(
      "ListTagsForResource",
      "GET",
      template("/tags/{resourceArn}", { resourceArn }),
      undefined,
      options
    );
  }

  /** Tag a resource by specifying its Amazon Resource Name (ARN). */
  tagResource(
    resourceArn: ResourceArn,
    body: TagResourceRequest,
    options?: RequestOptions
  ): Promise<EmptyResponse> {
    return this.request<EmptyResponse>(
      "TagResource",
      "POST",
      template("/tags/{resourceArn}", { resourceArn }),
      body,
      options
    );
  }

  /** List the step groups in a template. */
  listTemplateStepGroups(
    templateId: string,
    query: PaginatedQuery = {},
    options?: RequestOptions
  ): Promise<ListTemplateStepGroupsResponse> {
    const path = appendQuery(template("/templatestepgroups/{templateId}", { templateId }), {
      maxResults: query.maxResults,
      nextToken: query.nextToken,
    });
    return this.request<ListTemplateStepGroupsResponse>(
      "ListTemplateStepGroups",
      "GET",
      path,
      undefined,
      options
    );
  }

  /** List the steps in a template. */
  listTemplateSteps(
    query: {
      maxResults?: MaxResults;
      nextToken?: NextToken;
      templateId: string;
      stepGroupId: EntityId;
    },
    options?: RequestOptions
  ): Promise<ListTemplateStepsResponse> {
    const path = appendQuery("/templatesteps", {
      maxResults: query.maxResults,
      nextToken: query.nextToken,
      templateId: query.templateId,
      stepGroupId: query.stepGroupId,
    });
    return this.request<ListTemplateStepsResponse>(
      "ListTemplateSteps",
      "GET",
      path,
      undefined,
      options
    );
  }

  /** List the templates available to create a migration workflow. */
  listTemplates(
    query: ListTemplatesQuery = {},
    options?: RequestOptions
  ): Promise<ListTemplatesResponse> {
    const path = appendQuery("/migrationworkflowtemplates", {
      maxResults: query.maxResults,
      nextToken: query.nextToken,
      name: query.name,
    });
    return this.request<ListTemplatesResponse>("ListTemplates", "GET", path, undefined, options);
  }

  /** List the step groups in a migration workflow. */
  listWorkflowStepGroups(
    query: { nextToken?: NextToken; maxResults?: MaxResults; workflowId: EntityId },
    options?: RequestOptions
  ): Promise<ListWorkflowStepGroupsResponse> {
    const path = appendQuery("/workflowstepgroups", {
      nextToken: query.nextToken,
      maxResults: query.maxResults,
      workflowId: query.workflowId,
    });
    return this.request<ListWorkflowStepGroupsResponse>(
      "ListWorkflowStepGroups",
      "GET",
      path,
      undefined,
      options
    );
  }

  /** List the steps in a workflow. */
  listWorkflowSteps(
    workflowId: EntityId,
    stepGroupId: EntityId,
    query: PaginatedQuery = {},
    options?: RequestOptions
  ): Promise<ListWorkflowStepsResponse> {
    const path = appendQuery(
      template("/workflow/{workflowId}/workflowstepgroups/{stepGroupId}/workflowsteps", {
        workflowId,
        stepGroupId,
      }),
      { nextToken: query.nextToken, maxResults: query.maxResults }
    );
    return this.request<ListWorkflowStepsResponse>(
      "ListWorkflowSteps",
      "GET",
      path,
      undefined,
      options
    );
  }

  /** List the migration workflows. */
  listWorkflows(
    query: ListWorkflowsQuery = {},
    options?: RequestOptions
  ): Promise<ListWorkflowsResponse> {
    const path = appendQuery("/migrationworkflows", {
      maxResults: query.maxResults,
      nextToken: query.nextToken,
      templateId: query.templateId,
      adsApplicationConfigurationName: query.adsApplicationConfigurationName,
      status: query.status,
      name: query.name,
    });
    return this.request<ListWorkflowsResponse>("ListWorkflows", "GET", path, undefined, options);
  }

  /** Retry a failed step in a migration workflow. */
  retryWorkflowStep(
    id: EntityId,
    query: { workflowId: EntityId; stepGroupId: EntityId },
    options?: RequestOptions
  ): Promise<RetryWorkflowStepResponse> {
    const path = appendQuery(template("/retryworkflowstep/{id}", { id }), {
      workflowId: query.workflowId,
      stepGroupId: query.stepGroupId,
    });
    return this.request<RetryWorkflowStepResponse>(
      "RetryWorkflowStep",
      "POST",
      path,
      undefined,
      options
    );
  }

  /** Start a migration workflow. */
  startWorkflow(id: EntityId, options?: RequestOptions): Promise<StartWorkflowResponse> {
    return this.request<StartWorkflowResponse>(
      "StartWorkflow",
      "POST",
      template("/migrationworkflow/{id}/start", { id }),
      undefined,
      options
    );
  }

  /** Stop an ongoing migration workflow. */
  stopWorkflow(id: EntityId, options?: RequestOptions): Promise<StopWorkflowResponse> {
    return this.request<StopWorkflowResponse>(
      "StopWorkflow",
      "POST",
      template("/migrationworkflow/{id}/stop", { id }),
      undefined,
      options
    );
  }

  /** Deletes the tags for a resource. */
  untagResource(
    resourceArn: ResourceArn,
    query: UntagResourceQuery,
    options?: RequestOptions
  ): Promise<EmptyResponse> {
    const path = appendQuery(template("/tags/{resourceArn}", { resourceArn }), {
      tagKeys: query.tagKeys,
    });
    return this.request<EmptyResponse>("UntagResource", "DELETE", path, undefined, options);
  }

  /** Update a step in a migration workflow. */
  updateWorkflowStep(
    id: EntityId,
    body: UpdateWorkflowStepRequest,
    options?: RequestOptions
  ): Promise<UpdateWorkflowStepResponse> {
    return this.request<UpdateWorkflowStepResponse>(
      "UpdateWorkflowStep",
      "POST",
      template("/workflowstep/{id}", { id }),
      body,
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(
  config: MigrationHubOrchestratorClientConfig = {}
): MigrationHubOrchestratorClient {
  return new MigrationHubOrchestratorClient(config);
}
