/**
 * Zero-dependency TypeScript SDK for the Google Cloud Batch API v1
 * (`apisguru-apis-googleapis.com-batch-v1-openapi`).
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
  { method: "DELETE", path: "/v1/{name}", operationId: "batch.projects.locations.operations.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "batch.projects.locations.operations.get" },
  { method: "GET", path: "/v1/{name}/locations", operationId: "batch.projects.locations.list" },
  { method: "GET", path: "/v1/{name}/operations", operationId: "batch.projects.locations.operations.list" },
  { method: "POST", path: "/v1/{name}:cancel", operationId: "batch.projects.locations.operations.cancel" },
  { method: "GET", path: "/v1/{parent}/jobs", operationId: "batch.projects.locations.jobs.list" },
  { method: "POST", path: "/v1/{parent}/jobs", operationId: "batch.projects.locations.jobs.create" },
  { method: "POST", path: "/v1/{parent}/state:report", operationId: "batch.projects.locations.state.report" },
  { method: "GET", path: "/v1/{parent}/tasks", operationId: "batch.projects.locations.jobs.taskGroups.tasks.list" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON object payload. */
export type JsonObject = Record<string, unknown>;

/** Generic empty message returned by several operations. */
export type Empty = Record<string, unknown>;

/** The `google.rpc.Status` error model embedded in operations. */
export interface Status {
  readonly code?: number;
  readonly message?: string;
  readonly details?: readonly JsonObject[];
}

/** A long-running operation resource. */
export interface Operation {
  readonly name?: string;
  readonly done?: boolean;
  readonly error?: Status;
  readonly metadata?: JsonObject;
  readonly response?: JsonObject;
}

/** A Google Cloud location resource. */
export interface Location {
  readonly name?: string;
  readonly locationId?: string;
  readonly displayName?: string;
  readonly labels?: Record<string, string>;
  readonly metadata?: JsonObject;
}

/** Response of `GET /v1/{name}/locations`. */
export interface ListLocationsResponse {
  readonly locations?: readonly Location[];
  readonly nextPageToken?: string;
}

/** Response of `GET /v1/{name}/operations`. */
export interface ListOperationsResponse {
  readonly operations?: readonly Operation[];
  readonly nextPageToken?: string;
}

/** A Cloud Batch job resource. */
export interface Job {
  readonly name?: string;
  readonly uid?: string;
  readonly priority?: string;
  readonly createTime?: string;
  readonly updateTime?: string;
  readonly labels?: Record<string, string>;
  readonly taskGroups?: readonly JsonObject[];
  readonly status?: JsonObject;
}

/** Response of `GET /v1/{parent}/jobs`. */
export interface ListJobsResponse {
  readonly jobs?: readonly Job[];
  readonly nextPageToken?: string;
  readonly unreachable?: readonly string[];
}

/** A Cloud Batch task resource. */
export interface Task {
  readonly name?: string;
  readonly status?: JsonObject;
}

/** Response of `GET /v1/{parent}/tasks`. */
export interface ListTasksResponse {
  readonly tasks?: readonly Task[];
  readonly nextPageToken?: string;
  readonly unreachable?: readonly string[];
}

/** Response of `POST /v1/{parent}/state:report`. */
export interface ReportAgentStateResponse {
  readonly defaultReportInterval?: string;
  readonly minReportInterval?: string;
  readonly tasks?: readonly JsonObject[];
  readonly useBatchMonitoredResource?: boolean;
}

/** Query parameters shared by every operation of the API. */
export interface CommonParams {
  /** `$.xgafv` — V1 error format. */
  readonly xgafv?: "1" | "2";
  readonly accessToken?: string;
  readonly alt?: "json" | "media" | "proto";
  readonly callback?: string;
  readonly fields?: string;
  readonly key?: string;
  readonly oauthToken?: string;
  readonly prettyPrint?: boolean;
  readonly quotaUser?: string;
  readonly uploadType?: string;
  readonly uploadProtocol?: string;
}

/** Parameters of `DELETE /v1/{name}`. */
export interface DeleteOperationParams extends CommonParams {
  readonly reason?: string;
  readonly requestId?: string;
}

/** Parameters of `GET /v1/{name}/locations`. */
export interface ListLocationsParams extends CommonParams {
  readonly filter?: string;
  readonly pageSize?: number;
  readonly pageToken?: string;
}

/** Parameters of `GET /v1/{name}/operations`. */
export interface ListOperationsParams extends CommonParams {
  readonly filter?: string;
  readonly pageSize?: number;
  readonly pageToken?: string;
}

/** Parameters of `GET /v1/{parent}/jobs`. */
export interface ListJobsParams extends CommonParams {
  readonly filter?: string;
  readonly orderBy?: string;
  readonly pageSize?: number;
  readonly pageToken?: string;
}

/** Parameters of `POST /v1/{parent}/jobs`. */
export interface CreateJobParams extends CommonParams {
  readonly jobId?: string;
  readonly requestId?: string;
}

