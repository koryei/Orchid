/**
 * Zero-dependency TypeScript SDK for the Google Cloud Tasks API
 * (`apisguru-apis-googleapis.com-cloudtasks-v2beta3-openapi`).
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
  { method: "DELETE", path: "/v2beta3/{name}", operationId: "cloudtasks.projects.locations.queues.tasks.delete" },
  { method: "GET", path: "/v2beta3/{name}", operationId: "cloudtasks.projects.locations.queues.tasks.get" },
  { method: "PATCH", path: "/v2beta3/{name}", operationId: "cloudtasks.projects.locations.queues.patch" },
  { method: "GET", path: "/v2beta3/{name}/locations", operationId: "cloudtasks.projects.locations.list" },
  { method: "POST", path: "/v2beta3/{name}:pause", operationId: "cloudtasks.projects.locations.queues.pause" },
  { method: "POST", path: "/v2beta3/{name}:purge", operationId: "cloudtasks.projects.locations.queues.purge" },
  { method: "POST", path: "/v2beta3/{name}:resume", operationId: "cloudtasks.projects.locations.queues.resume" },
  { method: "POST", path: "/v2beta3/{name}:run", operationId: "cloudtasks.projects.locations.queues.tasks.run" },
  { method: "GET", path: "/v2beta3/{parent}/queues", operationId: "cloudtasks.projects.locations.queues.list" },
  { method: "POST", path: "/v2beta3/{parent}/queues", operationId: "cloudtasks.projects.locations.queues.create" },
  { method: "GET", path: "/v2beta3/{parent}/tasks", operationId: "cloudtasks.projects.locations.queues.tasks.list" },
  { method: "POST", path: "/v2beta3/{parent}/tasks", operationId: "cloudtasks.projects.locations.queues.tasks.create" },
  {
    method: "POST",
    path: "/v2beta3/{queue}/tasks/{taskId}:buffer",
    operationId: "cloudtasks.projects.locations.queues.tasks.buffer",
  },
  {
    method: "POST",
    path: "/v2beta3/{resource}:getIamPolicy",
    operationId: "cloudtasks.projects.locations.queues.getIamPolicy",
  },
  {
    method: "POST",
    path: "/v2beta3/{resource}:setIamPolicy",
    operationId: "cloudtasks.projects.locations.queues.setIamPolicy",
  },
  {
    method: "POST",
    path: "/v2beta3/{resource}:testIamPermissions",
    operationId: "cloudtasks.projects.locations.queues.testIamPermissions",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON object payload. */
export type JsonRecord = Record<string, unknown>;

/** The subset of a Task returned by `responseView`. */
export type TaskView = "VIEW_UNSPECIFIED" | "BASIC" | "FULL";

/** A generic empty response body. */
export interface Empty {
  readonly [field: string]: unknown;
}

/** A Google Cloud location resource. */
export interface Location {
  readonly name?: string;
  readonly locationId?: string;
  readonly displayName?: string;
  readonly labels?: Record<string, string>;
  readonly metadata?: JsonRecord;
}

/** Response of `GET /v2beta3/{name}/locations`. */
export interface ListLocationsResponse {
  readonly locations?: readonly Location[];
  readonly nextPageToken?: string;
}

/** A queue: a container of related tasks. */
export interface Queue {
  readonly name?: string;
  readonly state?: "STATE_UNSPECIFIED" | "RUNNING" | "PAUSED" | "DISABLED";
  readonly type?: "TYPE_UNSPECIFIED" | "PULL" | "PUSH";
  readonly taskTtl?: string;
  readonly tombstoneTtl?: string;
  readonly purgeTime?: string;
  readonly [field: string]: unknown;
}

/** Response of `GET /v2beta3/{parent}/queues`. */
export interface ListQueuesResponse {
  readonly queues?: readonly Queue[];
  readonly nextPageToken?: string;
}

/** A unit of scheduled work. */
export interface Task {
  readonly name?: string;
  readonly scheduleTime?: string;
  readonly createTime?: string;
  readonly view?: TaskView;
  readonly dispatchCount?: number;
  readonly responseCount?: number;
  readonly [field: string]: unknown;
}

