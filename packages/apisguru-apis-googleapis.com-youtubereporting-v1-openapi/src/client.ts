/**
 * Zero-dependency TypeScript SDK for the YouTube Reporting API (v1).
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
  { method: "GET", path: "/v1/jobs", operationId: "youtubereporting.jobs.list" },
  { method: "POST", path: "/v1/jobs", operationId: "youtubereporting.jobs.create" },
  { method: "DELETE", path: "/v1/jobs/{jobId}", operationId: "youtubereporting.jobs.delete" },
  { method: "GET", path: "/v1/jobs/{jobId}", operationId: "youtubereporting.jobs.get" },
  {
    method: "GET",
    path: "/v1/jobs/{jobId}/reports",
    operationId: "youtubereporting.jobs.reports.list",
  },
  {
    method: "GET",
    path: "/v1/jobs/{jobId}/reports/{reportId}",
    operationId: "youtubereporting.jobs.reports.get",
  },
  { method: "GET", path: "/v1/media/{resourceName}", operationId: "youtubereporting.media.download" },
  {
    method: "GET",
    path: "/v1/reportTypes",
    operationId: "youtubereporting.reportTypes.list",
  },
];

/** A reporting job creating reports of a specific type. */
export interface Job {
  createTime?: string;
  expireTime?: string;
  id?: string;
  name?: string;
  reportTypeId?: string;
  systemManaged?: boolean;
}

/** A report's metadata including the URL from which the report can be downloaded. */
export interface Report {
  createTime?: string;
  downloadUrl?: string;
  endTime?: string;
  id?: string;
  jobExpireTime?: string;
  jobId?: string;
  startTime?: string;
}

/** A report type. */
export interface ReportType {
  deprecateTime?: string;
  id?: string;
  name?: string;
  systemManaged?: boolean;
}

/** Response message for `jobs.list`. */
export interface ListJobsResponse {
  jobs?: Job[];
  nextPageToken?: string;
}

/** Response message for `jobs.reports.list`. */
export interface ListReportsResponse {
  nextPageToken?: string;
  reports?: Report[];
}

/** Response message for `reportTypes.list`. */
export interface ListReportTypesResponse {
  nextPageToken?: string;
  reportTypes?: ReportType[];
}

/** A generic empty message returned by destructive operations. */
export interface EmptyResponse {
  [key: string]: unknown;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** A loose JSON object as returned by Google APIs. */
export type JsonObject = Record<string, unknown>;

/** Constructor options for {@link YouTubeReportingClient}. */
export interface ClientOptions {
  /** API root; defaults to the OpenAPI server URL. */
  baseUrl?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 100). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  /** Query parameters appended to the request URL. */
  query?: Record<string, QueryValue>;
  /** JSON request body. */
  body?: unknown;
  /** Caller cancellation signal. */
  signal?: AbortSignal;
}

