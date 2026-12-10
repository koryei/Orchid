/**
 * Zero-dependency TypeScript SDK for the AWS Step Functions API (2016-11-23).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController. Every
 * operation is a JSON POST whose path selects the operation
 * (`/#X-Amz-Target=AWSStepFunctions.<Operation>`), matching
 * `specs/valid/apisguru-apis-amazonaws.com-states-2016-11-23-openapi.json`.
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

/** Minimal fetch signature the SDK depends on (Web Standards only). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Transport configuration for {@link StepFunctionsClient}. */
export interface StepFunctionsClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: FetchLike;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class StepFunctionsApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "StepFunctionsApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://states.${DEFAULT_REGION}.amazonaws.com`;
export const TARGET_PREFIX = "AWSStepFunctions";

const OPERATIONS = [
  "CreateActivity",
  "CreateStateMachine",
  "CreateStateMachineAlias",
  "DeleteActivity",
  "DeleteStateMachine",
  "DeleteStateMachineAlias",
  "DeleteStateMachineVersion",
  "DescribeActivity",
  "DescribeExecution",
  "DescribeMapRun",
  "DescribeStateMachine",
  "DescribeStateMachineAlias",
  "DescribeStateMachineForExecution",
  "GetActivityTask",
  "GetExecutionHistory",
  "ListActivities",
  "ListExecutions",
  "ListMapRuns",
  "ListStateMachineAliases",
  "ListStateMachineVersions",
  "ListStateMachines",
  "ListTagsForResource",
  "PublishStateMachineVersion",
  "SendTaskFailure",
  "SendTaskHeartbeat",
  "SendTaskSuccess",
  "StartExecution",
  "StartSyncExecution",
  "StopExecution",
  "TagResource",
  "UntagResource",
  "UpdateMapRun",
  "UpdateStateMachine",
  "UpdateStateMachineAlias",
] as const;

/** Names of the Step Functions operations covered by this SDK. */
export type OperationId = (typeof OPERATIONS)[number];

