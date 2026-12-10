/**
 * Zero-dependency TypeScript SDK for the Cloud Talent Solution API
 * (`apisguru-apis-googleapis.com-jobs-v3p1beta1-openapi`).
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
  { method: "DELETE", path: "/v3p1beta1/{name}", operationId: "jobs.projects.jobs.delete" },
  { method: "GET", path: "/v3p1beta1/{name}", operationId: "jobs.projects.operations.get" },
  { method: "PATCH", path: "/v3p1beta1/{name}", operationId: "jobs.projects.jobs.patch" },
  { method: "GET", path: "/v3p1beta1/{name}:complete", operationId: "jobs.projects.complete" },
  { method: "POST", path: "/v3p1beta1/{parent}/clientEvents", operationId: "jobs.projects.clientEvents.create" },
  { method: "GET", path: "/v3p1beta1/{parent}/companies", operationId: "jobs.projects.companies.list" },
  { method: "POST", path: "/v3p1beta1/{parent}/companies", operationId: "jobs.projects.companies.create" },
  { method: "GET", path: "/v3p1beta1/{parent}/jobs", operationId: "jobs.projects.jobs.list" },
  { method: "POST", path: "/v3p1beta1/{parent}/jobs", operationId: "jobs.projects.jobs.create" },
  { method: "POST", path: "/v3p1beta1/{parent}/jobs:batchDelete", operationId: "jobs.projects.jobs.batchDelete" },
  { method: "POST", path: "/v3p1beta1/{parent}/jobs:search", operationId: "jobs.projects.jobs.search" },
  { method: "POST", path: "/v3p1beta1/{parent}/jobs:searchForAlert", operationId: "jobs.projects.jobs.searchForAlert" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | readonly string[] | null | undefined;

/** Arbitrary JSON payload accepted by write operations. */
export type JsonObject = Record<string, unknown>;

