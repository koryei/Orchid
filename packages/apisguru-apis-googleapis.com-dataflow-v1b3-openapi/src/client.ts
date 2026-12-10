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

const BASE_URL = "https://dataflow.googleapis.com/";
const P = "/v1b3/projects/{projectId}";
const L = `${P}/locations/{location}`;
const J = `${P}/jobs`;
const LJ = `${L}/jobs`;
const JOB = `${J}/{jobId}`;
const LJOB = `${LJ}/{jobId}`;
const SNAP = `${P}/snapshots`;
const LSNAP = `${L}/snapshots`;
const TPL = `${P}/templates`;
const LTPL = `${L}/templates`;
const RETRYABLE = new Set<number>([429, 502, 503, 504]);

/** Query parameters whose wire name differs from the SDK parameter name. */
const ALIASES: Record<string, string> = {
  dynamicTemplateGcsPath: "dynamicTemplate.gcsPath",
  dynamicTemplateStagingLocation: "dynamicTemplate.stagingLocation",
};

/** Every operation defined in the OpenAPI document (100% parity). */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: `${P}/WorkerMessages`, operationId: "dataflow.projects.workerMessages" },
  { method: "GET", path: J, operationId: "dataflow.projects.jobs.list" },
  { method: "POST", path: J, operationId: "dataflow.projects.jobs.create" },
  { method: "GET", path: JOB, operationId: "dataflow.projects.jobs.get" },
  { method: "PUT", path: JOB, operationId: "dataflow.projects.jobs.update" },
  { method: "POST", path: `${JOB}/debug/getConfig`, operationId: "dataflow.projects.jobs.debug.getConfig" },
  { method: "POST", path: `${JOB}/debug/sendCapture`, operationId: "dataflow.projects.jobs.debug.sendCapture" },
  { method: "GET", path: `${JOB}/messages`, operationId: "dataflow.projects.jobs.messages.list" },
  { method: "GET", path: `${JOB}/metrics`, operationId: "dataflow.projects.jobs.getMetrics" },
  { method: "POST", path: `${JOB}/workItems:lease`, operationId: "dataflow.projects.jobs.workItems.lease" },
  {
    method: "POST",
    path: `${JOB}/workItems:reportStatus`,
    operationId: "dataflow.projects.jobs.workItems.reportStatus",
  },
  { method: "POST", path: `${JOB}:snapshot`, operationId: "dataflow.projects.jobs.snapshot" },
  { method: "GET", path: `${P}/jobs:aggregated`, operationId: "dataflow.projects.jobs.aggregated" },
  { method: "POST", path: `${L}/WorkerMessages`, operationId: "dataflow.projects.locations.workerMessages" },
  {
    method: "POST",
    path: `${L}/flexTemplates:launch`,
    operationId: "dataflow.projects.locations.flexTemplates.launch",
  },
  { method: "GET", path: LJ, operationId: "dataflow.projects.locations.jobs.list" },
  { method: "POST", path: LJ, operationId: "dataflow.projects.locations.jobs.create" },
  { method: "GET", path: LJOB, operationId: "dataflow.projects.locations.jobs.get" },
  { method: "PUT", path: LJOB, operationId: "dataflow.projects.locations.jobs.update" },
  {
    method: "POST",
    path: `${LJOB}/debug/getConfig`,
    operationId: "dataflow.projects.locations.jobs.debug.getConfig",
  },
  {
    method: "POST",
    path: `${LJOB}/debug/sendCapture`,
    operationId: "dataflow.projects.locations.jobs.debug.sendCapture",
  },
  {
    method: "GET",
    path: `${LJOB}/executionDetails`,
    operationId: "dataflow.projects.locations.jobs.getExecutionDetails",
  },
  { method: "GET", path: `${LJOB}/messages`, operationId: "dataflow.projects.locations.jobs.messages.list" },
  { method: "GET", path: `${LJOB}/metrics`, operationId: "dataflow.projects.locations.jobs.getMetrics" },
  { method: "GET", path: `${LJOB}/snapshots`, operationId: "dataflow.projects.locations.jobs.snapshots.list" },
  {
    method: "GET",
    path: `${LJOB}/stages/{stageId}/executionDetails`,
    operationId: "dataflow.projects.locations.jobs.stages.getExecutionDetails",
  },
  {
    method: "POST",
    path: `${LJOB}/workItems:lease`,
    operationId: "dataflow.projects.locations.jobs.workItems.lease",
  },
  {
    method: "POST",
    path: `${LJOB}/workItems:reportStatus`,
    operationId: "dataflow.projects.locations.jobs.workItems.reportStatus",
  },
  { method: "POST", path: `${LJOB}:snapshot`, operationId: "dataflow.projects.locations.jobs.snapshot" },
  { method: "GET", path: LSNAP, operationId: "dataflow.projects.locations.snapshots.list" },
  { method: "DELETE", path: `${LSNAP}/{snapshotId}`, operationId: "dataflow.projects.locations.snapshots.delete" },
  { method: "GET", path: `${LSNAP}/{snapshotId}`, operationId: "dataflow.projects.locations.snapshots.get" },
  { method: "POST", path: LTPL, operationId: "dataflow.projects.locations.templates.create" },
  { method: "GET", path: `${LTPL}:get`, operationId: "dataflow.projects.locations.templates.get" },
  { method: "POST", path: `${LTPL}:launch`, operationId: "dataflow.projects.locations.templates.launch" },
  { method: "DELETE", path: SNAP, operationId: "dataflow.projects.deleteSnapshots" },
  { method: "GET", path: SNAP, operationId: "dataflow.projects.snapshots.list" },
  { method: "GET", path: `${SNAP}/{snapshotId}`, operationId: "dataflow.projects.snapshots.get" },
  { method: "POST", path: TPL, operationId: "dataflow.projects.templates.create" },
  { method: "GET", path: `${TPL}:get`, operationId: "dataflow.projects.templates.get" },
  { method: "POST", path: `${TPL}:launch`, operationId: "dataflow.projects.templates.launch" },
];

