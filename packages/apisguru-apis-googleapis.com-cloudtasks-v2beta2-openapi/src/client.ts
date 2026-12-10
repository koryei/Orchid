/**
 * Zero-dependency TypeScript SDK for the Google Cloud Tasks API (v2beta2).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
 */

/** Default API origin. */
export const DEFAULT_BASE_URL = "https://cloudtasks.googleapis.com";

/** A JSON object with arbitrary keys. */
export interface JsonObject {
  [key: string]: unknown;
}

/** A single OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** A bearer token, or a (possibly async) provider for one. */
export type AuthToken = string | (() => string | Promise<string>);

/** Query parameter values accepted by every call. */
export type QueryValue = string | number | boolean | undefined;

/** Query parameters shared by every Google API method. */
export interface CommonQuery {
  "$.xgafv"?: string;
  access_token?: string;
  alt?: string;
  callback?: string;
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  upload_protocol?: string;
  uploadType?: string;
}

/** Per-call overrides. */
export interface CallOptions {
  /** Query parameters; `undefined` values are omitted. */
  query?: Record<string, QueryValue>;
  /** Extra request headers for this call. */
  headers?: Record<string, string>;
  /** Caller-owned abort signal. */
  signal?: AbortSignal;
  /** Override the configured timeout for this call. */
  timeoutMs?: number;
}

/** Configuration for {@link CloudTasksClient}. */
export interface CloudTasksClientConfig {
  /** API origin, defaults to {@link DEFAULT_BASE_URL}. */
  baseUrl?: string;
  /** OAuth 2.0 access token (or provider) sent as `Authorization: Bearer`. */
  token?: AuthToken;
  /** API key sent as the `key` query parameter when no token is available. */
  apiKey?: string;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-request timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/5xx/network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
}

/** Error thrown for non-2xx responses and malformed payloads. */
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

/** Message that represents an arbitrary HTTP body. */
export interface HttpBody {
  contentType?: string;
  data?: string;
  extensions?: JsonObject[];
}

/** A generic empty message. */
export interface Empty {}

/** The `Status` error model. */
export interface Status {
  code?: number;
  message?: string;
  details?: JsonObject[];
}

/** Represents a textual expression in CEL syntax. */
export interface Expr {
  expression?: string;
  title?: string;
  description?: string;
  location?: string;
}

/** Associates principals with a role. */
export interface Binding {
  role?: string;
  members?: string[];
  condition?: Expr;
}

/** An IAM policy. */
export interface Policy {
  version?: number;
  bindings?: Binding[];
  etag?: string;
}

/** App Engine routing characteristics. */
export interface AppEngineRouting {
  service?: string;
  version?: string;
  instance?: string;
  host?: string;
}

/** A key/value header. */
export interface Header {
  key?: string;
  value?: string;
}

/** Wraps a {@link Header}. */
export interface HeaderOverride {
  header?: Header;
}

/** Path override for HTTP targets. */
export interface PathOverride {
  path?: string;
}

/** Query override for HTTP targets. */
export interface QueryOverride {
  queryParams?: string;
}

/** URI override for HTTP targets. */
export interface UriOverride {
  scheme?: string;
  host?: string;
  port?: string;
  pathOverride?: PathOverride;
  queryOverride?: QueryOverride;
  uriOverrideEnforceMode?: string;
}

/** OAuth token generation settings. */
export interface OAuthToken {
  serviceAccountEmail?: string;
  scope?: string;
}

/** OIDC token generation settings. */
export interface OidcToken {
  serviceAccountEmail?: string;
  audience?: string;
}

/** An HTTP task request. */
export interface HttpRequest {
  url?: string;
  httpMethod?: string;
  headers?: Record<string, string>;
  body?: string;
  oauthToken?: OAuthToken;
  oidcToken?: OidcToken;
}

/** Queue-level HTTP target overrides. */
export interface HttpTarget {
  uriOverride?: UriOverride;
  httpMethod?: string;
  headerOverrides?: HeaderOverride[];
  oauthToken?: OAuthToken;
  oidcToken?: OidcToken;
}

