/**
 * Zero-dependency TypeScript SDK for the Azure Data Lake Analytics Job API
 * (`apisguru-apis-azure.com-datalake-analytics-job-2016-11-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Data Lake Analytics Job OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/BuildJob", operationId: "Job_Build" },
  { method: "GET", path: "/Jobs", operationId: "Job_List" },
  { method: "GET", path: "/Jobs/{jobIdentity}", operationId: "Job_Get" },
  { method: "PUT", path: "/Jobs/{jobIdentity}", operationId: "Job_Create" },
  { method: "POST", path: "/Jobs/{jobIdentity}/CancelJob", operationId: "Job_Cancel" },
  { method: "GET", path: "/Jobs/{jobIdentity}/GetDebugDataPath", operationId: "Job_GetDebugDataPath" },
  { method: "GET", path: "/Jobs/{jobIdentity}/GetStatistics", operationId: "Job_GetStatistics" },
  { method: "GET", path: "/pipelines", operationId: "Pipeline_List" },
  { method: "GET", path: "/pipelines/{pipelineIdentity}", operationId: "Pipeline_Get" },
  { method: "GET", path: "/recurrences", operationId: "Recurrence_List" },
  { method: "GET", path: "/recurrences/{recurrenceIdentity}", operationId: "Recurrence_Get" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The job type of the current job. */
export type JobType = "USql" | "Hive";

/** The compilation mode used for a U-SQL job. */
export type CompileMode = "Semantic" | "Full" | "SingleBox";

/** The result of job execution or the current result of a running job. */
export type JobResult = "None" | "Succeeded" | "Cancelled" | "Failed";

/** The state a job is currently in. */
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
  | "WaitingForCapacity";

/** Severity level of a reported diagnostic. */
export type SeverityTypes = "Warning" | "Error" | "Info" | "SevereWarning" | "Deprecated" | "UserWarning";

/** Job relationship information properties (pipeline, recurrence, run). */
export interface JobRelationshipProperties {
  readonly pipelineId?: string;
  readonly pipelineName?: string;
  readonly pipelineUri?: string;
  readonly recurrenceId: string;
  readonly recurrenceName?: string;
  readonly runId?: string;
}

/** The common properties used when submitting a job. */
export interface CreateJobProperties {
  readonly runtimeVersion?: string;
  readonly script: string;
  readonly type: string;
}

/** U-SQL job properties used when submitting U-SQL jobs. */
export interface CreateUSqlJobProperties extends CreateJobProperties {
  readonly compileMode?: CompileMode;
}

/** Base class for build and submit parameters. */
export interface BaseJobParameters {
  readonly properties: CreateJobProperties;
  readonly type: JobType;
}

/** The parameters used to build a new job. */
export interface BuildJobParameters extends BaseJobParameters {
  readonly name?: string;
}

/** The parameters used to submit a new job. */
export interface CreateJobParameters extends BaseJobParameters {
  readonly degreeOfParallelism?: number;
  readonly degreeOfParallelismPercent?: number;
  readonly logFilePatterns?: readonly string[];
  readonly name: string;
  readonly priority?: number;
  readonly related?: JobRelationshipProperties;
}

/** The common properties of a job as returned by the service. */
export interface JobProperties {
  readonly runtimeVersion?: string;
  readonly script: string;
  readonly type: string;
}

/** U-SQL job properties returned by the service. */
export interface USqlJobProperties extends JobProperties {
  readonly algebraFilePath?: string;
  readonly compileMode?: CompileMode;
  readonly debugData?: JobDataPath;
  readonly diagnostics?: readonly Diagnostics[];
  readonly resources?: readonly JobResource[];
  readonly rootProcessNodeId?: string;
  readonly statistics?: JobStatistics;
  readonly totalCompilationTime?: string;
  readonly totalPauseTime?: string;
  readonly totalQueuedTime?: string;
  readonly totalRunningTime?: string;
  readonly yarnApplicationId?: string;
  readonly yarnApplicationTimeStamp?: number;
}

