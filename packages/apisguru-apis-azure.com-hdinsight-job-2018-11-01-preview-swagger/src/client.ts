/**
 * Zero-dependency TypeScript SDK for the Azure HDInsight Job client
 * (`apisguru-apis-azure.com-hdinsight-job-2018-11-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const HIVE_PATH = "/templeton/v1/hive";
const JOBS_PATH = "/templeton/v1/jobs";
const JOB_PATH = `${JOBS_PATH}/{jobId}`;
const JOBS_AFTER_ID_PATH = `${JOBS_PATH}?op=LISTAFTERID`;
const MAPREDUCE_JAR_PATH = "/templeton/v1/mapreduce/jar";
const MAPREDUCE_STREAMING_PATH = "/templeton/v1/mapreduce/streaming";
const PIG_PATH = "/templeton/v1/pig";
const SQOOP_PATH = "/templeton/v1/sqoop";
const APP_STATE_PATH = "/ws/v1/cluster/apps/{appId}/state";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: HIVE_PATH, operationId: "Job_SubmitHiveJob" },
  { method: "GET", path: JOBS_PATH, operationId: "Job_List" },
  { method: "DELETE", path: JOB_PATH, operationId: "Job_Kill" },
  { method: "GET", path: JOB_PATH, operationId: "Job_Get" },
  { method: "GET", path: JOBS_AFTER_ID_PATH, operationId: "Job_ListAfterJobId" },
  { method: "POST", path: MAPREDUCE_JAR_PATH, operationId: "Job_SubmitMapReduceJob" },
  { method: "POST", path: MAPREDUCE_STREAMING_PATH, operationId: "Job_SubmitMapReduceStreamingJob" },
  { method: "POST", path: PIG_PATH, operationId: "Job_SubmitPigJob" },
  { method: "POST", path: SQOOP_PATH, operationId: "Job_SubmitSqoopJob" },
  { method: "GET", path: APP_STATE_PATH, operationId: "Job_GetAppState" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The object with the Job ID. */
export interface JobID {
  readonly id?: number;
  readonly jtIdentifier?: string;
}

/** The object containing the job ACLs. */
export interface JobACLs {
  readonly [aclName: string]: unknown;
}

/** The object containing the job profile information. */
export interface Profile {
  readonly jobFile?: string;
  readonly jobID?: JobID;
  readonly jobId?: string;
  readonly jobName?: string;
  readonly queueName?: string;
  readonly url?: string;
  readonly user?: string;
}

/** The object containing the job status information. */
export interface Status {
  readonly cleanupProgress?: number;
  readonly failureInfo?: string;
  readonly finishTime?: number;
  readonly historyFile?: string;
  readonly jobACLs?: JobACLs;
  readonly jobComplete?: boolean;
  readonly jobFile?: string;
  readonly jobID?: JobID;
  readonly jobId?: string;
  readonly jobName?: string;
  readonly jobPriority?: string;
  readonly mapProgress?: number;
  readonly neededMem?: number;
  readonly numReservedSlots?: number;
  readonly numUsedSlots?: number;
  readonly priority?: string;
  readonly queue?: string;
  readonly reduceProgress?: number;
  readonly reservedMem?: number;
  readonly retired?: boolean;
  readonly runState?: number;
  readonly schedulingInfo?: string;
  readonly setupProgress?: number;
  readonly startTime?: number;
  readonly state?: string;
  readonly trackingUrl?: string;
  readonly uber?: boolean;
  readonly usedMem?: number;
  readonly username?: string;
}

/** The object containing the user arguments. */
export interface Userargs {
  readonly arg?: readonly string[];
  readonly callback?: Record<string, unknown>;
  readonly define?: readonly string[];
  readonly enablelog?: string;
  readonly execute?: string;
  readonly file?: Record<string, unknown>;
  readonly files?: Record<string, unknown>;
  readonly jar?: string;
  readonly statusdir?: Record<string, unknown>;
}

