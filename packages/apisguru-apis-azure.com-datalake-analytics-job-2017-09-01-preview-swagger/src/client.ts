/**
 * Zero-dependency TypeScript SDK for the Azure Data Lake Analytics Job
 * Management Client (`2017-09-01-preview`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const JOB_PATH = "/jobs/{jobIdentity}";
const PIPELINE_PATH = "/pipelines/{pipelineIdentity}";
const RECURRENCE_PATH = "/recurrences/{recurrenceIdentity}";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/buildJob", operationId: "Job_Build" },
  { method: "GET", path: "/jobs", operationId: "Job_List" },
  { method: "GET", path: JOB_PATH, operationId: "Job_Get" },
  { method: "PATCH", path: JOB_PATH, operationId: "Job_Update" },
  { method: "PUT", path: JOB_PATH, operationId: "Job_Create" },
  { method: "POST", path: `${JOB_PATH}/CancelJob`, operationId: "Job_Cancel" },
  { method: "GET", path: `${JOB_PATH}/GetDebugDataPath`, operationId: "Job_GetDebugDataPath" },
  { method: "GET", path: `${JOB_PATH}/GetStatistics`, operationId: "Job_GetStatistics" },
  { method: "POST", path: `${JOB_PATH}/YieldJob`, operationId: "Job_Yield" },
  { method: "GET", path: "/pipelines", operationId: "Pipeline_List" },
  { method: "GET", path: PIPELINE_PATH, operationId: "Pipeline_Get" },
  { method: "GET", path: "/recurrences", operationId: "Recurrence_List" },
  { method: "GET", path: RECURRENCE_PATH, operationId: "Recurrence_Get" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The job type of the current job. */
export type JobType = "USql" | "Hive" | "Scope";

/** The job state. */
export type JobState =
  | "Accepted"
  | "Compiling"
  | "Ended"
  | "New"
  | "Queued"
  | "Running"
  | "Scheduling"
  | "Starting"
  | "Paused"
  | "WaitingForCapacity"
  | "Yielded"
  | "Finalizing";

/** The result of job execution. */
export type JobResult = "None" | "Succeeded" | "Cancelled" | "Failed";

/** The severity level of a diagnostic. */
export type SeverityType = "Warning" | "Error" | "Info" | "SevereWarning" | "Deprecated" | "UserWarning";

/** The specific compilation mode for a U-SQL job. */
export type CompileMode = "Semantic" | "Full" | "SingleBox";

/** The Data Lake Analytics job error details. */
export interface JobInnerError {
  component?: string;
  description?: string;
  details?: string;
  diagnosticCode?: number;
  errorId?: string;
  helpLink?: string;
  innerError?: JobInnerError;
  internalDiagnostics?: string;
  message?: string;
  resolution?: string;
  severity?: SeverityType;
  source?: string;
}

/** The Data Lake Analytics job error details. */
export interface JobErrorDetails {
  description?: string;
  details?: string;
  endOffset?: number;
  errorId?: string;
  filePath?: string;
  helpLink?: string;
  innerError?: JobInnerError;
  internalDiagnostics?: string;
  lineNumber?: number;
  message?: string;
  resolution?: string;
  severity?: SeverityType;
  source?: string;
  startOffset?: number;
}

/** Job relationship information properties. */
export interface JobRelationshipProperties {
  pipelineId?: string;
  pipelineName?: string;
  pipelineUri?: string;
  recurrenceId?: string;
  recurrenceName?: string;
  runId?: string;
}

/** The common Data Lake Analytics job information properties. */
export interface JobInformationBasic {
  degreeOfParallelism?: number;
  degreeOfParallelismPercent?: number;
  endTime?: string;
  hierarchyQueueNode?: string;
  jobId?: string;
  logFilePatterns?: readonly string[];
  logFolder?: string;
  name?: string;
  priority?: number;
  related?: JobRelationshipProperties;
  result?: JobResult;
  startTime?: string;
  state?: JobState;
  submitTime?: string;
  submitter?: string;
  tags?: Record<string, string>;
  type?: JobType;
}

/** The common Data Lake Analytics job properties. */
export interface JobProperties {
  runtimeVersion?: string;
  script?: string;
  type?: string;
  notifier?: string;
  resources?: readonly JobResource[];
  rootProcessNodeId?: string;
  totalCompilationTime?: string;
  totalPausedTime?: string;
  totalQueuedTime?: string;
  totalRunningTime?: string;
  userAlgebraPath?: string;
  yarnApplicationId?: string;
  yarnApplicationTimeStamp?: number;
  algebraFilePath?: string;
  compileMode?: CompileMode;
  debugData?: JobDataPath;
  diagnostics?: readonly Diagnostics[];
  statistics?: JobStatistics;
}

