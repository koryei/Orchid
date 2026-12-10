/**
 * Zero-dependency TypeScript SDK for the AWS Data Pipeline API (2012-10-29).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a thin typed wrapper over one shared
 * transport that resolves the OpenAPI path template, query parameters and
 * JSON body described by
 * `specs/valid/apisguru-apis-amazonaws.com-datapipeline-2012-10-29-openapi.json`.
 */
import { appendQuery, fillPath, resolveSameOrigin, splitTemplate, type QueryParams } from "./url";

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

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link DataPipelineClient}. */
export interface DataPipelineClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class DataPipelineApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "DataPipelineApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://datapipeline.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const TARGET_HEADER = "X-Amz-Target";

/** Identifier assigned by AWS Data Pipeline, e.g. `df-06372391ZG65EXAMPLE`. */
export type Id = string;
/** Identifier of a task, as returned by PollForTask. */
export type TaskId = string;
/** ISO-8601 timestamp. */
export type Timestamp = string;
/** Status reported for a task. */
export type TaskStatus = "FINISHED" | "FAILED" | "FALSE";
/** Comparison operator used by a query selector. */
export type OperatorType = "EQ" | "REF_EQ" | "LE" | "GE" | "BETWEEN";

/** Key/value tag attached to a pipeline. */
export interface Tag {
  key: string;
  value: string;
}

/** Key-value pair describing a property of a pipeline object. */
export interface Field {
  key: string;
  stringValue?: string;
  refValue?: string;
}

/** Logical, physical or attempt pipeline object. */
export interface PipelineObject {
  id: Id;
  name: Id;
  fields: Field[];
}

/** Parameter object used by a pipeline definition. */
export interface ParameterObject {
  id: string;
  attributes: Array<{ key: string; stringValue: string }>;
}

/** Parameter value supplied to a pipeline definition. */
export interface ParameterValue {
  id: string;
  stringValue: string;
}

/** Metadata about one pipeline. */
export interface PipelineDescription {
  pipelineId: Id;
  name: Id;
  fields: Field[];
  description?: string;
  tags?: Tag[];
}

/** Name and identifier of a pipeline. */
export interface PipelineIdName {
  id?: Id;
  name?: Id;
}

/** Task assigned to a task runner. */
export interface TaskObject {
  taskId?: TaskId;
  pipelineId?: Id;
  attemptId?: Id;
  objects?: Record<string, PipelineObject>;
}

/** EC2 instance identity presented when polling for a task. */
export interface InstanceIdentity {
  document?: string;
  signature?: string;
}

/** Comparison applied to one field by a query selector. */
export interface Operator {
  type?: OperatorType;
  values?: string[];
}

/** One selector of a {@link Query}. */
export interface Selector {
  fieldName?: string;
  operator?: Operator;
}

/** Query run against pipeline objects. */
export interface Query {
  selectors?: Selector[];
}

/** One validation message returned for a pipeline definition. */
export interface ValidationError {
  id?: Id;
  errors?: string[];
}

/** One validation warning returned for a pipeline definition. */
export interface ValidationWarning {
  id?: Id;
  warnings?: string[];
}

/** Output of CreatePipeline. */
export interface CreatePipelineOutput {
  pipelineId: Id;
}

/** Output of DescribePipelines. */
export interface DescribePipelinesOutput {
  pipelineDescriptionList: PipelineDescription[];
}

/** Output of DescribeObjects. */
export interface DescribeObjectsOutput {
  pipelineObjects: PipelineObject[];
  marker?: string;
  hasMoreResults?: boolean;
}

/** Output of GetPipelineDefinition. */
export interface GetPipelineDefinitionOutput {
  pipelineObjects?: PipelineObject[];
  parameterObjects?: ParameterObject[];
  parameterValues?: ParameterValue[];
}

/** Output of ListPipelines. */
export interface ListPipelinesOutput {
  pipelineIdList: PipelineIdName[];
  marker?: string;
  hasMoreResults?: boolean;
}

/** Output of PollForTask. */
export interface PollForTaskOutput {
  taskObject?: TaskObject;
}

/** Output of QueryObjects. */
export interface QueryObjectsOutput {
  ids?: Id[];
  marker?: string;
  hasMoreResults?: boolean;
}

