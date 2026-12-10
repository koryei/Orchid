/**
 * Zero-dependency TypeScript SDK for the Google Cloud Scheduler API v1.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 *
 * Every `(METHOD, path)` pair of
 * `specs/valid/apisguru-apis-googleapis.com-cloudscheduler-v1-openapi.json`
 * is implemented here and declared in {@link SDK_ENDPOINTS}.
 */

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link CloudSchedulerClient}. */
export interface CloudSchedulerClientOptions {
  /** API root, defaults to `https://cloudscheduler.googleapis.com`. */
  baseUrl?: string;
  /** Static OAuth 2.0 access token. */
  token?: string;
  /** Async token supplier, invoked before every request (refresh friendly). */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 20000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: BodyInit | unknown;
  headers?: Record<string, string>;
}

/** Standard Google API query parameters accepted by every operation. */
export interface GoogleStandardParams {
  /** V1 error format, `1` or `2`. */
  "$.xgafv"?: string;
  /** OAuth access token. */
  access_token?: string;
  /** Data format for the response: `json`, `media` or `proto`. */
  alt?: string;
  /** JSONP callback name. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauth_token?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota bucket for server-side applications. */
  quotaUser?: string;
  /** Upload protocol, e.g. `raw` or `multipart`. */
  upload_protocol?: string;
  /** Legacy upload protocol, e.g. `media` or `multipart`. */
  uploadType?: string;
}

/** HTTP verb understood by Cloud Scheduler job targets. */
export type HttpMethod =
  | "HTTP_METHOD_UNSPECIFIED"
  | "POST"
  | "GET"
  | "HEAD"
  | "PUT"
  | "DELETE"
  | "PATCH"
  | "OPTIONS";

/** Lifecycle state of a job. */
export type JobState = "STATE_UNSPECIFIED" | "ENABLED" | "PAUSED" | "DISABLED" | "UPDATE_FAILED";

/** App Engine routing configuration. */
export interface AppEngineRouting {
  host?: string;
  instance?: string;
  service?: string;
  version?: string;
}

/** App Engine HTTP target of a job. */
export interface AppEngineHttpTarget {
  appEngineRouting?: AppEngineRouting;
  body?: string;
  headers?: Record<string, string>;
  httpMethod?: HttpMethod;
  relativeUri?: string;
}

/** OAuth token generated for a job target. */
export interface OAuthToken {
  scope?: string;
  serviceAccountEmail?: string;
}

/** OpenID Connect token generated for a job target. */
export interface OidcToken {
  audience?: string;
  serviceAccountEmail?: string;
}

/** HTTP target of a job. */
export interface HttpTarget {
  body?: string;
  headers?: Record<string, string>;
  httpMethod?: HttpMethod;
  oauthToken?: OAuthToken;
  oidcToken?: OidcToken;
  uri?: string;
}

/** Pub/Sub target of a job. */
export interface PubsubTarget {
  attributes?: Record<string, string>;
  data?: string;
  topicName?: string;
}

/** Retry policy of a job. */
export interface RetryConfig {
  maxBackoffDuration?: string;
  maxDoublings?: number;
  maxRetryDuration?: string;
  minBackoffDuration?: string;
  retryCount?: number;
}

/** Logical error model returned for the last attempted execution. */
export interface Status {
  code?: number;
  details?: Record<string, unknown>[];
  message?: string;
}

/** Configuration of a Cloud Scheduler job. */
export interface Job {
  appEngineHttpTarget?: AppEngineHttpTarget;
  attemptDeadline?: string;
  description?: string;
  httpTarget?: HttpTarget;
  lastAttemptTime?: string;
  name?: string;
  pubsubTarget?: PubsubTarget;
  retryConfig?: RetryConfig;
  schedule?: string;
  scheduleTime?: string;
  state?: JobState;
  status?: Status;
  timeZone?: string;
  userUpdateTime?: string;
}

/** Response message for listing jobs. */
export interface ListJobsResponse {
  jobs?: Job[];
  nextPageToken?: string;
}

/** A Google Cloud location resource. */
export interface Location {
  displayName?: string;
  labels?: Record<string, string>;
  locationId?: string;
  metadata?: Record<string, unknown>;
  name?: string;
}

/** Response message for listing locations. */
export interface ListLocationsResponse {
  locations?: Location[];
  nextPageToken?: string;
}

/** A generic empty message. */
export interface Empty {
  readonly empty?: never;
}

/** Request message for pausing a job. */
export interface PauseJobRequest {
  readonly pause?: never;
}

/** Request message for resuming a job. */
export interface ResumeJobRequest {
  readonly resume?: never;
}

/** Request message for forcing a job to run now. */
export interface RunJobRequest {
  readonly run?: never;
}

/** Query options for {@link CloudSchedulerClient.listJobs}. */
export interface ListJobsParams extends GoogleStandardParams {
  pageSize?: number;
  pageToken?: string;
}

