/**
 * Zero-dependency TypeScript SDK for the Google Cloud Tasks API v2
 * (`apisguru-apis-googleapis.com-cloudtasks-v2-openapi`).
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
export const SDK_ENDPOINTS: EndpointSpec[] = [
  { method: "DELETE", path: "/v2/{name}", operationId: "cloudtasks.projects.locations.queues.tasks.delete" },
  { method: "GET", path: "/v2/{name}", operationId: "cloudtasks.projects.locations.queues.tasks.get" },
  { method: "PATCH", path: "/v2/{name}", operationId: "cloudtasks.projects.locations.queues.patch" },
  { method: "GET", path: "/v2/{name}/locations", operationId: "cloudtasks.projects.locations.list" },
  { method: "POST", path: "/v2/{name}:pause", operationId: "cloudtasks.projects.locations.queues.pause" },
  { method: "POST", path: "/v2/{name}:purge", operationId: "cloudtasks.projects.locations.queues.purge" },
  { method: "POST", path: "/v2/{name}:resume", operationId: "cloudtasks.projects.locations.queues.resume" },
  { method: "POST", path: "/v2/{name}:run", operationId: "cloudtasks.projects.locations.queues.tasks.run" },
  { method: "GET", path: "/v2/{parent}/queues", operationId: "cloudtasks.projects.locations.queues.list" },
  { method: "POST", path: "/v2/{parent}/queues", operationId: "cloudtasks.projects.locations.queues.create" },
  { method: "GET", path: "/v2/{parent}/tasks", operationId: "cloudtasks.projects.locations.queues.tasks.list" },
  { method: "POST", path: "/v2/{parent}/tasks", operationId: "cloudtasks.projects.locations.queues.tasks.create" },
  {
    method: "POST",
    path: "/v2/{queue}/tasks/{taskId}:buffer",
    operationId: "cloudtasks.projects.locations.queues.tasks.buffer",
  },
  { method: "POST", path: "/v2/{resource}:getIamPolicy", operationId: "cloudtasks.projects.locations.queues.getIamPolicy" },
  { method: "POST", path: "/v2/{resource}:setIamPolicy", operationId: "cloudtasks.projects.locations.queues.setIamPolicy" },
  {
    method: "POST",
    path: "/v2/{resource}:testIamPermissions",
    operationId: "cloudtasks.projects.locations.queues.testIamPermissions",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Values substituted into `{placeholder}` path templates. */
export type PathParams = Record<string, string | number>;

/** Free-form JSON request body (every Cloud Tasks request field is optional). */
export type RequestBody = Record<string, unknown>;

/** A Google Cloud location resource. */
export interface Location {
  readonly displayName?: string;
  readonly labels?: Record<string, string>;
  readonly locationId?: string;
  readonly metadata?: Record<string, unknown>;
  readonly name?: string;
}

/** App Engine routing settings for a task or queue. */
export interface AppEngineRouting {
  readonly host?: string;
  readonly instance?: string;
  readonly service?: string;
  readonly version?: string;
}

/** A single HTTP header key/value pair. */
export interface Header {
  readonly key?: string;
  readonly value?: string;
}

/** Wraps a {@link Header}. */
export interface HeaderOverride {
  readonly header?: Header;
}

/** OAuth token configuration for an HTTP target. */
export interface OAuthToken {
  readonly scope?: string;
  readonly serviceAccountEmail?: string;
}

/** OpenID Connect token configuration for an HTTP target. */
export interface OidcToken {
  readonly audience?: string;
  readonly serviceAccountEmail?: string;
}

/** Path override for HTTP targets. */
export interface PathOverride {
  readonly path?: string;
}

/** Query override for HTTP targets. */
export interface QueryOverride {
  readonly queryParams?: string;
}

/** URI override applied to every HTTP task of a queue. */
export interface UriOverride {
  readonly host?: string;
  readonly pathOverride?: PathOverride;
  readonly port?: string;
  readonly queryOverride?: QueryOverride;
  readonly scheme?: string;
  readonly uriOverrideEnforceMode?: string;
}

/** Queue-level HTTP target configuration. */
export interface HttpTarget {
  readonly headerOverrides?: readonly HeaderOverride[];
  readonly httpMethod?: string;
  readonly oauthToken?: OAuthToken;
  readonly oidcToken?: OidcToken;
  readonly uriOverride?: UriOverride;
}

/** Rate limits controlling how fast a queue dispatches tasks. */
export interface RateLimits {
  readonly maxBurstSize?: number;
  readonly maxConcurrentDispatches?: number;
  readonly maxDispatchesPerSecond?: number;
}

