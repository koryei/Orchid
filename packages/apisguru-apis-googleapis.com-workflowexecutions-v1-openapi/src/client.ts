/**
 * Zero-dependency TypeScript SDK for the Google Workflow Executions API
 * (`apisguru-apis-googleapis.com-workflowexecutions-v1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/v1/{name}",
    operationId: "workflowexecutions.projects.locations.workflows.executions.stepEntries.get",
  },
  {
    method: "POST",
    path: "/v1/{name}:cancel",
    operationId: "workflowexecutions.projects.locations.workflows.executions.cancel",
  },
  {
    method: "GET",
    path: "/v1/{name}:exportData",
    operationId: "workflowexecutions.projects.locations.workflows.executions.exportData",
  },
  {
    method: "GET",
    path: "/v1/{parent}/callbacks",
    operationId: "workflowexecutions.projects.locations.workflows.executions.callbacks.list",
  },
  {
    method: "GET",
    path: "/v1/{parent}/executions",
    operationId: "workflowexecutions.projects.locations.workflows.executions.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/executions",
    operationId: "workflowexecutions.projects.locations.workflows.executions.create",
  },
  {
    method: "GET",
    path: "/v1/{parent}/stepEntries",
    operationId: "workflowexecutions.projects.locations.workflows.executions.stepEntries.list",
  },
  {
    method: "POST",
    path: "/v1/{workflow}:triggerPubsubExecution",
    operationId: "workflowexecutions.projects.locations.workflows.triggerPubsubExecution",
  },
];

/** Default API root taken from the OpenAPI `servers` entry. */
export const DEFAULT_BASE_URL = "https://workflowexecutions.googleapis.com";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Execution view selector accepted by step-entry and execution reads. */
export type ExecutionView = "EXECUTION_VIEW_UNSPECIFIED" | "BASIC" | "FULL";

/** Current state of an execution. */
export type ExecutionState =
  | "STATE_UNSPECIFIED"
  | "ACTIVE"
  | "SUCCEEDED"
  | "FAILED"
  | "CANCELLED"
  | "UNAVAILABLE"
  | "QUEUED";

/** Call logging level attached to an execution. */
export type CallLogLevel =
  | "CALL_LOG_LEVEL_UNSPECIFIED"
  | "LOG_ALL_CALLS"
  | "LOG_ERRORS_ONLY"
  | "LOG_NONE";

/** Type of a state error reported on an execution. */
export type StateErrorType = "TYPE_UNSPECIFIED" | "KMS_ERROR";

/** State of a step entry. */
export type StepEntryState =
  | "STATE_UNSPECIFIED"
  | "STATE_IN_PROGRESS"
  | "STATE_SUCCEEDED"
  | "STATE_FAILED";

/** Type of the workflow step a step entry belongs to. */
export type StepType =
  | "STEP_TYPE_UNSPECIFIED"
  | "STEP_ASSIGN"
  | "STEP_STD_LIB_CALL"
  | "STEP_CONNECTOR_CALL"
  | "STEP_SUBWORKFLOW_CALL"
  | "STEP_CALL"
  | "STEP_SWITCH"
  | "STEP_CONDITION"
  | "STEP_FOR"
  | "STEP_FOR_ITERATION"
  | "STEP_PARALLEL_FOR"
  | "STEP_PARALLEL_BRANCH"
  | "STEP_PARALLEL_BRANCH_ENTRY"
  | "STEP_TRY_RETRY_EXCEPT"
  | "STEP_TRY"
  | "STEP_RETRY"
  | "STEP_EXCEPT"
  | "STEP_RETURN"
  | "STEP_RAISE"
  | "STEP_GOTO";

/** Progress type of a step entry. */
export type ProgressType =
  | "PROGRESS_TYPE_UNSPECIFIED"
  | "PROGRESS_TYPE_FOR"
  | "PROGRESS_TYPE_SWITCH"
  | "PROGRESS_TYPE_RETRY"
  | "PROGRESS_TYPE_PARALLEL_FOR"
  | "PROGRESS_TYPE_PARALLEL_BRANCH";