/** An App Engine task request. */
export interface AppEngineHttpRequest {
  httpMethod?: string;
  relativeUrl?: string;
  headers?: Record<string, string>;
  payload?: string;
  appEngineRouting?: AppEngineRouting;
}

/** Queue-level App Engine target. */
export interface AppEngineHttpTarget {
  appEngineRoutingOverride?: AppEngineRouting;
}

/** Pull target marker. */
export interface PullTarget {}

/** Payload available to a pull worker. */
export interface PullMessage {
  payload?: string;
  tag?: string;
}

/** Status of a single task attempt. */
export interface AttemptStatus {
  scheduleTime?: string;
  dispatchTime?: string;
  responseTime?: string;
  responseStatus?: Status;
}

/** Aggregated task status. */
export interface TaskStatus {
  attemptDispatchCount?: number;
  attemptResponseCount?: number;
  firstAttemptStatus?: AttemptStatus;
  lastAttemptStatus?: AttemptStatus;
}

/** A unit of scheduled work. */
export interface Task {
  name?: string;
  scheduleTime?: string;
  createTime?: string;
  appEngineHttpRequest?: AppEngineHttpRequest;
  httpRequest?: HttpRequest;
  pullMessage?: PullMessage;
  status?: TaskStatus;
  view?: string;
}

/** Dispatch rate limits for a queue. */
export interface RateLimits {
  maxDispatchesPerSecond?: number;
  maxBurstSize?: number;
  maxConcurrentTasks?: number;
}

/** Retry behaviour for failed task attempts. */
export interface RetryConfig {
  maxAttempts?: number;
  maxRetryDuration?: string;
  minBackoff?: string;
  maxBackoff?: string;
  maxDoublings?: number;
  unlimitedAttempts?: boolean;
}

/** Realtime queue statistics. */
export interface QueueStats {
  tasksCount?: string;
  oldestEstimatedArrivalTime?: string;
  executedLastMinuteCount?: string;
  concurrentDispatchesCount?: string;
  effectiveExecutionRate?: number;
}

/** A container of related tasks. */
export interface Queue {
  name?: string;
  rateLimits?: RateLimits;
  retryConfig?: RetryConfig;
  state?: string;
  purgeTime?: string;
  taskTtl?: string;
  tombstoneTtl?: string;
  appEngineHttpTarget?: AppEngineHttpTarget;
  pullTarget?: PullTarget;
  httpTarget?: HttpTarget;
  stats?: QueueStats;
}

/** A Google Cloud location. */
export interface Location {
  name?: string;
  locationId?: string;
  displayName?: string;
  labels?: Record<string, string>;
  metadata?: JsonObject;
}

/** Request message for AcknowledgeTask. */
export interface AcknowledgeTaskRequest {
  scheduleTime?: string;
}

/** Request message for CancelLease. */
export interface CancelLeaseRequest {
  scheduleTime?: string;
  responseView?: string;
}

/** Request message for CreateTask. */
export interface CreateTaskRequest {
  task?: Task;
  responseView?: string;
}

/** Request message for LeaseTasks. */
export interface LeaseTasksRequest {
  maxTasks?: number;
  leaseDuration?: string;
  filter?: string;
  responseView?: string;
}

/** Response message for LeaseTasks. */
export interface LeaseTasksResponse {
  tasks?: Task[];
}

/** Request message for RenewLease. */
export interface RenewLeaseRequest {
  scheduleTime?: string;
  leaseDuration?: string;
  responseView?: string;
}

/** Request message for RunTask. */
export interface RunTaskRequest {
  responseView?: string;
}

/** Request message for PauseQueue. */
export interface PauseQueueRequest {}

/** Request message for PurgeQueue. */
export interface PurgeQueueRequest {}

/** Request message for ResumeQueue. */
export interface ResumeQueueRequest {}

/** Encapsulates settings provided to GetIamPolicy. */
export interface GetPolicyOptions {
  requestedPolicyVersion?: number;
}

/** Request message for GetIamPolicy. */
export interface GetIamPolicyRequest {
  options?: GetPolicyOptions;
}

