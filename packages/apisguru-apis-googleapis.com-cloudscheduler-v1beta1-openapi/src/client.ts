/**
 * Zero-dependency TypeScript SDK for the Cloud Scheduler API
 * (`apisguru-apis-googleapis.com-cloudscheduler-v1beta1-openapi`).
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
  { method: "DELETE", path: "/v1beta1/{name}", operationId: "cloudscheduler.projects.locations.jobs.delete" },
  { method: "GET", path: "/v1beta1/{name}", operationId: "cloudscheduler.projects.locations.jobs.get" },
  { method: "PATCH", path: "/v1beta1/{name}", operationId: "cloudscheduler.projects.locations.jobs.patch" },
  { method: "GET", path: "/v1beta1/{name}/locations", operationId: "cloudscheduler.projects.locations.list" },
  { method: "POST", path: "/v1beta1/{name}:pause", operationId: "cloudscheduler.projects.locations.jobs.pause" },
  { method: "POST", path: "/v1beta1/{name}:resume", operationId: "cloudscheduler.projects.locations.jobs.resume" },
  { method: "POST", path: "/v1beta1/{name}:run", operationId: "cloudscheduler.projects.locations.jobs.run" },
  { method: "GET", path: "/v1beta1/{parent}/jobs", operationId: "cloudscheduler.projects.locations.jobs.list" },
  { method: "POST", path: "/v1beta1/{parent}/jobs", operationId: "cloudscheduler.projects.locations.jobs.create" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Google API common query parameters shared by every operation. */
export interface GoogleQuery {
  /** OAuth access token sent as `access_token`. */
  accessToken?: string;
  /** Data format for the response (`alt`). */
  alt?: "json" | "media" | "proto";
  /** JSONP callback name. */
  callback?: string;
  /** Partial-response field selector. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Pretty-print the response. */
  prettyPrint?: boolean;
  /** Quota bucket for the call. */
  quotaUser?: string;
  /** Upload protocol (`upload_protocol`). */
  uploadProtocol?: string;
  /** Legacy upload protocol (`uploadType`). */
  uploadType?: string;
  /** V1 error format (`$.xgafv`). */
  xgafv?: "1" | "2";
}

/** A resource that represents a Google Cloud location. */
export interface Location {
  readonly displayName?: string;
  readonly labels?: Record<string, string>;
  readonly locationId?: string;
  readonly metadata?: Record<string, unknown>;
  readonly name?: string;
}

/** Response message for `Locations.ListLocations`. */
export interface ListLocationsResponse {
  readonly locations?: readonly Location[];
  readonly nextPageToken?: string;
}

/** The `Status` type defines a logical error model used by REST and RPC APIs. */
export interface Status {
  readonly code?: number;
  readonly details?: readonly Record<string, unknown>[];
  readonly message?: string;
}

/** App Engine routing overrides for a job target. */
export interface AppEngineRouting {
  readonly host?: string;
  readonly instance?: string;
  readonly service?: string;
  readonly version?: string;
}

/** App Engine HTTP target of a job. */
export interface AppEngineHttpTarget {
  readonly appEngineRouting?: AppEngineRouting;
  readonly body?: string;
  readonly headers?: Record<string, string>;
  readonly httpMethod?: string;
  readonly relativeUri?: string;
}

/** OAuth token configuration attached to an HTTP target. */
export interface OAuthToken {
  readonly scope?: string;
  readonly serviceAccountEmail?: string;
}

/** OpenID Connect token configuration attached to an HTTP target. */
export interface OidcToken {
  readonly audience?: string;
  readonly serviceAccountEmail?: string;
}

/** HTTP target of a job. */
export interface HttpTarget {
  readonly body?: string;
  readonly headers?: Record<string, string>;
  readonly httpMethod?: string;
  readonly oauthToken?: OAuthToken;
  readonly oidcToken?: OidcToken;
  readonly uri?: string;
}

/** Pub/Sub message payload. */
export interface PubsubMessage {
  readonly attributes?: Record<string, string>;
  readonly data?: string;
  readonly messageId?: string;
  readonly orderingKey?: string;
  readonly publishTime?: string;
}

