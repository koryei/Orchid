/**
 * Zero-dependency TypeScript SDK for the Azure Batch service data plane
 * (`apisguru-apis-azure.com-batch-batchservice-2019-08-01.10.0-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** HTTP method of a Batch operation. */
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD";

/** Error body returned by the Batch service. */
export interface BatchErrorBody {
  code?: string;
  message?: { value?: string; lang?: string };
  values?: { key?: string; value?: string }[];
}

/** Error envelope returned by the Batch service. */
export interface BatchError {
  error?: BatchErrorBody;
}

/** Constructor options for {@link BatchClient}. */
export interface ClientOptions {
  /** Batch account endpoint, e.g. `https://account.region.batch.azure.com`. */
  baseUrl?: string;
  /** Batch data-plane API version, defaults to `2019-08-01.10.0`. */
  apiVersion?: string;
  /** Bearer token or shared-key derived `Authorization` header value. */
  authorization?: string;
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
  /** Abort signal forwarded to the underlying request. */
  signal?: AbortSignal;
  /** Value for the `client-request-id` header. */
  clientRequestId?: string;
  /** Value for the `return-client-request-id` header. */
  returnClientRequestId?: boolean;
  /** Value for the `ocp-date` header. */
  ocpDate?: string;
  /** Value for the `timeout` query parameter. */
  timeout?: number;
}

/** Conditional-request options (`If-Match` family). */
export interface ConditionalOptions extends RequestOptions {
  ifMatch?: string;
  ifNoneMatch?: string;
  ifModifiedSince?: string;
  ifUnmodifiedSince?: string;
}

/** Options shared by every collection list operation. */
export interface ListOptions extends RequestOptions {
  filter?: string;
  select?: string;
  expand?: string;
  maxResults?: number;
}

/** Options of the file download operations. */
export interface FileContentOptions extends ConditionalOptions {
  ocpRange?: string;
}

/** Options of the file listing operations. */
export interface FileListOptions extends ListOptions {
  recursive?: boolean;
}

/** Options of the pool usage metrics operation. */
export interface PoolUsageMetricsOptions extends ListOptions {
  startTime?: string;
  endTime?: string;
}

/** OData collection envelope with an optional continuation link. */
export interface ODataListResult<T> {
  value?: T[];
  "odata.nextLink"?: string;
}

/** Application summary returned by the Batch service. */
export interface ApplicationSummary {
  id?: string;
  displayName?: string;
  versions?: string[];
}

/** A page of applications. */
export type ApplicationListResult = ODataListResult<ApplicationSummary>;

/** A Certificate summary. */
export interface CertificateSummary {
  thumbprint?: string;
  thumbprintAlgorithm?: string;
  url?: string;
  state?: string;
  stateTransitionTime?: string;
  previousState?: string;
  previousStateTransitionTime?: string;
  publicData?: string;
}

/** A page of Certificates. */
export type CertificateListResult = ODataListResult<CertificateSummary>;

/** Parameters used to add a Certificate. */
export interface CertificateAddParameter {
  thumbprint: string;
  thumbprintAlgorithm: string;
  data: string;
  certificateFormat?: "pfx" | "cer";
  password?: string;
}

/** A full Certificate resource. */
export interface Certificate extends CertificateSummary {
  deleteCertificateError?: unknown;
}

/** Task counts of a Job. */
export interface TaskCounts {
  active?: number;
  running?: number;
  completed?: number;
  succeeded?: number;
  failed?: number;
}

/** A page of Compute Nodes grouped by Pool. */
export type PoolNodeCountsListResult = ODataListResult<Record<string, unknown>>;

/** Statistics of a Pool for the lifetime of the account. */
export interface PoolStatistics {
  url?: string;
  startTime?: string;
  lastUpdateTime?: string;
  usageStats?: { totalCoreHours?: number; dataIngressGiB?: number; dataEgressGiB?: number };
  resourceStats?: Record<string, unknown>;
}

/** Statistics of a Job for the lifetime of the account. */
export interface JobStatistics {
  url?: string;
  startTime?: string;
  lastUpdateTime?: string;
  usageStats?: { totalCoreHours?: number };
  resourceStats?: Record<string, unknown>;
}

/** Any JSON body accepted by the Batch service for a given operation. */
export type BatchBody = Record<string, unknown>;