/** Hive job properties returned by the service. */
export interface HiveJobProperties extends JobProperties {
  readonly executedStatementCount?: number;
  readonly logsLocation?: string;
  readonly outputLocation?: string;
  readonly statementCount?: number;
}

/** Error diagnostic information for failed jobs. */
export interface Diagnostics {
  readonly columnNumber?: number;
  readonly end?: number;
  readonly lineNumber?: number;
  readonly message?: string;
  readonly severity?: SeverityTypes;
  readonly start?: number;
}

/** A Data Lake Analytics job data path item. */
export interface JobDataPath {
  readonly command?: string;
  readonly jobId?: string;
  readonly paths?: readonly string[];
}

/** The Data Lake Analytics job error details. */
export interface JobInnerError {
  readonly component?: string;
  readonly description?: string;
  readonly details?: string;
  readonly diagnosticCode?: number;
  readonly errorId?: string;
  readonly helpLink?: string;
  readonly innerError?: JobInnerError;
  readonly internalDiagnostics?: string;
  readonly message?: string;
  readonly resolution?: string;
  readonly severity?: SeverityTypes;
  readonly source?: string;
}

/** The Data Lake Analytics job error details wrapper. */
export interface JobErrorDetails extends JobInnerError {
  readonly endOffset?: number;
  readonly filePath?: string;
  readonly lineNumber?: number;
  readonly startOffset?: number;
}

/** The common job information properties. */
export interface JobInformationBasic {
  readonly degreeOfParallelism?: number;
  readonly degreeOfParallelismPercent?: number;
  readonly endTime?: string;
  readonly hierarchyQueueNode?: string;
  readonly jobId?: string;
  readonly logFilePatterns?: readonly string[];
  readonly logFolder?: string;
  readonly name: string;
  readonly priority?: number;
  readonly related?: JobRelationshipProperties;
  readonly result?: JobResult;
  readonly startTime?: string;
  readonly state?: JobState;
  readonly submitTime?: string;
  readonly submitter?: string;
  readonly type: JobType;
}

/** The extended job information returned when retrieving a specific job. */
export interface JobInformation extends JobInformationBasic {
  readonly errorMessage?: readonly JobErrorDetails[];
  readonly properties: JobProperties;
  readonly stateAuditRecords?: readonly JobStateAuditRecord[];
}

/** List of JobInfo items. */
export interface JobInfoListResult {
  readonly nextLink?: string;
  readonly value?: readonly JobInformationBasic[];
}

/** The job state audit records for tracking the lifecycle of a job. */
export interface JobStateAuditRecord {
  readonly details?: string;
  readonly newState?: string;
  readonly requestedByUser?: string;
  readonly timeStamp?: string;
}

/** The Data Lake Analytics job resources. */
export interface JobResource {
  readonly name?: string;
  readonly resourcePath?: string;
  readonly type?:
    | "VertexResource"
    | "JobManagerResource"
    | "StatisticsResource"
    | "VertexResourceInUserFolder"
    | "JobManagerResourceInUserFolder"
    | "StatisticsResourceInUserFolder";
}

/** The Data Lake Analytics job execution statistics. */
export interface JobStatistics {
  readonly finalizingTimeUtc?: string;
  readonly lastUpdateTimeUtc?: string;
  readonly stages?: readonly JobStatisticsVertexStage[];
}

/** The Data Lake Analytics job statistics vertex stage information. */
export interface JobStatisticsVertexStage {
  readonly dataRead?: number;
  readonly dataReadCrossPod?: number;
  readonly dataReadIntraPod?: number;
  readonly dataToRead?: number;
  readonly dataWritten?: number;
  readonly duplicateDiscardCount?: number;
  readonly failedCount?: number;
  readonly maxVertexDataRead?: number;
  readonly minVertexDataRead?: number;
  readonly readFailureCount?: number;
  readonly revocationCount?: number;
  readonly runningCount?: number;
  readonly scheduledCount?: number;
  readonly stageName?: string;
  readonly succeededCount?: number;
  readonly tempDataWritten?: number;
  readonly totalCount?: number;
  readonly totalFailedTime?: string;
  readonly totalProgress?: number;
  readonly totalSucceededTime?: string;
}