/** Error diagnostic information for failed jobs. */
export interface Diagnostics {
  columnNumber?: number;
  end?: number;
  lineNumber?: number;
  message?: string;
  severity?: SeverityType;
  start?: number;
}

/** The Data Lake Analytics job resources. */
export interface JobResource {
  name?: string;
  resourcePath?: string;
  type?: string;
}

/** The Data Lake Analytics job state audit records. */
export interface JobStateAuditRecord {
  details?: string;
  newState?: string;
  requestedByUser?: string;
  timeStamp?: string;
}

/** The extended Data Lake Analytics job information. */
export interface JobInformation extends JobInformationBasic {
  errorMessage?: readonly JobErrorDetails[];
  properties?: JobProperties;
  stateAuditRecords?: readonly JobStateAuditRecord[];
}

/** List of JobInfo items. */
export interface JobInfoListResult {
  nextLink?: string;
  value?: readonly JobInformationBasic[];
}

/** A Data Lake Analytics job data path item. */
export interface JobDataPath {
  command?: string;
  jobId?: string;
  paths?: readonly string[];
}

/** The statistics information for resource usage. */
export interface ResourceUsageStatistics {
  average?: number;
  maximum?: number;
  minimum?: number;
}

/** The detailed information for a vertex. */
export interface JobStatisticsVertex {
  dataRead?: number;
  executionTime?: string;
  name?: string;
  peakMemUsage?: number;
  vertexId?: string;
}

/** The Data Lake Analytics job statistics vertex stage information. */
export interface JobStatisticsVertexStage {
  allocatedContainerCpuCoreCount?: ResourceUsageStatistics;
  allocatedContainerMemSize?: ResourceUsageStatistics;
  dataRead?: number;
  dataReadCrossPod?: number;
  dataReadIntraPod?: number;
  dataToRead?: number;
  dataWritten?: number;
  duplicateDiscardCount?: number;
  estimatedVertexCpuCoreCount?: number;
  estimatedVertexMemSize?: number;
  estimatedVertexPeakCpuCoreCount?: number;
  failedCount?: number;
  maxDataReadVertex?: JobStatisticsVertex;
  maxExecutionTimeVertex?: JobStatisticsVertex;
  maxPeakMemUsageVertex?: JobStatisticsVertex;
  maxVertexDataRead?: number;
  minVertexDataRead?: number;
  readFailureCount?: number;
  revocationCount?: number;
  runningCount?: number;
  scheduledCount?: number;
  stageName?: string;
  succeededCount?: number;
  tempDataWritten?: number;
  totalCount?: number;
  totalExecutionTime?: string;
  totalFailedTime?: string;
  totalPeakMemUsage?: number;
  totalProgress?: number;
  totalSucceededTime?: string;
  usedVertexCpuCoreCount?: ResourceUsageStatistics;
  usedVertexPeakMemSize?: ResourceUsageStatistics;
}

/** The Data Lake Analytics job execution statistics. */
export interface JobStatistics {
  finalizingTimeUtc?: string;
  lastUpdateTimeUtc?: string;
  stages?: readonly JobStatisticsVertexStage[];
}

/** Run info for a specific job pipeline. */
export interface JobPipelineRunInformation {
  lastSubmitTime?: string;
  runId?: string;
}

/** Job Pipeline Information. */
export interface JobPipelineInformation {
  auHoursCanceled?: number;
  auHoursFailed?: number;
  auHoursSucceeded?: number;
  lastSubmitTime?: string;
  numJobsCanceled?: number;
  numJobsFailed?: number;
  numJobsSucceeded?: number;
  pipelineId?: string;
  pipelineName?: string;
  pipelineUri?: string;
  recurrences?: readonly string[];
  runs?: readonly JobPipelineRunInformation[];
}

/** List of job pipeline information items. */
export interface JobPipelineInformationListResult {
  nextLink?: string;
  value?: readonly JobPipelineInformation[];
}

/** Recurrence job information for a specific recurrence. */
export interface JobRecurrenceInformation {
  auHoursCanceled?: number;
  auHoursFailed?: number;
  auHoursSucceeded?: number;
  lastSubmitTime?: string;
  numJobsCanceled?: number;
  numJobsFailed?: number;
  numJobsSucceeded?: number;
  recurrenceId?: string;
  recurrenceName?: string;
}