/** A source position inside the workflow definition. */
export interface Position {
  column?: string;
  length?: string;
  line?: string;
}

/** One frame of a stack trace. */
export interface StackTraceElement {
  position?: Position;
  routine?: string;
  step?: string;
}

/** Collection of stack frames captured when an error occurred. */
export interface StackTrace {
  elements?: StackTraceElement[];
}

/** Why an execution was abnormally terminated. */
export interface ExecutionError {
  context?: string;
  payload?: string;
  stackTrace?: StackTrace;
}

/** One step of the workflow an execution is running. */
export interface Step {
  routine?: string;
  step?: string;
}

/** Current status of an execution. */
export interface ExecutionStatus {
  currentSteps?: Step[];
}

/** Error related to the current state of an execution resource. */
export interface StateError {
  details?: string;
  type?: StateErrorType;
}

/** A running instance of a workflow. */
export interface Execution {
  name?: string;
  createTime?: string;
  startTime?: string;
  endTime?: string;
  duration?: string;
  state?: ExecutionState;
  argument?: string;
  result?: string;
  error?: ExecutionError;
  status?: ExecutionStatus;
  stateError?: StateError;
  labels?: Record<string, string>;
  workflowRevisionId?: string;
  callLogLevel?: CallLogLevel;
  disableConcurrencyQuotaOverflowBuffering?: boolean;
}

/** An instance of a callback created by an execution. */
export interface Callback {
  name?: string;
  method?: string;
  availablePayloads?: string[];
  waiters?: string;
}

/** Exception thrown by a step entry. */
export interface StepException {
  payload?: string;
}

/** Navigation links between step entries. */
export interface NavigationInfo {
  next?: string;
  previous?: string;
  parent?: string;
  children?: string[];
}

/** Metadata about a step entry. */
export interface StepEntryMetadata {
  progressNumber?: string;
  progressType?: ProgressType;
  threadId?: string;
}

/** Debugging information for one step transition of an execution. */
export interface StepEntry {
  name?: string;
  createTime?: string;
  updateTime?: string;
  routine?: string;
  step?: string;
  stepType?: StepType;
  state?: StepEntryState;
  entryId?: string;
  exception?: StepException;
  navigationInfo?: NavigationInfo;
  stepEntryMetadata?: StepEntryMetadata;
}

/** Response for the ExportData method. */
export interface ExportDataResponse {
  data?: string;
}

/** Response for the callbacks list method. */
export interface ListCallbacksResponse {
  callbacks?: Callback[];
  nextPageToken?: string;
}

/** Response for the executions list method. */
export interface ListExecutionsResponse {
  executions?: Execution[];
  nextPageToken?: string;
}

/** Response for the step entries list method. */
export interface ListStepEntriesResponse {
  stepEntries?: StepEntry[];
  nextPageToken?: string;
  totalSize?: number;
}

/** A message published to a Pub/Sub topic. */
export interface PubsubMessage {
  attributes?: Record<string, string>;
  data?: string;
  messageId?: string;
  orderingKey?: string;
  publishTime?: string;
}

/** Request for the TriggerPubsubExecution method. */
export interface TriggerPubsubExecutionRequest {
  GCPCloudEventsMode: string;
  deliveryAttempt?: number;
  message: PubsubMessage;
  subscription: string;
}

/** Request for the CancelExecution method (carries no fields). */
export type CancelExecutionRequest = Record<string, never>;

