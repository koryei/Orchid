/**
 * Zero-dependency TypeScript SDK for the Google Data Pipelines API
 * (`apisguru-apis-googleapis.com-datapipelines-v1-openapi`).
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
  { method: "DELETE", path: "/v1/{name}", operationId: "datapipelines.projects.locations.pipelines.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "datapipelines.projects.locations.pipelines.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "datapipelines.projects.locations.pipelines.patch" },
  { method: "POST", path: "/v1/{name}:run", operationId: "datapipelines.projects.locations.pipelines.run" },
  { method: "POST", path: "/v1/{name}:stop", operationId: "datapipelines.projects.locations.pipelines.stop" },
  { method: "GET", path: "/v1/{parent}/jobs", operationId: "datapipelines.projects.locations.pipelines.jobs.list" },
  { method: "GET", path: "/v1/{parent}/pipelines", operationId: "datapipelines.projects.locations.pipelines.list" },
  { method: "POST", path: "/v1/{parent}/pipelines", operationId: "datapipelines.projects.locations.pipelines.create" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A generic empty message, the response of `DELETE /v1/{name}`. */
export interface GoogleProtobufEmpty {
  readonly [key: string]: unknown;
}

/** The `Status` error model returned by Google APIs. */
export interface GoogleRpcStatus {
  readonly code?: number;
  readonly message?: string;
  readonly details?: readonly Record<string, unknown>[];
}

/** Details of the schedule a pipeline runs on. */
export interface ScheduleSpec {
  readonly schedule?: string;
  readonly timeZone?: string;
  readonly nextJobTime?: string;
}

/** Workload details for creating pipeline jobs. */
export interface Workload {
  readonly dataflowLaunchTemplateRequest?: Record<string, unknown>;
  readonly dataflowFlexTemplateRequest?: Record<string, unknown>;
}

/** The main pipeline entity. */
export interface Pipeline {
  readonly name?: string;
  readonly displayName?: string;
  readonly type?: string;
  readonly state?: string;
  readonly scheduleInfo?: ScheduleSpec;
  readonly schedulerServiceAccountEmail?: string;
  readonly workload?: Workload;
  readonly pipelineSources?: Readonly<Record<string, string>>;
  readonly createTime?: string;
  readonly lastUpdateTime?: string;
  readonly jobCount?: number;
}

/** Job information maintained by the pipeline. */
export interface Job {
  readonly name?: string;
  readonly id?: string;
  readonly state?: string;
  readonly status?: GoogleRpcStatus;
  readonly createTime?: string;
  readonly endTime?: string;
  readonly dataflowJobDetails?: Record<string, unknown>;
}

/** Response message for `ListJobs`. */
export interface ListJobsResponse {
  readonly jobs?: readonly Job[];
  readonly nextPageToken?: string;
}

/** Response message for `ListPipelines`. */
export interface ListPipelinesResponse {
  readonly pipelines?: readonly Pipeline[];
  readonly nextPageToken?: string;
}

/** Response message for `RunPipeline`. */
export interface RunPipelineResponse {
  readonly job?: Job;
}

/** Request message for `RunPipeline`. */
export interface RunPipelineRequest {
  readonly [key: string]: unknown;
}

/** Request message for `StopPipeline`. */
export interface StopPipelineRequest {
  readonly [key: string]: unknown;
}

