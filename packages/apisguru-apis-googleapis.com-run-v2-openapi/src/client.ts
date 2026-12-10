/**
 * Zero-dependency TypeScript SDK for the Cloud Run Admin API v2
 * (`apisguru-apis-googleapis.com-run-v2-openapi`).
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
  { method: "DELETE", path: "/v2/{name}", operationId: "run.projects.locations.services.revisions.delete" },
  { method: "GET", path: "/v2/{name}", operationId: "run.projects.locations.services.revisions.get" },
  { method: "PATCH", path: "/v2/{name}", operationId: "run.projects.locations.services.patch" },
  { method: "GET", path: "/v2/{name}/operations", operationId: "run.projects.locations.operations.list" },
  { method: "POST", path: "/v2/{name}:cancel", operationId: "run.projects.locations.jobs.executions.cancel" },
  { method: "POST", path: "/v2/{name}:run", operationId: "run.projects.locations.jobs.run" },
  { method: "POST", path: "/v2/{name}:wait", operationId: "run.projects.locations.operations.wait" },
  { method: "GET", path: "/v2/{parent}/executions", operationId: "run.projects.locations.jobs.executions.list" },
  { method: "GET", path: "/v2/{parent}/jobs", operationId: "run.projects.locations.jobs.list" },
  { method: "POST", path: "/v2/{parent}/jobs", operationId: "run.projects.locations.jobs.create" },
  { method: "GET", path: "/v2/{parent}/revisions", operationId: "run.projects.locations.services.revisions.list" },
  { method: "GET", path: "/v2/{parent}/services", operationId: "run.projects.locations.services.list" },
  { method: "POST", path: "/v2/{parent}/services", operationId: "run.projects.locations.services.create" },
  { method: "GET", path: "/v2/{parent}/tasks", operationId: "run.projects.locations.jobs.executions.tasks.list" },
  { method: "GET", path: "/v2/{resource}:getIamPolicy", operationId: "run.projects.locations.services.getIamPolicy" },
  { method: "POST", path: "/v2/{resource}:setIamPolicy", operationId: "run.projects.locations.services.setIamPolicy" },
  {
    method: "POST",
    path: "/v2/{resource}:testIamPermissions",
    operationId: "run.projects.locations.services.testIamPermissions",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON object as returned by Google APIs. */
export type JsonObject = Record<string, unknown>;

/** Values substituted into `{placeholder}` path segments. */
export type PathParams = Readonly<Record<string, string>>;

/** Query-string parameters (Google common parameters included). */
export type QueryParams = Readonly<Record<string, QueryValue>>;

/** The `google.rpc.Status` error model. */
export interface RpcStatus {
  readonly code?: number;
  readonly message?: string;
  readonly details?: readonly JsonObject[];
}

/** A long-running operation resource. */
export interface LongrunningOperation {
  readonly name?: string;
  readonly metadata?: JsonObject;
  readonly done?: boolean;
  readonly error?: RpcStatus;
  readonly response?: JsonObject;
}

/** Response of `run.projects.locations.operations.list`. */
export interface ListOperationsResponse {
  readonly operations?: readonly LongrunningOperation[];
  readonly nextPageToken?: string;
}

/** Response of `run.projects.locations.services.list`. */
export interface ListServicesResponse {
  readonly services?: readonly JsonObject[];
  readonly nextPageToken?: string;
}

/** Response of `run.projects.locations.services.revisions.list`. */
export interface ListRevisionsResponse {
  readonly revisions?: readonly JsonObject[];
  readonly nextPageToken?: string;
}

/** Response of `run.projects.locations.jobs.list`. */
export interface ListJobsResponse {
  readonly jobs?: readonly JsonObject[];
  readonly nextPageToken?: string;
}

/** Response of `run.projects.locations.jobs.executions.list`. */
export interface ListExecutionsResponse {
  readonly executions?: readonly JsonObject[];
  readonly nextPageToken?: string;
}

/** Response of `run.projects.locations.jobs.executions.tasks.list`. */
export interface ListTasksResponse {
  readonly tasks?: readonly JsonObject[];
  readonly nextPageToken?: string;
}

/** An IAM policy document. */
export interface IamPolicy {
  readonly version?: number;
  readonly bindings?: readonly JsonObject[];
  readonly auditConfigs?: readonly JsonObject[];
  readonly etag?: string;
}

/** Response of `run.projects.locations.services.testIamPermissions`. */
export interface TestIamPermissionsResponse {
  readonly permissions?: readonly string[];
}

