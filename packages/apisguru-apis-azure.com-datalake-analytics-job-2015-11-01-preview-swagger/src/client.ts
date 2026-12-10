/**
 * Zero-dependency TypeScript SDK for the Azure Data Lake Analytics Job
 * Management API (`apisguru-apis-azure.com-datalake-analytics-job-2015-11-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const JOBS_PATH = "/Jobs";
const JOB_PATH = `${JOBS_PATH}/{jobIdentity}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/BuildJob", operationId: "Job_Build" },
  { method: "GET", path: JOBS_PATH, operationId: "Job_List" },
  { method: "GET", path: JOB_PATH, operationId: "Job_Get" },
  { method: "PUT", path: JOB_PATH, operationId: "Job_Create" },
  { method: "POST", path: `${JOB_PATH}/CancelJob`, operationId: "Job_Cancel" },
  { method: "POST", path: `${JOB_PATH}/GetDebugDataPath`, operationId: "Job_GetDebugDataPath" },
  { method: "POST", path: `${JOB_PATH}/GetStatistics`, operationId: "Job_GetStatistics" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Job type of the current job. */
export type JobType = "USql" | "Hive";

/** Result of a job execution. */
export type JobResult = "None" | "Succeeded" | "Cancelled" | "Failed";

/** Lifecycle state of a job. */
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

/** Severity level of a job error. */
export type SeverityType = "Warning" | "Error";

/** Type of a job resource. */
export type JobResourceType = "VertexResource" | "StatisticsResource";

/** Compile mode of a U-SQL job. */
export type CompileMode = "Semantic" | "Full" | "SingleBox";

/** The common Data Lake Analytics job properties. */
export interface JobProperties {
  readonly runtimeVersion?: string;
  readonly script: string;
  readonly type: string;
}

/** U-SQL job properties. */
export interface USqlJobProperties extends JobProperties {
  readonly algebraFilePath?: string;
  readonly compileMode?: CompileMode;
  readonly debugData?: JobDataPath;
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

/** Statement information of a Hive script. */
export interface HiveJobStatementInfo {
  readonly errorMessage?: string;
  readonly logLocation?: string;
  readonly resultLocation?: string;
  readonly resultPreviewLocation?: string;
}

/** Hive job properties. */
export interface HiveJobProperties extends JobProperties {
  readonly executedStatementCount?: number;
  readonly logsLocation?: string;
  readonly statementCount?: number;
  readonly statementInfo?: readonly HiveJobStatementInfo[];
  readonly warehouseLocation?: string;
}

/** One path entry of a U-SQL job data set. */
export interface JobDataPath {
  readonly command?: string;
  readonly jobId?: string;
  readonly paths?: readonly string[];
}

/** Nested error details of a job error. */
export interface JobInnerError {
  readonly component?: string;
  readonly description?: string;
  readonly details?: string;
  readonly diagnosticCode?: number;
  readonly errorId?: string;
  readonly helpLink?: string;
  readonly internalDiagnostics?: string;
  readonly message?: string;
  readonly resolution?: string;
  readonly severity?: SeverityType;
  readonly source?: string;
}

/** The Data Lake Analytics job error details. */
export interface JobErrorDetails {
  readonly InnerError?: JobInnerError;
  readonly description?: string;
  readonly details?: string;
  readonly endOffset?: number;
  readonly errorId?: string;
  readonly filePath?: string;
  readonly helpLink?: string;
  readonly internalDiagnostics?: string;
  readonly lineNumber?: number;
  readonly message?: string;
  readonly resolution?: string;
  readonly severity?: SeverityType;
  readonly source?: string;
  readonly startOffset?: number;
}

/** Audit record tracking one job state transition. */
export interface JobStateAuditRecord {
  readonly details?: string;
  readonly newState?: string;
  readonly requestedByUser?: string;
  readonly timeStamp?: string;
}

/** Statistics of one vertex stage of a job. */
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

/** Execution statistics of a job. */
export interface JobStatistics {
  readonly lastUpdateTimeUtc?: string;
  readonly stages?: readonly JobStatisticsVertexStage[];
}

/** A resource required by a U-SQL job. */
export interface JobResource {
  readonly name?: string;
  readonly resourcePath?: string;
  readonly type?: JobResourceType;
}

/** The common Data Lake Analytics job information properties. */
export interface JobInformation {
  readonly degreeOfParallelism?: number;
  readonly degreeOfParallelismPercent?: number;
  readonly endTime?: string;
  readonly errorMessage?: readonly JobErrorDetails[];
  readonly hierarchyQueueNode?: string;
  readonly jobId?: string;
  readonly name: string;
  readonly priority?: number;
  readonly properties: JobProperties;
  readonly result?: JobResult;
  readonly startTime?: string;
  readonly state?: JobState;
  readonly stateAuditRecords?: readonly JobStateAuditRecord[];
  readonly submitTime?: string;
  readonly submitter?: string;
  readonly type: JobType;
}

/** List of job information items. */
export interface JobInfoListResult {
  readonly count?: number;
  readonly nextLink?: string;
  readonly value?: readonly JobInformation[];
}

/** OData query options accepted by `Job_List`. */
export interface ListJobsParams {
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
  readonly expand?: string;
  readonly select?: string;
  readonly orderby?: string;
  readonly count?: boolean;
  readonly search?: string;
  readonly format?: string;
  readonly apiVersion?: string;
}

/** Path parameters identifying a single job. */
export interface JobParams {
  jobIdentity: string;
  apiVersion?: string;
}

/** Constructor options for {@link DatalakeJobClient}. */
export interface ClientOptions {
  /** API root, defaults to the Data Lake Analytics job DNS suffix. */
  baseUrl?: string;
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
const DEFAULT_API_VERSION = "2015-11-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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
 * Typed client for the Azure Data Lake Analytics Job Management API.
 *
 * @example
 * const client = new DatalakeJobClient({ accessToken: token });
 * const jobs = await client.listJobs({ top: 10 });
 */
export class DatalakeJobClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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

