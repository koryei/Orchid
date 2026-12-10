/**
 * Zero-dependency TypeScript SDK for the Azure Automation Job Resource Provider
 * (`apisguru-apis-azure.com-automation-job-2015-10-31-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const JOBS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/jobs";
const JOB_PATH = `${JOBS_PATH}/{jobId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: JOBS_PATH, operationId: "Job_ListByAutomationAccount" },
  { method: "GET", path: JOB_PATH, operationId: "Job_Get" },
  { method: "PUT", path: JOB_PATH, operationId: "Job_Create" },
  { method: "GET", path: `${JOB_PATH}/output`, operationId: "Job_GetOutput" },
  { method: "POST", path: `${JOB_PATH}/resume`, operationId: "Job_Resume" },
  { method: "GET", path: `${JOB_PATH}/runbookContent`, operationId: "Job_GetRunbookContent" },
  { method: "POST", path: `${JOB_PATH}/stop`, operationId: "Job_Stop" },
  { method: "GET", path: `${JOB_PATH}/streams`, operationId: "JobStream_ListByJob" },
  { method: "GET", path: `${JOB_PATH}/streams/{jobStreamId}`, operationId: "JobStream_Get" },
  { method: "POST", path: `${JOB_PATH}/suspend`, operationId: "Job_Suspend" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Status of an Automation job. */
export type JobStatus =
  | "New"
  | "Activating"
  | "Running"
  | "Completed"
  | "Failed"
  | "Stopped"
  | "Blocked"
  | "Suspended"
  | "Disconnected"
  | "Suspending"
  | "Stopping"
  | "Resuming"
  | "Removing";

/** Provisioning state of an Automation job. */
export type JobProvisioningState = "Failed" | "Succeeded" | "Suspended" | "Processing";

/** Stream type of a job stream entry. */
export type JobStreamType = "Progress" | "Output" | "Warning" | "Error" | "Debug" | "Verbose" | "Any";

/** The runbook property associated with the entity. */
export interface RunbookAssociationProperty {
  readonly name?: string;
}

/** The schedule property associated with the entity. */
export interface ScheduleAssociationProperty {
  readonly name?: string;
}

/** Definition of job properties. */
export interface JobProperties {
  readonly creationTime?: string;
  readonly endTime?: string | null;
  readonly exception?: string;
  readonly jobId?: string;
  readonly jobScheduleId?: string;
  readonly lastModifiedTime?: string | null;
  readonly lastStatusModifiedTime?: string | null;
  readonly parameters?: Record<string, string>;
  readonly provisioningState?: JobProvisioningState;
  readonly runOn?: string;
  readonly runbook?: RunbookAssociationProperty;
  readonly schedule?: ScheduleAssociationProperty;
  readonly startTime?: string | null;
  readonly startedBy?: string;
  readonly status?: JobStatus;
  readonly statusDetails?: string;
}

/** Definition of the job. */
export interface Job {
  readonly id?: string;
  readonly properties?: JobProperties;
}

/** The response model for the list job operation. */
export interface JobListResult {
  readonly nextLink?: string;
  readonly value?: readonly Job[];
}

/** The parameters supplied to the create job operation. */
export interface JobCreateProperties {
  readonly parameters?: Record<string, string>;
  readonly runOn?: string;
  readonly runbook: RunbookAssociationProperty;
}

/** The parameters supplied to the create job operation. */
export interface JobCreateParameters {
  readonly properties: JobCreateProperties;
}

/** Definition of the job stream. */
export interface JobStreamProperties {
  readonly jobStreamId?: string;
  readonly streamText?: string;
  readonly streamType?: JobStreamType;
  readonly summary?: string;
  readonly time?: string;
  readonly value?: Record<string, object>;
}

/** Definition of the job stream. */
export interface JobStream {
  readonly id?: string;
  readonly properties?: JobStreamProperties;
}

/** The response model for the list job stream operation. */
export interface JobStreamListResult {
  readonly nextLink?: string;
  readonly value?: readonly JobStream[];
}