/** Pub/Sub target of a job. */
export interface PubsubTarget {
  readonly attributes?: Record<string, string>;
  readonly data?: string;
  readonly topicName?: string;
}

/** Retry settings of a job. */
export interface RetryConfig {
  readonly maxBackoffDuration?: string;
  readonly maxDoublings?: number;
  readonly maxRetryDuration?: string;
  readonly minBackoffDuration?: string;
  readonly retryCount?: number;
}

/** Configuration for a scheduled job. */
export interface Job {
  readonly appEngineHttpTarget?: AppEngineHttpTarget;
  readonly attemptDeadline?: string;
  readonly description?: string;
  readonly httpTarget?: HttpTarget;
  readonly lastAttemptTime?: string;
  readonly legacyAppEngineCron?: boolean;
  readonly name?: string;
  readonly pubsubTarget?: PubsubTarget;
  readonly retryConfig?: RetryConfig;
  readonly schedule?: string;
  readonly scheduleTime?: string;
  readonly state?: string;
  readonly status?: Status;
  readonly timeZone?: string;
  readonly userUpdateTime?: string;
}

/** Response message for listing jobs using `ListJobs`. */
export interface ListJobsResponse {
  readonly jobs?: readonly Job[];
  readonly nextPageToken?: string;
}

/** Request message for `PauseJob`. */
export interface PauseJobRequest {
  readonly [field: string]: unknown;
}

/** Request message for `ResumeJob`. */
export interface ResumeJobRequest {
  readonly [field: string]: unknown;
}

/** Request message for forcing a job to run now using `RunJob`. */
export interface RunJobRequest {
  readonly legacyAppEngineCron?: boolean;
}

/** A generic empty message returned by delete-style operations. */
export interface Empty {
  readonly [field: string]: unknown;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth bearer token sent as `Authorization: Bearer <token>`. */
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

/** Parameters accepted by `jobs.delete`. */
export interface DeleteJobParams extends GoogleQuery {
  /** Manage legacy App Engine Cron jobs instead. */
  legacyAppEngineCron?: boolean;
}

/** Parameters accepted by `jobs.patch`. */
export interface UpdateJobParams extends GoogleQuery {
  /** Mask selecting the fields of the job to update. */
  updateMask?: string;
}

/** Parameters accepted by `jobs.list`. */
export interface ListJobsParams extends GoogleQuery {
  filter?: string;
  legacyAppEngineCron?: boolean;
  pageSize?: number;
  pageToken?: string;
}

/** Parameters accepted by `locations.list`. */
export interface ListLocationsParams extends GoogleQuery {
  filter?: string;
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

const DEFAULT_BASE_URL = "https://cloudscheduler.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const SAFE_SEGMENT = /^[A-Za-z0-9._:@+-]+$/;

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
 * Encode a Google resource name for a path placeholder.
 *
 * Each `/`-separated segment is encoded (or rejected) so a hostile name can
 * never escape the endpoint path via `.`/`..` or inject query/fragment text.
 */
export function encodeResourceName(value: string): string {
  if (value.length === 0) {
    throw new Error("Empty path parameter");
  }
  return value
    .split("/")
    .map((segment) => {
      if (segment === "." || segment === "..") {
        throw new Error("Path traversal segment rejected");
      }
      if (segment.length === 0) {
        throw new Error("Empty path segment rejected");
      }
      return SAFE_SEGMENT.test(segment) ? segment : encodeURIComponent(segment);
    })
    .join("/");
}

function fillPath(template: string, paramName: string, value: string): string {
  return template.split(`{${paramName}}`).join(encodeResourceName(value));
}

function toQuery(params: GoogleQuery): Record<string, QueryValue> {
  return {
    "access_token": params.accessToken,
    "alt": params.alt,
    "callback": params.callback,
    "fields": params.fields,
    "key": params.key,
    "oauth_token": params.oauthToken,
    "prettyPrint": params.prettyPrint,
    "quotaUser": params.quotaUser,
    "upload_protocol": params.uploadProtocol,
    "uploadType": params.uploadType,
    "$.xgafv": params.xgafv,
  };
}

/**
 * Typed client for the Cloud Scheduler API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GOOGLE_TOKEN });
 * const jobs = await client.listJobs("projects/p/locations/l");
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
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    if (this.apiKey !== undefined && !url.searchParams.has("key")) {
      url.searchParams.set("key", this.apiKey);
    }
    return url;
  }

  /** `DELETE /v1beta1/{name}` — delete a job. */
  deleteJob(name: string, params: DeleteJobParams = {}, options: RequestOptions = {}): Promise<Empty> {
    return this.request<Empty>(
      "DELETE",
      fillPath("/v1beta1/{name}", "name", name),
      { ...toQuery(params), "legacyAppEngineCron": params.legacyAppEngineCron },
      undefined,
      options
    );
  }