/** Result of an operation without a JSON response body. */
export interface EmptyResult {
  readonly status: number;
  readonly headers: Headers;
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

/** Default Batch data-plane API version. */
export const DEFAULT_API_VERSION = "2019-08-01.10.0";

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string | number | boolean): string {
  const raw = String(value);
  if (/[\r\n]/.test(raw)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  if (raw.includes("..") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, contentType: string | null, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  const isJson = contentType === null || contentType.toLowerCase().includes("json");
  if (!isJson) {
    return text;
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

function applyCommonHeaders(headers: Headers, options: RequestOptions): void {
  if (options.clientRequestId) headers.set("client-request-id", sanitizeHeaderValue(options.clientRequestId));
  if (options.returnClientRequestId !== undefined) {
    headers.set("return-client-request-id", String(options.returnClientRequestId));
  }
  if (options.ocpDate) headers.set("ocp-date", sanitizeHeaderValue(options.ocpDate));
}

function applyConditionalHeaders(headers: Headers, options: ConditionalOptions): void {
  applyCommonHeaders(headers, options);
  if (options.ifMatch) headers.set("If-Match", sanitizeHeaderValue(options.ifMatch));
  if (options.ifNoneMatch) headers.set("If-None-Match", sanitizeHeaderValue(options.ifNoneMatch));
  if (options.ifModifiedSince) headers.set("If-Modified-Since", sanitizeHeaderValue(options.ifModifiedSince));
  if (options.ifUnmodifiedSince) headers.set("If-Unmodified-Since", sanitizeHeaderValue(options.ifUnmodifiedSince));
}

function listQuery(options: ListOptions): Record<string, QueryValue> {
  return {
    $filter: options.filter,
    $select: options.select,
    $expand: options.expand,
    maxresults: options.maxResults,
    timeout: options.timeout,
  };
}

function certKey(thumbprintAlgorithm: string, thumbprint: string): string {
  return `certificates(thumbprintAlgorithm=${encodeSegment(thumbprintAlgorithm)},thumbprint=${encodeSegment(
    thumbprint
  )})`;
}

/**
 * Typed client for the Azure Batch data plane.
 *
 * @example
 * const client = new BatchClient({ baseUrl: "https://acct.region.batch.azure.com", authorization: token });
 * const jobs = await client.jobList();
 */
export class BatchClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly authorization: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? "https://batch.azure.com";
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.authorization = options.authorization;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Low-level request used by every typed method. */
  async request<T>(
    method: HttpMethod,
    path: string,
    query: Record<string, QueryValue> = {},
    body?: unknown,
    options: ConditionalOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(path, { ...query, timeout: options.timeout });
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
        if (this.authorization) {
          headers.set("Authorization", sanitizeHeaderValue(this.authorization));
        }
        headers.set("Accept", "application/json");
        headers.set("ocp-date", options.ocpDate ?? new Date().toUTCString());
        applyConditionalHeaders(headers, options);
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json; odata=minimalmetadata");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.headers.get("content-type"), response.ok);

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
    const retryAfter = Number(response.headers.get("retry-after") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  private async empty(
    method: HttpMethod,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: ConditionalOptions
  ): Promise<EmptyResult> {
    const url = this.buildUrl(path, { ...query, timeout: options.timeout });
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) headers.set(key, sanitizeHeaderValue(value));
    if (this.authorization) headers.set("Authorization", sanitizeHeaderValue(this.authorization));
    headers.set("ocp-date", options.ocpDate ?? new Date().toUTCString());
    applyConditionalHeaders(headers, options);
    let payload: string | undefined;
    if (body !== undefined) {
      headers.set("Content-Type", "application/json; odata=minimalmetadata");
      payload = JSON.stringify(body);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, {
        method,
        headers,
        body: payload,
        signal: options.signal ?? controller.signal,
      });
      if (!response.ok) {
        const text = await response.text();
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          parseBody(text, response.headers.get("content-type"), false)
        );
      }
      return { status: response.status, headers: response.headers };
    } finally {
      clearTimeout(timer);
    }
  }

  // ---------------------------------------------------------------- Applications
  /** `GET /applications` — lists all Applications available in the Account. */
  async applicationList(options: ListOptions = {}): Promise<ApplicationListResult> {
    return this.request<ApplicationListResult>("GET", "/applications", listQuery(options), undefined, options);
  }

  /** `GET /applications/{applicationId}` — gets information about one Application. */
  async applicationGet(applicationId: string, options: RequestOptions = {}): Promise<ApplicationSummary> {
    return this.request<ApplicationSummary>(
      "GET",
      `/applications/${encodeSegment(applicationId)}`,
      { timeout: options.timeout },
      undefined,
      options
    );
  }

  // ---------------------------------------------------------------- Certificates
  /** `GET /certificates` — lists all Certificates added to the Account. */
  async certificateList(options: ListOptions = {}): Promise<CertificateListResult> {
    return this.request<CertificateListResult>("GET", "/certificates", listQuery(options), undefined, options);
  }

  /** `POST /certificates` — adds a Certificate to the Account. */
  async certificateAdd(body: CertificateAddParameter, options: RequestOptions = {}): Promise<EmptyResult> {
    return this.empty("POST", "/certificates", { timeout: options.timeout }, body, options);
  }

  /** `GET /certificates(thumbprintAlgorithm=...,thumbprint=...)` — gets one Certificate. */
  async certificateGet(
    thumbprintAlgorithm: string,
    thumbprint: string,
    options: ListOptions = {}
  ): Promise<Certificate> {
    return this.request<Certificate>(
      "GET",
      `/${certKey(thumbprintAlgorithm, thumbprint)}`,
      { $select: options.select, timeout: options.timeout },
      undefined,
      options
    );
  }

  /** `DELETE /certificates(thumbprintAlgorithm=...,thumbprint=...)` — deletes a Certificate. */
  async certificateDelete(
    thumbprintAlgorithm: string,
    thumbprint: string,
    options: ConditionalOptions = {}
  ): Promise<EmptyResult> {
    return this.empty(
      "DELETE",
      `/${certKey(thumbprintAlgorithm, thumbprint)}`,
      { timeout: options.timeout },
      undefined,
      options
    );
  }

  /** `POST /certificates(...)/canceldelete` — cancels a failed Certificate deletion. */
  async certificateCancelDeletion(
    thumbprintAlgorithm: string,
    thumbprint: string,
    options: RequestOptions = {}
  ): Promise<EmptyResult> {
    return this.empty(
      "POST",
      `/${certKey(thumbprintAlgorithm, thumbprint)}/canceldelete`,
      { timeout: options.timeout },
      undefined,
      options
    );
  }

  // ---------------------------------------------------------------- Jobs
  /** `GET /jobs` — lists all Jobs in the Account. */
  async jobList(options: ListOptions = {}): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>("GET", "/jobs", listQuery(options), undefined, options);
  }

  /** `POST /jobs` — adds a Job to the Account. */
  async jobAdd(body: BatchBody, options: RequestOptions = {}): Promise<EmptyResult> {
    return this.empty("POST", "/jobs", { timeout: options.timeout }, body, options);
  }

  /** `GET /jobs/{jobId}` — gets information about a Job. */
  async jobGet(jobId: string, options: ListOptions = {}): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>(
      "GET",
      `/jobs/${encodeSegment(jobId)}`,
      { $select: options.select, $expand: options.expand, timeout: options.timeout },
      undefined,
      options
    );
  }

  /** `PUT /jobs/{jobId}` — fully replaces the updatable Job properties. */
  async jobUpdate(jobId: string, body: BatchBody, options: ConditionalOptions = {}): Promise<EmptyResult> {
    return this.empty("PUT", `/jobs/${encodeSegment(jobId)}`, { timeout: options.timeout }, body, options);
  }

  /** `PATCH /jobs/{jobId}` — replaces only the specified Job properties. */
  async jobPatch(jobId: string, body: BatchBody, options: ConditionalOptions = {}): Promise<EmptyResult> {
    return this.empty("PATCH", `/jobs/${encodeSegment(jobId)}`, { timeout: options.timeout }, body, options);
  }

  /** `DELETE /jobs/{jobId}` — deletes a Job and all of its Tasks. */
  async jobDelete(jobId: string, options: ConditionalOptions = {}): Promise<EmptyResult> {
    return this.empty("DELETE", `/jobs/${encodeSegment(jobId)}`, { timeout: options.timeout }, undefined, options);
  }

  /** `POST /jobs/{jobId}/disable` — disables a Job. */
  async jobDisable(jobId: string, body: BatchBody, options: ConditionalOptions = {}): Promise<EmptyResult> {
    return this.empty("POST", `/jobs/${encodeSegment(jobId)}/disable`, { timeout: options.timeout }, body, options);
  }

  /** `POST /jobs/{jobId}/enable` — enables a Job. */
  async jobEnable(jobId: string, options: ConditionalOptions = {}): Promise<EmptyResult> {
    return this.empty("POST", `/jobs/${encodeSegment(jobId)}/enable`, { timeout: options.timeout }, undefined, options);
  }

  /** `POST /jobs/{jobId}/terminate` — terminates a Job. */
  async jobTerminate(
    jobId: string,
    body: BatchBody | undefined,
    options: ConditionalOptions = {}
  ): Promise<EmptyResult> {
    return this.empty("POST", `/jobs/${encodeSegment(jobId)}/terminate`, { timeout: options.timeout }, body, options);
  }

  /** `GET /jobs/{jobId}/jobpreparationandreleasetaskstatus` — lists Job prep/release statuses. */
  async jobListPreparationAndReleaseTaskStatus(
    jobId: string,
    options: ListOptions = {}
  ): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>(
      "GET",
      `/jobs/${encodeSegment(jobId)}/jobpreparationandreleasetaskstatus`,
      listQuery(options),
      undefined,
      options
    );
  }

  /** `GET /jobs/{jobId}/taskcounts` — gets the Task counts of a Job. */
  async jobGetTaskCounts(jobId: string, options: RequestOptions = {}): Promise<TaskCounts> {
    return this.request<TaskCounts>(
      "GET",
      `/jobs/${encodeSegment(jobId)}/taskcounts`,
      { timeout: options.timeout },
      undefined,
      options
    );
  }

  /** `GET /lifetimejobstats` — gets lifetime Job statistics. */
  async jobGetAllLifetimeStatistics(options: RequestOptions = {}): Promise<JobStatistics> {
    return this.request<JobStatistics>(
      "GET",
      "/lifetimejobstats",
      { timeout: options.timeout },
      undefined,
      options
    );
  }

  /** `GET /jobschedules/{jobScheduleId}/jobs` — lists Jobs created under a Job Schedule. */
  async jobListFromJobSchedule(jobScheduleId: string, options: ListOptions = {}): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>(
      "GET",
      `/jobschedules/${encodeSegment(jobScheduleId)}/jobs`,
      listQuery(options),
      undefined,
      options
    );
  }

  // ---------------------------------------------------------------- Job schedules
  /** `GET /jobschedules` — lists all Job Schedules in the Account. */
  async jobScheduleList(options: ListOptions = {}): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>("GET", "/jobschedules", listQuery(options), undefined, options);
  }

  /** `POST /jobschedules` — adds a Job Schedule. */
  async jobScheduleAdd(body: BatchBody, options: RequestOptions = {}): Promise<EmptyResult> {
    return this.empty("POST", "/jobschedules", { timeout: options.timeout }, body, options);
  }

  /** `GET /jobschedules/{jobScheduleId}` — gets a Job Schedule. */
  async jobScheduleGet(jobScheduleId: string, options: ListOptions = {}): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>(
      "GET",
      `/jobschedules/${encodeSegment(jobScheduleId)}`,
      { $select: options.select, $expand: options.expand, timeout: options.timeout },
      undefined,
      options
    );
  }

  /** `PUT /jobschedules/{jobScheduleId}` — fully replaces updatable Job Schedule properties. */
  async jobScheduleUpdate(
    jobScheduleId: string,
    body: BatchBody,
    options: ConditionalOptions = {}
  ): Promise<EmptyResult> {
    return this.empty(
      "PUT",
      `/jobschedules/${encodeSegment(jobScheduleId)}`,
      { timeout: options.timeout },
      body,
      options
    );
  }

  /** `PATCH /jobschedules/{jobScheduleId}` — replaces only specified Job Schedule properties. */
  async jobSchedulePatch(
    jobScheduleId: string,
    body: BatchBody,
    options: ConditionalOptions = {}
  ): Promise<EmptyResult> {
    return this.empty(
      "PATCH",
      `/jobschedules/${encodeSegment(jobScheduleId)}`,
      { timeout: options.timeout },
      body,
      options
    );
  }

  /** `DELETE /jobschedules/{jobScheduleId}` — deletes a Job Schedule. */
  async jobScheduleDelete(jobScheduleId: string, options: ConditionalOptions = {}): Promise<EmptyResult> {
    return this.empty(
      "DELETE",
      `/jobschedules/${encodeSegment(jobScheduleId)}`,
      { timeout: options.timeout },
      undefined,
      options
    );
  }

  /** `HEAD /jobschedules/{jobScheduleId}` — checks whether a Job Schedule exists. */
  async jobScheduleExists(jobScheduleId: string, options: ConditionalOptions = {}): Promise<boolean> {
    try {
      await this.empty(
        "HEAD",
        `/jobschedules/${encodeSegment(jobScheduleId)}`,
        { timeout: options.timeout },
        undefined,
        options
      );
      return true;
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) return false;
      throw error;
    }
  }

  /** `POST /jobschedules/{jobScheduleId}/disable` — disables a Job Schedule. */
  async jobScheduleDisable(jobScheduleId: string, options: ConditionalOptions = {}): Promise<EmptyResult> {
    return this.empty(
      "POST",
      `/jobschedules/${encodeSegment(jobScheduleId)}/disable`,
      { timeout: options.timeout },
      undefined,
      options
    );
  }

  /** `POST /jobschedules/{jobScheduleId}/enable` — enables a Job Schedule. */
  async jobScheduleEnable(jobScheduleId: string, options: ConditionalOptions = {}): Promise<EmptyResult> {
    return this.empty(
      "POST",
      `/jobschedules/${encodeSegment(jobScheduleId)}/enable`,
      { timeout: options.timeout },
      undefined,
      options
    );
  }

  /** `POST /jobschedules/{jobScheduleId}/terminate` — terminates a Job Schedule. */
  async jobScheduleTerminate(jobScheduleId: string, options: ConditionalOptions = {}): Promise<EmptyResult> {
    return this.empty(
      "POST",
      `/jobschedules/${encodeSegment(jobScheduleId)}/terminate`,
      { timeout: options.timeout },
      undefined,
      options
    );
  }

  // ---------------------------------------------------------------- Tasks
  /** `GET /jobs/{jobId}/tasks` — lists all Tasks of a Job. */
  async taskList(jobId: string, options: ListOptions = {}): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>(
      "GET",
      `/jobs/${encodeSegment(jobId)}/tasks`,
      listQuery(options),
      undefined,
      options
    );
  }

  /** `POST /jobs/{jobId}/tasks` — adds a Task to a Job. */
  async taskAdd(jobId: string, body: BatchBody, options: RequestOptions = {}): Promise<EmptyResult> {
    return this.empty("POST", `/jobs/${encodeSegment(jobId)}/tasks`, { timeout: options.timeout }, body, options);
  }

  /** `POST /jobs/{jobId}/addtaskcollection` — adds a collection of Tasks to a Job. */
  async taskAddCollection(jobId: string, body: BatchBody, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>(
      "POST",
      `/jobs/${encodeSegment(jobId)}/addtaskcollection`,
      { timeout: options.timeout },
      body,
      options
    );
  }

  /** `GET /jobs/{jobId}/tasks/{taskId}` — gets information about a Task. */
  async taskGet(jobId: string, taskId: string, options: ListOptions = {}): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>(
      "GET",
      `/jobs/${encodeSegment(jobId)}/tasks/${encodeSegment(taskId)}`,
      { $select: options.select, $expand: options.expand, timeout: options.timeout },
      undefined,
      options
    );
  }

  /** `PUT /jobs/{jobId}/tasks/{taskId}` — updates the properties of a Task. */
  async taskUpdate(
    jobId: string,
    taskId: string,
    body: BatchBody,
    options: ConditionalOptions = {}
  ): Promise<EmptyResult> {
    return this.empty(
      "PUT",
      `/jobs/${encodeSegment(jobId)}/tasks/${encodeSegment(taskId)}`,
      { timeout: options.timeout },
      body,
      options
    );
  }

  /** `DELETE /jobs/{jobId}/tasks/{taskId}` — deletes a Task from a Job. */
  async taskDelete(jobId: string, taskId: string, options: ConditionalOptions = {}): Promise<EmptyResult> {
    return this.empty(
      "DELETE",
      `/jobs/${encodeSegment(jobId)}/tasks/${encodeSegment(taskId)}`,
      { timeout: options.timeout },
      undefined,
      options
    );
  }

  /** `POST /jobs/{jobId}/tasks/{taskId}/reactivate` — reactivates a completed Task. */
  async taskReactivate(jobId: string, taskId: string, options: ConditionalOptions = {}): Promise<EmptyResult> {
    return this.empty(
      "POST",
      `/jobs/${encodeSegment(jobId)}/tasks/${encodeSegment(taskId)}/reactivate`,
      { timeout: options.timeout },
      undefined,
      options
    );
  }

  /** `GET /jobs/{jobId}/tasks/{taskId}/subtasksinfo` — lists the subtasks of a multi-instance Task. */
  async taskListSubtasks(jobId: string, taskId: string, options: ListOptions = {}): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>(
      "GET",
      `/jobs/${encodeSegment(jobId)}/tasks/${encodeSegment(taskId)}/subtasksinfo`,
      { $select: options.select, timeout: options.timeout },
      undefined,
      options
    );
  }

  /** `POST /jobs/{jobId}/tasks/{taskId}/terminate` — terminates a Task. */
  async taskTerminate(jobId: string, taskId: string, options: ConditionalOptions = {}): Promise<EmptyResult> {
    return this.empty(
      "POST",
      `/jobs/${encodeSegment(jobId)}/tasks/${encodeSegment(taskId)}/terminate`,
      { timeout: options.timeout },
      undefined,
      options
    );
  }

  // ---------------------------------------------------------------- Files
  /** `GET /jobs/{jobId}/tasks/{taskId}/files` — lists files in a Task directory. */
  async fileListFromTask(jobId: string, taskId: string, options: FileListOptions = {}): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>(
      "GET",
      `/jobs/${encodeSegment(jobId)}/tasks/${encodeSegment(taskId)}/files`,
      { ...listQuery(options), recursive: options.recursive },
      undefined,
      options
    );
  }

  /** `GET /jobs/{jobId}/tasks/{taskId}/files/{filePath}` — gets the content of a Task file. */
  async fileGetFromTask(
    jobId: string,
    taskId: string,
    filePath: string,
    options: FileContentOptions = {}
  ): Promise<string> {
    return this.fileRequest(
      "GET",
      `/jobs/${encodeSegment(jobId)}/tasks/${encodeSegment(taskId)}/files/${encodeSegment(filePath)}`,
      options
    );
  }

  /** `HEAD /jobs/{jobId}/tasks/{taskId}/files/{filePath}` — gets the properties of a Task file. */
  async fileGetPropertiesFromTask(
    jobId: string,
    taskId: string,
    filePath: string,
    options: ConditionalOptions = {}
  ): Promise<EmptyResult> {
    return this.empty(
      "HEAD",
      `/jobs/${encodeSegment(jobId)}/tasks/${encodeSegment(taskId)}/files/${encodeSegment(filePath)}`,
      { timeout: options.timeout },
      undefined,
      options
    );
  }

  /** `DELETE /jobs/{jobId}/tasks/{taskId}/files/{filePath}` — deletes a Task file. */
  async fileDeleteFromTask(
    jobId: string,
    taskId: string,
    filePath: string,
    options: RequestOptions & { recursive?: boolean } = {}
  ): Promise<EmptyResult> {
    return this.empty(
      "DELETE",
      `/jobs/${encodeSegment(jobId)}/tasks/${encodeSegment(taskId)}/files/${encodeSegment(filePath)}`,
      { timeout: options.timeout, recursive: options.recursive },
      undefined,
      options
    );
  }

  /** `GET /pools/{poolId}/nodes/{nodeId}/files` — lists files in a Compute Node directory. */
  async fileListFromComputeNode(
    poolId: string,
    nodeId: string,
    options: FileListOptions = {}
  ): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>(
      "GET",
      `/pools/${encodeSegment(poolId)}/nodes/${encodeSegment(nodeId)}/files`,
      { ...listQuery(options), recursive: options.recursive },
      undefined,
      options
    );
  }

  /** `GET /pools/{poolId}/nodes/{nodeId}/files/{filePath}` — gets the content of a Compute Node file. */
  async fileGetFromComputeNode(
    poolId: string,
    nodeId: string,
    filePath: string,
    options: FileContentOptions = {}
  ): Promise<string> {
    return this.fileRequest(
      "GET",
      `/pools/${encodeSegment(poolId)}/nodes/${encodeSegment(nodeId)}/files/${encodeSegment(filePath)}`,
      options
    );
  }

  /** `HEAD /pools/{poolId}/nodes/{nodeId}/files/{filePath}` — gets the properties of a Compute Node file. */
  async fileGetPropertiesFromComputeNode(
    poolId: string,
    nodeId: string,
    filePath: string,
    options: ConditionalOptions = {}
  ): Promise<EmptyResult> {
    return this.empty(
      "HEAD",
      `/pools/${encodeSegment(poolId)}/nodes/${encodeSegment(nodeId)}/files/${encodeSegment(filePath)}`,
      { timeout: options.timeout },
      undefined,
      options
    );
  }

  /** `DELETE /pools/{poolId}/nodes/{nodeId}/files/{filePath}` — deletes a Compute Node file. */
  async fileDeleteFromComputeNode(
    poolId: string,
    nodeId: string,
    filePath: string,
    options: RequestOptions & { recursive?: boolean } = {}
  ): Promise<EmptyResult> {
    return this.empty(
      "DELETE",
      `/pools/${encodeSegment(poolId)}/nodes/${encodeSegment(nodeId)}/files/${encodeSegment(filePath)}`,
      { timeout: options.timeout, recursive: options.recursive },
      undefined,
      options
    );
  }

  private async fileRequest(method: HttpMethod, path: string, options: FileContentOptions): Promise<string> {
    const url = this.buildUrl(path, { timeout: options.timeout });
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) headers.set(key, sanitizeHeaderValue(value));
    if (this.authorization) headers.set("Authorization", sanitizeHeaderValue(this.authorization));
    applyConditionalHeaders(headers, options);
    if (options.ocpRange) headers.set("ocp-range", sanitizeHeaderValue(options.ocpRange));
    const response = await this.fetchFn(url, { method, headers, signal: options.signal });
    const text = await response.text();
    if (!response.ok) {
      throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, text);
    }
    return text;
  }

  // ---------------------------------------------------------------- Pools
  /** `GET /pools` — lists all Pools in the Account. */
  async poolList(options: ListOptions = {}): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>("GET", "/pools", listQuery(options), undefined, options);
  }

  /** `POST /pools` — adds a Pool to the Account. */
  async poolAdd(body: BatchBody, options: RequestOptions = {}): Promise<EmptyResult> {
    return this.empty("POST", "/pools", { timeout: options.timeout }, body, options);
  }

  /** `GET /pools/{poolId}` — gets information about a Pool. */
  async poolGet(poolId: string, options: ListOptions = {}): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>(
      "GET",
      `/pools/${encodeSegment(poolId)}`,
      { $select: options.select, $expand: options.expand, timeout: options.timeout },
      undefined,
      options
    );
  }

  /** `PATCH /pools/{poolId}` — replaces only the specified Pool properties. */
  async poolPatch(poolId: string, body: BatchBody, options: ConditionalOptions = {}): Promise<EmptyResult> {
    return this.empty("PATCH", `/pools/${encodeSegment(poolId)}`, { timeout: options.timeout }, body, options);
  }

  /** `DELETE /pools/{poolId}` — deletes a Pool from the Account. */
  async poolDelete(poolId: string, options: ConditionalOptions = {}): Promise<EmptyResult> {
    return this.empty("DELETE", `/pools/${encodeSegment(poolId)}`, { timeout: options.timeout }, undefined, options);
  }

  /** `HEAD /pools/{poolId}` — checks whether a Pool exists. */
  async poolExists(poolId: string, options: ConditionalOptions = {}): Promise<boolean> {
    try {
      await this.empty("HEAD", `/pools/${encodeSegment(poolId)}`, { timeout: options.timeout }, undefined, options);
      return true;
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) return false;
      throw error;
    }
  }

  /** `POST /pools/{poolId}/disableautoscale` — disables automatic scaling of a Pool. */
  async poolDisableAutoScale(poolId: string, options: RequestOptions = {}): Promise<EmptyResult> {
    return this.empty(
      "POST",
      `/pools/${encodeSegment(poolId)}/disableautoscale`,
      { timeout: options.timeout },
      undefined,
      options
    );
  }

  /** `POST /pools/{poolId}/enableautoscale` — enables automatic scaling of a Pool. */
  async poolEnableAutoScale(
    poolId: string,
    body: BatchBody,
    options: ConditionalOptions = {}
  ): Promise<EmptyResult> {
    return this.empty(
      "POST",
      `/pools/${encodeSegment(poolId)}/enableautoscale`,
      { timeout: options.timeout },
      body,
      options
    );
  }

  /** `POST /pools/{poolId}/evaluateautoscale` — evaluates an autoscale formula on a Pool. */
  async poolEvaluateAutoScale(poolId: string, body: BatchBody, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>(
      "POST",
      `/pools/${encodeSegment(poolId)}/evaluateautoscale`,
      { timeout: options.timeout },
      body,
      options
    );
  }

  /** `POST /pools/{poolId}/removenodes` — removes Compute Nodes from a Pool. */
  async poolRemoveNodes(poolId: string, body: BatchBody, options: ConditionalOptions = {}): Promise<EmptyResult> {
    return this.empty(
      "POST",
      `/pools/${encodeSegment(poolId)}/removenodes`,
      { timeout: options.timeout },
      body,
      options
    );
  }

  /** `POST /pools/{poolId}/resize` — resizes a Pool. */
  async poolResize(poolId: string, body: BatchBody, options: ConditionalOptions = {}): Promise<EmptyResult> {
    return this.empty("POST", `/pools/${encodeSegment(poolId)}/resize`, { timeout: options.timeout }, body, options);
  }

  /** `POST /pools/{poolId}/stopresize` — stops a Pool resize operation. */
  async poolStopResize(poolId: string, options: ConditionalOptions = {}): Promise<EmptyResult> {
    return this.empty(
      "POST",
      `/pools/${encodeSegment(poolId)}/stopresize`,
      { timeout: options.timeout },
      undefined,
      options
    );
  }

  /** `POST /pools/{poolId}/updateproperties` — updates Pool properties. */
  async poolUpdateProperties(poolId: string, body: BatchBody, options: RequestOptions = {}): Promise<EmptyResult> {
    return this.empty(
      "POST",
      `/pools/${encodeSegment(poolId)}/updateproperties`,
      { timeout: options.timeout },
      body,
      options
    );
  }

  /** `GET /lifetimepoolstats` — gets lifetime Pool statistics. */
  async poolGetAllLifetimeStatistics(options: RequestOptions = {}): Promise<PoolStatistics> {
    return this.request<PoolStatistics>("GET", "/lifetimepoolstats", { timeout: options.timeout }, undefined, options);
  }

  /** `GET /poolusagemetrics` — lists Pool usage metrics. */
  async poolListUsageMetrics(options: PoolUsageMetricsOptions = {}): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>(
      "GET",
      "/poolusagemetrics",
      { ...listQuery(options), starttime: options.startTime, endtime: options.endTime },
      undefined,
      options
    );
  }

  // ---------------------------------------------------------------- Compute nodes
  /** `GET /pools/{poolId}/nodes` — lists Compute Nodes in a Pool. */
  async computeNodeList(poolId: string, options: ListOptions = {}): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>(
      "GET",
      `/pools/${encodeSegment(poolId)}/nodes`,
      { $filter: options.filter, $select: options.select, maxresults: options.maxResults, timeout: options.timeout },
      undefined,
      options
    );
  }

  /** `GET /pools/{poolId}/nodes/{nodeId}` — gets information about a Compute Node. */
  async computeNodeGet(poolId: string, nodeId: string, options: ListOptions = {}): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>(
      "GET",
      `/pools/${encodeSegment(poolId)}/nodes/${encodeSegment(nodeId)}`,
      { $select: options.select, timeout: options.timeout },
      undefined,
      options
    );
  }

  /** `POST /pools/{poolId}/nodes/{nodeId}/disablescheduling` — disables Task scheduling on a node. */
  async computeNodeDisableScheduling(
    poolId: string,
    nodeId: string,
    body: BatchBody | undefined,
    options: RequestOptions = {}
  ): Promise<EmptyResult> {
    return this.empty(
      "POST",
      `/pools/${encodeSegment(poolId)}/nodes/${encodeSegment(nodeId)}/disablescheduling`,
      { timeout: options.timeout },
      body,
      options
    );
  }

  /** `POST /pools/{poolId}/nodes/{nodeId}/enablescheduling` — enables Task scheduling on a node. */
  async computeNodeEnableScheduling(poolId: string, nodeId: string, options: RequestOptions = {}): Promise<EmptyResult> {
    return this.empty(
      "POST",
      `/pools/${encodeSegment(poolId)}/nodes/${encodeSegment(nodeId)}/enablescheduling`,
      { timeout: options.timeout },
      undefined,
      options
    );
  }

  /** `GET /pools/{poolId}/nodes/{nodeId}/rdp` — gets the RDP file of a Compute Node. */
  async computeNodeGetRemoteDesktop(poolId: string, nodeId: string, options: RequestOptions = {}): Promise<string> {
    return this.fileRequest(
      "GET",
      `/pools/${encodeSegment(poolId)}/nodes/${encodeSegment(nodeId)}/rdp`,
      { timeout: options.timeout }
    );
  }

  /** `POST /pools/{poolId}/nodes/{nodeId}/reboot` — reboots a Compute Node. */
  async computeNodeReboot(
    poolId: string,
    nodeId: string,
    body: BatchBody | undefined,
    options: RequestOptions = {}
  ): Promise<EmptyResult> {
    return this.empty(
      "POST",
      `/pools/${encodeSegment(poolId)}/nodes/${encodeSegment(nodeId)}/reboot`,
      { timeout: options.timeout },
      body,
      options
    );
  }

  /** `POST /pools/{poolId}/nodes/{nodeId}/reimage` — reinstalls the OS on a Compute Node. */
  async computeNodeReimage(
    poolId: string,
    nodeId: string,
    body: BatchBody | undefined,
    options: RequestOptions = {}
  ): Promise<EmptyResult> {
    return this.empty(
      "POST",
      `/pools/${encodeSegment(poolId)}/nodes/${encodeSegment(nodeId)}/reimage`,
      { timeout: options.timeout },
      body,
      options
    );
  }

  /** `GET /pools/{poolId}/nodes/{nodeId}/remoteloginsettings` — gets remote login settings. */
  async computeNodeGetRemoteLoginSettings(
    poolId: string,
    nodeId: string,
    options: RequestOptions = {}
  ): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>(
      "GET",
      `/pools/${encodeSegment(poolId)}/nodes/${encodeSegment(nodeId)}/remoteloginsettings`,
      { timeout: options.timeout },
      undefined,
      options
    );
  }

  /** `POST /pools/{poolId}/nodes/{nodeId}/uploadbatchservicelogs` — uploads node logs. */
  async computeNodeUploadBatchServiceLogs(
    poolId: string,
    nodeId: string,
    body: BatchBody,
    options: RequestOptions = {}
  ): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>(
      "POST",
      `/pools/${encodeSegment(poolId)}/nodes/${encodeSegment(nodeId)}/uploadbatchservicelogs`,
      { timeout: options.timeout },
      body,
      options
    );
  }

  /** `POST /pools/{poolId}/nodes/{nodeId}/users` — adds a user account to a Compute Node. */
  async computeNodeAddUser(
    poolId: string,
    nodeId: string,
    body: BatchBody,
    options: RequestOptions = {}
  ): Promise<EmptyResult> {
    return this.empty(
      "POST",
      `/pools/${encodeSegment(poolId)}/nodes/${encodeSegment(nodeId)}/users`,
      { timeout: options.timeout },
      body,
      options
    );
  }

  /** `PUT /pools/{poolId}/nodes/{nodeId}/users/{userName}` — updates a user account on a node. */
  async computeNodeUpdateUser(
    poolId: string,
    nodeId: string,
    userName: string,
    body: BatchBody,
    options: RequestOptions = {}
  ): Promise<EmptyResult> {
    return this.empty(
      "PUT",
      `/pools/${encodeSegment(poolId)}/nodes/${encodeSegment(nodeId)}/users/${encodeSegment(userName)}`,
      { timeout: options.timeout },
      body,
      options
    );
  }

  /** `DELETE /pools/{poolId}/nodes/{nodeId}/users/{userName}` — deletes a user account from a node. */
  async computeNodeDeleteUser(
    poolId: string,
    nodeId: string,
    userName: string,
    options: RequestOptions = {}
  ): Promise<EmptyResult> {
    return this.empty(
      "DELETE",
      `/pools/${encodeSegment(poolId)}/nodes/${encodeSegment(nodeId)}/users/${encodeSegment(userName)}`,
      { timeout: options.timeout },
      undefined,
      options
    );
  }

  // ---------------------------------------------------------------- Account
  /** `GET /nodecounts` — lists Compute Node counts grouped by Pool. */
  async accountListPoolNodeCounts(options: ListOptions = {}): Promise<PoolNodeCountsListResult> {
    return this.request<PoolNodeCountsListResult>(
      "GET",
      "/nodecounts",
      { $filter: options.filter, maxresults: options.maxResults, timeout: options.timeout },
      undefined,
      options
    );
  }

  /** `GET /supportedimages` — lists the supported Virtual Machine images. */
  async accountListSupportedImages(options: ListOptions = {}): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>(
      "GET",
      "/supportedimages",
      { $filter: options.filter, maxresults: options.maxResults, timeout: options.timeout },
      undefined,
      options
    );
  }
}