/** The common Google API system parameters accepted by every operation. */
export interface GlobalParams {
  /** V1 error format (`$.xgafv`). */
  xgafv?: "1" | "2";
  /** OAuth access token (`access_token`). */
  accessToken?: string;
  /** Data format for response (`alt`). */
  alt?: "json" | "media" | "proto";
  /** JSONP callback name (`callback`). */
  callback?: string;
  /** Selector specifying which fields to include in a partial response (`fields`). */
  fields?: string;
  /** API key (`key`). */
  key?: string;
  /** OAuth 2.0 token for the current user (`oauth_token`). */
  oauthToken?: string;
  /** Returns response with indentations and line breaks (`prettyPrint`). */
  prettyPrint?: boolean;
  /** Quota identity for server-side applications (`quotaUser`). */
  quotaUser?: string;
  /** Upload protocol for media (`upload_protocol`). */
  uploadProtocol?: string;
  /** Legacy upload protocol for media (`uploadType`). */
  uploadType?: string;
}

/** Parameters accepted by `GET /v1/{name}`. */
export interface GetStepEntryParams extends GlobalParams {
  view?: ExecutionView;
}

/** Parameters accepted by `GET /v1/{parent}/callbacks`. */
export interface ListCallbacksParams extends GlobalParams {
  pageSize?: number;
  pageToken?: string;
}

/** Parameters accepted by `GET /v1/{parent}/executions`. */
export interface ListExecutionsParams extends GlobalParams {
  filter?: string;
  orderBy?: string;
  pageSize?: number;
  pageToken?: string;
  view?: ExecutionView;
}

/** Parameters accepted by `GET /v1/{parent}/stepEntries`. */
export interface ListStepEntriesParams extends GlobalParams {
  filter?: string;
  orderBy?: string;
  pageSize?: number;
  pageToken?: string;
  skip?: number;
}

/** Constructor options for {@link WorkflowExecutionsClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

/** Mapping of camelCase SDK parameter names to Google query parameter names. */
const GLOBAL_PARAM_NAMES: ReadonlyArray<readonly [keyof GlobalParams, string]> = [
  ["xgafv", "$.xgafv"],
  ["accessToken", "access_token"],
  ["alt", "alt"],
  ["callback", "callback"],
  ["fields", "fields"],
  ["key", "key"],
  ["oauthToken", "oauth_token"],
  ["prettyPrint", "prettyPrint"],
  ["quotaUser", "quotaUser"],
  ["uploadProtocol", "upload_protocol"],
  ["uploadType", "uploadType"],
];

