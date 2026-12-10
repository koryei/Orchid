/**
 * Zero-dependency TypeScript SDK for the Google Cloud Dataflow API (v1b3)
 * (`apisguru-apis-googleapis.com-dataflow-v1b3-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Every operation defined in the OpenAPI document (100% parity). */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/v1b3/projects/{projectId}/WorkerMessages", operationId: "dataflow.projects.workerMessages" },
  { method: "GET", path: "/v1b3/projects/{projectId}/jobs", operationId: "dataflow.projects.jobs.list" },
  { method: "POST", path: "/v1b3/projects/{projectId}/jobs", operationId: "dataflow.projects.jobs.create" },
  { method: "GET", path: "/v1b3/projects/{projectId}/jobs/{jobId}", operationId: "dataflow.projects.jobs.get" },
  { method: "PUT", path: "/v1b3/projects/{projectId}/jobs/{jobId}", operationId: "dataflow.projects.jobs.update" },
  {
    method: "POST",
    path: "/v1b3/projects/{projectId}/jobs/{jobId}/debug/getConfig",
    operationId: "dataflow.projects.jobs.debug.getConfig",
  },
  {
    method: "POST",
    path: "/v1b3/projects/{projectId}/jobs/{jobId}/debug/sendCapture",
    operationId: "dataflow.projects.jobs.debug.sendCapture",
  },
  {
    method: "GET",
    path: "/v1b3/projects/{projectId}/jobs/{jobId}/messages",
    operationId: "dataflow.projects.jobs.messages.list",
  },
  {
    method: "GET",
    path: "/v1b3/projects/{projectId}/jobs/{jobId}/metrics",
    operationId: "dataflow.projects.jobs.getMetrics",
  },
  {
    method: "POST",
    path: "/v1b3/projects/{projectId}/jobs/{jobId}/workItems:lease",
    operationId: "dataflow.projects.jobs.workItems.lease",
  },
  {
    method: "POST",
    path: "/v1b3/projects/{projectId}/jobs/{jobId}/workItems:reportStatus",
    operationId: "dataflow.projects.jobs.workItems.reportStatus",
  },
  {
    method: "POST",
    path: "/v1b3/projects/{projectId}/jobs/{jobId}:snapshot",
    operationId: "dataflow.projects.jobs.snapshot",
  },
  { method: "GET", path: "/v1b3/projects/{projectId}/jobs:aggregated", operationId: "dataflow.projects.jobs.aggregated" },
  {
    method: "POST",
    path: "/v1b3/projects/{projectId}/locations/{location}/WorkerMessages",
    operationId: "dataflow.projects.locations.workerMessages",
  },
  {
    method: "POST",
    path: "/v1b3/projects/{projectId}/locations/{location}/flexTemplates:launch",
    operationId: "dataflow.projects.locations.flexTemplates.launch",
  },
  {
    method: "GET",
    path: "/v1b3/projects/{projectId}/locations/{location}/jobs",
    operationId: "dataflow.projects.locations.jobs.list",
  },
  {
    method: "POST",
    path: "/v1b3/projects/{projectId}/locations/{location}/jobs",
    operationId: "dataflow.projects.locations.jobs.create",
  },
  {
    method: "GET",
    path: "/v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}",
    operationId: "dataflow.projects.locations.jobs.get",
  },
  {
    method: "PUT",
    path: "/v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}",
    operationId: "dataflow.projects.locations.jobs.update",
  },
  {
    method: "POST",
    path: "/v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}/debug/getConfig",
    operationId: "dataflow.projects.locations.jobs.debug.getConfig",
  },
  {
    method: "POST",
    path: "/v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}/debug/sendCapture",
    operationId: "dataflow.projects.locations.jobs.debug.sendCapture",
  },
  {
    method: "GET",
    path: "/v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}/executionDetails",
    operationId: "dataflow.projects.locations.jobs.getExecutionDetails",
  },
  {
    method: "GET",
    path: "/v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}/messages",
    operationId: "dataflow.projects.locations.jobs.messages.list",
  },
  {
    method: "GET",
    path: "/v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}/metrics",
    operationId: "dataflow.projects.locations.jobs.getMetrics",
  },
  {
    method: "GET",
    path: "/v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}/snapshots",
    operationId: "dataflow.projects.locations.jobs.snapshots.list",
  },
  {
    method: "GET",
    path: "/v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}/stages/{stageId}/executionDetails",
    operationId: "dataflow.projects.locations.jobs.stages.getExecutionDetails",
  },
  {
    method: "POST",
    path: "/v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}/workItems:lease",
    operationId: "dataflow.projects.locations.jobs.workItems.lease",
  },
  {
    method: "POST",
    path: "/v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}/workItems:reportStatus",
    operationId: "dataflow.projects.locations.jobs.workItems.reportStatus",
  },
  {
    method: "POST",
    path: "/v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}:snapshot",
    operationId: "dataflow.projects.locations.jobs.snapshot",
  },
  {
    method: "GET",
    path: "/v1b3/projects/{projectId}/locations/{location}/snapshots",
    operationId: "dataflow.projects.locations.snapshots.list",
  },
  {
    method: "DELETE",
    path: "/v1b3/projects/{projectId}/locations/{location}/snapshots/{snapshotId}",
    operationId: "dataflow.projects.locations.snapshots.delete",
  },
  {
    method: "GET",
    path: "/v1b3/projects/{projectId}/locations/{location}/snapshots/{snapshotId}",
    operationId: "dataflow.projects.locations.snapshots.get",
  },
  {
    method: "POST",
    path: "/v1b3/projects/{projectId}/locations/{location}/templates",
    operationId: "dataflow.projects.locations.templates.create",
  },
  {
    method: "GET",
    path: "/v1b3/projects/{projectId}/locations/{location}/templates:get",
    operationId: "dataflow.projects.locations.templates.get",
  },
  {
    method: "POST",
    path: "/v1b3/projects/{projectId}/locations/{location}/templates:launch",
    operationId: "dataflow.projects.locations.templates.launch",
  },
  { method: "DELETE", path: "/v1b3/projects/{projectId}/snapshots", operationId: "dataflow.projects.deleteSnapshots" },
  { method: "GET", path: "/v1b3/projects/{projectId}/snapshots", operationId: "dataflow.projects.snapshots.list" },
  { method: "GET", path: "/v1b3/projects/{projectId}/snapshots/{snapshotId}", operationId: "dataflow.projects.snapshots.get" },
  { method: "POST", path: "/v1b3/projects/{projectId}/templates", operationId: "dataflow.projects.templates.create" },
  { method: "GET", path: "/v1b3/projects/{projectId}/templates:get", operationId: "dataflow.projects.templates.get" },
  { method: "POST", path: "/v1b3/projects/{projectId}/templates:launch", operationId: "dataflow.projects.templates.launch" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON payloads for request bodies and untyped responses. */
export type JsonObject = Record<string, unknown>;
export type JsonValue = JsonObject | readonly unknown[] | string | number | boolean | null;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional OAuth 2.0 access token sent as a Bearer credential. */
  accessToken?: string;
  /** Optional API key sent as the `key` query parameter. */
  apiKey?: string;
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

const DEFAULT_BASE_URL = "https://dataflow.googleapis.com/";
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

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Google Cloud Dataflow API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GOOGLE_TOKEN });
 * const jobs = await client.listJobs({ projectId: "my-project" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiKey = options.apiKey;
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
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `POST /v1b3/projects/{projectId}/WorkerMessages` */
  async workerMessages(
    params: { projectId: string },
    body?: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1b3/projects/{projectId}/WorkerMessages",
      { projectId: params.projectId },
      {},
      body,
      options
    );
  }

  /** `GET /v1b3/projects/{projectId}/jobs` */
  async listJobs(
    params: {
      projectId: string;
      filter?: string;
      location?: string;
      name?: string;
      pageSize?: number;
      pageToken?: string;
      view?: string;
    },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1b3/projects/{projectId}/jobs",
      { projectId: params.projectId },
      {
        filter: params.filter,
        location: params.location,
        name: params.name,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
        view: params.view,
      },
      undefined,
      options
    );
  }

  /** `POST /v1b3/projects/{projectId}/jobs` */
  async createJob(
    params: { projectId: string; location?: string; replaceJobId?: string; view?: string },
    body?: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1b3/projects/{projectId}/jobs",
      { projectId: params.projectId },
      { location: params.location, replaceJobId: params.replaceJobId, view: params.view },
      body,
      options
    );
  }

  /** `GET /v1b3/projects/{projectId}/jobs/{jobId}` */
  async getJob(
    params: { projectId: string; jobId: string; location?: string; view?: string },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1b3/projects/{projectId}/jobs/{jobId}",
      { projectId: params.projectId, jobId: params.jobId },
      { location: params.location, view: params.view },
      undefined,
      options
    );
  }

  /** `PUT /v1b3/projects/{projectId}/jobs/{jobId}` */
  async updateJob(
    params: { projectId: string; jobId: string; location?: string; updateMask?: string },
    body?: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "PUT",
      "/v1b3/projects/{projectId}/jobs/{jobId}",
      { projectId: params.projectId, jobId: params.jobId },
      { location: params.location, updateMask: params.updateMask },
      body,
      options
    );
  }

  /** `POST /v1b3/projects/{projectId}/jobs/{jobId}/debug/getConfig` */
  async getDebugConfig(
    params: { projectId: string; jobId: string },
    body?: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1b3/projects/{projectId}/jobs/{jobId}/debug/getConfig",
      { projectId: params.projectId, jobId: params.jobId },
      {},
      body,
      options
    );
  }

  /** `POST /v1b3/projects/{projectId}/jobs/{jobId}/debug/sendCapture` */
  async sendDebugCapture(
    params: { projectId: string; jobId: string },
    body?: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1b3/projects/{projectId}/jobs/{jobId}/debug/sendCapture",
      { projectId: params.projectId, jobId: params.jobId },
      {},
      body,
      options
    );
  }

  /** `GET /v1b3/projects/{projectId}/jobs/{jobId}/messages` */
  async listJobMessages(
    params: {
      projectId: string;
      jobId: string;
      endTime?: string;
      location?: string;
      minimumImportance?: string;
      pageSize?: number;
      pageToken?: string;
      startTime?: string;
    },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1b3/projects/{projectId}/jobs/{jobId}/messages",
      { projectId: params.projectId, jobId: params.jobId },
      {
        endTime: params.endTime,
        location: params.location,
        minimumImportance: params.minimumImportance,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
        startTime: params.startTime,
      },
      undefined,
      options
    );
  }

  /** `GET /v1b3/projects/{projectId}/jobs/{jobId}/metrics` */
  async getJobMetrics(
    params: { projectId: string; jobId: string; location?: string; startTime?: string },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1b3/projects/{projectId}/jobs/{jobId}/metrics",
      { projectId: params.projectId, jobId: params.jobId },
      { location: params.location, startTime: params.startTime },
      undefined,
      options
    );
  }

  /** `POST /v1b3/projects/{projectId}/jobs/{jobId}/workItems:lease` */
  async leaseWorkItems(
    params: { projectId: string; jobId: string },
    body?: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1b3/projects/{projectId}/jobs/{jobId}/workItems:lease",
      { projectId: params.projectId, jobId: params.jobId },
      {},
      body,
      options
    );
  }

  /** `POST /v1b3/projects/{projectId}/jobs/{jobId}/workItems:reportStatus` */
  async reportWorkItemStatus(
    params: { projectId: string; jobId: string },
    body?: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1b3/projects/{projectId}/jobs/{jobId}/workItems:reportStatus",
      { projectId: params.projectId, jobId: params.jobId },
      {},
      body,
      options
    );
  }

  /** `POST /v1b3/projects/{projectId}/jobs/{jobId}:snapshot` */
  async snapshotJob(
    params: { projectId: string; jobId: string },
    body?: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1b3/projects/{projectId}/jobs/{jobId}:snapshot",
      { projectId: params.projectId, jobId: params.jobId },
      {},
      body,
      options
    );
  }

  /** `GET /v1b3/projects/{projectId}/jobs:aggregated` */
  async aggregatedJobs(
    params: {
      projectId: string;
      filter?: string;
      location?: string;
      name?: string;
      pageSize?: number;
      pageToken?: string;
      view?: string;
    },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1b3/projects/{projectId}/jobs:aggregated",
      { projectId: params.projectId },
      {
        filter: params.filter,
        location: params.location,
        name: params.name,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
        view: params.view,
      },
      undefined,
      options
    );
  }

  /** `POST /v1b3/projects/{projectId}/locations/{location}/WorkerMessages` */
  async locationWorkerMessages(
    params: { projectId: string; location: string },
    body?: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1b3/projects/{projectId}/locations/{location}/WorkerMessages",
      { projectId: params.projectId, location: params.location },
      {},
      body,
      options
    );
  }

  /** `POST /v1b3/projects/{projectId}/locations/{location}/flexTemplates:launch` */
  async launchFlexTemplate(
    params: { projectId: string; location: string },
    body?: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1b3/projects/{projectId}/locations/{location}/flexTemplates:launch",
      { projectId: params.projectId, location: params.location },
      {},
      body,
      options
    );
  }

  /** `GET /v1b3/projects/{projectId}/locations/{location}/jobs` */
  async listLocationJobs(
    params: {
      projectId: string;
      location: string;
      filter?: string;
      name?: string;
      pageSize?: number;
      pageToken?: string;
      view?: string;
    },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1b3/projects/{projectId}/locations/{location}/jobs",
      { projectId: params.projectId, location: params.location },
      {
        filter: params.filter,
        name: params.name,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
        view: params.view,
      },
      undefined,
      options
    );
  }

  /** `POST /v1b3/projects/{projectId}/locations/{location}/jobs` */
  async createLocationJob(
    params: { projectId: string; location: string; replaceJobId?: string; view?: string },
    body?: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1b3/projects/{projectId}/locations/{location}/jobs",
      { projectId: params.projectId, location: params.location },
      { replaceJobId: params.replaceJobId, view: params.view },
      body,
      options
    );
  }

  /** `GET /v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}` */
  async getLocationJob(
    params: { projectId: string; location: string; jobId: string; view?: string },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}",
      { projectId: params.projectId, location: params.location, jobId: params.jobId },
      { view: params.view },
      undefined,
      options
    );
  }

  /** `PUT /v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}` */
  async updateLocationJob(
    params: { projectId: string; location: string; jobId: string; updateMask?: string },
    body?: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "PUT",
      "/v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}",
      { projectId: params.projectId, location: params.location, jobId: params.jobId },
      { updateMask: params.updateMask },
      body,
      options
    );
  }

  /** `POST /v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}/debug/getConfig` */
  async getLocationDebugConfig(
    params: { projectId: string; location: string; jobId: string },
    body?: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}/debug/getConfig",
      { projectId: params.projectId, location: params.location, jobId: params.jobId },
      {},
      body,
      options
    );
  }

  /** `POST /v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}/debug/sendCapture` */
  async sendLocationDebugCapture(
    params: { projectId: string; location: string; jobId: string },
    body?: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}/debug/sendCapture",
      { projectId: params.projectId, location: params.location, jobId: params.jobId },
      {},
      body,
      options
    );
  }

  /** `GET /v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}/executionDetails` */
  async getExecutionDetails(
    params: { projectId: string; location: string; jobId: string; pageSize?: number; pageToken?: string },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}/executionDetails",
      { projectId: params.projectId, location: params.location, jobId: params.jobId },
      { pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** `GET /v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}/messages` */
  async listLocationJobMessages(
    params: {
      projectId: string;
      location: string;
      jobId: string;
      endTime?: string;
      minimumImportance?: string;
      pageSize?: number;
      pageToken?: string;
      startTime?: string;
    },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}/messages",
      { projectId: params.projectId, location: params.location, jobId: params.jobId },
      {
        endTime: params.endTime,
        minimumImportance: params.minimumImportance,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
        startTime: params.startTime,
      },
      undefined,
      options
    );
  }

  /** `GET /v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}/metrics` */
  async getLocationJobMetrics(
    params: { projectId: string; location: string; jobId: string; startTime?: string },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}/metrics",
      { projectId: params.projectId, location: params.location, jobId: params.jobId },
      { startTime: params.startTime },
      undefined,
      options
    );
  }

  /** `GET /v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}/snapshots` */
  async listJobSnapshots(
    params: { projectId: string; location: string; jobId: string },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}/snapshots",
      { projectId: params.projectId, location: params.location, jobId: params.jobId },
      {},
      undefined,
      options
    );
  }

  /** `GET /v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}/stages/{stageId}/executionDetails` */
  async getStageExecutionDetails(
    params: {
      projectId: string;
      location: string;
      jobId: string;
      stageId: string;
      endTime?: string;
      pageSize?: number;
      pageToken?: string;
      startTime?: string;
    },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}/stages/{stageId}/executionDetails",
      {
        projectId: params.projectId,
        location: params.location,
        jobId: params.jobId,
        stageId: params.stageId,
      },
      {
        endTime: params.endTime,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
        startTime: params.startTime,
      },
      undefined,
      options
    );
  }

  /** `POST /v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}/workItems:lease` */
  async leaseLocationWorkItems(
    params: { projectId: string; location: string; jobId: string },
    body?: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}/workItems:lease",
      { projectId: params.projectId, location: params.location, jobId: params.jobId },
      {},
      body,
      options
    );
  }

  /** `POST /v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}/workItems:reportStatus` */
  async reportLocationWorkItemStatus(
    params: { projectId: string; location: string; jobId: string },
    body?: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}/workItems:reportStatus",
      { projectId: params.projectId, location: params.location, jobId: params.jobId },
      {},
      body,
      options
    );
  }

  /** `POST /v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}:snapshot` */
  async snapshotLocationJob(
    params: { projectId: string; location: string; jobId: string },
    body?: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}:snapshot",
      { projectId: params.projectId, location: params.location, jobId: params.jobId },
      {},
      body,
      options
    );
  }

  /** `GET /v1b3/projects/{projectId}/locations/{location}/snapshots` */
  async listLocationSnapshots(
    params: { projectId: string; location: string; jobId?: string },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1b3/projects/{projectId}/locations/{location}/snapshots",
      { projectId: params.projectId, location: params.location },
      { jobId: params.jobId },
      undefined,
      options
    );
  }

  /** `DELETE /v1b3/projects/{projectId}/locations/{location}/snapshots/{snapshotId}` */
  async deleteLocationSnapshot(
    params: { projectId: string; location: string; snapshotId: string },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "DELETE",
      "/v1b3/projects/{projectId}/locations/{location}/snapshots/{snapshotId}",
      { projectId: params.projectId, location: params.location, snapshotId: params.snapshotId },
      {},
      undefined,
      options
    );
  }

  /** `GET /v1b3/projects/{projectId}/locations/{location}/snapshots/{snapshotId}` */
  async getLocationSnapshot(
    params: { projectId: string; location: string; snapshotId: string },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1b3/projects/{projectId}/locations/{location}/snapshots/{snapshotId}",
      { projectId: params.projectId, location: params.location, snapshotId: params.snapshotId },
      {},
      undefined,
      options
    );
  }

  /** `POST /v1b3/projects/{projectId}/locations/{location}/templates` */
  async createLocationTemplateJob(
    params: { projectId: string; location: string },
    body?: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1b3/projects/{projectId}/locations/{location}/templates",
      { projectId: params.projectId, location: params.location },
      {},
      body,
      options
    );
  }

  /** `GET /v1b3/projects/{projectId}/locations/{location}/templates:get` */
  async getLocationTemplate(
    params: { projectId: string; location: string; gcsPath?: string; view?: string },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1b3/projects/{projectId}/locations/{location}/templates:get",
      { projectId: params.projectId, location: params.location },
      { gcsPath: params.gcsPath, view: params.view },
      undefined,
      options
    );
  }

  /** `POST /v1b3/projects/{projectId}/locations/{location}/templates:launch` */
  async launchLocationTemplate(
    params: {
      projectId: string;
      location: string;
      dynamicTemplateGcsPath?: string;
      dynamicTemplateStagingLocation?: string;
      gcsPath?: string;
      validateOnly?: boolean;
    },
    body?: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1b3/projects/{projectId}/locations/{location}/templates:launch",
      { projectId: params.projectId, location: params.location },
      {
        "dynamicTemplate.gcsPath": params.dynamicTemplateGcsPath,
        "dynamicTemplate.stagingLocation": params.dynamicTemplateStagingLocation,
        gcsPath: params.gcsPath,
        validateOnly: params.validateOnly,
      },
      body,
      options
    );
  }

  /** `DELETE /v1b3/projects/{projectId}/snapshots` */
  async deleteSnapshots(
    params: { projectId: string; location?: string; snapshotId?: string },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "DELETE",
      "/v1b3/projects/{projectId}/snapshots",
      { projectId: params.projectId },
      { location: params.location, snapshotId: params.snapshotId },
      undefined,
      options
    );
  }

  /** `GET /v1b3/projects/{projectId}/snapshots` */
  async listSnapshots(
    params: { projectId: string; jobId?: string; location?: string },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1b3/projects/{projectId}/snapshots",
      { projectId: params.projectId },
      { jobId: params.jobId, location: params.location },
      undefined,
      options
    );
  }

  /** `GET /v1b3/projects/{projectId}/snapshots/{snapshotId}` */
  async getSnapshot(
    params: { projectId: string; snapshotId: string; location?: string },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1b3/projects/{projectId}/snapshots/{snapshotId}",
      { projectId: params.projectId, snapshotId: params.snapshotId },
      { location: params.location },
      undefined,
      options
    );
  }

  /** `POST /v1b3/projects/{projectId}/templates` */
  async createTemplateJob(
    params: { projectId: string },
    body?: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1b3/projects/{projectId}/templates",
      { projectId: params.projectId },
      {},
      body,
      options
    );
  }

  /** `GET /v1b3/projects/{projectId}/templates:get` */
  async getTemplate(
    params: { projectId: string; gcsPath?: string; location?: string; view?: string },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1b3/projects/{projectId}/templates:get",
      { projectId: params.projectId },
      { gcsPath: params.gcsPath, location: params.location, view: params.view },
      undefined,
      options
    );
  }

  /** `POST /v1b3/projects/{projectId}/templates:launch` */
  async launchTemplate(
    params: {
      projectId: string;
      dynamicTemplateGcsPath?: string;
      dynamicTemplateStagingLocation?: string;
      gcsPath?: string;
      location?: string;
      validateOnly?: boolean;
    },
    body?: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1b3/projects/{projectId}/templates:launch",
      { projectId: params.projectId },
      {
        "dynamicTemplate.gcsPath": params.dynamicTemplateGcsPath,
        "dynamicTemplate.stagingLocation": params.dynamicTemplateStagingLocation,
        gcsPath: params.gcsPath,
        location: params.location,
        validateOnly: params.validateOnly,
      },
      body,
      options
    );
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: JsonObject | undefined,
    options: RequestOptions
  ): Promise<T> {
    const path = fillPath(pathTemplate, pathParams);
    const url = this.buildUrl(path, { ...query, key: this.apiKey });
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