/** Response of `GET /v2beta3/{parent}/tasks`. */
export interface ListTasksResponse {
  readonly tasks?: readonly Task[];
  readonly nextPageToken?: string;
}

/** An IAM policy document. */
export interface Policy {
  readonly version?: number;
  readonly etag?: string;
  readonly bindings?: readonly JsonRecord[];
}

/** Response of `POST /v2beta3/{resource}:testIamPermissions`. */
export interface TestIamPermissionsResponse {
  readonly permissions?: readonly string[];
}

/** Response of `POST /v2beta3/{queue}/tasks/{taskId}:buffer`. */
export interface BufferTaskResponse {
  readonly task?: Task;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the Cloud Tasks server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Optional OAuth access token sent as a `Bearer` authorization header. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Extra query parameters merged into every request. */
  query?: Record<string, QueryValue>;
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

const DEFAULT_BASE_URL = "https://cloudtasks.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_PARAM = /\{([A-Za-z0-9_]+)\}/g;

/**
 * Percent-encode a single path parameter while keeping the `/` separators of
 * Google resource names intact (`projects/p/locations/l/queues/q`).
 */
export function encodePathParam(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  return encodeURIComponent(value).replace(/%2F/gi, "/").replace(/%3A/gi, ":");
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(PATH_PARAM, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodePathParam(value);
  });
}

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
 * Typed client for the Google Cloud Tasks API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.ACCESS_TOKEN });
 * const queues = await client.listQueues("projects/p/locations/us-central1");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly defaultQuery: Readonly<Record<string, QueryValue>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.defaultQuery = options.query ?? {};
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
    for (const [key, value] of Object.entries({ ...this.defaultQuery, ...(query ?? {}) })) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    if (this.apiKey !== undefined && !url.searchParams.has("key")) {
      url.searchParams.set("key", this.apiKey);
    }
    return url;
  }

  /** `DELETE /v2beta3/{name}` — deletes a task. */
  async deleteTask(name: string, options: RequestOptions = {}): Promise<Empty> {
    return this.request<Empty>("DELETE", "/v2beta3/{name}", { name }, {}, undefined, options);
  }

  /** `GET /v2beta3/{name}` — gets a task. */
  async getTask(
    name: string,
    params: { responseView?: TaskView } = {},
    options: RequestOptions = {}
  ): Promise<Task> {
    return this.request<Task>(
      "GET",
      "/v2beta3/{name}",
      { name },
      { responseView: params.responseView },
      undefined,
      options
    );
  }

  /** `PATCH /v2beta3/{name}` — creates or updates a queue. */
  async patchQueue(
    name: string,
    body: Queue,
    params: { updateMask?: string } = {},
    options: RequestOptions = {}
  ): Promise<Queue> {
    return this.request<Queue>(
      "PATCH",
      "/v2beta3/{name}",
      { name },
      { updateMask: params.updateMask },
      body,
      options
    );
  }

  /** `GET /v2beta3/{name}/locations` — lists the supported locations. */
  async listLocations(
    name: string,
    params: { filter?: string; pageSize?: number; pageToken?: string } = {},
    options: RequestOptions = {}
  ): Promise<ListLocationsResponse> {
    return this.request<ListLocationsResponse>(
      "GET",
      "/v2beta3/{name}/locations",
      { name },
      { filter: params.filter, pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** `POST /v2beta3/{name}:pause` — pauses a queue. */
  async pauseQueue(name: string, body: JsonRecord = {}, options: RequestOptions = {}): Promise<Queue> {
    return this.request<Queue>("POST", "/v2beta3/{name}:pause", { name }, {}, body, options);
  }

  /** `POST /v2beta3/{name}:purge` — purges every task of a queue. */
  async purgeQueue(name: string, body: JsonRecord = {}, options: RequestOptions = {}): Promise<Queue> {
    return this.request<Queue>("POST", "/v2beta3/{name}:purge", { name }, {}, body, options);
  }

  /** `POST /v2beta3/{name}:resume` — resumes a paused or disabled queue. */
  async resumeQueue(name: string, body: JsonRecord = {}, options: RequestOptions = {}): Promise<Queue> {
    return this.request<Queue>("POST", "/v2beta3/{name}:resume", { name }, {}, body, options);
  }

  /** `POST /v2beta3/{name}:run` — forces a task to run now. */
  async runTask(
    name: string,
    body: { responseView?: TaskView } = {},
    options: RequestOptions = {}
  ): Promise<Task> {
    return this.request<Task>("POST", "/v2beta3/{name}:run", { name }, {}, body, options);
  }

  /** `GET /v2beta3/{parent}/queues` — lists queues of a location. */
  async listQueues(
    parent: string,
    params: { filter?: string; pageSize?: number; pageToken?: string; readMask?: string } = {},
    options: RequestOptions = {}
  ): Promise<ListQueuesResponse> {
    return this.request<ListQueuesResponse>(
      "GET",
      "/v2beta3/{parent}/queues",
      { parent },
      {
        filter: params.filter,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
        readMask: params.readMask,
      },
      undefined,
      options
    );
  }

  /** `POST /v2beta3/{parent}/queues` — creates a queue. */
  async createQueue(parent: string, body: Queue, options: RequestOptions = {}): Promise<Queue> {
    return this.request<Queue>("POST", "/v2beta3/{parent}/queues", { parent }, {}, body, options);
  }

  /** `GET /v2beta3/{parent}/tasks` — lists the tasks of a queue. */
  async listTasks(
    parent: string,
    params: { pageSize?: number; pageToken?: string; responseView?: TaskView } = {},
    options: RequestOptions = {}
  ): Promise<ListTasksResponse> {
    return this.request<ListTasksResponse>(
      "GET",
      "/v2beta3/{parent}/tasks",
      { parent },
      { pageSize: params.pageSize, pageToken: params.pageToken, responseView: params.responseView },
      undefined,
      options
    );
  }

  /** `POST /v2beta3/{parent}/tasks` — creates a task in a queue. */
  async createTask(
    parent: string,
    body: { task?: Task; responseView?: TaskView } & JsonRecord,
    options: RequestOptions = {}
  ): Promise<Task> {
    return this.request<Task>("POST", "/v2beta3/{parent}/tasks", { parent }, {}, body, options);
  }

  /** `POST /v2beta3/{queue}/tasks/{taskId}:buffer` — creates and buffers a task. */
  async bufferTask(
    queue: string,
    taskId: string,
    body: JsonRecord = {},
    options: RequestOptions = {}
  ): Promise<BufferTaskResponse> {
    return this.request<BufferTaskResponse>(
      "POST",
      "/v2beta3/{queue}/tasks/{taskId}:buffer",
      { queue, taskId },
      {},
      body,
      options
    );
  }

  /** `POST /v2beta3/{resource}:getIamPolicy` — gets the IAM policy of a queue. */
  async getIamPolicy(
    resource: string,
    body: { options?: { requestedPolicyVersion?: number } } & JsonRecord = {},
    options: RequestOptions = {}
  ): Promise<Policy> {
    return this.request<Policy>(
      "POST",
      "/v2beta3/{resource}:getIamPolicy",
      { resource },
      {},
      body,
      options
    );
  }

  /** `POST /v2beta3/{resource}:setIamPolicy` — replaces the IAM policy of a queue. */
  async setIamPolicy(
    resource: string,
    body: { policy?: Policy } & JsonRecord,
    options: RequestOptions = {}
  ): Promise<Policy> {
    return this.request<Policy>(
      "POST",
      "/v2beta3/{resource}:setIamPolicy",
      { resource },
      {},
      body,
      options
    );
  }

  /** `POST /v2beta3/{resource}:testIamPermissions` — checks caller permissions. */
  async testIamPermissions(
    resource: string,
    body: { permissions?: readonly string[] } & JsonRecord = {},
    options: RequestOptions = {}
  ): Promise<TestIamPermissionsResponse> {
    return this.request<TestIamPermissionsResponse>(
      "POST",
      "/v2beta3/{resource}:testIamPermissions",
      { resource },
      {},
      body,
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
    const path = fillPath(pathTemplate, pathParams);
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