/** Retry behaviour for failed task attempts. */
export interface RetryConfig {
  readonly maxAttempts?: number;
  readonly maxBackoff?: string;
  readonly maxDoublings?: number;
  readonly maxRetryDuration?: string;
  readonly minBackoff?: string;
}

/** Stackdriver logging configuration for a queue. */
export interface StackdriverLoggingConfig {
  readonly samplingRatio?: number;
}

/** A queue: a container of related tasks. */
export interface Queue {
  readonly appEngineRoutingOverride?: AppEngineRouting;
  readonly httpTarget?: HttpTarget;
  readonly name?: string;
  readonly purgeTime?: string;
  readonly rateLimits?: RateLimits;
  readonly retryConfig?: RetryConfig;
  readonly stackdriverLoggingConfig?: StackdriverLoggingConfig;
  readonly state?: string;
}

/** The status of one task attempt. */
export interface Attempt {
  readonly dispatchTime?: string;
  readonly responseStatus?: Status;
  readonly responseTime?: string;
  readonly scheduleTime?: string;
}

/** A logical error model used by Google APIs. */
export interface Status {
  readonly code?: number;
  readonly details?: readonly Record<string, unknown>[];
  readonly message?: string;
}

/** An App Engine HTTP request dispatched by a task. */
export interface AppEngineHttpRequest {
  readonly appEngineRouting?: AppEngineRouting;
  readonly body?: string;
  readonly headers?: Record<string, string>;
  readonly httpMethod?: string;
  readonly relativeUri?: string;
}

/** An HTTP request dispatched by a task. */
export interface HttpRequest {
  readonly body?: string;
  readonly headers?: Record<string, string>;
  readonly httpMethod?: string;
  readonly oauthToken?: OAuthToken;
  readonly oidcToken?: OidcToken;
  readonly url?: string;
}

/** A unit of scheduled work. */
export interface Task {
  readonly appEngineHttpRequest?: AppEngineHttpRequest;
  readonly createTime?: string;
  readonly dispatchCount?: number;
  readonly dispatchDeadline?: string;
  readonly firstAttempt?: Attempt;
  readonly httpRequest?: HttpRequest;
  readonly lastAttempt?: Attempt;
  readonly name?: string;
  readonly responseCount?: number;
  readonly scheduleTime?: string;
  readonly view?: string;
}

/** The response message for `Locations.ListLocations`. */
export interface ListLocationsResponse {
  readonly locations?: readonly Location[];
  readonly nextPageToken?: string;
}

/** The response message for `ListQueues`. */
export interface ListQueuesResponse {
  readonly nextPageToken?: string;
  readonly queues?: readonly Queue[];
}

/** The response message for `ListTasks`. */
export interface ListTasksResponse {
  readonly nextPageToken?: string;
  readonly tasks?: readonly Task[];
}

/** An IAM policy. */
export interface Policy {
  readonly bindings?: readonly Binding[];
  readonly etag?: string;
  readonly version?: number;
}

/** Associates members (principals) with a role. */
export interface Binding {
  readonly condition?: Expr;
  readonly members?: readonly string[];
  readonly role?: string;
}

/** A Common Expression Language expression. */
export interface Expr {
  readonly description?: string;
  readonly expression?: string;
  readonly location?: string;
  readonly title?: string;
}

/** Encapsulates settings provided to `GetIamPolicy`. */
export interface GetPolicyOptions {
  readonly requestedPolicyVersion?: number;
}

/** The response message for `TestIamPermissions`. */
export interface TestIamPermissionsResponse {
  readonly permissions?: readonly string[];
}

/** A generic empty message. */
export type Empty = Record<string, unknown>;

/** Shared query parameters accepted by every operation. */
export interface CommonParams {
  /** V1 error format (`1` or `2`). */
  xgafv?: string;
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for response (`json`, `media` or `proto`). */
  alt?: string;
  /** JSONP callback name. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns the response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Arbitrary string identifying the end user for quota purposes. */
  quotaUser?: string;
  /** Upload protocol (`raw` or `multipart`). */
  uploadProtocol?: string;
  /** Legacy upload protocol for media (`media` or `multipart`). */
  uploadType?: string;
}

/** The subset of a task returned by read operations. */
export type ResponseView = "VIEW_UNSPECIFIED" | "BASIC" | "FULL";

/** Parameters accepted by {@link CloudTasksClient.getTask}. */
export interface GetTaskParams extends CommonParams {
  responseView?: ResponseView;
}