/** The object containing the job details. */
export interface JobDetailRootJsonObject {
  readonly callback?: Record<string, unknown>;
  readonly completed?: string;
  readonly exitValue?: number;
  readonly id?: string;
  readonly msg?: Record<string, unknown>;
  readonly parentId?: string;
  readonly percentComplete?: string;
  readonly profile?: Profile;
  readonly status?: Status;
  readonly user?: string;
  readonly userargs?: Userargs;
}

/** The List Job operation response entry. */
export interface JobListJsonObject {
  readonly detail?: JobDetailRootJsonObject;
  readonly id?: string;
}

/** The job submission json response. */
export interface JobSubmissionJsonResponse {
  readonly id?: string;
}

/** Describes the format of an error response. */
export interface JobOperationsErrorResponse {
  readonly error?: string;
}

/** The state of the application. */
export type ApplicationState =
  | "NEW"
  | "NEW_SAVING"
  | "SUBMITTED"
  | "ACCEPTED"
  | "RUNNING"
  | "FINISHED"
  | "FINISHING"
  | "FAILED"
  | "KILLED";

/** The State of the application. */
export interface AppState {
  readonly state?: ApplicationState;
}

/** Query parameters shared by the Templeton job operations. */
export interface UserParams {
  /** The user name used for running job (`user.name` query parameter). */
  userName: string;
}

/** Parameters of the list jobs operation. */
export interface ListJobsParams extends UserParams {
  showall: "true";
  fields: "*";
}

/** Parameters of the list-jobs-after-id operation. */
export interface ListJobsAfterIdParams extends ListJobsParams {
  jobid?: string;
  numrecords?: number;
}

/** Parameters identifying a single job. */
export interface JobParams extends UserParams {
  jobId: string;
}

/** Parameters of the job details operation. */
export interface GetJobParams extends JobParams {
  fields: "*";
}

/** Parameters of the application state operation. */
export interface AppStateParams {
  appId: string;
}

/** Request payload of a Templeton job submission. */
export interface SubmitJobParams extends UserParams {
  /** Raw job request content (JSON or plain text depending on the operation). */
  body: string;
  /** Overrides the default `Content-Type` of the operation. */
  contentType?: string;
}

/** Constructor options for {@link HdInsightJobClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Cluster DNS name; when set it becomes `https://<clusterDnsName>`. */
  clusterDnsName?: string;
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