/** Query parameters for `jobs.list`. */
export interface ListJobsParams {
  includeSystemManaged?: boolean;
  onBehalfOfContentOwner?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Query parameters for job-scoped operations. */
export interface JobParams {
  onBehalfOfContentOwner?: string;
}

/** Query parameters for `jobs.reports.list`. */
export interface ListReportsParams extends JobParams {
  createdAfter?: string;
  pageSize?: number;
  pageToken?: string;
  startTimeAtOrAfter?: string;
  startTimeBefore?: string;
}

/** Query parameters for `reportTypes.list`. */
export interface ListReportTypesParams {
  includeSystemManaged?: boolean;
  onBehalfOfContentOwner?: string;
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

const DEFAULT_BASE_URL = "https://youtubereporting.googleapis.com";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const ENCODED_TRAVERSAL = /%2e|%2f|%5c/i;
const MULTI_SEGMENT_PARAMS: ReadonlySet<string> = new Set<string>(["resourceName"]);
const CRLF = /[\r\n\u0000]/;

function sanitizeHeaderValue(value: string): string {
  if (CRLF.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(name: string, value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error(`Empty path parameter: ${name}`);
  }
  if (CONTROL_CHARS.test(raw) || raw.includes("\\") || ENCODED_TRAVERSAL.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  const segments = raw.split("/");
  const multiSegment = MULTI_SEGMENT_PARAMS.has(name);
  if (!multiSegment && segments.length > 1) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return segments
    .map((segment) => {
      if (segment.length === 0 || segment === "." || segment === "..") {
        throw new Error(`Unsafe path parameter: ${raw}`);
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, contentType: string, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  if (!contentType.toLowerCase().includes("json")) {
    return text;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new ApiError("Malformed JSON response", status, text);
  }
}

/**
 * Typed client for the YouTube Reporting API.
 *
 * @example
 * const client = new YouTubeReportingClient({ accessToken });
 * const jobs = await client.listJobs({ pageSize: 10 });
 */
export class YouTubeReportingClient {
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
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 100;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query?: Record<string, QueryValue>
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(key, value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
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

  /** Look up the manifest entry for an operation id. */
  endpoint(operationId: string): EndpointSpec {
    const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!found) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return found;
  }

  /** Execute any operation of the API by id with path, query and body inputs. */
  async call<T = JsonObject>(
    operationId: string,
    params: {
      path?: Record<string, PathValue>;
      query?: Record<string, QueryValue>;
      body?: unknown;
      signal?: AbortSignal;
    } = {}
  ): Promise<T> {
    const endpoint = this.endpoint(operationId);
    return this.request<T>(endpoint.method, endpoint.path, params.path ?? {}, {
      query: params.query,
      body: params.body,
      signal: params.signal,
    });
  }

  /** `GET /v1/jobs` (`youtubereporting.jobs.list`). */
  listJobs(params: ListJobsParams = {}, options: RequestOptions = {}): Promise<ListJobsResponse> {
    return this.request<ListJobsResponse>("GET", "/v1/jobs", {}, {
      ...options,
      query: { ...params, ...options.query },
    });
  }

  /** `POST /v1/jobs` (`youtubereporting.jobs.create`). */
  createJob(
    job: Job,
    params: JobParams = {},
    options: RequestOptions = {}
  ): Promise<Job> {
    return this.request<Job>("POST", "/v1/jobs", {}, {
      ...options,
      body: job,
      query: { ...params, ...options.query },
    });
  }

  /** `DELETE /v1/jobs/{jobId}` (`youtubereporting.jobs.delete`). */
  deleteJob(
    jobId: string,
    params: JobParams = {},
    options: RequestOptions = {}
  ): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("DELETE", "/v1/jobs/{jobId}", { jobId }, {
      ...options,
      query: { ...params, ...options.query },
    });
  }

  /** `GET /v1/jobs/{jobId}` (`youtubereporting.jobs.get`). */
  getJob(jobId: string, params: JobParams = {}, options: RequestOptions = {}): Promise<Job> {
    return this.request<Job>("GET", "/v1/jobs/{jobId}", { jobId }, {
      ...options,
      query: { ...params, ...options.query },
    });
  }

  /** `GET /v1/jobs/{jobId}/reports` (`youtubereporting.jobs.reports.list`). */
  listReports(
    jobId: string,
    params: ListReportsParams = {},
    options: RequestOptions = {}
  ): Promise<ListReportsResponse> {
    return this.request<ListReportsResponse>("GET", "/v1/jobs/{jobId}/reports", { jobId }, {
      ...options,
      query: { ...params, ...options.query },
    });
  }

  /** `GET /v1/jobs/{jobId}/reports/{reportId}` (`youtubereporting.jobs.reports.get`). */
  getReport(
    jobId: string,
    reportId: string,
    params: JobParams = {},
    options: RequestOptions = {}
  ): Promise<Report> {
    return this.request<Report>(
      "GET",
      "/v1/jobs/{jobId}/reports/{reportId}",
      { jobId, reportId },
      { ...options, query: { ...params, ...options.query } }
    );
  }

  /** `GET /v1/reportTypes` (`youtubereporting.reportTypes.list`). */
  listReportTypes(
    params: ListReportTypesParams = {},
    options: RequestOptions = {}
  ): Promise<ListReportTypesResponse> {
    return this.request<ListReportTypesResponse>("GET", "/v1/reportTypes", {}, {
      ...options,
      query: { ...params, ...options.query },
    });
  }

  /** `GET /v1/media/{resourceName}` (`youtubereporting.media.download`). */
  downloadMedia(resourceName: string, options: RequestOptions = {}): Promise<string> {
    return this.request<string>("GET", "/v1/media/{resourceName}", { resourceName }, {
      ...options,
      query: { alt: "media", ...options.query },
    });
  }

  /** Low-level request helper used by {@link call} and the typed methods. */
  async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue> = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, options.query);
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(options.body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.headers.get("Content-Type") ?? "", response.status);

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

/** Convenience factory mirroring `new YouTubeReportingClient(options)`. */
export function createClient(options: ClientOptions = {}): YouTubeReportingClient {
  return new YouTubeReportingClient(options);
}