/** Parameters accepted by {@link CloudTasksClient.updateQueue}. */
export interface UpdateQueueParams extends CommonParams {
  updateMask?: string;
}

/** Parameters accepted by {@link CloudTasksClient.listLocations}. */
export interface ListLocationsParams extends CommonParams {
  filter?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Parameters accepted by {@link CloudTasksClient.listQueues}. */
export interface ListQueuesParams extends CommonParams {
  filter?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Parameters accepted by {@link CloudTasksClient.listTasks}. */
export interface ListTasksParams extends CommonParams {
  pageSize?: number;
  pageToken?: string;
  responseView?: ResponseView;
}

/** Constructor options for {@link CloudTasksClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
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

const DEFAULT_BASE_URL = "https://cloudtasks.googleapis.com";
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

function fillPath(template: string, params: PathParams): string {
  return template.replace(/\{([^{}]+)\}/g, (_match: string, key: string): string => {
    const value = params[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return String(value)
      .split("/")
      .map((segment) => encodeURIComponent(segment))
      .join("/");
  });
}

function parseJson<T>(text: string): T {
  if (text.length === 0) {
    return {} as T;
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ApiError("Malformed JSON response", 200, text);
  }
}

function safeParse(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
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
    upload_protocol: params.uploadProtocol,
    uploadType: params.uploadType,
  };
}

interface SendOptions {
  pathParams?: PathParams;
  query?: Record<string, QueryValue>;
  body?: RequestBody;
  signal?: AbortSignal;
}

/**
 * Typed client for the Google Cloud Tasks API v2.
 *
 * @example
 * const client = new CloudTasksClient();
 * const queues = await client.listQueues("projects/p/locations/l");
 */
export class CloudTasksClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(path: string, pathParams: PathParams = {}, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const filled = fillPath(path, pathParams);
    const url = new URL(`${base}${filled.startsWith("/") ? filled : `/${filled}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [name, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(name, String(value));
      }
    }
    return url;
  }

  /** `DELETE /v2/{name}` - Deletes a task. */
  async deleteTask(name: string, params: CommonParams = {}, options: RequestOptions = {}): Promise<Empty> {
    return this.send<Empty>("DELETE", "/v2/{name}", {
      pathParams: { name },
      query: commonQuery(params),
      signal: options.signal,
    });
  }

  /** `GET /v2/{name}` - Gets a task. */
  async getTask(name: string, params: GetTaskParams = {}, options: RequestOptions = {}): Promise<Task> {
    return this.send<Task>("GET", "/v2/{name}", {
      pathParams: { name },
      query: { ...commonQuery(params), responseView: params.responseView },
      signal: options.signal,
    });
  }

  /** `PATCH /v2/{name}` - Creates or updates a queue. */
  async updateQueue(
    name: string,
    body?: RequestBody,
    params: UpdateQueueParams = {},
    options: RequestOptions = {}
  ): Promise<Queue> {
    return this.send<Queue>("PATCH", "/v2/{name}", {
      pathParams: { name },
      query: { ...commonQuery(params), updateMask: params.updateMask },
      body,
      signal: options.signal,
    });
  }

  /** `GET /v2/{name}/locations` - Lists the supported locations of a resource. */
  async listLocations(
    name: string,
    params: ListLocationsParams = {},
    options: RequestOptions = {}
  ): Promise<ListLocationsResponse> {
    return this.send<ListLocationsResponse>("GET", "/v2/{name}/locations", {
      pathParams: { name },
      query: { ...commonQuery(params), filter: params.filter, pageSize: params.pageSize, pageToken: params.pageToken },
      signal: options.signal,
    });
  }

  /** `POST /v2/{name}:pause` - Pauses a queue. */
  async pauseQueue(name: string, body?: RequestBody, params: CommonParams = {}, options: RequestOptions = {}): Promise<Queue> {
    return this.send<Queue>("POST", "/v2/{name}:pause", {
      pathParams: { name },
      query: commonQuery(params),
      body,
      signal: options.signal,
    });
  }

  /** `POST /v2/{name}:purge` - Purges every task of a queue. */
  async purgeQueue(name: string, body?: RequestBody, params: CommonParams = {}, options: RequestOptions = {}): Promise<Queue> {
    return this.send<Queue>("POST", "/v2/{name}:purge", {
      pathParams: { name },
      query: commonQuery(params),
      body,
      signal: options.signal,
    });
  }