/** Convenience factory mirroring `new BatchClient(options)`. */
export function createClient(options: ClientOptions = {}): BatchClient {
  return new BatchClient(options);
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/applications", operationId: "Application_List" },
  { method: "GET", path: "/applications/{applicationId}", operationId: "Application_Get" },
  { method: "GET", path: "/certificates", operationId: "Certificate_List" },
  { method: "POST", path: "/certificates", operationId: "Certificate_Add" },
  {
    method: "GET",
    path: "/certificates(thumbprintAlgorithm={thumbprintAlgorithm},thumbprint={thumbprint})",
    operationId: "Certificate_Get",
  },
  {
    method: "DELETE",
    path: "/certificates(thumbprintAlgorithm={thumbprintAlgorithm},thumbprint={thumbprint})",
    operationId: "Certificate_Delete",
  },
  {
    method: "POST",
    path: "/certificates(thumbprintAlgorithm={thumbprintAlgorithm},thumbprint={thumbprint})/canceldelete",
    operationId: "Certificate_CancelDeletion",
  },
  { method: "GET", path: "/jobs", operationId: "Job_List" },
  { method: "POST", path: "/jobs", operationId: "Job_Add" },
  { method: "GET", path: "/jobs/{jobId}", operationId: "Job_Get" },
  { method: "PUT", path: "/jobs/{jobId}", operationId: "Job_Update" },
  { method: "PATCH", path: "/jobs/{jobId}", operationId: "Job_Patch" },
  { method: "DELETE", path: "/jobs/{jobId}", operationId: "Job_Delete" },
  { method: "POST", path: "/jobs/{jobId}/addtaskcollection", operationId: "Task_AddCollection" },
  { method: "POST", path: "/jobs/{jobId}/disable", operationId: "Job_Disable" },
  { method: "POST", path: "/jobs/{jobId}/enable", operationId: "Job_Enable" },
  {
    method: "GET",
    path: "/jobs/{jobId}/jobpreparationandreleasetaskstatus",
    operationId: "Job_ListPreparationAndReleaseTaskStatus",
  },
  { method: "GET", path: "/jobs/{jobId}/taskcounts", operationId: "Job_GetTaskCounts" },
  { method: "GET", path: "/jobs/{jobId}/tasks", operationId: "Task_List" },
  { method: "POST", path: "/jobs/{jobId}/tasks", operationId: "Task_Add" },
  { method: "GET", path: "/jobs/{jobId}/tasks/{taskId}", operationId: "Task_Get" },
  { method: "PUT", path: "/jobs/{jobId}/tasks/{taskId}", operationId: "Task_Update" },
  { method: "DELETE", path: "/jobs/{jobId}/tasks/{taskId}", operationId: "Task_Delete" },
  { method: "GET", path: "/jobs/{jobId}/tasks/{taskId}/files", operationId: "File_ListFromTask" },
  { method: "GET", path: "/jobs/{jobId}/tasks/{taskId}/files/{filePath}", operationId: "File_GetFromTask" },
  { method: "DELETE", path: "/jobs/{jobId}/tasks/{taskId}/files/{filePath}", operationId: "File_DeleteFromTask" },
  {
    method: "HEAD",
    path: "/jobs/{jobId}/tasks/{taskId}/files/{filePath}",
    operationId: "File_GetPropertiesFromTask",
  },
  { method: "POST", path: "/jobs/{jobId}/tasks/{taskId}/reactivate", operationId: "Task_Reactivate" },
  { method: "GET", path: "/jobs/{jobId}/tasks/{taskId}/subtasksinfo", operationId: "Task_ListSubtasks" },
  { method: "POST", path: "/jobs/{jobId}/tasks/{taskId}/terminate", operationId: "Task_Terminate" },
  { method: "POST", path: "/jobs/{jobId}/terminate", operationId: "Job_Terminate" },
  { method: "GET", path: "/jobschedules", operationId: "JobSchedule_List" },
  { method: "POST", path: "/jobschedules", operationId: "JobSchedule_Add" },
  { method: "GET", path: "/jobschedules/{jobScheduleId}", operationId: "JobSchedule_Get" },
  { method: "PUT", path: "/jobschedules/{jobScheduleId}", operationId: "JobSchedule_Update" },
  { method: "PATCH", path: "/jobschedules/{jobScheduleId}", operationId: "JobSchedule_Patch" },
  { method: "DELETE", path: "/jobschedules/{jobScheduleId}", operationId: "JobSchedule_Delete" },
  { method: "HEAD", path: "/jobschedules/{jobScheduleId}", operationId: "JobSchedule_Exists" },
  { method: "POST", path: "/jobschedules/{jobScheduleId}/disable", operationId: "JobSchedule_Disable" },
  { method: "POST", path: "/jobschedules/{jobScheduleId}/enable", operationId: "JobSchedule_Enable" },
  { method: "GET", path: "/jobschedules/{jobScheduleId}/jobs", operationId: "Job_ListFromJobSchedule" },
  { method: "POST", path: "/jobschedules/{jobScheduleId}/terminate", operationId: "JobSchedule_Terminate" },
  { method: "GET", path: "/lifetimejobstats", operationId: "Job_GetAllLifetimeStatistics" },
  { method: "GET", path: "/lifetimepoolstats", operationId: "Pool_GetAllLifetimeStatistics" },
  { method: "GET", path: "/nodecounts", operationId: "Account_ListPoolNodeCounts" },
  { method: "GET", path: "/pools", operationId: "Pool_List" },
  { method: "POST", path: "/pools", operationId: "Pool_Add" },
  { method: "GET", path: "/pools/{poolId}", operationId: "Pool_Get" },
  { method: "PATCH", path: "/pools/{poolId}", operationId: "Pool_Patch" },
  { method: "DELETE", path: "/pools/{poolId}", operationId: "Pool_Delete" },
  { method: "HEAD", path: "/pools/{poolId}", operationId: "Pool_Exists" },
  { method: "POST", path: "/pools/{poolId}/disableautoscale", operationId: "Pool_DisableAutoScale" },
  { method: "POST", path: "/pools/{poolId}/enableautoscale", operationId: "Pool_EnableAutoScale" },
  { method: "POST", path: "/pools/{poolId}/evaluateautoscale", operationId: "Pool_EvaluateAutoScale" },
  { method: "GET", path: "/pools/{poolId}/nodes", operationId: "ComputeNode_List" },
  { method: "GET", path: "/pools/{poolId}/nodes/{nodeId}", operationId: "ComputeNode_Get" },
  { method: "POST", path: "/pools/{poolId}/nodes/{nodeId}/disablescheduling", operationId: "ComputeNode_DisableScheduling" },
  { method: "POST", path: "/pools/{poolId}/nodes/{nodeId}/enablescheduling", operationId: "ComputeNode_EnableScheduling" },
  { method: "GET", path: "/pools/{poolId}/nodes/{nodeId}/files", operationId: "File_ListFromComputeNode" },
  { method: "GET", path: "/pools/{poolId}/nodes/{nodeId}/files/{filePath}", operationId: "File_GetFromComputeNode" },
  {
    method: "DELETE",
    path: "/pools/{poolId}/nodes/{nodeId}/files/{filePath}",
    operationId: "File_DeleteFromComputeNode",
  },
  {
    method: "HEAD",
    path: "/pools/{poolId}/nodes/{nodeId}/files/{filePath}",
    operationId: "File_GetPropertiesFromComputeNode",
  },
  { method: "GET", path: "/pools/{poolId}/nodes/{nodeId}/rdp", operationId: "ComputeNode_GetRemoteDesktop" },
  { method: "POST", path: "/pools/{poolId}/nodes/{nodeId}/reboot", operationId: "ComputeNode_Reboot" },
  { method: "POST", path: "/pools/{poolId}/nodes/{nodeId}/reimage", operationId: "ComputeNode_Reimage" },
  {
    method: "GET",
    path: "/pools/{poolId}/nodes/{nodeId}/remoteloginsettings",
    operationId: "ComputeNode_GetRemoteLoginSettings",
  },
  {
    method: "POST",
    path: "/pools/{poolId}/nodes/{nodeId}/uploadbatchservicelogs",
    operationId: "ComputeNode_UploadBatchServiceLogs",
  },
  { method: "POST", path: "/pools/{poolId}/nodes/{nodeId}/users", operationId: "ComputeNode_AddUser" },
  { method: "PUT", path: "/pools/{poolId}/nodes/{nodeId}/users/{userName}", operationId: "ComputeNode_UpdateUser" },
  { method: "DELETE", path: "/pools/{poolId}/nodes/{nodeId}/users/{userName}", operationId: "ComputeNode_DeleteUser" },
  { method: "POST", path: "/pools/{poolId}/removenodes", operationId: "Pool_RemoveNodes" },
  { method: "POST", path: "/pools/{poolId}/resize", operationId: "Pool_Resize" },
  { method: "POST", path: "/pools/{poolId}/stopresize", operationId: "Pool_StopResize" },
  { method: "POST", path: "/pools/{poolId}/updateproperties", operationId: "Pool_UpdateProperties" },
  { method: "GET", path: "/poolusagemetrics", operationId: "Pool_ListUsageMetrics" },
  { method: "GET", path: "/supportedimages", operationId: "Account_ListSupportedImages" },
];