  /** `POST /BuildJob` — build (compile) a job for correctness and validation. */
  async buildJob(
    params: { body: JobInformation; apiVersion?: string },
    options: RequestOptions = {}
  ): Promise<JobInformation> {
    return this.request<JobInformation>(
      "POST",
      "/BuildJob",
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `GET /Jobs` — list the jobs of the account. */
  async listJobs(params: ListJobsParams = {}, options: RequestOptions = {}): Promise<JobInfoListResult> {
    return this.request<JobInfoListResult>(
      "GET",
      JOBS_PATH,
      {
        "$filter": params.filter,
        "$top": params.top,
        "$skip": params.skip,
        "$expand": params.expand,
        "$select": params.select,
        "$orderby": params.orderby,
        "$count": params.count,
        "$search": params.search,
        "$format": params.format,
        "api-version": params.apiVersion ?? this.apiVersion,
      },
      undefined,
      options
    );
  }

  /** `GET /Jobs/{jobIdentity}` — get the information of one job. */
  async getJob(params: JobParams, options: RequestOptions = {}): Promise<JobInformation> {
    return this.request<JobInformation>(
      "GET",
      this.jobPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT /Jobs/{jobIdentity}` — submit a job to the account. */
  async createJob(
    params: JobParams & { body: JobInformation },
    options: RequestOptions = {}
  ): Promise<JobInformation> {
    return this.request<JobInformation>(
      "PUT",
      this.jobPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `POST /Jobs/{jobIdentity}/CancelJob` — cancel a running job. */
  async cancelJob(params: JobParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "POST",
      `${this.jobPath(params)}/CancelJob`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST /Jobs/{jobIdentity}/GetDebugDataPath` — get the debug data paths of a job. */
  async getDebugDataPath(params: JobParams, options: RequestOptions = {}): Promise<JobDataPath> {
    return this.request<JobDataPath>(
      "POST",
      `${this.jobPath(params)}/GetDebugDataPath`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST /Jobs/{jobIdentity}/GetStatistics` — get the statistics of a job. */
  async getStatistics(params: JobParams, options: RequestOptions = {}): Promise<JobStatistics> {
    return this.request<JobStatistics>(
      "POST",
      `${this.jobPath(params)}/GetStatistics`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private jobPath(params: JobParams): string {
    return `${JOBS_PATH}/${encodeSegment(params.jobIdentity, "jobIdentity")}`;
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

/** Convenience factory mirroring `new DatalakeJobClient(options)`. */
export function createClient(options: ClientOptions = {}): DatalakeJobClient {
  return new DatalakeJobClient(options);
}