/** Common Google API system query parameters available on every operation. */
export interface SystemParams {
  /** V1 error format ("1" or "2"). */
  dollarXgafv?: string;
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for response ("json", "media" or "proto"). */
  alt?: string;
  /** JSONP callback. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key identifying your project. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Arbitrary quota string, at most 40 characters. */
  quotaUser?: string;
  /** Upload protocol ("raw" or "multipart"). */
  uploadProtocol?: string;
  /** Legacy upload protocol ("media" or "multipart"). */
  uploadType?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Optional bearer token sent as the `Authorization` header. */
  accessToken?: string;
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

const DEFAULT_BASE_URL = "https://jobs.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Encode a path parameter segment by segment.
 *
 * Google resource names (`projects/{project}/jobs/{job}`) contain slashes, so
 * each segment is encoded individually while `.`/`..` and backslashes are
 * rejected to block path traversal.
 */
function sanitizePathParam(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.includes("\\") || raw.includes("\u0000")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => {
      if (segment === "." || segment === "..") {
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

/** Drop undefined/null/empty values from a query object. */
function compact(query: Record<string, QueryValue>): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    out[key] = value;
  }
  return out;
}

/** Parameters of `DELETE /v3p1beta1/{name}` (jobs.projects.jobs.delete). */
export interface DeleteJobParams extends SystemParams {
  /** Required. The resource name of the job to be deleted. */
  name: string;
}

/** Parameters of `GET /v3p1beta1/{name}` (jobs.projects.operations.get). */
export interface GetOperationParams extends SystemParams {
  /** The name of the operation resource. */
  name: string;
}

/** Parameters of `PATCH /v3p1beta1/{name}` (jobs.projects.jobs.patch). */
export interface PatchJobParams extends SystemParams {
  /** Required during job update. The resource name for the job. */
  name: string;
  /** The Job fields to update. */
  job?: JsonObject;
  /** Field mask restricting the fields that are updated. */
  updateMask?: string;
}

/** Parameters of `GET /v3p1beta1/{name}:complete` (jobs.projects.complete). */
export interface CompleteQueryParams extends SystemParams {
  /** Required. Resource name of project the completion is performed within. */
  name: string;
  companyName?: string;
  languageCode?: string;
  languageCodes?: readonly string[];
  pageSize?: number;
  query?: string;
  scope?: string;
  type?: string;
}

/** Parameters of `POST /v3p1beta1/{parent}/clientEvents`. */
export interface CreateClientEventParams extends SystemParams {
  /** Parent project name. */
  parent: string;
  /** The ClientEvent to report. */
  clientEvent?: JsonObject;
}

/** Parameters of `GET /v3p1beta1/{parent}/companies`. */
export interface ListCompaniesParams extends SystemParams {
  /** Required. Resource name of the project under which the company is created. */
  parent: string;
  pageSize?: number;
  pageToken?: string;
  requireOpenJobs?: boolean;
}

/** Parameters of `POST /v3p1beta1/{parent}/companies`. */
export interface CreateCompanyParams extends SystemParams {
  /** Required. Resource name of the project under which the company is created. */
  parent: string;
  /** The company to be created. */
  company?: JsonObject;
}

/** Parameters of `GET /v3p1beta1/{parent}/jobs`. */
export interface ListJobsParams extends SystemParams {
  /** Required. The resource name of the project under which the job is created. */
  parent: string;
  filter?: string;
  jobView?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Parameters of `POST /v3p1beta1/{parent}/jobs`. */
export interface CreateJobParams extends SystemParams {
  /** Required. The resource name of the project under which the job is created. */
  parent: string;
  /** The Job to be created. */
  job?: JsonObject;
}

/** Parameters of `POST /v3p1beta1/{parent}/jobs:batchDelete`. */
export interface BatchDeleteJobsParams extends SystemParams {
  /** Required. The resource name of the project under which the job is created. */
  parent: string;
  /** The filter selecting the jobs to delete. */
  filter?: string;
}

/** Parameters of `POST /v3p1beta1/{parent}/jobs:search`. */
export interface SearchJobsParams extends SystemParams {
  /** Required. The resource name of the project to search within. */
  parent: string;
  /** The SearchJobsRequest payload. */
  searchJobsRequest?: JsonObject;
}

/** Parameters of `POST /v3p1beta1/{parent}/jobs:searchForAlert`. */
export interface SearchJobsForAlertParams extends SystemParams {
  /** Required. The resource name of the project to search within. */
  parent: string;
  /** The SearchJobsRequest payload. */
  searchJobsRequest?: JsonObject;
}

/**
 * Typed client for the Cloud Talent Solution API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GOOGLE_TOKEN });
 * const jobs = await client.listJobs({ parent: "projects/demo" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, pathParams: Record<string, string | number | boolean>, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const url = new URL(`${base}${resolved}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const merged = compact({ key: this.apiKey, ...(query ?? {}) });
    for (const [key, value] of Object.entries(merged)) {
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
      } else {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `DELETE /v3p1beta1/{name}` - deletes the specified job. */
  deleteJob(params: DeleteJobParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "DELETE",
      "/v3p1beta1/{name}",
      { name: params.name },
      systemQuery(params),
      undefined,
      options
    );
  }

  /** `GET /v3p1beta1/{name}` - gets the latest state of a long-running operation. */
  getOperation(params: GetOperationParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v3p1beta1/{name}",
      { name: params.name },
      systemQuery(params),
      undefined,
      options
    );
  }

  /** `PATCH /v3p1beta1/{name}` - updates a specified job. */
  patchJob(params: PatchJobParams, options: RequestOptions = {}): Promise<JsonObject> {
    const body: JsonObject = {};
    if (params.job !== undefined) {
      body.job = params.job;
    }
    if (params.updateMask !== undefined) {
      body.updateMask = params.updateMask;
    }
    return this.request<JsonObject>(
      "PATCH",
      "/v3p1beta1/{name}",
      { name: params.name },
      systemQuery(params),
      body,
      options
    );
  }

  /** `GET /v3p1beta1/{name}:complete` - completes a prefix with keyword suggestions. */
  completeQuery(params: CompleteQueryParams, options: RequestOptions = {}): Promise<JsonObject> {
    const query = compact({
      ...systemQuery(params),
      companyName: params.companyName,
      languageCode: params.languageCode,
      languageCodes: params.languageCodes,
      pageSize: params.pageSize,
      query: params.query,
      scope: params.scope,
      type: params.type,
    });
    return this.request<JsonObject>(
      "GET",
      "/v3p1beta1/{name}:complete",
      { name: params.name },
      query,
      undefined,
      options
    );
  }

