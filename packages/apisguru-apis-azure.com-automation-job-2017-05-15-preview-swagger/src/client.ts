/**
 * Zero-dependency TypeScript SDK for the Azure Automation Job Resource Provider
 * (`apisguru-apis-azure.com-automation-job-2017-05-15-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Every `(METHOD, path)` pair defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/jobs",
    operationId: "Job_ListByAutomationAccount",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/jobs/{jobName}",
    operationId: "Job_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/jobs/{jobName}",
    operationId: "Job_Create",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/jobs/{jobName}/output",
    operationId: "Job_GetOutput",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/jobs/{jobName}/resume",
    operationId: "Job_Resume",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/jobs/{jobName}/runbookContent",
    operationId: "Job_GetRunbookContent",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/jobs/{jobName}/stop",
    operationId: "Job_Stop",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/jobs/{jobName}/streams",
    operationId: "JobStream_ListByJob",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/jobs/{jobName}/streams/{jobStreamId}",
    operationId: "JobStream_Get",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/jobs/{jobName}/suspend",
    operationId: "Job_Suspend",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The lifecycle status of an Automation job. */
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

/** The provisioning state of an Automation job. */
export type JobProvisioningState = "Failed" | "Succeeded" | "Suspended" | "Processing";

/** The type of a job stream record. */
export type JobStreamType = "Progress" | "Output" | "Warning" | "Error" | "Debug" | "Verbose" | "Any";

/** Runbook associated with a job. */
export interface RunbookAssociationProperty {
  readonly name?: string;
}

/** Core ARM resource properties shared by jobs and job collection items. */
export interface ArmResourceProperties {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Job collection item properties. */
export interface JobCollectionItemProperties {
  readonly creationTime?: string;
  readonly endTime?: string | null;
  readonly jobId?: string;
  readonly lastModifiedTime?: string | null;
  readonly provisioningState?: string;
  readonly runOn?: string;
  readonly runbook?: RunbookAssociationProperty;
  readonly startTime?: string | null;
  readonly status?: JobStatus;
}

/** One item of `Job_ListByAutomationAccount`. */
export interface JobCollectionItem extends ArmResourceProperties {
  readonly properties: JobCollectionItemProperties;
}

/** Definition of job properties. */
export interface JobProperties {
  readonly creationTime?: string;
  readonly endTime?: string | null;
  readonly exception?: string;
  readonly jobId?: string;
  readonly lastModifiedTime?: string | null;
  readonly lastStatusModifiedTime?: string | null;
  readonly parameters?: Record<string, string>;
  readonly provisioningState?: JobProvisioningState;
  readonly runOn?: string;
  readonly runbook?: RunbookAssociationProperty;
  readonly startTime?: string | null;
  readonly startedBy?: string;
  readonly status?: JobStatus;
  readonly statusDetails?: string;
}

/** Definition of the job resource. */
export interface Job extends ArmResourceProperties {
  readonly properties?: JobProperties;
}

/** Parameters supplied to `Job_Create`. */
export interface JobCreateProperties {
  readonly parameters?: Record<string, string>;
  readonly runOn?: string;
  readonly runbook?: RunbookAssociationProperty;
}

/** Body of `Job_Create`. */
export interface JobCreateParameters {
  readonly properties: JobCreateProperties;
}

/** Response model of `Job_ListByAutomationAccount`. */
export interface JobListResultV2 {
  readonly nextLink?: string;
  readonly value?: readonly JobCollectionItem[];
}

/** Definition of the job stream properties. */
export interface JobStreamProperties {
  readonly jobStreamId?: string;
  readonly streamText?: string;
  readonly streamType?: JobStreamType;
  readonly summary?: string;
  readonly time?: string;
  readonly value?: Record<string, object>;
}

/** Definition of the job stream resource. */
export interface JobStream {
  readonly id?: string;
  readonly properties?: JobStreamProperties;
}

/** Response model of `JobStream_ListByJob`. */
export interface JobStreamListResult {
  readonly nextLink?: string;
  readonly value?: readonly JobStream[];
}

/** Error payload returned by the Automation resource provider. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Constructor options for {@link OrchidClient}. */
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

/** Common parameters shared by every Automation job operation. */
export interface JobScopeParams {
  subscriptionId: string;
  resourceGroupName: string;
  automationAccountName: string;
  apiVersion?: string;
  clientRequestId?: string;
}

/** Parameters of `Job_ListByAutomationAccount`. */
export interface JobListParams extends JobScopeParams {
  filter?: string;
}

/** Parameters of `Job_Get`, `Job_Create` and the job action operations. */
export interface JobNameParams extends JobScopeParams {
  jobName: string;
}

/** Parameters of `JobStream_ListByJob`. */
export interface JobStreamListParams extends JobNameParams {
  filter?: string;
}

/** Parameters of `JobStream_Get`. */
export interface JobStreamGetParams extends JobNameParams {
  jobStreamId: string;
}

/** How a response body is decoded. */
export type ResponseType = "json" | "text";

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
const DEFAULT_API_VERSION = "2017-05-15-preview";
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

function parseBody(text: string, ok: boolean, responseType: ResponseType): unknown {
  if (responseType === "text") {
    return text;
  }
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
 * const client = new OrchidClient({ accessToken: token });
 * const jobs = await client.jobListByAutomationAccount({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   automationAccountName: "account",
 * });
 */
export class OrchidClient {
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
  ): Promise<JobListResultV2> {
    return this.request<JobListResultV2>(
      "GET",
      this.jobsPath(params),
      { "$filter": params.filter, "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      this.commonHeaders(params),
      options
    );
  }

  /** `GET .../jobs/{jobName}` — retrieve the job identified by job name. */
  async jobGet(params: JobNameParams, options: RequestOptions = {}): Promise<Job> {
    return this.request<Job>(
      "GET",
      this.jobPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      this.commonHeaders(params),
      options
    );
  }

  /** `PUT .../jobs/{jobName}` — create a job of the runbook. */
  async jobCreate(
    params: JobNameParams,
    body: JobCreateParameters,
    options: RequestOptions = {}
  ): Promise<Job> {
    return this.request<Job>(
      "PUT",
      this.jobPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      this.commonHeaders(params),
      options
    );
  }

  /** `GET .../jobs/{jobName}/output` — retrieve the job output as text. */
  async jobGetOutput(params: JobNameParams, options: RequestOptions = {}): Promise<string> {
    return this.request<string>(
      "GET",
      `${this.jobPath(params)}/output`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      this.commonHeaders(params, "text/plain"),
      options,
      "text"
    );
  }

  /** `GET .../jobs/{jobName}/runbookContent` — retrieve the job runbook content. */
  async jobGetRunbookContent(params: JobNameParams, options: RequestOptions = {}): Promise<string> {
    return this.request<string>(
      "GET",
      `${this.jobPath(params)}/runbookContent`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      this.commonHeaders(params),
      options
    );
  }

  /** `POST .../jobs/{jobName}/resume` — resume the job identified by job name. */
  async jobResume(params: JobNameParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "POST",
      `${this.jobPath(params)}/resume`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      this.commonHeaders(params),
      options
    );
  }

  /** `POST .../jobs/{jobName}/stop` — stop the job identified by job name. */
  async jobStop(params: JobNameParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "POST",
      `${this.jobPath(params)}/stop`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      this.commonHeaders(params),
      options
    );
  }