/** Output of EvaluateExpression. */
export interface EvaluateExpressionOutput {
  evaluatedExpression: string;
}

/** Output of ReportTaskProgress. */
export interface ReportTaskProgressOutput {
  canceled: boolean;
}

/** Output of ReportTaskRunnerHeartbeat. */
export interface ReportTaskRunnerHeartbeatOutput {
  terminate: boolean;
}

/** Output of PutPipelineDefinition and ValidatePipelineDefinition. */
export interface ValidationResultOutput {
  errored: boolean;
  validationErrors?: ValidationError[];
  validationWarnings?: ValidationWarning[];
}

interface CallOptions {
  pathParams?: Record<string, string | number | boolean | undefined>;
  query?: QueryParams;
  body?: JsonObject;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "POST",
    path: "/#X-Amz-Target=DataPipeline.ActivatePipeline",
    operationId: "ActivatePipeline",
  },
  { method: "POST", path: "/#X-Amz-Target=DataPipeline.AddTags", operationId: "AddTags" },
  {
    method: "POST",
    path: "/#X-Amz-Target=DataPipeline.CreatePipeline",
    operationId: "CreatePipeline",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=DataPipeline.DeactivatePipeline",
    operationId: "DeactivatePipeline",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=DataPipeline.DeletePipeline",
    operationId: "DeletePipeline",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=DataPipeline.DescribeObjects",
    operationId: "DescribeObjects",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=DataPipeline.DescribePipelines",
    operationId: "DescribePipelines",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=DataPipeline.EvaluateExpression",
    operationId: "EvaluateExpression",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=DataPipeline.GetPipelineDefinition",
    operationId: "GetPipelineDefinition",
  },
  { method: "POST", path: "/#X-Amz-Target=DataPipeline.ListPipelines", operationId: "ListPipelines" },
  { method: "POST", path: "/#X-Amz-Target=DataPipeline.PollForTask", operationId: "PollForTask" },
  {
    method: "POST",
    path: "/#X-Amz-Target=DataPipeline.PutPipelineDefinition",
    operationId: "PutPipelineDefinition",
  },
  { method: "POST", path: "/#X-Amz-Target=DataPipeline.QueryObjects", operationId: "QueryObjects" },
  { method: "POST", path: "/#X-Amz-Target=DataPipeline.RemoveTags", operationId: "RemoveTags" },
  {
    method: "POST",
    path: "/#X-Amz-Target=DataPipeline.ReportTaskProgress",
    operationId: "ReportTaskProgress",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=DataPipeline.ReportTaskRunnerHeartbeat",
    operationId: "ReportTaskRunnerHeartbeat",
  },
  { method: "POST", path: "/#X-Amz-Target=DataPipeline.SetStatus", operationId: "SetStatus" },
  {
    method: "POST",
    path: "/#X-Amz-Target=DataPipeline.SetTaskStatus",
    operationId: "SetTaskStatus",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=DataPipeline.ValidatePipelineDefinition",
    operationId: "ValidatePipelineDefinition",
  },
];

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
 * Client for the AWS Data Pipeline API.
 *
 * Transport concerns (origin locking, timeouts, abort signals, retry with
 * backoff) live in one place so each endpoint method stays a thin, typed
 * wrapper.
 */