/** Parameters accepted by {@link OrchidClient.deleteRevision}. */
export interface DeleteRevisionParams {
  readonly etag?: string;
  readonly validateOnly?: boolean;
}

/** Parameters accepted by {@link OrchidClient.patchService}. */
export interface PatchServiceParams {
  readonly allowMissing?: boolean;
  readonly validateOnly?: boolean;
}

/** Parameters accepted by {@link OrchidClient.listOperations}. */
export interface ListOperationsParams {
  readonly filter?: string;
  readonly pageSize?: number;
  readonly pageToken?: string;
}

/** Parameters accepted by {@link OrchidClient.listExecutions}. */
export interface ListExecutionsParams {
  readonly pageSize?: number;
  readonly pageToken?: string;
  readonly showDeleted?: boolean;
}

/** Parameters accepted by {@link OrchidClient.listJobs}. */
export interface ListJobsParams {
  readonly pageSize?: number;
  readonly pageToken?: string;
  readonly showDeleted?: boolean;
}

/** Parameters accepted by {@link OrchidClient.createJob}. */
export interface CreateJobParams {
  readonly jobId?: string;
  readonly validateOnly?: boolean;
}

/** Parameters accepted by {@link OrchidClient.listRevisions}. */
export interface ListRevisionsParams {
  readonly pageSize?: number;
  readonly pageToken?: string;
  readonly showDeleted?: boolean;
}

/** Parameters accepted by {@link OrchidClient.listServices}. */
export interface ListServicesParams {
  readonly pageSize?: number;
  readonly pageToken?: string;
  readonly showDeleted?: boolean;
}

/** Parameters accepted by {@link OrchidClient.createService}. */
export interface CreateServiceParams {
  readonly serviceId?: string;
  readonly validateOnly?: boolean;
}

/** Parameters accepted by {@link OrchidClient.listTasks}. */
export interface ListTasksParams {
  readonly pageSize?: number;
  readonly pageToken?: string;
  readonly showDeleted?: boolean;
}

/** Parameters accepted by {@link OrchidClient.getIamPolicy}. */
export interface GetIamPolicyParams {
  readonly requestedPolicyVersion?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth 2.0 bearer token sent in the `Authorization` header. */
  accessToken?: string;
  /** API key sent as the `key` query parameter. */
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

const DEFAULT_BASE_URL = "https://run.googleapis.com";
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

/** Encode a path parameter, keeping the `/` separators of resource names. */
function encodePathValue(value: string): string {
  return value
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

function fillPath(template: string, params: PathParams): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodePathValue(value);
  });
}