/** List of job recurrence information items. */
export interface JobRecurrenceInformationListResult {
  nextLink?: string;
  value?: readonly JobRecurrenceInformation[];
}

/** The common Data Lake Analytics job properties for job submission. */
export interface CreateJobProperties {
  runtimeVersion?: string;
  script: string;
  type: string;
}

/** Base class for build and submit job parameters. */
export interface BaseJobParameters {
  properties: CreateJobProperties;
  type: JobType;
}

/** The parameters used to build a new job. */
export interface BuildJobParameters extends BaseJobParameters {
  name?: string;
}

/** The parameters used to submit a new job. */
export interface CreateJobParameters extends BaseJobParameters {
  degreeOfParallelism?: number;
  degreeOfParallelismPercent?: number;
  logFilePatterns?: readonly string[];
  name: string;
  priority?: number;
  related?: JobRelationshipProperties;
}

/** The parameters that can be used to update existing job information. */
export interface UpdateJobParameters {
  degreeOfParallelism?: number;
  degreeOfParallelismPercent?: number;
  priority?: number;
  tags?: Record<string, string>;
}

/** Query parameters of `Job_List`. */
export interface JobListParams {
  filter?: string;
  top?: number;
  skip?: number;
  select?: string;
  orderby?: string;
  count?: boolean;
  apiVersion?: string;
}

/** Path parameters identifying a single job. */
export interface JobIdentityParams {
  jobIdentity: string;
  apiVersion?: string;
}

/** Query parameters of `Pipeline_List`. */
export interface PipelineListParams {
  startDateTime?: string;
  endDateTime?: string;
  apiVersion?: string;
}

/** Path parameters identifying a single pipeline. */
export interface PipelineParams extends PipelineListParams {
  pipelineIdentity: string;
}

/** Query parameters of `Recurrence_List`. */
export interface RecurrenceListParams {
  startDateTime?: string;
  endDateTime?: string;
  apiVersion?: string;
}

/** Path parameters identifying a single recurrence. */
export interface RecurrenceParams extends RecurrenceListParams {
  recurrenceIdentity: string;
}