/** Query options for {@link CloudSchedulerClient.listLocations}. */
export interface ListLocationsParams extends GoogleStandardParams {
  filter?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Query options for {@link CloudSchedulerClient.patchJob}. */
export interface PatchJobParams extends GoogleStandardParams {
  updateMask?: string;
}

/** Error thrown for non-2xx responses or transport failures. */
export class CloudSchedulerError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "CloudSchedulerError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://cloudscheduler.googleapis.com";

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

/**
 * Encodes a path parameter, keeping `/` separators for Google resource names
 * such as `projects/p/locations/l/jobs/j` while rejecting traversal attempts.
 */
function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw) || raw.includes("\\")) {
    throw new Error("Path parameter must not contain CR, LF or backslashes");
  }
  const segments = raw.split("/");
  const encoded: string[] = [];
  for (const segment of segments) {
    if (segment.length === 0 || segment === "." || segment === "..") {
      throw new Error(`Unsafe path parameter segment: ${JSON.stringify(segment)}`);
    }
    encoded.push(encodeURIComponent(segment));
  }
  return encoded.join("/");
}

/**
 * Resolves a templated path against the configured base URL, rejecting input
 * that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: Record<string, string | number | boolean | undefined>
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function isRetryable(err: unknown): boolean {
  if (err instanceof CloudSchedulerError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Google Cloud Scheduler API v1. */
export class CloudSchedulerClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: CloudSchedulerClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 20_000;
  }

  /** Low-level JSON transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof CloudSchedulerError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, rejectHeaderInjection(value));
      }
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", rejectHeaderInjection(`Bearer ${bearer}`));
    }
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      if (typeof opts.body === "string" || opts.body instanceof FormData) {
        payload = opts.body;
      } else {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(opts.body);
      }
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new CloudSchedulerError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- job lifecycle -------------------------------------------------------

  /** `GET /v1/{name}` - Gets a job. */
  getJob(name: string, params: GoogleStandardParams = {}): Promise<Job> {
    return this.request<Job>("GET", "/v1/{name}", { pathParams: { name }, query: { ...params } });
  }

  /** `DELETE /v1/{name}` - Deletes a job. */
  deleteJob(name: string, params: GoogleStandardParams = {}): Promise<Empty> {
    return this.request<Empty>("DELETE", "/v1/{name}", { pathParams: { name }, query: { ...params } });
  }

  /** `PATCH /v1/{name}` - Updates a job. */
  patchJob(name: string, body: Job, params: PatchJobParams = {}): Promise<Job> {
    return this.request<Job>("PATCH", "/v1/{name}", {
      pathParams: { name },
      query: { ...params },
      body,
    });
  }

  /** `POST /v1/{name}:pause` - Pauses a job. */
  pauseJob(name: string, body: PauseJobRequest = {}, params: GoogleStandardParams = {}): Promise<Job> {
    return this.request<Job>("POST", "/v1/{name}:pause", {
      pathParams: { name },
      query: { ...params },
      body,
    });
  }

  /** `POST /v1/{name}:resume` - Resumes a paused job. */
  resumeJob(name: string, body: ResumeJobRequest = {}, params: GoogleStandardParams = {}): Promise<Job> {
    return this.request<Job>("POST", "/v1/{name}:resume", {
      pathParams: { name },
      query: { ...params },
      body,
    });
  }

  /** `POST /v1/{name}:run` - Forces a job to run now. */
  runJob(name: string, body: RunJobRequest = {}, params: GoogleStandardParams = {}): Promise<Job> {
    return this.request<Job>("POST", "/v1/{name}:run", {
      pathParams: { name },
      query: { ...params },
      body,
    });
  }

  // ---- collections ---------------------------------------------------------

  /** `GET /v1/{parent}/jobs` - Lists jobs under a location. */
  listJobs(parent: string, params: ListJobsParams = {}): Promise<ListJobsResponse> {
    return this.request<ListJobsResponse>("GET", "/v1/{parent}/jobs", {
      pathParams: { parent },
      query: { ...params },
    });
  }

  /** `POST /v1/{parent}/jobs` - Creates a job under a location. */
  createJob(parent: string, body: Job, params: GoogleStandardParams = {}): Promise<Job> {
    return this.request<Job>("POST", "/v1/{parent}/jobs", {
      pathParams: { parent },
      query: { ...params },
      body,
    });
  }

  /** `GET /v1/{name}/locations` - Lists supported locations. */
  listLocations(name: string, params: ListLocationsParams = {}): Promise<ListLocationsResponse> {
    return this.request<ListLocationsResponse>("GET", "/v1/{name}/locations", {
      pathParams: { name },
      query: { ...params },
    });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "DELETE", path: "/v1/{name}", operationId: "cloudscheduler.projects.locations.jobs.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "cloudscheduler.projects.locations.jobs.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "cloudscheduler.projects.locations.jobs.patch" },
  { method: "GET", path: "/v1/{name}/locations", operationId: "cloudscheduler.projects.locations.list" },
  { method: "POST", path: "/v1/{name}:pause", operationId: "cloudscheduler.projects.locations.jobs.pause" },
  { method: "POST", path: "/v1/{name}:resume", operationId: "cloudscheduler.projects.locations.jobs.resume" },
  { method: "POST", path: "/v1/{name}:run", operationId: "cloudscheduler.projects.locations.jobs.run" },
  { method: "GET", path: "/v1/{parent}/jobs", operationId: "cloudscheduler.projects.locations.jobs.list" },
  { method: "POST", path: "/v1/{parent}/jobs", operationId: "cloudscheduler.projects.locations.jobs.create" },
];