/**
 * Typed client for the Cloud Run Admin API v2.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GOOGLE_TOKEN });
 * const services = await client.listServices("projects/p/locations/us-central1");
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
  buildUrl(path: string, query?: QueryParams): URL {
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

  /** `DELETE /v2/{name}` — deletes a Revision. */
  async deleteRevision(name: string, params: DeleteRevisionParams = {}, options: RequestOptions = {}): Promise<LongrunningOperation> {
    return this.request<LongrunningOperation>("DELETE", "/v2/{name}", { name }, { ...params }, undefined, options);
  }

  /** `GET /v2/{name}` — gets information about a Revision. */
  async getRevision(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v2/{name}", { name }, {}, undefined, options);
  }

  /** `PATCH /v2/{name}` — updates a Service. */
  async patchService(
    name: string,
    body: JsonObject,
    params: PatchServiceParams = {},
    options: RequestOptions = {}
  ): Promise<LongrunningOperation> {
    return this.request<LongrunningOperation>("PATCH", "/v2/{name}", { name }, { ...params }, body, options);
  }

  /** `GET /v2/{name}/operations` — lists operations matching an optional filter. */
  async listOperations(name: string, params: ListOperationsParams = {}, options: RequestOptions = {}): Promise<ListOperationsResponse> {
    return this.request<ListOperationsResponse>("GET", "/v2/{name}/operations", { name }, { ...params }, undefined, options);
  }

  /** `POST /v2/{name}:cancel` — cancels an Execution. */
  async cancelExecution(name: string, body: JsonObject = {}, options: RequestOptions = {}): Promise<LongrunningOperation> {
    return this.request<LongrunningOperation>("POST", "/v2/{name}:cancel", { name }, {}, body, options);
  }

  /** `POST /v2/{name}:run` — triggers creation of a new Execution of a Job. */
  async runJob(name: string, body: JsonObject = {}, options: RequestOptions = {}): Promise<LongrunningOperation> {
    return this.request<LongrunningOperation>("POST", "/v2/{name}:run", { name }, {}, body, options);
  }

  /** `POST /v2/{name}:wait` — waits until an operation is done or a timeout elapses. */
  async waitOperation(name: string, body: JsonObject = {}, options: RequestOptions = {}): Promise<LongrunningOperation> {
    return this.request<LongrunningOperation>("POST", "/v2/{name}:wait", { name }, {}, body, options);
  }

  /** `GET /v2/{parent}/executions` — lists Executions from a Job. */
  async listExecutions(
    parent: string,
    params: ListExecutionsParams = {},
    options: RequestOptions = {}
  ): Promise<ListExecutionsResponse> {
    return this.request<ListExecutionsResponse>("GET", "/v2/{parent}/executions", { parent }, { ...params }, undefined, options);
  }

  /** `GET /v2/{parent}/jobs` — lists Jobs. */
  async listJobs(parent: string, params: ListJobsParams = {}, options: RequestOptions = {}): Promise<ListJobsResponse> {
    return this.request<ListJobsResponse>("GET", "/v2/{parent}/jobs", { parent }, { ...params }, undefined, options);
  }

  /** `POST /v2/{parent}/jobs` — creates a Job. */
  async createJob(
    parent: string,
    body: JsonObject,
    params: CreateJobParams = {},
    options: RequestOptions = {}
  ): Promise<LongrunningOperation> {
    return this.request<LongrunningOperation>("POST", "/v2/{parent}/jobs", { parent }, { ...params }, body, options);
  }

  /** `GET /v2/{parent}/revisions` — lists Revisions from a Service or location. */
  async listRevisions(
    parent: string,
    params: ListRevisionsParams = {},
    options: RequestOptions = {}
  ): Promise<ListRevisionsResponse> {
    return this.request<ListRevisionsResponse>("GET", "/v2/{parent}/revisions", { parent }, { ...params }, undefined, options);
  }

  /** `GET /v2/{parent}/services` — lists Services. */
  async listServices(
    parent: string,
    params: ListServicesParams = {},
    options: RequestOptions = {}
  ): Promise<ListServicesResponse> {
    return this.request<ListServicesResponse>("GET", "/v2/{parent}/services", { parent }, { ...params }, undefined, options);
  }

  /** `POST /v2/{parent}/services` — creates a Service. */
  async createService(
    parent: string,
    body: JsonObject,
    params: CreateServiceParams = {},
    options: RequestOptions = {}
  ): Promise<LongrunningOperation> {
    return this.request<LongrunningOperation>("POST", "/v2/{parent}/services", { parent }, { ...params }, body, options);
  }

  /** `GET /v2/{parent}/tasks` — lists Tasks from an Execution of a Job. */
  async listTasks(parent: string, params: ListTasksParams = {}, options: RequestOptions = {}): Promise<ListTasksResponse> {
    return this.request<ListTasksResponse>("GET", "/v2/{parent}/tasks", { parent }, { ...params }, undefined, options);
  }

  /** `GET /v2/{resource}:getIamPolicy` — gets the IAM policy of a Service. */
  async getIamPolicy(
    resource: string,
    params: GetIamPolicyParams = {},
    options: RequestOptions = {}
  ): Promise<IamPolicy> {
    return this.request<IamPolicy>(
      "GET",
      "/v2/{resource}:getIamPolicy",
      { resource },
      { "options.requestedPolicyVersion": params.requestedPolicyVersion },
      undefined,
      options
    );
  }

  /** `POST /v2/{resource}:setIamPolicy` — overwrites the IAM policy of a Service. */
  async setIamPolicy(resource: string, body: JsonObject, options: RequestOptions = {}): Promise<IamPolicy> {
    return this.request<IamPolicy>("POST", "/v2/{resource}:setIamPolicy", { resource }, {}, body, options);
  }

  /** `POST /v2/{resource}:testIamPermissions` — returns the caller's permissions on a resource. */
  async testIamPermissions(
    resource: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<TestIamPermissionsResponse> {
    return this.request<TestIamPermissionsResponse>(
      "POST",
      "/v2/{resource}:testIamPermissions",
      { resource },
      {},
      body,
      options
    );
  }

  private async request<T>(
    method: string,
    template: string,
    pathParams: PathParams,
    query: QueryParams,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const path = fillPath(template, pathParams);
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
