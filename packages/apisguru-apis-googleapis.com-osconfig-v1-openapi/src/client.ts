/**
 * Zero-dependency TypeScript SDK for the Google OS Config API v1
 * (`apisguru-apis-googleapis.com-osconfig-v1-openapi`).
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
  { method: "GET", path: "/v1/{name}", operationId: "osconfig.projects.patchJobs.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "osconfig.projects.patchDeployments.patch" },
  { method: "DELETE", path: "/v1/{name}", operationId: "osconfig.projects.patchDeployments.delete" },
  { method: "POST", path: "/v1/{name}:cancel", operationId: "osconfig.projects.patchJobs.cancel" },
  {
    method: "GET",
    path: "/v1/{name}:listRevisions",
    operationId: "osconfig.projects.locations.osPolicyAssignments.listRevisions",
  },
  { method: "POST", path: "/v1/{name}:pause", operationId: "osconfig.projects.patchDeployments.pause" },
  { method: "POST", path: "/v1/{name}:resume", operationId: "osconfig.projects.patchDeployments.resume" },
  {
    method: "GET",
    path: "/v1/{parent}/instanceDetails",
    operationId: "osconfig.projects.patchJobs.instanceDetails.list",
  },
  {
    method: "GET",
    path: "/v1/{parent}/inventories",
    operationId: "osconfig.projects.locations.instances.inventories.list",
  },
  {
    method: "GET",
    path: "/v1/{parent}/osPolicyAssignments",
    operationId: "osconfig.projects.locations.osPolicyAssignments.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/osPolicyAssignments",
    operationId: "osconfig.projects.locations.osPolicyAssignments.create",
  },
  {
    method: "GET",
    path: "/v1/{parent}/patchDeployments",
    operationId: "osconfig.projects.patchDeployments.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/patchDeployments",
    operationId: "osconfig.projects.patchDeployments.create",
  },
  { method: "GET", path: "/v1/{parent}/patchJobs", operationId: "osconfig.projects.patchJobs.list" },
  {
    method: "POST",
    path: "/v1/{parent}/patchJobs:execute",
    operationId: "osconfig.projects.patchJobs.execute",
  },
  {
    method: "GET",
    path: "/v1/{parent}/reports",
    operationId: "osconfig.projects.locations.instances.osPolicyAssignments.reports.list",
  },
  {
    method: "GET",
    path: "/v1/{parent}/vulnerabilityReports",
    operationId: "osconfig.projects.locations.instances.vulnerabilityReports.list",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameter for one templated OpenAPI path. */
export type PathParams = Record<string, string | number>;

/** Request body for operations that accept one. */
export type JsonBody = Record<string, unknown>;

/** Generic JSON object returned by the OS Config API. */
export interface JsonObject {
  readonly [key: string]: unknown;
}

/** Pagination parameters shared by every list operation. */
export interface PageParams {
  pageSize?: number;
  pageToken?: string;
}