/** Common path parameters identifying an automation account. */
export interface AccountParams {
  subscriptionId: string;
  resourceGroupName: string;
  automationAccountName: string;
  apiVersion?: string;
}

/** Path parameters identifying a single job. */
export interface JobParams extends AccountParams {
  jobId: string;
}

/** Path parameters identifying a single job stream. */
export interface JobStreamParams extends JobParams {
  jobStreamId: string;
}

/** Options accepted by `jobListByAutomationAccount`. */
export interface JobListParams extends AccountParams {
  filter?: string;
}

/** Constructor options for {@link AutomationJobClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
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

/** Error description returned by the Automation resource provider. */
export interface ErrorDefinition {
  readonly code?: string;
  readonly message?: string;
}

/** Raw error payload of an operation failure. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2015-10-31";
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
 * Typed client for the Azure Automation Job Resource Provider.
 *
 * @example
 * const client = new AutomationJobClient({ accessToken: token });
 * const jobs = await client.jobListByAutomationAccount({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   automationAccountName: "account",
 * });
 */
export class AutomationJobClient {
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

  /** `GET .../jobs` — retrieve a list of jobs. */
  async jobListByAutomationAccount(
    params: JobListParams,
    options: RequestOptions = {}
  ): Promise<JobListResult> {
    return this.request<JobListResult>(
      "GET",
      this.jobsPath(params),
      { "$filter": params.filter, "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../jobs/{jobId}` — retrieve the job identified by job id. */
  async jobGet(params: JobParams, options: RequestOptions = {}): Promise<Job> {
    return this.request<Job>(
      "GET",
      this.jobPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../jobs/{jobId}` — create a job of the runbook. */
  async jobCreate(
    params: JobParams & { body: JobCreateParameters },
    options: RequestOptions = {}
  ): Promise<Job> {
    return this.request<Job>(
      "PUT",
      this.jobPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `GET .../jobs/{jobId}/output` — retrieve the job output identified by job id. */
  async jobGetOutput(params: JobParams, options: RequestOptions = {}): Promise<string> {
    return this.request<string>(
      "GET",
      `${this.jobPath(params)}/output`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../jobs/{jobId}/resume` — resume the job identified by jobId. */
  async jobResume(params: JobParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "POST",
      `${this.jobPath(params)}/resume`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../jobs/{jobId}/runbookContent` — retrieve the runbook content of the job. */
  async jobGetRunbookContent(params: JobParams, options: RequestOptions = {}): Promise<string> {
    return this.request<string>(
      "GET",
      `${this.jobPath(params)}/runbookContent`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../jobs/{jobId}/stop` — stop the job identified by jobId. */
  async jobStop(params: JobParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "POST",
      `${this.jobPath(params)}/stop`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../jobs/{jobId}/streams` — retrieve a list of job streams. */
  async jobStreamListByJob(
    params: JobParams & { filter?: string },
    options: RequestOptions = {}
  ): Promise<JobStreamListResult> {
    return this.request<JobStreamListResult>(
      "GET",
      `${this.jobPath(params)}/streams`,
      { "$filter": params.filter, "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../jobs/{jobId}/streams/{jobStreamId}` — retrieve the job stream. */
  async jobStreamGet(params: JobStreamParams, options: RequestOptions = {}): Promise<JobStream> {
    const path = `${this.jobPath(params)}/streams/${encodeSegment(params.jobStreamId, "jobStreamId")}`;
    return this.request<JobStream>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../jobs/{jobId}/suspend` — suspend the job identified by jobId. */
  async jobSuspend(params: JobParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "POST",
      `${this.jobPath(params)}/suspend`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private jobsPath(params: AccountParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Automation/automationAccounts/" +
      `${encodeSegment(params.automationAccountName, "automationAccountName")}/jobs`
    );
  }

  private jobPath(params: JobParams): string {
    return `${this.jobsPath(params)}/${encodeSegment(params.jobId, "jobId")}`;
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

/** Convenience factory mirroring `new AutomationJobClient(options)`. */
export function createClient(options: ClientOptions = {}): AutomationJobClient {
  return new AutomationJobClient(options);
}