/** Raw error payload of an operation failure. */
export interface ErrorResponse {
  readonly error?: string;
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

const DEFAULT_BASE_URL = "https://azure.local";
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

/**
 * Decode a response body. JSON payloads become objects, empty bodies become
 * `undefined` and any other payload is returned as-is (HDInsight returns plain
 * text for several operations and for error responses).
 */
function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/**
 * Typed client for the HDInsight Job client.
 *
 * @example
 * const client = new HdInsightJobClient({ clusterDnsName: "cluster.azurehdinsight.net" });
 * const jobs = await client.listJobs({ userName: "admin", showall: "true", fields: "*" });
 */
export class HdInsightJobClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl =
      options.clusterDnsName !== undefined && options.clusterDnsName.length > 0
        ? `https://${options.clusterDnsName}`
        : (options.baseUrl ?? DEFAULT_BASE_URL);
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
    const queryIndex = path.indexOf("?");
    const pathname = queryIndex >= 0 ? path.slice(0, queryIndex) : path;
    const embeddedQuery = queryIndex >= 0 ? path.slice(queryIndex + 1) : "";
    const relative = pathname.startsWith("/") ? pathname : `/${pathname}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (embeddedQuery.length > 0) {
      for (const [key, value] of new URLSearchParams(embeddedQuery)) {
        url.searchParams.set(key, value);
      }
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `POST /templeton/v1/hive` — submits a Hive job to an HDInsight cluster. */
  async submitHiveJob(
    params: SubmitJobParams,
    options: RequestOptions = {}
  ): Promise<JobSubmissionJsonResponse> {
    return this.submit(HIVE_PATH, "application/text", params, options);
  }

  /** `GET /templeton/v1/jobs` — gets the list of jobs from the cluster. */
  async listJobs(params: ListJobsParams, options: RequestOptions = {}): Promise<JobListJsonObject[]> {
    return this.request<JobListJsonObject[]>(
      "GET",
      JOBS_PATH,
      { "user.name": params.userName, showall: params.showall, fields: params.fields },
      undefined,
      undefined,
      options
    );
  }

  /** `DELETE /templeton/v1/jobs/{jobId}` — initiates cancel on a running job. */
  async killJob(params: JobParams, options: RequestOptions = {}): Promise<JobDetailRootJsonObject> {
    return this.request<JobDetailRootJsonObject>(
      "DELETE",
      `${JOBS_PATH}/${encodeSegment(params.jobId, "jobId")}`,
      { "user.name": params.userName },
      undefined,
      undefined,
      options
    );
  }

  /** `GET /templeton/v1/jobs/{jobId}` — gets job details from the cluster. */
  async getJob(params: GetJobParams, options: RequestOptions = {}): Promise<JobDetailRootJsonObject> {
    return this.request<JobDetailRootJsonObject>(
      "GET",
      `${JOBS_PATH}/${encodeSegment(params.jobId, "jobId")}`,
      { "user.name": params.userName, fields: params.fields },
      undefined,
      undefined,
      options
    );
  }

  /** `GET /templeton/v1/jobs?op=LISTAFTERID` — gets jobs after a job id. */
  async listJobsAfterJobId(
    params: ListJobsAfterIdParams,
    options: RequestOptions = {}
  ): Promise<JobListJsonObject[]> {
    return this.request<JobListJsonObject[]>(
      "GET",
      JOBS_AFTER_ID_PATH,
      {
        "user.name": params.userName,
        jobid: params.jobid,
        numrecords: params.numrecords,
        showall: params.showall,
        fields: params.fields,
      },
      undefined,
      undefined,
      options
    );
  }

  /** `POST /templeton/v1/mapreduce/jar` — submits a MapReduce job. */
  async submitMapReduceJob(
    params: SubmitJobParams,
    options: RequestOptions = {}
  ): Promise<JobSubmissionJsonResponse> {
    return this.submit(MAPREDUCE_JAR_PATH, "text/plain", params, options);
  }

  /** `POST /templeton/v1/mapreduce/streaming` — submits a MapReduce streaming job. */
  async submitMapReduceStreamingJob(
    params: SubmitJobParams,
    options: RequestOptions = {}
  ): Promise<JobSubmissionJsonResponse> {
    return this.submit(MAPREDUCE_STREAMING_PATH, "text/plain", params, options);
  }

  /** `POST /templeton/v1/pig` — submits a Pig job to an HDInsight cluster. */
  async submitPigJob(
    params: SubmitJobParams,
    options: RequestOptions = {}
  ): Promise<JobSubmissionJsonResponse> {
    return this.submit(PIG_PATH, "text/plain", params, options);
  }

  /** `POST /templeton/v1/sqoop` — submits a Sqoop job to an HDInsight cluster. */
  async submitSqoopJob(
    params: SubmitJobParams,
    options: RequestOptions = {}
  ): Promise<JobSubmissionJsonResponse> {
    return this.submit(SQOOP_PATH, "text/plain", params, options);
  }

  /** `GET /ws/v1/cluster/apps/{appId}/state` — gets application state from the cluster. */
  async getAppState(params: AppStateParams, options: RequestOptions = {}): Promise<AppState> {
    return this.request<AppState>(
      "GET",
      `/ws/v1/cluster/apps/${encodeSegment(params.appId, "appId")}/state`,
      undefined,
      undefined,
      undefined,
      options
    );
  }

  private async submit(
    path: string,
    defaultContentType: string,
    params: SubmitJobParams,
    options: RequestOptions
  ): Promise<JobSubmissionJsonResponse> {
    return this.request<JobSubmissionJsonResponse>(
      "POST",
      path,
      { "user.name": params.userName },
      params.body,
      params.contentType ?? defaultContentType,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue> | undefined,
    body: string | undefined,
    contentType: string | undefined,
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
          headers.set("Content-Type", contentType ?? "application/json");
          init.body = body;
        }

        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text());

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

/** Convenience factory mirroring `new HdInsightJobClient(options)`. */
export function createClient(options: ClientOptions = {}): HdInsightJobClient {
  return new HdInsightJobClient(options);
}