  /** `POST .../jobs/{jobName}/suspend` — suspend the job identified by job name. */
  async jobSuspend(params: JobNameParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "POST",
      `${this.jobPath(params)}/suspend`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      this.commonHeaders(params),
      options
    );
  }

  /** `GET .../jobs/{jobName}/streams` — retrieve a list of job streams. */
  async jobStreamListByJob(
    params: JobStreamListParams,
    options: RequestOptions = {}
  ): Promise<JobStreamListResult> {
    return this.request<JobStreamListResult>(
      "GET",
      `${this.jobPath(params)}/streams`,
      { "$filter": params.filter, "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      this.commonHeaders(params),
      options
    );
  }

  /** `GET .../jobs/{jobName}/streams/{jobStreamId}` — retrieve a job stream. */
  async jobStreamGet(params: JobStreamGetParams, options: RequestOptions = {}): Promise<JobStream> {
    return this.request<JobStream>(
      "GET",
      `${this.jobPath(params)}/streams/${encodeSegment(params.jobStreamId, "jobStreamId")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      this.commonHeaders(params),
      options
    );
  }

  private jobsPath(params: JobScopeParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      `/providers/Microsoft.Automation/automationAccounts/${encodeSegment(
        params.automationAccountName,
        "automationAccountName"
      )}/jobs`
    );
  }

  private jobPath(params: JobNameParams): string {
    return `${this.jobsPath(params)}/${encodeSegment(params.jobName, "jobName")}`;
  }

  private commonHeaders(params: JobScopeParams, accept = "application/json"): Record<string, string> {
    const headers: Record<string, string> = { Accept: accept };
    if (params.clientRequestId !== undefined) {
      headers["clientRequestId"] = params.clientRequestId;
    }
    return headers;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    extraHeaders: Record<string, string>,
    options: RequestOptions,
    responseType: ResponseType = "json"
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
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const raw = await response.text();
        const parsed = parseBody(raw, response.ok, responseType);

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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