/** Global Google API query parameters supported by every operation. */
export interface GlobalParams {
  access_token?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  upload_protocol?: string;
  uploadType?: string;
  xgafv?: "1" | "2";
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional bearer token sent as `Authorization: Bearer <token>`. */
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

/** Parameters accepted by `GET /v1/{name}` (patch job get). */
export interface PatchJobsGetParams extends GlobalParams {
  name: string;
  view?: "INVENTORY_VIEW_UNSPECIFIED" | "BASIC" | "FULL";
}

/** Parameters accepted by `PATCH /v1/{name}` (patch deployment update). */
export interface PatchDeploymentsPatchParams extends GlobalParams {
  name: string;
  updateMask?: string;
  body?: JsonBody;
}

/** Parameters accepted by `DELETE /v1/{name}` (patch deployment delete). */
export interface PatchDeploymentsDeleteParams extends GlobalParams {
  name: string;
}

/** Parameters accepted by `POST /v1/{name}:cancel`. */
export interface PatchJobsCancelParams extends GlobalParams {
  name: string;
  body?: JsonBody;
}

/** Parameters accepted by `GET /v1/{name}:listRevisions`. */
export interface OsPolicyAssignmentsListRevisionsParams extends GlobalParams, PageParams {
  name: string;
}

/** Parameters accepted by `POST /v1/{name}:pause`. */
export interface PatchDeploymentsPauseParams extends GlobalParams {
  name: string;
  body?: JsonBody;
}

/** Parameters accepted by `POST /v1/{name}:resume`. */
export interface PatchDeploymentsResumeParams extends GlobalParams {
  name: string;
  body?: JsonBody;
}

/** Parameters accepted by `GET /v1/{parent}/instanceDetails`. */
export interface PatchJobsInstanceDetailsListParams extends GlobalParams, PageParams {
  parent: string;
  filter?: string;
}

/** Parameters accepted by `GET /v1/{parent}/inventories`. */
export interface InventoriesListParams extends GlobalParams, PageParams {
  parent: string;
  filter?: string;
  view?: "INVENTORY_VIEW_UNSPECIFIED" | "BASIC" | "FULL";
}

/** Parameters accepted by `GET /v1/{parent}/osPolicyAssignments`. */
export interface OsPolicyAssignmentsListParams extends GlobalParams, PageParams {
  parent: string;
}

/** Parameters accepted by `POST /v1/{parent}/osPolicyAssignments`. */
export interface OsPolicyAssignmentsCreateParams extends GlobalParams {
  parent: string;
  osPolicyAssignmentId?: string;
  body?: JsonBody;
}

/** Parameters accepted by `GET /v1/{parent}/patchDeployments`. */
export interface PatchDeploymentsListParams extends GlobalParams, PageParams {
  parent: string;
}

/** Parameters accepted by `POST /v1/{parent}/patchDeployments`. */
export interface PatchDeploymentsCreateParams extends GlobalParams {
  parent: string;
  patchDeploymentId?: string;
  body?: JsonBody;
}

/** Parameters accepted by `GET /v1/{parent}/patchJobs`. */
export interface PatchJobsListParams extends GlobalParams, PageParams {
  parent: string;
  filter?: string;
}

/** Parameters accepted by `POST /v1/{parent}/patchJobs:execute`. */
export interface PatchJobsExecuteParams extends GlobalParams {
  parent: string;
  body?: JsonBody;
}

/** Parameters accepted by `GET /v1/{parent}/reports`. */
export interface OsPolicyAssignmentReportsListParams extends GlobalParams, PageParams {
  parent: string;
  filter?: string;
}

/** Parameters accepted by `GET /v1/{parent}/vulnerabilityReports`. */
export interface VulnerabilityReportsListParams extends GlobalParams, PageParams {
  parent: string;
  filter?: string;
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

/** Root of the OS Config API service as declared by the OpenAPI document. */
export const DEFAULT_BASE_URL = "https://osconfig.googleapis.com";

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_PARAM_RE = /\{([^}]+)\}/g;
const SAFE_SEGMENT_RE = /^[A-Za-z0-9._~:@!$&'()*+,;=-]+$/;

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

function expandPath(template: string, params: PathParams): string {
  return template.replace(PATH_PARAM_RE, (_match, key: string) => {
    const value = params[key];
    if (value === undefined || value === null || String(value).length === 0) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    const raw = String(value);
    if (/[\r\n]/.test(raw) || raw.includes("..")) {
      throw new Error(`Illegal path parameter value for ${key}`);
    }
    return raw
      .split("/")
      .map((segment) => (SAFE_SEGMENT_RE.test(segment) ? segment : encodeURIComponent(segment)))
      .join("/");
  });
}

function buildQuery(source: GlobalParams): Record<string, QueryValue> {
  const entries = Object.entries(source) as [string, unknown][];
  const query: Record<string, QueryValue> = {};
  for (const [key, value] of entries) {
    if (value === undefined || value === null) {
      continue;
    }
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      query[key] = value;
    }
  }
  return query;
}

function isJsonBody(value: unknown): value is JsonBody {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Typed client for the Google OS Config API v1.
 *
 * @example
 * const client = new OrchidClient({ accessToken });
 * const jobs = await client.patchJobsList({ parent: "projects/my-project" });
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

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: PathParams = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = expandPath(pathTemplate, pathParams);
    const url = new URL(`${base}${relative.startsWith("/") ? relative : `/${relative}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /v1/{name}` — get the patch job. */
  async patchJobsGet(params: PatchJobsGetParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1/{name}",
      { name: params.name },
      buildQuery(params),
      undefined,
      options
    );
  }

  /** `PATCH /v1/{name}` — update an OS Config patch deployment. */
  async patchDeploymentsPatch(
    params: PatchDeploymentsPatchParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "PATCH",
      "/v1/{name}",
      { name: params.name },
      buildQuery(params),
      params.body,
      options
    );
  }

  /** `DELETE /v1/{name}` — delete an OS Config patch deployment. */
  async patchDeploymentsDelete(
    params: PatchDeploymentsDeleteParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "DELETE",
      "/v1/{name}",
      { name: params.name },
      buildQuery(params),
      undefined,
      options
    );
  }

  /** `POST /v1/{name}:cancel` — cancel an active patch job. */
  async patchJobsCancel(
    params: PatchJobsCancelParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1/{name}:cancel",
      { name: params.name },
      buildQuery(params),
      params.body,
      options
    );
  }

  /** `GET /v1/{name}:listRevisions` — list OS policy assignment revisions. */
  async osPolicyAssignmentsListRevisions(
    params: OsPolicyAssignmentsListRevisionsParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1/{name}:listRevisions",
      { name: params.name },
      buildQuery(params),
      undefined,
      options
    );
  }

  /** `POST /v1/{name}:pause` — pause a patch deployment. */
  async patchDeploymentsPause(
    params: PatchDeploymentsPauseParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1/{name}:pause",
      { name: params.name },
      buildQuery(params),
      params.body,
      options
    );
  }

  /** `POST /v1/{name}:resume` — resume a paused patch deployment. */
  async patchDeploymentsResume(
    params: PatchDeploymentsResumeParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1/{name}:resume",
      { name: params.name },
      buildQuery(params),
      params.body,
      options
    );
  }

  /** `GET /v1/{parent}/instanceDetails` — list instance details of a patch job. */
  async patchJobsInstanceDetailsList(
    params: PatchJobsInstanceDetailsListParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1/{parent}/instanceDetails",
      { parent: params.parent },
      buildQuery(params),
      undefined,
      options
    );
  }

  /** `GET /v1/{parent}/inventories` — list VM inventory data in a zone. */
  async inventoriesList(
    params: InventoriesListParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1/{parent}/inventories",
      { parent: params.parent },
      buildQuery(params),
      undefined,
      options
    );
  }

  /** `GET /v1/{parent}/osPolicyAssignments` — list OS policy assignments. */
  async osPolicyAssignmentsList(
    params: OsPolicyAssignmentsListParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1/{parent}/osPolicyAssignments",
      { parent: params.parent },
      buildQuery(params),
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}/osPolicyAssignments` — create an OS policy assignment. */
  async osPolicyAssignmentsCreate(
    params: OsPolicyAssignmentsCreateParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1/{parent}/osPolicyAssignments",
      { parent: params.parent },
      buildQuery(params),
      params.body,
      options
    );
  }

  /** `GET /v1/{parent}/patchDeployments` — list patch deployments. */
  async patchDeploymentsList(
    params: PatchDeploymentsListParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1/{parent}/patchDeployments",
      { parent: params.parent },
      buildQuery(params),
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}/patchDeployments` — create a patch deployment. */
  async patchDeploymentsCreate(
    params: PatchDeploymentsCreateParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1/{parent}/patchDeployments",
      { parent: params.parent },
      buildQuery(params),
      params.body,
      options
    );
  }

  /** `GET /v1/{parent}/patchJobs` — list patch jobs. */
  async patchJobsList(params: PatchJobsListParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1/{parent}/patchJobs",
      { parent: params.parent },
      buildQuery(params),
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}/patchJobs:execute` — run a patch job on VM instances. */
  async patchJobsExecute(
    params: PatchJobsExecuteParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1/{parent}/patchJobs:execute",
      { parent: params.parent },
      buildQuery(params),
      params.body,
      options
    );
  }

  /** `GET /v1/{parent}/reports` — list OS policy assignment reports. */
  async osPolicyAssignmentReportsList(
    params: OsPolicyAssignmentReportsListParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1/{parent}/reports",
      { parent: params.parent },
      buildQuery(params),
      undefined,
      options
    );
  }

  /** `GET /v1/{parent}/vulnerabilityReports` — list VM vulnerability reports. */
  async vulnerabilityReportsList(
    params: VulnerabilityReportsListParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1/{parent}/vulnerabilityReports",
      { parent: params.parent },
      buildQuery(params),
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: PathParams,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, query);
    if (this.apiKey !== undefined && !url.searchParams.has("key")) {
      url.searchParams.set("key", this.apiKey);
    }
    const payload = isJsonBody(body) ? JSON.stringify(body) : undefined;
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
        if (this.accessToken !== undefined && !headers.has("Authorization")) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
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
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${pathTemplate}`,
          response.status,
          parsed
        );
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