/** The OpenAPI path that selects an operation through the X-Amz-Target header. */
export function targetPath(operationId: OperationId): string {
  return `/#X-Amz-Target=${TARGET_PREFIX}.${operationId}`;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATIONS.map((operationId) => ({
  method: "POST",
  path: targetPath(operationId),
  operationId,
}));

/** A key/value tag attached to a state machine or activity. */
export interface Tag {
  key?: string;
  value?: string;
}

/** One routing entry of a state machine alias. */
export interface RoutingConfig {
  stateMachineVersionArn: string;
  weight: number;
}

/** CloudWatch log group destination. */
export interface CloudWatchLogsLogGroup {
  logGroupArn?: string;
}

/** A single log destination. */
export interface LogDestination {
  cloudWatchLogsLogGroup?: CloudWatchLogsLogGroup;
}

/** Execution history logging configuration. */
export interface LoggingConfiguration {
  level?: "ALL" | "ERROR" | "FATAL" | "OFF";
  includeExecutionData?: boolean;
  destinations?: LogDestination[];
}

/** X-Ray tracing configuration. */
export interface TracingConfiguration {
  enabled?: boolean;
}

export type StateMachineType = "STANDARD" | "EXPRESS";
export type ExecutionStatus = "RUNNING" | "SUCCEEDED" | "FAILED" | "TIMED_OUT" | "ABORTED";

/** Identity of a created activity. */
export interface ActivityRef extends JsonObject {
  activityArn: string;
  creationDate: string;
}

/** Identity of a created state machine (or version). */
export interface StateMachineRef extends JsonObject {
  stateMachineArn: string;
  creationDate: string;
  stateMachineVersionArn?: string;
}

/** Identity of a started execution. */
export interface ExecutionRef extends JsonObject {
  executionArn: string;
  startDate: string;
}

/** One page of execution history events. */
export interface HistoryPage extends JsonObject {
  events: JsonObject[];
  nextToken?: string;
}

export type CreateActivityInput = { name: string; tags?: Tag[] };

export type CreateStateMachineInput = {
  name: string;
  definition: string;
  roleArn: string;
  type?: StateMachineType;
  loggingConfiguration?: LoggingConfiguration;
  tags?: Tag[];
  tracingConfiguration?: TracingConfiguration;
  publish?: boolean;
  versionDescription?: string;
};

export type CreateStateMachineAliasInput = {
  name: string;
  routingConfiguration: RoutingConfig[];
  description?: string;
};

export type DeleteActivityInput = { activityArn: string };
export type DeleteStateMachineInput = { stateMachineArn: string };
export type DeleteStateMachineAliasInput = { stateMachineAliasArn: string };
export type DeleteStateMachineVersionInput = { stateMachineVersionArn: string };
export type DescribeActivityInput = { activityArn: string };
export type DescribeExecutionInput = { executionArn: string };
export type DescribeMapRunInput = { mapRunArn: string };
export type DescribeStateMachineInput = { stateMachineArn: string };
export type DescribeStateMachineAliasInput = { stateMachineAliasArn: string };
export type DescribeStateMachineForExecutionInput = { executionArn: string };

export type GetActivityTaskInput = { activityArn: string; workerName?: string };

export type GetExecutionHistoryInput = {
  executionArn: string;
  maxResults?: number;
  reverseOrder?: boolean;
  nextToken?: string;
  includeExecutionData?: boolean;
};

export type PageInput = { maxResults?: number; nextToken?: string };

export type ListExecutionsInput = PageInput & {
  stateMachineArn?: string;
  statusFilter?: ExecutionStatus;
  mapRunArn?: string;
};

export type ListMapRunsInput = PageInput & { executionArn: string };

export type ListStateMachineAliasesInput = PageInput & { stateMachineArn: string };
export type ListStateMachineVersionsInput = PageInput & { stateMachineArn: string };
export type ListTagsForResourceInput = { resourceArn: string };

export type PublishStateMachineVersionInput = {
  stateMachineArn: string;
  revisionId?: string;
  description?: string;
};

export type SendTaskFailureInput = { taskToken: string; error?: string; cause?: string };
export type SendTaskHeartbeatInput = { taskToken: string };
export type SendTaskSuccessInput = { taskToken: string; output: string };

export type StartExecutionInput = {
  stateMachineArn: string;
  name?: string;
  input?: string;
  traceHeader?: string;
};

export type StartSyncExecutionInput = {
  stateMachineArn: string;
  name?: string;
  input?: string;
  traceHeader?: string;
};

export type StopExecutionInput = { executionArn: string; error?: string; cause?: string };
export type TagResourceInput = { resourceArn: string; tags: Tag[] };
export type UntagResourceInput = { resourceArn: string; tagKeys: string[] };

export type UpdateMapRunInput = {
  mapRunArn: string;
  maxConcurrency?: number;
  toleratedFailurePercentage?: number;
  toleratedFailureCount?: number;
};

export type UpdateStateMachineInput = {
  stateMachineArn: string;
  definition?: string;
  roleArn?: string;
  loggingConfiguration?: LoggingConfiguration;
  tracingConfiguration?: TracingConfiguration;
  publish?: boolean;
  versionDescription?: string;
};

export type UpdateStateMachineAliasInput = {
  stateMachineAliasArn: string;
  description?: string;
  routingConfiguration?: RoutingConfig[];
};

type QueryParams = Record<string, string | number | boolean | undefined>;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin (SSRF guard).
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

/** Appends query parameters to `path`, preserving any fragment. */
export function appendQuery(path: string, params: QueryParams): string {
  const entries: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") {
      continue;
    }
    entries.push([key, String(value)]);
  }
  if (entries.length === 0) {
    return path;
  }
  const query = new URLSearchParams(entries).toString();
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  const separator = head.includes("?") ? "&" : "?";
  return `${head}${separator}${query}${tail}`;
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return {};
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
 * Client for the AWS Step Functions API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class StepFunctionsClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: FetchLike;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: StepFunctionsClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://states.${region}.amazonaws.com`).replace(/\/+$/, "");
    this.defaultHeaders = {
      "Content-Type": "application/x-amz-json-1.0",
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

  private async call<T>(
    operationId: OperationId,
    body: unknown,
    options?: RequestOptions,
    query?: QueryParams
  ): Promise<T> {
    const url = this.buildUrl(appendQuery(targetPath(operationId), query ?? {}));
    const payload = JSON.stringify(body ?? {});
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
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new StepFunctionsApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof StepFunctionsApiError) {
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

  createActivity(body: CreateActivityInput, options?: RequestOptions): Promise<ActivityRef> {
    return this.call<ActivityRef>("CreateActivity", body, options);
  }

  createStateMachine(body: CreateStateMachineInput, options?: RequestOptions): Promise<StateMachineRef> {
    return this.call<StateMachineRef>("CreateStateMachine", body, options);
  }

  createStateMachineAlias(body: CreateStateMachineAliasInput, options?: RequestOptions): Promise<JsonObject> {
    return this.call("CreateStateMachineAlias", body, options);
  }

  deleteActivity(body: DeleteActivityInput, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DeleteActivity", body, options);
  }

  deleteStateMachine(body: DeleteStateMachineInput, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DeleteStateMachine", body, options);
  }

  deleteStateMachineAlias(body: DeleteStateMachineAliasInput, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DeleteStateMachineAlias", body, options);
  }

  deleteStateMachineVersion(body: DeleteStateMachineVersionInput, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DeleteStateMachineVersion", body, options);
  }

  describeActivity(body: DescribeActivityInput, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeActivity", body, options);
  }

  describeExecution(body: DescribeExecutionInput, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeExecution", body, options);
  }

  describeMapRun(body: DescribeMapRunInput, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeMapRun", body, options);
  }

  describeStateMachine(body: DescribeStateMachineInput, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeStateMachine", body, options);
  }

  describeStateMachineAlias(body: DescribeStateMachineAliasInput, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeStateMachineAlias", body, options);
  }

  describeStateMachineForExecution(body: DescribeStateMachineForExecutionInput, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeStateMachineForExecution", body, options);
  }

  getActivityTask(body: GetActivityTaskInput, options?: RequestOptions): Promise<JsonObject> {
    return this.call("GetActivityTask", body, options);
  }

  getExecutionHistory(body: GetExecutionHistoryInput, options?: RequestOptions): Promise<HistoryPage> {
    const query = { maxResults: body.maxResults, nextToken: body.nextToken };
    return this.call<HistoryPage>("GetExecutionHistory", body, options, query);
  }

  listActivities(body: PageInput = {}, options?: RequestOptions): Promise<JsonObject> {
    const query = { maxResults: body.maxResults, nextToken: body.nextToken };
    return this.call("ListActivities", body, options, query);
  }

  listExecutions(body: ListExecutionsInput = {}, options?: RequestOptions): Promise<JsonObject> {
    const query = { maxResults: body.maxResults, nextToken: body.nextToken };
    return this.call("ListExecutions", body, options, query);
  }

  listMapRuns(body: ListMapRunsInput, options?: RequestOptions): Promise<JsonObject> {
    const query = { maxResults: body.maxResults, nextToken: body.nextToken };
    return this.call("ListMapRuns", body, options, query);
  }

  listStateMachineAliases(body: ListStateMachineAliasesInput, options?: RequestOptions): Promise<JsonObject> {
    return this.call("ListStateMachineAliases", body, options);
  }

  listStateMachineVersions(body: ListStateMachineVersionsInput, options?: RequestOptions): Promise<JsonObject> {
    return this.call("ListStateMachineVersions", body, options);
  }

  listStateMachines(body: PageInput = {}, options?: RequestOptions): Promise<JsonObject> {
    const query = { maxResults: body.maxResults, nextToken: body.nextToken };
    return this.call("ListStateMachines", body, options, query);
  }

  listTagsForResource(body: ListTagsForResourceInput, options?: RequestOptions): Promise<JsonObject> {
    return this.call("ListTagsForResource", body, options);
  }

  publishStateMachineVersion(body: PublishStateMachineVersionInput, options?: RequestOptions): Promise<JsonObject> {
    return this.call("PublishStateMachineVersion", body, options);
  }

  sendTaskFailure(body: SendTaskFailureInput, options?: RequestOptions): Promise<JsonObject> {
    return this.call("SendTaskFailure", body, options);
  }

  sendTaskHeartbeat(body: SendTaskHeartbeatInput, options?: RequestOptions): Promise<JsonObject> {
    return this.call("SendTaskHeartbeat", body, options);
  }

  sendTaskSuccess(body: SendTaskSuccessInput, options?: RequestOptions): Promise<JsonObject> {
    return this.call("SendTaskSuccess", body, options);
  }

  startExecution(body: StartExecutionInput, options?: RequestOptions): Promise<ExecutionRef> {
    return this.call<ExecutionRef>("StartExecution", body, options);
  }

  startSyncExecution(body: StartSyncExecutionInput, options?: RequestOptions): Promise<JsonObject> {
    return this.call("StartSyncExecution", body, options);
  }

  stopExecution(body: StopExecutionInput, options?: RequestOptions): Promise<JsonObject> {
    return this.call("StopExecution", body, options);
  }

  tagResource(body: TagResourceInput, options?: RequestOptions): Promise<JsonObject> {
    return this.call("TagResource", body, options);
  }

  untagResource(body: UntagResourceInput, options?: RequestOptions): Promise<JsonObject> {
    return this.call("UntagResource", body, options);
  }

  updateMapRun(body: UpdateMapRunInput, options?: RequestOptions): Promise<JsonObject> {
    return this.call("UpdateMapRun", body, options);
  }

  updateStateMachine(body: UpdateStateMachineInput, options?: RequestOptions): Promise<JsonObject> {
    return this.call("UpdateStateMachine", body, options);
  }

  updateStateMachineAlias(body: UpdateStateMachineAliasInput, options?: RequestOptions): Promise<JsonObject> {
    return this.call("UpdateStateMachineAlias", body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: StepFunctionsClientConfig = {}): StepFunctionsClient {
  return new StepFunctionsClient(config);
}