/** Parameters of `GET /v1/{parent}/tasks`. */
export interface ListTasksParams extends CommonParams {
  readonly filter?: string;
  readonly pageSize?: number;
  readonly pageToken?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent as the `Authorization` header. */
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

const DEFAULT_BASE_URL = "https://batch.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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
 * Encode one resource name as a safe relative path.
 * Slashes are preserved (Google resource names are hierarchical), while
 * traversal segments and dot segments are dropped (path-traversal hardened).
 */
export function encodePathValue(value: string): string {
  const segments = value
    .split("/")
    .filter((segment) => segment.length > 0 && segment !== "." && segment !== "..");
  if (segments.length === 0) {
    throw new Error("Path parameter must contain at least one non-empty segment");
  }
  return segments.map((segment) => encodeURIComponent(segment)).join("/");
}

function commonQuery(params: CommonParams): Record<string, QueryValue> {
  return {
    "$.xgafv": params.xgafv,
    access_token: params.accessToken,
    alt: params.alt,
    callback: params.callback,
    fields: params.fields,
    key: params.key,
    oauth_token: params.oauthToken,
    prettyPrint: params.prettyPrint,
    quotaUser: params.quotaUser,
    uploadType: params.uploadType,
    upload_protocol: params.uploadProtocol,
  };
}

function pageQuery(params: { filter?: string; pageSize?: number; pageToken?: string }): Record<string, QueryValue> {
  return { filter: params.filter, pageSize: params.pageSize, pageToken: params.pageToken };
}

/**
 * Typed client for the Google Cloud Batch API v1.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GOOGLE_TOKEN });
 * const jobs = await client.listJobs("projects/p/locations/us-central1");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for one endpoint path template. */
  buildUrl(template: string, pathValues: Record<string, string>, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const rendered = template.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
      const value = pathValues[key];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodePathValue(value);
    });
    const relative = rendered.startsWith("/") ? rendered : `/${rendered}`;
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

  /** `GET /v1/{name}` — latest state of a long-running operation. */
  async getOperation(name: string, params: CommonParams = {}, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>("GET", "/v1/{name}", { name }, commonQuery(params), undefined, options);
  }

  /** `DELETE /v1/{name}` — delete a long-running operation. */
  async deleteOperation(
    name: string,
    params: DeleteOperationParams = {},
    options: RequestOptions = {}
  ): Promise<Empty | undefined> {
    return this.request<Empty | undefined>(
      "DELETE",
      "/v1/{name}",
      { name },
      { ...commonQuery(params), reason: params.reason, requestId: params.requestId },
      undefined,
      options
    );
  }

  /** `GET /v1/{name}/locations` — list supported locations. */
  async listLocations(
    name: string,
    params: ListLocationsParams = {},
    options: RequestOptions = {}
  ): Promise<ListLocationsResponse> {
    return this.request<ListLocationsResponse>(
      "GET",
      "/v1/{name}/locations",
      { name },
      { ...commonQuery(params), ...pageQuery(params) },
      undefined,
      options
    );
  }

  /** `GET /v1/{name}/operations` — list operations matching a filter. */
  async listOperations(
    name: string,
    params: ListOperationsParams = {},
    options: RequestOptions = {}
  ): Promise<ListOperationsResponse> {
    return this.request<ListOperationsResponse>(
      "GET",
      "/v1/{name}/operations",
      { name },
      { ...commonQuery(params), ...pageQuery(params) },
      undefined,
      options
    );
  }

  /** `POST /v1/{name}:cancel` — start asynchronous cancellation of an operation. */
  async cancelOperation(
    name: string,
    body: JsonObject = {},
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Empty | undefined> {
    return this.request<Empty | undefined>(
      "POST",
      "/v1/{name}:cancel",
      { name },
      commonQuery(params),
      body,
      options
    );
  }

  /** `GET /v1/{parent}/jobs` — list jobs of a project within a region. */
  async listJobs(parent: string, params: ListJobsParams = {}, options: RequestOptions = {}): Promise<ListJobsResponse> {
    return this.request<ListJobsResponse>(
      "GET",
      "/v1/{parent}/jobs",
      { parent },
      { ...commonQuery(params), ...pageQuery(params), orderBy: params.orderBy },
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}/jobs` — create a job. */
  async createJob(
    parent: string,
    job: JsonObject = {},
    params: CreateJobParams = {},
    options: RequestOptions = {}
  ): Promise<Job> {
    return this.request<Job>(
      "POST",
      "/v1/{parent}/jobs",
      { parent },
      { ...commonQuery(params), jobId: params.jobId, requestId: params.requestId },
      job,
      options
    );
  }

  /** `POST /v1/{parent}/state:report` — report agent state and tasks. */
  async reportAgentState(
    parent: string,
    body: JsonObject = {},
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<ReportAgentStateResponse> {
    return this.request<ReportAgentStateResponse>(
      "POST",
      "/v1/{parent}/state:report",
      { parent },
      commonQuery(params),
      body,
      options
    );
  }

  /** `GET /v1/{parent}/tasks` — list tasks associated with a job. */
  async listTasks(
    parent: string,
    params: ListTasksParams = {},
    options: RequestOptions = {}
  ): Promise<ListTasksResponse> {
    return this.request<ListTasksResponse>(
      "GET",
      "/v1/{parent}/tasks",
      { parent },
      { ...commonQuery(params), ...pageQuery(params) },
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    template: string,
    pathValues: Record<string, string>,
    query: Record<string, QueryValue>,
    body: JsonObject | undefined,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(template, pathValues, query);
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
        if (this.accessToken) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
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
        throw new ApiError(`HTTP ${response.status} for ${method} ${template}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${template}`);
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