/** Request message for SetIamPolicy. */
export interface SetIamPolicyRequest {
  policy?: Policy;
}

/** Request message for TestIamPermissions. */
export interface TestIamPermissionsRequest {
  permissions?: string[];
}

/** Response message for TestIamPermissions. */
export interface TestIamPermissionsResponse {
  permissions?: string[];
}

/** Request message for BufferTask. */
export interface BufferTaskRequest {
  body?: HttpBody;
}

/** Response message for BufferTask. */
export interface BufferTaskResponse {
  task?: Task;
}

/** Response message for ListQueues. */
export interface ListQueuesResponse {
  queues?: Queue[];
  nextPageToken?: string;
}

/** Response message for ListTasks. */
export interface ListTasksResponse {
  tasks?: Task[];
  nextPageToken?: string;
}

/** Response message for ListLocations. */
export interface ListLocationsResponse {
  locations?: Location[];
  nextPageToken?: string;
}

function endpoint(method: string, path: string, operationId: string): EndpointSpec {
  return { method, path, operationId };
}

/** Manifest of every OpenAPI operation implemented by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  endpoint("POST", "/api/queue/update", "cloudtasks.api.queue.update"),
  endpoint("DELETE", "/v2beta2/{name}", "cloudtasks.projects.locations.queues.tasks.delete"),
  endpoint("GET", "/v2beta2/{name}", "cloudtasks.projects.locations.queues.tasks.get"),
  endpoint("PATCH", "/v2beta2/{name}", "cloudtasks.projects.locations.queues.patch"),
  endpoint("GET", "/v2beta2/{name}/locations", "cloudtasks.projects.locations.list"),
  endpoint("POST", "/v2beta2/{name}:acknowledge", "cloudtasks.projects.locations.queues.tasks.acknowledge"),
  endpoint("POST", "/v2beta2/{name}:cancelLease", "cloudtasks.projects.locations.queues.tasks.cancelLease"),
  endpoint("POST", "/v2beta2/{name}:pause", "cloudtasks.projects.locations.queues.pause"),
  endpoint("POST", "/v2beta2/{name}:purge", "cloudtasks.projects.locations.queues.purge"),
  endpoint("POST", "/v2beta2/{name}:renewLease", "cloudtasks.projects.locations.queues.tasks.renewLease"),
  endpoint("POST", "/v2beta2/{name}:resume", "cloudtasks.projects.locations.queues.resume"),
  endpoint("POST", "/v2beta2/{name}:run", "cloudtasks.projects.locations.queues.tasks.run"),
  endpoint("GET", "/v2beta2/{parent}/queues", "cloudtasks.projects.locations.queues.list"),
  endpoint("POST", "/v2beta2/{parent}/queues", "cloudtasks.projects.locations.queues.create"),
  endpoint("GET", "/v2beta2/{parent}/tasks", "cloudtasks.projects.locations.queues.tasks.list"),
  endpoint("POST", "/v2beta2/{parent}/tasks", "cloudtasks.projects.locations.queues.tasks.create"),
  endpoint("POST", "/v2beta2/{parent}/tasks:lease", "cloudtasks.projects.locations.queues.tasks.lease"),
  endpoint("POST", "/v2beta2/{queue}/tasks/{taskId}:buffer", "cloudtasks.projects.locations.queues.tasks.buffer"),
  endpoint("POST", "/v2beta2/{resource}:getIamPolicy", "cloudtasks.projects.locations.queues.getIamPolicy"),
  endpoint("POST", "/v2beta2/{resource}:setIamPolicy", "cloudtasks.projects.locations.queues.setIamPolicy"),
  endpoint("POST", "/v2beta2/{resource}:testIamPermissions", "cloudtasks.projects.locations.queues.testIamPermissions"),
];

const EP_UPDATE_QUEUE = SDK_ENDPOINTS[0] as EndpointSpec;
const EP_TASK_DELETE = SDK_ENDPOINTS[1] as EndpointSpec;
const EP_TASK_GET = SDK_ENDPOINTS[2] as EndpointSpec;
const EP_QUEUE_PATCH = SDK_ENDPOINTS[3] as EndpointSpec;
const EP_LOCATIONS_LIST = SDK_ENDPOINTS[4] as EndpointSpec;
const EP_TASK_ACKNOWLEDGE = SDK_ENDPOINTS[5] as EndpointSpec;
const EP_TASK_CANCEL_LEASE = SDK_ENDPOINTS[6] as EndpointSpec;
const EP_QUEUE_PAUSE = SDK_ENDPOINTS[7] as EndpointSpec;
const EP_QUEUE_PURGE = SDK_ENDPOINTS[8] as EndpointSpec;
const EP_TASK_RENEW_LEASE = SDK_ENDPOINTS[9] as EndpointSpec;
const EP_QUEUE_RESUME = SDK_ENDPOINTS[10] as EndpointSpec;
const EP_TASK_RUN = SDK_ENDPOINTS[11] as EndpointSpec;
const EP_QUEUES_LIST = SDK_ENDPOINTS[12] as EndpointSpec;
const EP_QUEUES_CREATE = SDK_ENDPOINTS[13] as EndpointSpec;
const EP_TASKS_LIST = SDK_ENDPOINTS[14] as EndpointSpec;
const EP_TASKS_CREATE = SDK_ENDPOINTS[15] as EndpointSpec;
const EP_TASKS_LEASE = SDK_ENDPOINTS[16] as EndpointSpec;
const EP_TASK_BUFFER = SDK_ENDPOINTS[17] as EndpointSpec;
const EP_IAM_GET = SDK_ENDPOINTS[18] as EndpointSpec;
const EP_IAM_SET = SDK_ENDPOINTS[19] as EndpointSpec;
const EP_IAM_TEST = SDK_ENDPOINTS[20] as EndpointSpec;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Encode a Google resource name for use in a URL path.
 * Slashes separate resource segments and are preserved; each segment is
 * percent-encoded and dot segments are rejected to prevent path traversal.
 */