  /** `POST /v3p1beta1/{parent}/clientEvents` - reports a client-side event. */
  createClientEvent(params: CreateClientEventParams, options: RequestOptions = {}): Promise<JsonObject> {
    const body: JsonObject = {};
    if (params.clientEvent !== undefined) {
      body.clientEvent = params.clientEvent;
    }
    return this.request<JsonObject>(
      "POST",
      "/v3p1beta1/{parent}/clientEvents",
      { parent: params.parent },
      systemQuery(params),
      body,
      options
    );
  }

  /** `GET /v3p1beta1/{parent}/companies` - lists all companies of the project. */
  listCompanies(params: ListCompaniesParams, options: RequestOptions = {}): Promise<JsonObject> {
    const query = compact({
      ...systemQuery(params),
      pageSize: params.pageSize,
      pageToken: params.pageToken,
      requireOpenJobs: params.requireOpenJobs,
    });
    return this.request<JsonObject>(
      "GET",
      "/v3p1beta1/{parent}/companies",
      { parent: params.parent },
      query,
      undefined,
      options
    );
  }

  /** `POST /v3p1beta1/{parent}/companies` - creates a new company entity. */
  createCompany(params: CreateCompanyParams, options: RequestOptions = {}): Promise<JsonObject> {
    const body: JsonObject = {};
    if (params.company !== undefined) {
      body.company = params.company;
    }
    return this.request<JsonObject>(
      "POST",
      "/v3p1beta1/{parent}/companies",
      { parent: params.parent },
      systemQuery(params),
      body,
      options
    );
  }

  /** `GET /v3p1beta1/{parent}/jobs` - lists jobs by filter. */
  listJobs(params: ListJobsParams, options: RequestOptions = {}): Promise<JsonObject> {
    const query = compact({
      ...systemQuery(params),
      filter: params.filter,
      jobView: params.jobView,
      pageSize: params.pageSize,
      pageToken: params.pageToken,
    });
    return this.request<JsonObject>(
      "GET",
      "/v3p1beta1/{parent}/jobs",
      { parent: params.parent },
      query,
      undefined,
      options
    );
  }

  /** `POST /v3p1beta1/{parent}/jobs` - creates a new job. */
  createJob(params: CreateJobParams, options: RequestOptions = {}): Promise<JsonObject> {
    const body: JsonObject = {};
    if (params.job !== undefined) {
      body.job = params.job;
    }
    return this.request<JsonObject>(
      "POST",
      "/v3p1beta1/{parent}/jobs",
      { parent: params.parent },
      systemQuery(params),
      body,
      options
    );
  }

  /** `POST /v3p1beta1/{parent}/jobs:batchDelete` - deletes a list of jobs by filter. */
  batchDeleteJobs(params: BatchDeleteJobsParams, options: RequestOptions = {}): Promise<JsonObject> {
    const body: JsonObject = {};
    if (params.filter !== undefined) {
      body.filter = params.filter;
    }
    return this.request<JsonObject>(
      "POST",
      "/v3p1beta1/{parent}/jobs:batchDelete",
      { parent: params.parent },
      systemQuery(params),
      body,
      options
    );
  }

  /** `POST /v3p1beta1/{parent}/jobs:search` - searches for jobs matching a request. */
  searchJobs(params: SearchJobsParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v3p1beta1/{parent}/jobs:search",
      { parent: params.parent },
      systemQuery(params),
      params.searchJobsRequest ?? {},
      options
    );
  }

  /** `POST /v3p1beta1/{parent}/jobs:searchForAlert` - searches jobs for passive seekers. */
  searchJobsForAlert(params: SearchJobsForAlertParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v3p1beta1/{parent}/jobs:searchForAlert",
      { parent: params.parent },
      systemQuery(params),
      params.searchJobsRequest ?? {},
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, string | number | boolean>,
    query: Record<string, QueryValue>,
    body: JsonObject | undefined,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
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
        if (this.accessToken) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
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

/** Map the Google system parameters of a call to query-string values. */
function systemQuery(params: SystemParams): Record<string, QueryValue> {
  return {
    "$.xgafv": params.dollarXgafv,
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