/** Common Google API system query parameters (`?key`, `alt`, `fields`, ...). */
export interface SystemQuery {
  xgafv?: "1" | "2";
  accessToken?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauthToken?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadProtocol?: string;
  uploadType?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions extends SystemQuery {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Convenience alias for the `key` query parameter. */
  apiKey?: string;
  /** OAuth token sent as an `Authorization: Bearer` header. */
  bearerToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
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
  query?: SystemQuery;
}

/** Parameters for `GET /v1/{name}` and `DELETE /v1/{name}`. */
export interface PipelineNameParams {
  name: string;
}

/** Parameters for `PATCH /v1/{name}`. */
export interface UpdatePipelineParams {
  name: string;
  updateMask?: string;
  body?: Pipeline;
}

/** Parameters for `POST /v1/{name}:run`. */
export interface RunPipelineParams {
  name: string;
  body?: RunPipelineRequest;
}

/** Parameters for `POST /v1/{name}:stop`. */
export interface StopPipelineParams {
  name: string;
  body?: StopPipelineRequest;
}

/** Parameters for `GET /v1/{parent}/pipelines`. */
export interface ListPipelinesParams {
  parent: string;
  filter?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Parameters for `POST /v1/{parent}/pipelines`. */
export interface CreatePipelineParams {
  parent: string;
  body?: Pipeline;
}

/** Parameters for `GET /v1/{parent}/jobs`. */
export interface ListJobsParams {
  parent: string;
  pageSize?: number;
  pageToken?: string;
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

const DEFAULT_BASE_URL = "https://datapipelines.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

const SYSTEM_QUERY_KEYS: readonly (readonly [keyof SystemQuery, string])[] = [
  ["xgafv", "$.xgafv"],
  ["accessToken", "access_token"],
  ["alt", "alt"],
  ["callback", "callback"],
  ["fields", "fields"],
  ["key", "key"],
  ["oauthToken", "oauth_token"],
  ["prettyPrint", "prettyPrint"],
  ["quotaUser", "quotaUser"],
  ["uploadProtocol", "upload_protocol"],
  ["uploadType", "uploadType"],
];

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  const trimmed = value.replace(/^\/+/, "");
  if (trimmed.length === 0) {
    throw new Error("Empty path parameter");
  }
  const segments = trimmed.split("/");
  for (const segment of segments) {
    if (segment === "." || segment === "..") {
      throw new Error("Path traversal segment rejected");
    }
  }
  return segments.map((segment) => encodeURIComponent(segment)).join("/");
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
 * Typed client for the Google Data Pipelines API.
 *
 * @example
 * const client = new OrchidClient({ bearerToken });
 * const pipeline = await client.getPipeline({ name: "projects/p/locations/l/pipelines/x" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly systemQuery: SystemQuery;
  private readonly bearerToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    const { baseUrl, headers, timeoutMs, maxRetries, baseDelayMs, fetch, apiKey, bearerToken, ...system } = options;
    this.baseUrl = baseUrl ?? DEFAULT_BASE_URL;
    this.systemQuery = { ...system, key: system.key ?? apiKey };
    this.bearerToken = bearerToken;
    this.headers = headers ?? {};
    this.timeoutMs = timeoutMs ?? 30_000;
    this.maxRetries = maxRetries ?? 2;
    this.baseDelayMs = baseDelayMs ?? 50;
    this.fetchFn = fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for an endpoint path template. */
  buildUrl(pathTemplate: string, pathParams: Record<string, string> = {}, query: SystemQuery = {}): URL {
    let path = pathTemplate;
    for (const [key, value] of Object.entries(pathParams)) {
      path = path.split(`{${key}}`).join(encodePathValue(value));
    }
    if (path.includes("{")) {
      throw new Error(`Unresolved path parameter in ${pathTemplate}`);
    }
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const merged: SystemQuery = { ...this.systemQuery, ...query };
    for (const [field, param] of SYSTEM_QUERY_KEYS) {
      const value = merged[field];
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(param, String(value));
      }
    }
    return url;
  }

  /** `DELETE /v1/{name}` — deletes a pipeline and its attached scheduler job. */
  async deletePipeline(params: PipelineNameParams, options: RequestOptions = {}): Promise<GoogleProtobufEmpty> {
    const result = await this.request<GoogleProtobufEmpty | undefined>(
      "DELETE",
      "/v1/{name}",
      { name: params.name },
      {},
      undefined,
      options
    );
    return result ?? {};
  }

  /** `GET /v1/{name}` — looks up a single pipeline. */
  async getPipeline(params: PipelineNameParams, options: RequestOptions = {}): Promise<Pipeline> {
    return this.request<Pipeline>("GET", "/v1/{name}", { name: params.name }, {}, undefined, options);
  }

  /** `PATCH /v1/{name}` — updates a pipeline. */
  async updatePipeline(params: UpdatePipelineParams, options: RequestOptions = {}): Promise<Pipeline> {
    return this.request<Pipeline>(
      "PATCH",
      "/v1/{name}",
      { name: params.name },
      { updateMask: params.updateMask },
      params.body,
      options
    );
  }

  /** `POST /v1/{name}:run` — creates a job for the specified pipeline. */
  async runPipeline(params: RunPipelineParams, options: RequestOptions = {}): Promise<RunPipelineResponse> {
    return this.request<RunPipelineResponse>(
      "POST",
      "/v1/{name}:run",
      { name: params.name },
      {},
      params.body ?? {},
      options
    );
  }

  /** `POST /v1/{name}:stop` — freezes pipeline execution permanently. */
  async stopPipeline(params: StopPipelineParams, options: RequestOptions = {}): Promise<Pipeline> {
    return this.request<Pipeline>(
      "POST",
      "/v1/{name}:stop",
      { name: params.name },
      {},
      params.body ?? {},
      options
    );
  }

  /** `GET /v1/{parent}/jobs` — lists jobs for a given pipeline. */
  async listJobs(params: ListJobsParams, options: RequestOptions = {}): Promise<ListJobsResponse> {
    return this.request<ListJobsResponse>(
      "GET",
      "/v1/{parent}/jobs",
      { parent: params.parent },
      { pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** `GET /v1/{parent}/pipelines` — lists pipelines. */
  async listPipelines(params: ListPipelinesParams, options: RequestOptions = {}): Promise<ListPipelinesResponse> {
    return this.request<ListPipelinesResponse>(
      "GET",
      "/v1/{parent}/pipelines",
      { parent: params.parent },
      { filter: params.filter, pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}/pipelines` — creates a pipeline. */
  async createPipeline(params: CreatePipelineParams, options: RequestOptions = {}): Promise<Pipeline> {
    return this.request<Pipeline>(
      "POST",
      "/v1/{parent}/pipelines",
      { parent: params.parent },
      {},
      params.body ?? {},
      options
    );
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, options.query ?? {});
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    const payload = body === undefined ? undefined : JSON.stringify(body);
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
        if (this.bearerToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.bearerToken)}`);
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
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
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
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