/** Constructor options for {@link DataLakeAnalyticsJobClient}. */
export interface ClientOptions {
  /** API root; overrides `accountName`/`dnsSuffix` when provided. */
  baseUrl?: string;
  /** Data Lake Analytics account name used to derive the API root. */
  accountName?: string;
  /** DNS suffix used to derive the API root (default `azuredatalakeanalytics.net`). */
  dnsSuffix?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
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

/** Error payload returned by the Data Lake Analytics job service. */
export interface ErrorResponse {
  error?: { code?: string; message?: string };
  code?: string;
  message?: string;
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

const DEFAULT_BASE_URL = "https://azuredatalakeanalytics.net";
const DEFAULT_DNS_SUFFIX = "azuredatalakeanalytics.net";
const DEFAULT_API_VERSION = "2017-09-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function resolveBaseUrl(options: ClientOptions): string {
  if (options.baseUrl !== undefined) {
    return options.baseUrl;
  }
  if (options.accountName !== undefined) {
    return `https://${options.accountName}.${options.dnsSuffix ?? DEFAULT_DNS_SUFFIX}`;
  }
  return DEFAULT_BASE_URL;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return encodeURIComponent(value);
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
 * Typed client for the Azure Data Lake Analytics Job Management service.
 *
 * @example
 * const client = new DataLakeAnalyticsJobClient({ accountName: "contosoadla", accessToken: token });
 * const jobs = await client.jobList({ top: 10 });
 */
export class DataLakeAnalyticsJobClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = resolveBaseUrl(options);
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `POST /buildJob` — builds (compiles) a job for correctness and validation. */
  async jobBuild(
    body: BuildJobParameters,
    params: { apiVersion?: string } = {},
    options: RequestOptions = {}
  ): Promise<JobInformation> {
    return this.request<JobInformation>(
      "POST",
      "/buildJob",
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `GET /jobs` — lists the jobs associated with the account. */
  async jobList(params: JobListParams = {}, options: RequestOptions = {}): Promise<JobInfoListResult> {
    return this.request<JobInfoListResult>(
      "GET",
      "/jobs",
      {
        "$filter": params.filter,
        "$top": params.top,
        "$skip": params.skip,
        "$select": params.select,
        "$orderby": params.orderby,
        "$count": params.count,
        "api-version": params.apiVersion ?? this.apiVersion,
      },
      undefined,
      options
    );
  }

  /** `GET /jobs/{jobIdentity}` — gets the job information for the specified job ID. */
  async jobGet(params: JobIdentityParams, options: RequestOptions = {}): Promise<JobInformation> {
    return this.request<JobInformation>(
      "GET",
      `${JOB_PATH.replace("{jobIdentity}", encodeSegment(params.jobIdentity, "jobIdentity"))}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PATCH /jobs/{jobIdentity}` — updates the job information for the specified job ID. */
  async jobUpdate(
    params: JobIdentityParams & { body: UpdateJobParameters },
    options: RequestOptions = {}
  ): Promise<JobInformation> {
    return this.request<JobInformation>(
      "PATCH",
      this.jobPath(params.jobIdentity),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `PUT /jobs/{jobIdentity}` — submits a job to the account. */
  async jobCreate(
    params: JobIdentityParams & { body: CreateJobParameters },
    options: RequestOptions = {}
  ): Promise<JobInformation> {
    return this.request<JobInformation>(
      "PUT",
      this.jobPath(params.jobIdentity),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `POST /jobs/{jobIdentity}/CancelJob` — cancels the running job. */
  async jobCancel(params: JobIdentityParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "POST",
      `${this.jobPath(params.jobIdentity)}/CancelJob`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /jobs/{jobIdentity}/GetDebugDataPath` — gets the job debug data information. */
  async jobGetDebugDataPath(params: JobIdentityParams, options: RequestOptions = {}): Promise<JobDataPath> {
    return this.request<JobDataPath>(
      "GET",
      `${this.jobPath(params.jobIdentity)}/GetDebugDataPath`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /jobs/{jobIdentity}/GetStatistics` — gets statistics of the specified job. */
  async jobGetStatistics(params: JobIdentityParams, options: RequestOptions = {}): Promise<JobStatistics> {
    return this.request<JobStatistics>(
      "GET",
      `${this.jobPath(params.jobIdentity)}/GetStatistics`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST /jobs/{jobIdentity}/YieldJob` — yields the specified job back to the queue. */
  async jobYield(params: JobIdentityParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "POST",
      `${this.jobPath(params.jobIdentity)}/YieldJob`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /pipelines` — lists all pipelines. */
  async pipelineList(
    params: PipelineListParams = {},
    options: RequestOptions = {}
  ): Promise<JobPipelineInformationListResult> {
    return this.request<JobPipelineInformationListResult>(
      "GET",
      "/pipelines",
      {
        startDateTime: params.startDateTime,
        endDateTime: params.endDateTime,
        "api-version": params.apiVersion ?? this.apiVersion,
      },
      undefined,
      options
    );
  }

  /** `GET /pipelines/{pipelineIdentity}` — gets the pipeline information. */
  async pipelineGet(
    params: PipelineParams,
    options: RequestOptions = {}
  ): Promise<JobPipelineInformation> {
    return this.request<JobPipelineInformation>(
      "GET",
      `/pipelines/${encodeSegment(params.pipelineIdentity, "pipelineIdentity")}`,
      {
        startDateTime: params.startDateTime,
        endDateTime: params.endDateTime,
        "api-version": params.apiVersion ?? this.apiVersion,
      },
      undefined,
      options
    );
  }

  /** `GET /recurrences` — lists all recurrences. */
  async recurrenceList(
    params: RecurrenceListParams = {},
    options: RequestOptions = {}
  ): Promise<JobRecurrenceInformationListResult> {
    return this.request<JobRecurrenceInformationListResult>(
      "GET",
      "/recurrences",
      {
        startDateTime: params.startDateTime,
        endDateTime: params.endDateTime,
        "api-version": params.apiVersion ?? this.apiVersion,
      },
      undefined,
      options
    );
  }

  /** `GET /recurrences/{recurrenceIdentity}` — gets the recurrence information. */
  async recurrenceGet(
    params: RecurrenceParams,
    options: RequestOptions = {}
  ): Promise<JobRecurrenceInformation> {
    return this.request<JobRecurrenceInformation>(
      "GET",
      `/recurrences/${encodeSegment(params.recurrenceIdentity, "recurrenceIdentity")}`,
      {
        startDateTime: params.startDateTime,
        endDateTime: params.endDateTime,
        "api-version": params.apiVersion ?? this.apiVersion,
      },
      undefined,
      options
    );
  }

  private jobPath(jobIdentity: string): string {
    return `/jobs/${encodeSegment(jobIdentity, "jobIdentity")}`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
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

/** Convenience factory mirroring `new DataLakeAnalyticsJobClient(options)`. */
export function createClient(options: ClientOptions = {}): DataLakeAnalyticsJobClient {
  return new DataLakeAnalyticsJobClient(options);
}