function sanitize(value: string): string {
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
    this.baseUrl = options.baseUrl ?? BASE_URL;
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
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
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

  /** `POST /v1b3/projects/{projectId}/WorkerMessages` */
  workerMessages(p: { projectId: string }, body?: JsonObject, o: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", `${P}/WorkerMessages`, p, body, o);
  }

  /** `GET /v1b3/projects/{projectId}/jobs` */
  listJobs(
    p: {
      projectId: string;
      filter?: string;
      location?: string;
      name?: string;
      pageSize?: number;
      pageToken?: string;
      view?: string;
    },
    o: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("GET", J, p, undefined, o);
  }

  /** `POST /v1b3/projects/{projectId}/jobs` */
  createJob(
    p: { projectId: string; location?: string; replaceJobId?: string; view?: string },
    body?: JsonObject,
    o: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("POST", J, p, body, o);
  }

  /** `GET /v1b3/projects/{projectId}/jobs/{jobId}` */
  getJob(
    p: { projectId: string; jobId: string; location?: string; view?: string },
    o: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("GET", JOB, p, undefined, o);
  }

  /** `PUT /v1b3/projects/{projectId}/jobs/{jobId}` */
  updateJob(
    p: { projectId: string; jobId: string; location?: string; updateMask?: string },
    body?: JsonObject,
    o: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("PUT", JOB, p, body, o);
  }

  /** `POST /v1b3/projects/{projectId}/jobs/{jobId}/debug/getConfig` */
  getDebugConfig(p: { projectId: string; jobId: string }, body?: JsonObject, o: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", `${JOB}/debug/getConfig`, p, body, o);
  }

  /** `POST /v1b3/projects/{projectId}/jobs/{jobId}/debug/sendCapture` */
  sendDebugCapture(
    p: { projectId: string; jobId: string },
    body?: JsonObject,
    o: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("POST", `${JOB}/debug/sendCapture`, p, body, o);
  }

  /** `GET /v1b3/projects/{projectId}/jobs/{jobId}/messages` */
  listJobMessages(
    p: {
      projectId: string;
      jobId: string;
      endTime?: string;
      location?: string;
      minimumImportance?: string;
      pageSize?: number;
      pageToken?: string;
      startTime?: string;
    },
    o: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("GET", `${JOB}/messages`, p, undefined, o);
  }

  /** `GET /v1b3/projects/{projectId}/jobs/{jobId}/metrics` */
  getJobMetrics(
    p: { projectId: string; jobId: string; location?: string; startTime?: string },
    o: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("GET", `${JOB}/metrics`, p, undefined, o);
  }

  /** `POST /v1b3/projects/{projectId}/jobs/{jobId}/workItems:lease` */
  leaseWorkItems(p: { projectId: string; jobId: string }, body?: JsonObject, o: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", `${JOB}/workItems:lease`, p, body, o);
  }

  /** `POST /v1b3/projects/{projectId}/jobs/{jobId}/workItems:reportStatus` */
  reportWorkItemStatus(
    p: { projectId: string; jobId: string },
    body?: JsonObject,
    o: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("POST", `${JOB}/workItems:reportStatus`, p, body, o);
  }

  /** `POST /v1b3/projects/{projectId}/jobs/{jobId}:snapshot` */
  snapshotJob(p: { projectId: string; jobId: string }, body?: JsonObject, o: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", `${JOB}:snapshot`, p, body, o);
  }

  /** `GET /v1b3/projects/{projectId}/jobs:aggregated` */
  aggregatedJobs(
    p: {
      projectId: string;
      filter?: string;
      location?: string;
      name?: string;
      pageSize?: number;
      pageToken?: string;
      view?: string;
    },
    o: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("GET", `${P}/jobs:aggregated`, p, undefined, o);
  }

  /** `POST /v1b3/projects/{projectId}/locations/{location}/WorkerMessages` */
  locationWorkerMessages(
    p: { projectId: string; location: string },
    body?: JsonObject,
    o: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("POST", `${L}/WorkerMessages`, p, body, o);
  }

  /** `POST /v1b3/projects/{projectId}/locations/{location}/flexTemplates:launch` */
  launchFlexTemplate(
    p: { projectId: string; location: string },
    body?: JsonObject,
    o: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("POST", `${L}/flexTemplates:launch`, p, body, o);
  }

  /** `GET /v1b3/projects/{projectId}/locations/{location}/jobs` */
  listLocationJobs(
    p: {
      projectId: string;
      location: string;
      filter?: string;
      name?: string;
      pageSize?: number;
      pageToken?: string;
      view?: string;
    },
    o: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("GET", LJ, p, undefined, o);
  }

  /** `POST /v1b3/projects/{projectId}/locations/{location}/jobs` */
  createLocationJob(
    p: { projectId: string; location: string; replaceJobId?: string; view?: string },
    body?: JsonObject,
    o: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("POST", LJ, p, body, o);
  }

  /** `GET /v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}` */
  getLocationJob(
    p: { projectId: string; location: string; jobId: string; view?: string },
    o: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("GET", LJOB, p, undefined, o);
  }

  /** `PUT /v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}` */
  updateLocationJob(
    p: { projectId: string; location: string; jobId: string; updateMask?: string },
    body?: JsonObject,
    o: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("PUT", LJOB, p, body, o);
  }

  /** `POST /v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}/debug/getConfig` */
  getLocationDebugConfig(
    p: { projectId: string; location: string; jobId: string },
    body?: JsonObject,
    o: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("POST", `${LJOB}/debug/getConfig`, p, body, o);
  }

  /** `POST /v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}/debug/sendCapture` */
  sendLocationDebugCapture(
    p: { projectId: string; location: string; jobId: string },
    body?: JsonObject,
    o: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("POST", `${LJOB}/debug/sendCapture`, p, body, o);
  }

  /** `GET /v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}/executionDetails` */
  getExecutionDetails(
    p: { projectId: string; location: string; jobId: string; pageSize?: number; pageToken?: string },
    o: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("GET", `${LJOB}/executionDetails`, p, undefined, o);
  }

  /** `GET /v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}/messages` */
  listLocationJobMessages(
    p: {
      projectId: string;
      location: string;
      jobId: string;
      endTime?: string;
      minimumImportance?: string;
      pageSize?: number;
      pageToken?: string;
      startTime?: string;
    },
    o: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("GET", `${LJOB}/messages`, p, undefined, o);
  }

  /** `GET /v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}/metrics` */
  getLocationJobMetrics(
    p: { projectId: string; location: string; jobId: string; startTime?: string },
    o: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("GET", `${LJOB}/metrics`, p, undefined, o);
  }

  /** `GET /v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}/snapshots` */
  listJobSnapshots(
    p: { projectId: string; location: string; jobId: string },
    o: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("GET", `${LJOB}/snapshots`, p, undefined, o);
  }

  /** `GET /v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}/stages/{stageId}/executionDetails` */
  getStageExecutionDetails(
    p: {
      projectId: string;
      location: string;
      jobId: string;
      stageId: string;
      endTime?: string;
      pageSize?: number;
      pageToken?: string;
      startTime?: string;
    },
    o: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("GET", `${LJOB}/stages/{stageId}/executionDetails`, p, undefined, o);
  }

  /** `POST /v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}/workItems:lease` */
  leaseLocationWorkItems(
    p: { projectId: string; location: string; jobId: string },
    body?: JsonObject,
    o: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("POST", `${LJOB}/workItems:lease`, p, body, o);
  }

  /** `POST /v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}/workItems:reportStatus` */
  reportLocationWorkItemStatus(
    p: { projectId: string; location: string; jobId: string },
    body?: JsonObject,
    o: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("POST", `${LJOB}/workItems:reportStatus`, p, body, o);
  }

  /** `POST /v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}:snapshot` */
  snapshotLocationJob(
    p: { projectId: string; location: string; jobId: string },
    body?: JsonObject,
    o: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("POST", `${LJOB}:snapshot`, p, body, o);
  }

  /** `GET /v1b3/projects/{projectId}/locations/{location}/snapshots` */
  listLocationSnapshots(
    p: { projectId: string; location: string; jobId?: string },
    o: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("GET", LSNAP, p, undefined, o);
  }

  /** `DELETE /v1b3/projects/{projectId}/locations/{location}/snapshots/{snapshotId}` */
  deleteLocationSnapshot(
    p: { projectId: string; location: string; snapshotId: string },
    o: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("DELETE", `${LSNAP}/{snapshotId}`, p, undefined, o);
  }

  /** `GET /v1b3/projects/{projectId}/locations/{location}/snapshots/{snapshotId}` */
  getLocationSnapshot(
    p: { projectId: string; location: string; snapshotId: string },
    o: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("GET", `${LSNAP}/{snapshotId}`, p, undefined, o);
  }

  /** `POST /v1b3/projects/{projectId}/locations/{location}/templates` */
  createLocationTemplateJob(
    p: { projectId: string; location: string },
    body?: JsonObject,
    o: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("POST", LTPL, p, body, o);
  }

  /** `GET /v1b3/projects/{projectId}/locations/{location}/templates:get` */
  getLocationTemplate(
    p: { projectId: string; location: string; gcsPath?: string; view?: string },
    o: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("GET", `${LTPL}:get`, p, undefined, o);
  }

  /** `POST /v1b3/projects/{projectId}/locations/{location}/templates:launch` */
  launchLocationTemplate(
    p: {
      projectId: string;
      location: string;
      dynamicTemplateGcsPath?: string;
      dynamicTemplateStagingLocation?: string;
      gcsPath?: string;
      validateOnly?: boolean;
    },
    body?: JsonObject,
    o: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("POST", `${LTPL}:launch`, p, body, o);
  }

  /** `DELETE /v1b3/projects/{projectId}/snapshots` */
  deleteSnapshots(
    p: { projectId: string; location?: string; snapshotId?: string },
    o: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("DELETE", SNAP, p, undefined, o);
  }

  /** `GET /v1b3/projects/{projectId}/snapshots` */
  listSnapshots(
    p: { projectId: string; jobId?: string; location?: string },
    o: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("GET", SNAP, p, undefined, o);
  }

  /** `GET /v1b3/projects/{projectId}/snapshots/{snapshotId}` */
  getSnapshot(
    p: { projectId: string; snapshotId: string; location?: string },
    o: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("GET", `${SNAP}/{snapshotId}`, p, undefined, o);
  }

  /** `POST /v1b3/projects/{projectId}/templates` */
  createTemplateJob(p: { projectId: string }, body?: JsonObject, o: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", TPL, p, body, o);
  }

  /** `GET /v1b3/projects/{projectId}/templates:get` */
  getTemplate(
    p: { projectId: string; gcsPath?: string; location?: string; view?: string },
    o: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("GET", `${TPL}:get`, p, undefined, o);
  }

  /** `POST /v1b3/projects/{projectId}/templates:launch` */
  launchTemplate(
    p: {
      projectId: string;
      dynamicTemplateGcsPath?: string;
      dynamicTemplateStagingLocation?: string;
      gcsPath?: string;
      location?: string;
      validateOnly?: boolean;
    },
    body?: JsonObject,
    o: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("POST", `${TPL}:launch`, p, body, o);
  }

  /**
   * Fill the path template from `p`, forward every remaining parameter as a
   * query string value, and execute the request with retries.
   */
  private call(
    method: string,
    template: string,
    p: Record<string, QueryValue>,
    body: JsonObject | undefined,
    o: RequestOptions
  ): Promise<JsonObject> {
    const path = template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
      const value = p[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeURIComponent(String(value));
    });
    const query: Record<string, QueryValue> = {};
    for (const [key, value] of Object.entries(p)) {
      if (!template.includes(`{${key}}`)) {
        query[ALIASES[key] ?? key] = value;
      }
    }
    return this.request(method, path, query, body, o);
  }

  private async request(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: JsonObject | undefined,
    o: RequestOptions
  ): Promise<JsonObject> {
    const url = this.buildUrl(path, { ...query, key: this.apiKey });
    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      o.signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitize(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitize(this.accessToken)}`);
        }
        const payload = body === undefined ? undefined : JSON.stringify(body);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return parsed as JsonObject;
        }
        if (!RETRYABLE.has(response.status) || attempt >= this.maxRetries) {
          throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
        }
        await sleep(this.retryDelay(response, attempt));
      } catch (error) {
        if (error instanceof ApiError || attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        o.signal?.removeEventListener("abort", forward);
      }
    }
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