  /** `POST /v2/{name}:resume` - Resumes a paused or disabled queue. */
  async resumeQueue(
    name: string,
    body?: RequestBody,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Queue> {
    return this.send<Queue>("POST", "/v2/{name}:resume", {
      pathParams: { name },
      query: commonQuery(params),
      body,
      signal: options.signal,
    });
  }

  /** `POST /v2/{name}:run` - Forces a task to run now. */
  async runTask(name: string, body?: RequestBody, params: CommonParams = {}, options: RequestOptions = {}): Promise<Task> {
    return this.send<Task>("POST", "/v2/{name}:run", {
      pathParams: { name },
      query: commonQuery(params),
      body,
      signal: options.signal,
    });
  }

  /** `GET /v2/{parent}/queues` - Lists queues, lexicographically ordered. */
  async listQueues(parent: string, params: ListQueuesParams = {}, options: RequestOptions = {}): Promise<ListQueuesResponse> {
    return this.send<ListQueuesResponse>("GET", "/v2/{parent}/queues", {
      pathParams: { parent },
      query: { ...commonQuery(params), filter: params.filter, pageSize: params.pageSize, pageToken: params.pageToken },
      signal: options.signal,
    });
  }

  /** `POST /v2/{parent}/queues` - Creates a queue in a location. */
  async createQueue(
    parent: string,
    body?: RequestBody,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Queue> {
    return this.send<Queue>("POST", "/v2/{parent}/queues", {
      pathParams: { parent },
      query: commonQuery(params),
      body,
      signal: options.signal,
    });
  }

  /** `GET /v2/{parent}/tasks` - Lists the tasks of a queue. */
  async listTasks(parent: string, params: ListTasksParams = {}, options: RequestOptions = {}): Promise<ListTasksResponse> {
    return this.send<ListTasksResponse>("GET", "/v2/{parent}/tasks", {
      pathParams: { parent },
      query: {
        ...commonQuery(params),
        pageSize: params.pageSize,
        pageToken: params.pageToken,
        responseView: params.responseView,
      },
      signal: options.signal,
    });
  }

  /** `POST /v2/{parent}/tasks` - Creates a task and adds it to a queue. */
  async createTask(
    parent: string,
    body?: RequestBody,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Task> {
    return this.send<Task>("POST", "/v2/{parent}/tasks", {
      pathParams: { parent },
      query: commonQuery(params),
      body,
      signal: options.signal,
    });
  }

  /** `POST /v2/{queue}/tasks/{taskId}:buffer` - Buffers a task without a Task message. */
  async bufferTask(
    queue: string,
    taskId: string,
    body?: RequestBody,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Record<string, unknown>> {
    return this.send<Record<string, unknown>>("POST", "/v2/{queue}/tasks/{taskId}:buffer", {
      pathParams: { queue, taskId },
      query: commonQuery(params),
      body,
      signal: options.signal,
    });
  }

  /** `POST /v2/{resource}:getIamPolicy` - Gets the IAM policy of a queue. */
  async getIamPolicy(
    resource: string,
    body?: RequestBody,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Policy> {
    return this.send<Policy>("POST", "/v2/{resource}:getIamPolicy", {
      pathParams: { resource },
      query: commonQuery(params),
      body,
      signal: options.signal,
    });
  }

  /** `POST /v2/{resource}:setIamPolicy` - Replaces the IAM policy of a queue. */
  async setIamPolicy(
    resource: string,
    body?: RequestBody,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Policy> {
    return this.send<Policy>("POST", "/v2/{resource}:setIamPolicy", {
      pathParams: { resource },
      query: commonQuery(params),
      body,
      signal: options.signal,
    });
  }

  /** `POST /v2/{resource}:testIamPermissions` - Returns the caller's permissions on a queue. */
  async testIamPermissions(
    resource: string,
    body?: RequestBody,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<TestIamPermissionsResponse> {
    return this.send<TestIamPermissionsResponse>("POST", "/v2/{resource}:testIamPermissions", {
      pathParams: { resource },
      query: commonQuery(params),
      body,
      signal: options.signal,
    });
  }

  private async send<T>(method: string, path: string, options: SendOptions = {}): Promise<T> {
    const url = this.buildUrl(path, options.pathParams, options.query);
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [name, value] of Object.entries(this.headers)) {
          headers.set(name, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal, body: payload });
        const text = await response.text();
        if (response.ok) {
          return parseJson<T>(text);
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, safeParse(text));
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

/** Convenience factory mirroring `new CloudTasksClient(options)`. */
export function createClient(options: ClientOptions = {}): CloudTasksClient {
  return new CloudTasksClient(options);
}