  /** `GET /v1beta1/{name}` — get a job. */
  getJob(name: string, params: GoogleQuery = {}, options: RequestOptions = {}): Promise<Job> {
    return this.request<Job>("GET", fillPath("/v1beta1/{name}", "name", name), toQuery(params), undefined, options);
  }

  /** `PATCH /v1beta1/{name}` — update a job. */
  updateJob(name: string, job: Job, params: UpdateJobParams = {}, options: RequestOptions = {}): Promise<Job> {
    return this.request<Job>(
      "PATCH",
      fillPath("/v1beta1/{name}", "name", name),
      { ...toQuery(params), "updateMask": params.updateMask },
      job,
      options
    );
  }

  /** `GET /v1beta1/{name}/locations` — list supported locations. */
  listLocations(
    name: string,
    params: ListLocationsParams = {},
    options: RequestOptions = {}
  ): Promise<ListLocationsResponse> {
    return this.request<ListLocationsResponse>(
      "GET",
      `${fillPath("/v1beta1/{name}", "name", name)}/locations`,
      { ...toQuery(params), "filter": params.filter, "pageSize": params.pageSize, "pageToken": params.pageToken },
      undefined,
      options
    );
  }

  /** `POST /v1beta1/{name}:pause` — pause a job. */
  pauseJob(
    name: string,
    body: PauseJobRequest = {},
    params: GoogleQuery = {},
    options: RequestOptions = {}
  ): Promise<Job> {
    return this.request<Job>(
      "POST",
      `${fillPath("/v1beta1/{name}", "name", name)}:pause`,
      toQuery(params),
      body,
      options
    );
  }

  /** `POST /v1beta1/{name}:resume` — resume a paused job. */
  resumeJob(
    name: string,
    body: ResumeJobRequest = {},
    params: GoogleQuery = {},
    options: RequestOptions = {}
  ): Promise<Job> {
    return this.request<Job>(
      "POST",
      `${fillPath("/v1beta1/{name}", "name", name)}:resume`,
      toQuery(params),
      body,
      options
    );
  }

  /** `POST /v1beta1/{name}:run` — force a job to run now. */
  runJob(
    name: string,
    body: RunJobRequest = {},
    params: GoogleQuery = {},
    options: RequestOptions = {}
  ): Promise<Job> {
    return this.request<Job>(
      "POST",
      `${fillPath("/v1beta1/{name}", "name", name)}:run`,
      toQuery(params),
      body,
      options
    );
  }

  /** `GET /v1beta1/{parent}/jobs` — list jobs. */
  listJobs(parent: string, params: ListJobsParams = {}, options: RequestOptions = {}): Promise<ListJobsResponse> {
    return this.request<ListJobsResponse>(
      "GET",
      fillPath("/v1beta1/{parent}/jobs", "parent", parent),
      {
        ...toQuery(params),
        "filter": params.filter,
        "legacyAppEngineCron": params.legacyAppEngineCron,
        "pageSize": params.pageSize,
        "pageToken": params.pageToken,
      },
      undefined,
      options
    );
  }

  /** `POST /v1beta1/{parent}/jobs` — create a job. */
  createJob(parent: string, job: Job, params: GoogleQuery = {}, options: RequestOptions = {}): Promise<Job> {
    return this.request<Job>(
      "POST",
      fillPath("/v1beta1/{parent}/jobs", "parent", parent),
      toQuery(params),
      job,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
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