export class DataPipelineClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: DataPipelineClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://datapipeline.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a concrete request path against the configured base URL. */
  buildUrl(path: string, query?: QueryParams): string {
    return resolveSameOrigin(this.baseUrl, appendQuery(path, query ?? {}));
  }

  /**
   * Executes one operation.
   *
   * Fragment entries in the path template (for example
   * `X-Amz-Target=DataPipeline.ListPipelines`) name query parameters and may
   * carry a default value after `=`. The JSON protocol target is also sent as
   * a request header.
   */
  private async request<T>(
    method: string,
    operationId: string,
    template: string,
    options: CallOptions = {}
  ): Promise<T> {
    const parts = splitTemplate(template);
    const query: QueryParams = { ...options.query };
    for (const entry of parts.fragmentKeys) {
      const eq = entry.indexOf("=");
      const key = eq < 0 ? entry : entry.slice(0, eq);
      const fallback = eq < 0 ? undefined : entry.slice(eq + 1);
      if (query[key] === undefined && fallback !== undefined) {
        query[key] = fallback;
      }
      const value = query[key];
      if (value === undefined || value === null) {
        throw new Error(`Missing required query parameter: ${key}`);
      }
    }
    const url = this.buildUrl(fillPath(parts.path, options.pathParams ?? {}), query);
    const target = query[TARGET_HEADER];
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    const external = options.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (typeof target === "string") {
          headers.set(TARGET_HEADER, target);
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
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
        throw new DataPipelineApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof DataPipelineApiError) {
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

  /** Validates the pipeline and starts processing its tasks. */
  activatePipeline(
    input: { pipelineId: Id; parameterValues?: ParameterValue[]; startTimestamp?: Timestamp },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "ActivatePipeline",
      "/#X-Amz-Target=DataPipeline.ActivatePipeline",
      { body: input, ...options }
    );
  }

  /** Adds or modifies tags for the specified pipeline. */
  addTags(input: { pipelineId: Id; tags: Tag[] }, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "AddTags", "/#X-Amz-Target=DataPipeline.AddTags", {
      body: input,
      ...options,
    });
  }

  /** Creates a new, empty pipeline. */
  createPipeline(
    input: { name: Id; uniqueId: Id; description?: string; tags?: Tag[] },
    options?: RequestOptions
  ): Promise<CreatePipelineOutput> {
    return this.request<CreatePipelineOutput>(
      "POST",
      "CreatePipeline",
      "/#X-Amz-Target=DataPipeline.CreatePipeline",
      { body: input, ...options }
    );
  }

  /** Deactivates the specified running pipeline. */
  deactivatePipeline(
    input: { pipelineId: Id; cancelActive?: boolean },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "DeactivatePipeline",
      "/#X-Amz-Target=DataPipeline.DeactivatePipeline",
      { body: input, ...options }
    );
  }

  /** Deletes a pipeline, its definition and its run history. */
  deletePipeline(input: { pipelineId: Id }, options?: RequestOptions): Promise<void> {
    return this.request<void>(
      "POST",
      "DeletePipeline",
      "/#X-Amz-Target=DataPipeline.DeletePipeline",
      { body: input, ...options }
    );
  }

  /** Gets the object definitions for a set of objects in a pipeline. */
  describeObjects(
    input: { pipelineId: Id; objectIds: Id[]; evaluateExpressions?: boolean; marker?: string },
    options?: RequestOptions
  ): Promise<DescribeObjectsOutput> {
    const { marker, ...body } = input;
    return this.request("POST", "DescribeObjects", "/#X-Amz-Target=DataPipeline.DescribeObjects", {
      query: { marker },
      body,
      ...options,
    });
  }

  /** Retrieves metadata about one or more pipelines. */
  describePipelines(
    input: { pipelineIds: Id[] },
    options?: RequestOptions
  ): Promise<DescribePipelinesOutput> {
    return this.request(
      "POST",
      "DescribePipelines",
      "/#X-Amz-Target=DataPipeline.DescribePipelines",
      { body: input, ...options }
    );
  }

  /** Evaluates an expression in the context of the specified object. */
  evaluateExpression(
    input: { pipelineId: Id; objectId: Id; expression: string },
    options?: RequestOptions
  ): Promise<EvaluateExpressionOutput> {
    return this.request(
      "POST",
      "EvaluateExpression",
      "/#X-Amz-Target=DataPipeline.EvaluateExpression",
      { body: input, ...options }
    );
  }

  /** Gets the definition of the specified pipeline. */
  getPipelineDefinition(
    input: { pipelineId: Id; version?: string },
    options?: RequestOptions
  ): Promise<GetPipelineDefinitionOutput> {
    return this.request(
      "POST",
      "GetPipelineDefinition",
      "/#X-Amz-Target=DataPipeline.GetPipelineDefinition",
      { body: input, ...options }
    );
  }

  /** Lists the identifiers of all active pipelines you can access. */
  listPipelines(
    input: { marker?: string } = {},
    options?: RequestOptions
  ): Promise<ListPipelinesOutput> {
    const { marker, ...body } = input;
    return this.request("POST", "ListPipelines", "/#X-Amz-Target=DataPipeline.ListPipelines", {
      query: { marker },
      body,
      ...options,
    });
  }

  /** Receives a task to perform, long-polling up to 90 seconds when idle. */
  pollForTask(
    input: { workerGroup: string; hostname?: Id; instanceIdentity?: InstanceIdentity },
    options?: RequestOptions
  ): Promise<PollForTaskOutput> {
    return this.request("POST", "PollForTask", "/#X-Amz-Target=DataPipeline.PollForTask", {
      body: input,
      ...options,
    });
  }

  /** Adds tasks, schedules and preconditions to the specified pipeline. */
  putPipelineDefinition(
    input: {
      pipelineId: Id;
      pipelineObjects: PipelineObject[];
      parameterObjects?: ParameterObject[];
      parameterValues?: ParameterValue[];
    },
    options?: RequestOptions
  ): Promise<ValidationResultOutput> {
    return this.request(
      "POST",
      "PutPipelineDefinition",
      "/#X-Amz-Target=DataPipeline.PutPipelineDefinition",
      { body: input, ...options }
    );
  }

  /** Queries a pipeline for the names of objects matching selectors. */
  queryObjects(
    input: { pipelineId: Id; sphere: string; query?: Query; marker?: string; limit?: number },
    options?: RequestOptions
  ): Promise<QueryObjectsOutput> {
    const { marker, limit, ...body } = input;
    return this.request("POST", "QueryObjects", "/#X-Amz-Target=DataPipeline.QueryObjects", {
      query: { marker, limit },
      body,
      ...options,
    });
  }

  /** Removes existing tags from the specified pipeline. */
  removeTags(
    input: { pipelineId: Id; tagKeys: string[] },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "RemoveTags", "/#X-Amz-Target=DataPipeline.RemoveTags", {
      body: input,
      ...options,
    });
  }

  /** Acknowledges that a task was received and reports progress on it. */
  reportTaskProgress(
    input: { taskId: TaskId; fields?: Field[] },
    options?: RequestOptions
  ): Promise<ReportTaskProgressOutput> {
    return this.request(
      "POST",
      "ReportTaskProgress",
      "/#X-Amz-Target=DataPipeline.ReportTaskProgress",
      { body: input, ...options }
    );
  }

  /** Reports that a task runner is still operational. */
  reportTaskRunnerHeartbeat(
    input: { taskrunnerId: Id; workerGroup?: string; hostname?: Id },
    options?: RequestOptions
  ): Promise<ReportTaskRunnerHeartbeatOutput> {
    return this.request(
      "POST",
      "ReportTaskRunnerHeartbeat",
      "/#X-Amz-Target=DataPipeline.ReportTaskRunnerHeartbeat",
      { body: input, ...options }
    );
  }

  /** Updates the status of the specified pipeline objects. */
  setStatus(
    input: { pipelineId: Id; objectIds: Id[]; status: string },
    options?: RequestOptions
  ): Promise<void> {
    return this.request<void>("POST", "SetStatus", "/#X-Amz-Target=DataPipeline.SetStatus", {
      body: input,
      ...options,
    });
  }

  /** Notifies AWS Data Pipeline that a task is completed with its final status. */
  setTaskStatus(
    input: {
      taskId: TaskId;
      taskStatus: TaskStatus;
      errorId?: string;
      errorMessage?: string;
      errorStackTrace?: string;
    },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "SetTaskStatus",
      "/#X-Amz-Target=DataPipeline.SetTaskStatus",
      { body: input, ...options }
    );
  }

  /** Validates the specified pipeline definition. */
  validatePipelineDefinition(
    input: {
      pipelineId: Id;
      pipelineObjects: PipelineObject[];
      parameterObjects?: ParameterObject[];
      parameterValues?: ParameterValue[];
    },
    options?: RequestOptions
  ): Promise<ValidationResultOutput> {
    return this.request(
      "POST",
      "ValidatePipelineDefinition",
      "/#X-Amz-Target=DataPipeline.ValidatePipelineDefinition",
      { body: input, ...options }
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: DataPipelineClientConfig = {}): DataPipelineClient {
  return new DataPipelineClient(config);
}