function encodeResourceName(value: string): string {
  if (value.length === 0) {
    throw new Error("Empty path parameter");
  }
  const encoded: string[] = [];
  for (const segment of value.split("/")) {
    if (segment.length === 0 || segment === "." || segment === "..") {
      throw new Error(`Unsafe path parameter: ${value}`);
    }
    if (/[\r\n\\]/.test(segment)) {
      throw new Error(`Unsafe path parameter: ${value}`);
    }
    encoded.push(encodeURIComponent(segment));
  }
  return encoded.join("/");
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function queryString(query: Record<string, QueryValue> | undefined): string {
  if (!query) return "";
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined) continue;
    params.set(key, String(value));
  }
  const rendered = params.toString();
  return rendered.length > 0 ? `?${rendered}` : "";
}

function errorMessage(body: unknown): string | undefined {
  if (body && typeof body === "object" && "error" in body) {
    const error = (body as { error?: { message?: unknown } }).error;
    if (error && typeof error.message === "string" && error.message.length > 0) {
      return error.message;
    }
  }
  return undefined;
}

/** Merge an operation-specific query object with the caller's extra options. */
function mergeQuery<Q extends object>(query: Q | undefined, options: CallOptions | undefined): Record<string, QueryValue> {
  const merged: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(query ?? {})) {
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      merged[key] = value;
    }
  }
  for (const [key, value] of Object.entries(options?.query ?? {})) {
    merged[key] = value;
  }
  return merged;
}

/** Client for the Google Cloud Tasks API (v2beta2). */
export class CloudTasksClient {
  readonly baseUrl: string;
  private readonly config: CloudTasksClientConfig;

  constructor(config: CloudTasksClientConfig = {}) {
    this.config = config;
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
  }