/** Run info for a specific job pipeline. */
export interface JobPipelineRunInformation {
  readonly lastSubmitTime?: string;
  readonly runId?: string;
}

/** Job Pipeline Information, showing the relationship of jobs and recurrences. */
export interface JobPipelineInformation {
  readonly auHoursCanceled?: number;
  readonly auHoursFailed?: number;
  readonly auHoursSucceeded?: number;
  readonly lastSubmitTime?: string;
  readonly numJobsCanceled?: number;
  readonly numJobsFailed?: number;
  readonly numJobsSucceeded?: number;
  readonly pipelineId?: string;
  readonly pipelineName?: string;
  readonly pipelineUri?: string;
  readonly recurrences?: readonly string[];
  readonly runs?: readonly JobPipelineRunInformation[];
}

/** List of job pipeline information items. */
export interface JobPipelineInformationListResult {
  readonly nextLink?: string;
  readonly value?: readonly JobPipelineInformation[];
}

/** Recurrence job information for a specific recurrence. */
export interface JobRecurrenceInformation {
  readonly auHoursCanceled?: number;
  readonly auHoursFailed?: number;
  readonly auHoursSucceeded?: number;
  readonly lastSubmitTime?: string;
  readonly numJobsCanceled?: number;
  readonly numJobsFailed?: number;
  readonly numJobsSucceeded?: number;
  readonly recurrenceId?: string;
  readonly recurrenceName?: string;
}

/** List of job recurrence information items. */
export interface JobRecurrenceInformationListResult {
  readonly nextLink?: string;
  readonly value?: readonly JobRecurrenceInformation[];
}

/** Parameters accepted by {@link DataLakeAnalyticsJobClient.listJobs}. */
export interface ListJobsParams {
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
  readonly select?: string;
  readonly orderby?: string;
  readonly count?: boolean;
}

/** Aggregation window accepted by the pipeline and recurrence operations. */
export interface TimeRangeParams {
  readonly startDateTime?: string;
  readonly endDateTime?: string;
}

/** Constructor options for {@link DataLakeAnalyticsJobClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://none.azuredatalakeanalytics.net`. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2016-11-01`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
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
  readonly signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://none.azuredatalakeanalytics.net";
const DEFAULT_API_VERSION = "2016-11-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function encodeSegment(key: string, value: string): string {
  for (const part of value.split(/[/\\]/)) {
    if (part === "." || part === "..") {
      throw new Error("Path traversal segment rejected");
    }
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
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
 * Typed client for the Azure Data Lake Analytics Job service.
 *
 * @example
 * const client = new DataLakeAnalyticsJobClient({ token: process.env.ADLA_TOKEN });
 * const jobs = await client.listJobs({ top: 10 });
 */
export class DataLakeAnalyticsJobClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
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

  /** `POST /BuildJob` - builds (compiles) a job for correctness and validation. */
  async buildJob(body: BuildJobParameters, options: RequestOptions = {}): Promise<JobInformation> {
    return this.send<JobInformation>("POST", "/BuildJob", { body, signal: options.signal });
  }

  /** `GET /Jobs` - lists the jobs associated with the account. */
  async listJobs(params: ListJobsParams = {}, options: RequestOptions = {}): Promise<JobInfoListResult> {
    return this.send<JobInfoListResult>("GET", "/Jobs", {
      query: {
        "$filter": params.filter,
        "$top": params.top,
        "$skip": params.skip,
        "$select": params.select,
        "$orderby": params.orderby,
        "$count": params.count,
      },
      signal: options.signal,
    });
  }

  /** `GET /Jobs/{jobIdentity}` - gets the job information for the specified job ID. */
  async getJob(jobIdentity: string, options: RequestOptions = {}): Promise<JobInformation> {
    const path = fillPath("/Jobs/{jobIdentity}", { jobIdentity });
    return this.send<JobInformation>("GET", path, { signal: options.signal });
  }

  /** `PUT /Jobs/{jobIdentity}` - submits a job to the account. */
  async createJob(
    jobIdentity: string,
    body: CreateJobParameters,
    options: RequestOptions = {}
  ): Promise<JobInformation> {
    const path = fillPath("/Jobs/{jobIdentity}", { jobIdentity });
    return this.send<JobInformation>("PUT", path, { body, signal: options.signal });
  }

  /** `POST /Jobs/{jobIdentity}/CancelJob` - cancels the running job. */
  async cancelJob(jobIdentity: string, options: RequestOptions = {}): Promise<void> {
    const path = fillPath("/Jobs/{jobIdentity}/CancelJob", { jobIdentity });
    await this.sendRaw("POST", path, { signal: options.signal });
  }

  /** `GET /Jobs/{jobIdentity}/GetDebugDataPath` - gets the job debug data information. */
  async getDebugDataPath(jobIdentity: string, options: RequestOptions = {}): Promise<JobDataPath> {
    const path = fillPath("/Jobs/{jobIdentity}/GetDebugDataPath", { jobIdentity });
    return this.send<JobDataPath>("GET", path, { signal: options.signal });
  }

  /** `GET /Jobs/{jobIdentity}/GetStatistics` - gets statistics of the specified job. */
  async getStatistics(jobIdentity: string, options: RequestOptions = {}): Promise<JobStatistics> {
    const path = fillPath("/Jobs/{jobIdentity}/GetStatistics", { jobIdentity });
    return this.send<JobStatistics>("GET", path, { signal: options.signal });
  }

  /** `GET /pipelines` - lists all pipelines. */
  async listPipelines(
    params: TimeRangeParams = {},
    options: RequestOptions = {}
  ): Promise<JobPipelineInformationListResult> {
    return this.send<JobPipelineInformationListResult>("GET", "/pipelines", {
      query: { startDateTime: params.startDateTime, endDateTime: params.endDateTime },
      signal: options.signal,
    });
  }

  /** `GET /pipelines/{pipelineIdentity}` - gets pipeline information for a pipeline ID. */
  async getPipeline(
    pipelineIdentity: string,
    params: TimeRangeParams = {},
    options: RequestOptions = {}
  ): Promise<JobPipelineInformation> {
    const path = fillPath("/pipelines/{pipelineIdentity}", { pipelineIdentity });
    return this.send<JobPipelineInformation>("GET", path, {
      query: { startDateTime: params.startDateTime, endDateTime: params.endDateTime },
      signal: options.signal,
    });
  }

  /** `GET /recurrences` - lists all recurrences. */
  async listRecurrences(
    params: TimeRangeParams = {},
    options: RequestOptions = {}
  ): Promise<JobRecurrenceInformationListResult> {
    return this.send<JobRecurrenceInformationListResult>("GET", "/recurrences", {
      query: { startDateTime: params.startDateTime, endDateTime: params.endDateTime },
      signal: options.signal,
    });
  }

  /** `GET /recurrences/{recurrenceIdentity}` - gets recurrence information for a recurrence ID. */
  async getRecurrence(
    recurrenceIdentity: string,
    params: TimeRangeParams = {},
    options: RequestOptions = {}
  ): Promise<JobRecurrenceInformation> {
    const path = fillPath("/recurrences/{recurrenceIdentity}", { recurrenceIdentity });
    return this.send<JobRecurrenceInformation>("GET", path, {
      query: { startDateTime: params.startDateTime, endDateTime: params.endDateTime },
      signal: options.signal,
    });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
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
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, { method, headers, body: bodyText, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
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
