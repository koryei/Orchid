/**
 * Zero-dependency TypeScript SDK for the Azure Data Lake Analytics Job
 * management API (2016-03-20-preview).
 *
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "POST", path: "/BuildJob", operationId: "Job_Build" },
  { method: "GET", path: "/Jobs", operationId: "Job_List" },
  { method: "GET", path: "/Jobs/{jobIdentity}", operationId: "Job_Get" },
  { method: "PUT", path: "/Jobs/{jobIdentity}", operationId: "Job_Create" },
  { method: "POST", path: "/Jobs/{jobIdentity}/CancelJob", operationId: "Job_Cancel" },
  { method: "POST", path: "/Jobs/{jobIdentity}/GetDebugDataPath", operationId: "Job_GetDebugDataPath" },
  { method: "GET", path: "/Jobs/{jobIdentity}/GetStatistics", operationId: "Job_GetStatistics" },
];

export const DEFAULT_API_VERSION = "2016-03-20-preview";

export type SeverityTypes = "Warning" | "Error" | "Info";
export type JobResult = "None" | "Succeeded" | "Cancelled" | "Failed";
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
export type JobType = "USql" | "Hive";
export type CompileMode = "Semantic" | "Full" | "SingleBox";
export type JobResourceType =
  | "VertexResource"
  | "JobManagerResource"
  | "StatisticsResource"
  | "VertexResourceInUserFolder"
  | "JobManagerResourceInUserFolder"
  | "StatisticsResourceInUserFolder";

export interface Diagnostics {
  columnNumber?: number;
  end?: number;
  lineNumber?: number;
  message?: string;
  severity?: SeverityTypes;
  start?: number;
}

export interface JobInnerError {
  component?: string;
  description?: string;
  details?: string;
  diagnosticCode?: number;
  errorId?: string;
  helpLink?: string;
  internalDiagnostics?: string;
  message?: string;
  resolution?: string;
  severity?: SeverityTypes;
  source?: string;
}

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
  severity?: SeverityTypes;
  source?: string;
  startOffset?: number;
}

export interface JobStateAuditRecord {
  details?: string;
  newState?: string;
  requestedByUser?: string;
  timeStamp?: string;
}

export interface JobDataPath {
  command?: string;
  jobId?: string;
  paths?: string[];
}

export interface JobResource {
  name?: string;
  resourcePath?: string;
  type?: JobResourceType;
}

export interface JobStatisticsVertexStage {
  dataRead?: number;
  dataReadCrossPod?: number;
  dataReadIntraPod?: number;
  dataToRead?: number;
  dataWritten?: number;
  duplicateDiscardCount?: number;
  failedCount?: number;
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
  totalFailedTime?: string;
  totalProgress?: number;
  totalSucceededTime?: string;
}

export interface JobStatistics {
  finalizingTimeUtc?: string;
  lastUpdateTimeUtc?: string;
  stages?: JobStatisticsVertexStage[];
}

export interface JobProperties {
  runtimeVersion?: string;
  script: string;
  type: string;
}

export interface USqlJobProperties extends JobProperties {
  algebraFilePath?: string;
  compileMode?: CompileMode;
  debugData?: JobDataPath;
  diagnostics?: Diagnostics[];
  resources?: JobResource[];
  rootProcessNodeId?: string;
  statistics?: JobStatistics;
  totalCompilationTime?: string;
  totalPauseTime?: string;
  totalQueuedTime?: string;
  totalRunningTime?: string;
  yarnApplicationId?: string;
  yarnApplicationTimeStamp?: number;
}

export interface HiveJobProperties extends JobProperties {
  executedStatementCount?: number;
  logsLocation?: string;
  outputLocation?: string;
  statementCount?: number;
}

export interface JobInformation {
  degreeOfParallelism?: number;
  degreeOfParallelismPercent?: number;
  endTime?: string;
  errorMessage?: JobErrorDetails[];
  hierarchyQueueNode?: string;
  jobId?: string;
  logFilePatterns?: string[];
  logFolder?: string;
  name: string;
  priority?: number;
  properties: JobProperties;
  result?: JobResult;
  startTime?: string;
  state?: JobState;
  stateAuditRecords?: JobStateAuditRecord[];
  submitTime?: string;
  submitter?: string;
  type: JobType;
}

export interface JobInfoListResult {
  count?: number;
  nextLink?: string;
  value?: JobInformation[];
}

export interface ListJobsQuery {
  filter?: string;
  top?: number;
  skip?: number;
  expand?: string;
  select?: string;
  orderby?: string;
  count?: boolean;
  search?: string;
  format?: string;
  apiVersion?: string;
}

export interface JobIdentityParams {
  jobIdentity: string;
  apiVersion?: string;
}

export interface CreateJobParams extends JobIdentityParams {
  jobInformation: JobInformation;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  apiVersion?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
}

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

const DEFAULT_BASE_URL = "https://azure.local";

function buildUrl(baseUrl: string, path: string, query: Record<string, string | undefined>): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") {
      url.searchParams.set(key, value);
    }
  }
  return url.toString();
}

export function expandPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (whole, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    if (value.includes("..") || value.includes("/") || value.includes("\\")) {
      throw new Error(`Unsafe path parameter value for ${name}`);
    }
    return encodeURIComponent(value);
  });
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryable(status: number): boolean {
  return status === 429 || status === 502 || status === 503 || status === 504;
}

export class JobClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string>,
    query: Record<string, string | undefined>,
    body?: unknown
  ): Promise<T> {
    const path = expandPath(pathTemplate, pathParams);
    const effectiveQuery: Record<string, string | undefined> = { ...query };
    if (effectiveQuery["api-version"] === undefined) {
      effectiveQuery["api-version"] = this.apiVersion;
    }
    const url = buildUrl(this.baseUrl, path, effectiveQuery);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      headers.set("Accept", "application/json");
      const init: RequestInit = { method, headers };
      if (body !== undefined) {
        headers.set("Content-Type", "application/json");
        init.body = JSON.stringify(body);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      init.signal = controller.signal;
      try {
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        if (isRetryable(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && !isRetryable(error.status)) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** Builds (compiles) a job for correctness and validation. POST /BuildJob */
  buildJob(jobInformation: JobInformation, apiVersion?: string): Promise<JobInformation> {
    return this.request<JobInformation>("POST", "/BuildJob", {}, { "api-version": apiVersion }, jobInformation);
  }

  /** Lists jobs associated with the account. GET /Jobs */
  listJobs(query: ListJobsQuery = {}): Promise<JobInfoListResult> {
    return this.request<JobInfoListResult>(
      "GET",
      "/Jobs",
      {},
      {
        $filter: query.filter,
        $top: query.top === undefined ? undefined : String(query.top),
        $skip: query.skip === undefined ? undefined : String(query.skip),
        $expand: query.expand,
        $select: query.select,
        $orderby: query.orderby,
        $count: query.count === undefined ? undefined : String(query.count),
        $search: query.search,
        $format: query.format,
        "api-version": query.apiVersion,
      }
    );
  }

  /** Gets job information by id. GET /Jobs/{jobIdentity} */
  getJob(params: JobIdentityParams): Promise<JobInformation> {
    return this.request<JobInformation>(
      "GET",
      "/Jobs/{jobIdentity}",
      { jobIdentity: params.jobIdentity },
      { "api-version": params.apiVersion }
    );
  }

  /** Submits a job. PUT /Jobs/{jobIdentity} */
  createJob(params: CreateJobParams): Promise<JobInformation> {
    return this.request<JobInformation>(
      "PUT",
      "/Jobs/{jobIdentity}",
      { jobIdentity: params.jobIdentity },
      { "api-version": params.apiVersion },
      params.jobInformation
    );
  }

  /** Cancels a running job. POST /Jobs/{jobIdentity}/CancelJob */
  async cancelJob(params: JobIdentityParams): Promise<void> {
    await this.request<unknown>(
      "POST",
      "/Jobs/{jobIdentity}/CancelJob",
      { jobIdentity: params.jobIdentity },
      { "api-version": params.apiVersion }
    );
  }

  /** Gets debug data paths for a job. POST /Jobs/{jobIdentity}/GetDebugDataPath */
  getDebugDataPath(params: JobIdentityParams): Promise<JobDataPath> {
    return this.request<JobDataPath>(
      "POST",
      "/Jobs/{jobIdentity}/GetDebugDataPath",
      { jobIdentity: params.jobIdentity },
      { "api-version": params.apiVersion }
    );
  }

  /** Gets statistics for a job. GET /Jobs/{jobIdentity}/GetStatistics */
  getStatistics(params: JobIdentityParams): Promise<JobStatistics> {
    return this.request<JobStatistics>(
      "GET",
      "/Jobs/{jobIdentity}/GetStatistics",
      { jobIdentity: params.jobIdentity },
      { "api-version": params.apiVersion }
    );
  }
}

export function createClient(options: ClientOptions = {}): JobClient {
  return new JobClient(options);
}