const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function decodeSegment(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

/**
 * Validate and encode a Google resource name used as a path parameter.
 *
 * Resource names are slash separated (`projects/p/locations/l/...`), so each
 * segment is validated against traversal, encoded separately, and re-joined
 * with a literal `/`.
 */
function sanitizeResourceName(value: string): string {
  if (value.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Control characters are not allowed in path parameters");
  }
  if (value.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  const encoded: string[] = [];
  for (const segment of value.split("/")) {
    if (segment.length === 0) {
      throw new Error(`Unsafe path parameter: ${value}`);
    }
    const decoded = decodeSegment(segment);
    if (decoded === "." || decoded === ".." || decoded.includes("/") || decoded.includes("\\")) {
      throw new Error(`Unsafe path parameter: ${value}`);
    }
    encoded.push(encodeURIComponent(segment));
  }
  return encoded.join("/");
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the Google Workflow Executions API.
 *
 * @example
 * const client = new WorkflowExecutionsClient();
 * const page = await client.listExecutions("projects/p/locations/l/workflows/w");
 */
export class WorkflowExecutionsClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    const injected = options.fetch;
    this.fetchFn = injected ?? ((input, init) => globalThis.fetch(input, init));
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, string> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    if (base.username.length > 0 || base.password.length > 0) {
      throw new Error("Credentials in the base URL are not allowed");
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizeResourceName(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      url.searchParams.set(key, String(value));
    }
    return url;
  }

  /** `GET /v1/{name}` - gets a step entry. */
  async getStepEntry(
    name: string,
    params: GetStepEntryParams = {},
    options: RequestOptions = {}
  ): Promise<StepEntry> {
    return this.request<StepEntry>(
      "GET",
      "/v1/{name}",
      { name },
      this.buildQuery(params, { view: params.view }),
      undefined,
      options
    );
  }

  /** `POST /v1/{name}:cancel` - cancels an execution of the given name. */
  async cancelExecution(
    name: string,
    body: CancelExecutionRequest = {},
    params: GlobalParams = {},
    options: RequestOptions = {}
  ): Promise<Execution> {
    return this.request<Execution>(
      "POST",
      "/v1/{name}:cancel",
      { name },
      this.buildQuery(params),
      body,
      options
    );
  }

  /** `GET /v1/{name}:exportData` - returns all metadata stored about an execution. */
  async exportExecutionData(
    name: string,
    params: GlobalParams = {},
    options: RequestOptions = {}
  ): Promise<ExportDataResponse> {
    return this.request<ExportDataResponse>(
      "GET",
      "/v1/{name}:exportData",
      { name },
      this.buildQuery(params),
      undefined,
      options
    );
  }

  /** `GET /v1/{parent}/callbacks` - lists active callbacks of an execution. */
  async listCallbacks(
    parent: string,
    params: ListCallbacksParams = {},
    options: RequestOptions = {}
  ): Promise<ListCallbacksResponse> {
    return this.request<ListCallbacksResponse>(
      "GET",
      "/v1/{parent}/callbacks",
      { parent },
      this.buildQuery(params, { pageSize: params.pageSize, pageToken: params.pageToken }),
      undefined,
      options
    );
  }

  /** `GET /v1/{parent}/executions` - lists executions of a workflow. */
  async listExecutions(
    parent: string,
    params: ListExecutionsParams = {},
    options: RequestOptions = {}
  ): Promise<ListExecutionsResponse> {
    return this.request<ListExecutionsResponse>(
      "GET",
      "/v1/{parent}/executions",
      { parent },
      this.buildQuery(params, {
        filter: params.filter,
        orderBy: params.orderBy,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
        view: params.view,
      }),
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}/executions` - creates an execution from the latest workflow revision. */
  async createExecution(
    parent: string,
    body: Execution = {},
    params: GlobalParams = {},
    options: RequestOptions = {}
  ): Promise<Execution> {
    return this.request<Execution>(
      "POST",
      "/v1/{parent}/executions",
      { parent },
      this.buildQuery(params),
      body,
      options
    );
  }

  /** `GET /v1/{parent}/stepEntries` - lists step entries of an execution. */
  async listStepEntries(
    parent: string,
    params: ListStepEntriesParams = {},
    options: RequestOptions = {}
  ): Promise<ListStepEntriesResponse> {
    return this.request<ListStepEntriesResponse>(
      "GET",
      "/v1/{parent}/stepEntries",
      { parent },
      this.buildQuery(params, {
        filter: params.filter,
        orderBy: params.orderBy,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
        skip: params.skip,
      }),
      undefined,
      options
    );
  }

  /** `POST /v1/{workflow}:triggerPubsubExecution` - triggers an execution from a Pub/Sub push. */
  async triggerPubsubExecution(
    workflow: string,
    body: TriggerPubsubExecutionRequest,
    params: GlobalParams = {},
    options: RequestOptions = {}
  ): Promise<Execution> {
    return this.request<Execution>(
      "POST",
      "/v1/{workflow}:triggerPubsubExecution",
      { workflow },
      this.buildQuery(params),
      body,
      options
    );
  }

  /** Merge global system parameters with operation-specific query parameters. */
  private buildQuery(
    params: GlobalParams,
    extra: Record<string, QueryValue> = {}
  ): Record<string, QueryValue> {
    const query: Record<string, QueryValue> = {};
    for (const [sdkName, wireName] of GLOBAL_PARAM_NAMES) {
      query[wireName] = params[sdkName] as QueryValue;
    }
    for (const [wireName, value] of Object.entries(extra)) {
      query[wireName] = value;
    }
    return query;
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        const payload = body === undefined ? undefined : JSON.stringify(body);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
          body: payload,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new WorkflowExecutionsClient(options)`. */
export function createClient(options: ClientOptions = {}): WorkflowExecutionsClient {
  return new WorkflowExecutionsClient(options);
}