  private origin(): URL {
    const origin = new URL(this.baseUrl);
    if (origin.protocol !== "https:" && origin.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${origin.protocol}`);
    }
    return origin;
  }

  private buildUrl(
    ep: EndpointSpec,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue> | undefined,
  ): string {
    const origin = this.origin();
    const resolved = ep.path.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodeResourceName(value);
    });
    const url = new URL(`${this.baseUrl}${resolved}${queryString(query)}`);
    if (url.origin !== origin.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    return url.toString();
  }

  private async authHeader(): Promise<string | undefined> {
    const token = this.config.token;
    if (!token) return undefined;
    const value = typeof token === "function" ? await token() : token;
    return value.length > 0 ? `Bearer ${value}` : undefined;
  }

  /** Execute a single OpenAPI operation with retry, timeout and JSON handling. */
  async request<T>(
    ep: EndpointSpec,
    pathParams: Record<string, string>,
    body?: unknown,
    options: CallOptions = {},
  ): Promise<T> {
    const fetchFn = this.config.fetch ?? globalThis.fetch;
    const maxRetries = this.config.maxRetries ?? 2;
    const baseDelayMs = this.config.baseDelayMs ?? 50;
    const timeoutMs = options.timeoutMs ?? this.config.timeoutMs ?? 30_000;
    const query: Record<string, QueryValue> = { ...options.query };
    if (this.config.apiKey !== undefined && query.key === undefined) {
      query.key = this.config.apiKey;
    }
    const url = this.buildUrl(ep, pathParams, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);

    for (let attempt = 0; ; attempt += 1) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.config.headers ?? {})) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      for (const [key, value] of Object.entries(options.headers ?? {})) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const auth = await this.authHeader();
      if (auth) headers.set("Authorization", sanitizeHeaderValue(auth));
      if (payload !== undefined) headers.set("Content-Type", "application/json");

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const onAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", onAbort, { once: true });

      try {
        const response = await fetchFn(url, {
          method: ep.method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        let parsed: unknown;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : baseDelayMs * (attempt + 1);
          await sleep(delay);
          continue;
        }
        throw new ApiError(errorMessage(parsed) ?? `HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError && !RETRYABLE_STATUS.has(error.status)) {
          throw error;
        }
        if (attempt >= maxRetries) {
          throw error;
        }
        await sleep(baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", onAbort);
      }
    }
  }

  /** Update queue list by uploading a `queue.yaml` file (legacy App Engine compatibility). */
  updateQueue(
    body: HttpBody,
    query?: { appId?: string } & CommonQuery,
    options?: CallOptions,
  ): Promise<Empty> {
    return this.request<Empty>(EP_UPDATE_QUEUE, {}, body, { ...options, query: mergeQuery(query, options) });
  }

  /** Deletes a task. */
  deleteTask(name: string, options?: CallOptions): Promise<Empty> {
    return this.request<Empty>(EP_TASK_DELETE, { name }, undefined, options);
  }

  /** Gets a task. */
  getTask(
    name: string,
    query?: { responseView?: string } & CommonQuery,
    options?: CallOptions,
  ): Promise<Task> {
    return this.request<Task>(EP_TASK_GET, { name }, undefined, { ...options, query: mergeQuery(query, options) });
  }

  /** Updates a queue, creating it when it does not exist. */
  patchQueue(name: string, body: Queue, query?: { updateMask?: string } & CommonQuery, options?: CallOptions): Promise<Queue> {
    return this.request<Queue>(EP_QUEUE_PATCH, { name }, body, { ...options, query: mergeQuery(query, options) });
  }

  /** Lists supported locations for the service. */
  listLocations(
    name: string,
    query?: { filter?: string; pageSize?: number; pageToken?: string } & CommonQuery,
    options?: CallOptions,
  ): Promise<ListLocationsResponse> {
    return this.request<ListLocationsResponse>(EP_LOCATIONS_LIST, { name }, undefined, {
      ...options,
      query: mergeQuery(query, options),
    });
  }

  /** Acknowledges a pull task. */
  acknowledgeTask(name: string, body: AcknowledgeTaskRequest, options?: CallOptions): Promise<Empty> {
    return this.request<Empty>(EP_TASK_ACKNOWLEDGE, { name }, body, options);
  }

  /** Cancels a pull task's lease. */
  cancelLease(name: string, body: CancelLeaseRequest, options?: CallOptions): Promise<Task> {
    return this.request<Task>(EP_TASK_CANCEL_LEASE, { name }, body, options);
  }

  /** Pauses a queue. */
  pauseQueue(name: string, body: PauseQueueRequest, options?: CallOptions): Promise<Queue> {
    return this.request<Queue>(EP_QUEUE_PAUSE, { name }, body, options);
  }

  /** Purges all tasks from a queue. */
  purgeQueue(name: string, body: PurgeQueueRequest, options?: CallOptions): Promise<Queue> {
    return this.request<Queue>(EP_QUEUE_PURGE, { name }, body, options);
  }

  /** Renews the lease of a pull task. */
  renewLease(name: string, body: RenewLeaseRequest, options?: CallOptions): Promise<Task> {
    return this.request<Task>(EP_TASK_RENEW_LEASE, { name }, body, options);
  }

  /** Resumes a paused or disabled queue. */
  resumeQueue(name: string, body: ResumeQueueRequest, options?: CallOptions): Promise<Queue> {
    return this.request<Queue>(EP_QUEUE_RESUME, { name }, body, options);
  }

  /** Forces a task to run now. */
  runTask(name: string, body: RunTaskRequest, options?: CallOptions): Promise<Task> {
    return this.request<Task>(EP_TASK_RUN, { name }, body, options);
  }

  /** Lists queues in a location. */
  listQueues(
    parent: string,
    query?: { filter?: string; pageSize?: number; pageToken?: string; readMask?: string } & CommonQuery,
    options?: CallOptions,
  ): Promise<ListQueuesResponse> {
    return this.request<ListQueuesResponse>(EP_QUEUES_LIST, { parent }, undefined, {
      ...options,
      query: mergeQuery(query, options),
    });
  }

  /** Creates a queue. */
  createQueue(parent: string, body: Queue, options?: CallOptions): Promise<Queue> {
    return this.request<Queue>(EP_QUEUES_CREATE, { parent }, body, options);
  }

  /** Lists the tasks in a queue. */
  listTasks(
    parent: string,
    query?: { pageSize?: number; pageToken?: string; responseView?: string } & CommonQuery,
    options?: CallOptions,
  ): Promise<ListTasksResponse> {
    return this.request<ListTasksResponse>(EP_TASKS_LIST, { parent }, undefined, {
      ...options,
      query: mergeQuery(query, options),
    });
  }

  /** Creates a task and adds it to a queue. */
  createTask(parent: string, body: CreateTaskRequest, options?: CallOptions): Promise<Task> {
    return this.request<Task>(EP_TASKS_CREATE, { parent }, body, options);
  }

  /** Leases tasks from a pull queue. */
  leaseTasks(parent: string, body: LeaseTasksRequest, options?: CallOptions): Promise<LeaseTasksResponse> {
    return this.request<LeaseTasksResponse>(EP_TASKS_LEASE, { parent }, body, options);
  }

  /** Creates and buffers a task without an explicit Task message. */
  bufferTask(queue: string, taskId: string, body: BufferTaskRequest, options?: CallOptions): Promise<BufferTaskResponse> {
    return this.request<BufferTaskResponse>(EP_TASK_BUFFER, { queue, taskId }, body, options);
  }

  /** Gets the IAM policy for a queue. */
  getIamPolicy(resource: string, body: GetIamPolicyRequest, options?: CallOptions): Promise<Policy> {
    return this.request<Policy>(EP_IAM_GET, { resource }, body, options);
  }

  /** Sets the IAM policy for a queue. */
  setIamPolicy(resource: string, body: SetIamPolicyRequest, options?: CallOptions): Promise<Policy> {
    return this.request<Policy>(EP_IAM_SET, { resource }, body, options);
  }

  /** Returns permissions that the caller has on a queue. */
  testIamPermissions(
    resource: string,
    body: TestIamPermissionsRequest,
    options?: CallOptions,
  ): Promise<TestIamPermissionsResponse> {
    return this.request<TestIamPermissionsResponse>(EP_IAM_TEST, { resource }, body, options);
  }
}

/** Create a {@link CloudTasksClient}. */
export function createClient(config: CloudTasksClientConfig = {}): CloudTasksClient {
  return new CloudTasksClient(config);
}
