/**
 * Zero-dependency TypeScript SDK for the Azure Batch service REST API
 * (`apisguru-apis-windows.net-batch-batchservice-2016-07-01.3.1-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** HTTP methods used by the Azure Batch REST API. */
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

/** Decoded JSON payload returned by the service. */
export type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue };

const ENDPOINTS = [
  { method: "GET", path: "/applications", operationId: "Application_List" },
  { method: "GET", path: "/applications/{applicationId}", operationId: "Application_Get" },
  { method: "GET", path: "/certificates", operationId: "Certificate_List" },
  { method: "POST", path: "/certificates", operationId: "Certificate_Add" },
  {
    method: "GET",
    path: "/certificates(thumbprintAlgorithm={thumbprintAlgorithm},thumbprint={thumbprint})",
    operationId: "Certificate_Get",
  },
  {
    method: "DELETE",
    path: "/certificates(thumbprintAlgorithm={thumbprintAlgorithm},thumbprint={thumbprint})",
    operationId: "Certificate_Delete",
  },
  {
    method: "POST",
    path: "/certificates(thumbprintAlgorithm={thumbprintAlgorithm},thumbprint={thumbprint})/canceldelete",
    operationId: "Certificate_CancelDeletion",
  },
  { method: "GET", path: "/jobs", operationId: "Job_List" },
  { method: "POST", path: "/jobs", operationId: "Job_Add" },
  { method: "GET", path: "/jobs/{jobId}", operationId: "Job_Get" },
  { method: "PUT", path: "/jobs/{jobId}", operationId: "Job_Update" },
  { method: "PATCH", path: "/jobs/{jobId}", operationId: "Job_Patch" },
  { method: "DELETE", path: "/jobs/{jobId}", operationId: "Job_Delete" },
  { method: "POST", path: "/jobs/{jobId}/addtaskcollection", operationId: "Task_AddCollection" },
  { method: "POST", path: "/jobs/{jobId}/disable", operationId: "Job_Disable" },
  { method: "POST", path: "/jobs/{jobId}/enable", operationId: "Job_Enable" },
  {
    method: "GET",
    path: "/jobs/{jobId}/jobpreparationandreleasetaskstatus",
    operationId: "Job_ListPreparationAndReleaseTaskStatus",
  },
  { method: "GET", path: "/jobs/{jobId}/tasks", operationId: "Task_List" },
  { method: "POST", path: "/jobs/{jobId}/tasks", operationId: "Task_Add" },
  { method: "GET", path: "/jobs/{jobId}/tasks/{taskId}", operationId: "Task_Get" },
  { method: "PUT", path: "/jobs/{jobId}/tasks/{taskId}", operationId: "Task_Update" },
  { method: "DELETE", path: "/jobs/{jobId}/tasks/{taskId}", operationId: "Task_Delete" },
  { method: "GET", path: "/jobs/{jobId}/tasks/{taskId}/files", operationId: "File_ListFromTask" },
  {
    method: "GET",
    path: "/jobs/{jobId}/tasks/{taskId}/files/{fileName}",
    operationId: "File_GetFromTask",
  },
  {
    method: "DELETE",
    path: "/jobs/{jobId}/tasks/{taskId}/files/{fileName}",
    operationId: "File_DeleteFromTask",
  },
  {
    method: "HEAD",
    path: "/jobs/{jobId}/tasks/{taskId}/files/{fileName}",
    operationId: "File_GetNodeFilePropertiesFromTask",
  },
  { method: "POST", path: "/jobs/{jobId}/tasks/{taskId}/reactivate", operationId: "Task_Reactivate" },
  { method: "GET", path: "/jobs/{jobId}/tasks/{taskId}/subtasksinfo", operationId: "Task_ListSubtasks" },
  { method: "POST", path: "/jobs/{jobId}/tasks/{taskId}/terminate", operationId: "Task_Terminate" },
  { method: "POST", path: "/jobs/{jobId}/terminate", operationId: "Job_Terminate" },
  { method: "GET", path: "/jobschedules", operationId: "JobSchedule_List" },
  { method: "POST", path: "/jobschedules", operationId: "JobSchedule_Add" },
  { method: "GET", path: "/jobschedules/{jobScheduleId}", operationId: "JobSchedule_Get" },
  { method: "PUT", path: "/jobschedules/{jobScheduleId}", operationId: "JobSchedule_Update" },
  { method: "PATCH", path: "/jobschedules/{jobScheduleId}", operationId: "JobSchedule_Patch" },
  { method: "DELETE", path: "/jobschedules/{jobScheduleId}", operationId: "JobSchedule_Delete" },
  { method: "HEAD", path: "/jobschedules/{jobScheduleId}", operationId: "JobSchedule_Exists" },
  { method: "POST", path: "/jobschedules/{jobScheduleId}/disable", operationId: "JobSchedule_Disable" },
  { method: "POST", path: "/jobschedules/{jobScheduleId}/enable", operationId: "JobSchedule_Enable" },
  { method: "GET", path: "/jobschedules/{jobScheduleId}/jobs", operationId: "Job_ListFromJobSchedule" },
  {
    method: "POST",
    path: "/jobschedules/{jobScheduleId}/terminate",
    operationId: "JobSchedule_Terminate",
  },
  { method: "GET", path: "/lifetimejobstats", operationId: "Job_GetAllJobsLifetimeStatistics" },
  { method: "GET", path: "/lifetimepoolstats", operationId: "Pool_GetAllPoolsLifetimeStatistics" },
  { method: "GET", path: "/nodeagentskus", operationId: "Account_ListNodeAgentSkus" },
  { method: "GET", path: "/pools", operationId: "Pool_List" },
  { method: "POST", path: "/pools", operationId: "Pool_Add" },
  { method: "GET", path: "/pools/{poolId}", operationId: "Pool_Get" },
  { method: "PATCH", path: "/pools/{poolId}", operationId: "Pool_Patch" },
  { method: "DELETE", path: "/pools/{poolId}", operationId: "Pool_Delete" },
  { method: "HEAD", path: "/pools/{poolId}", operationId: "Pool_Exists" },
  { method: "POST", path: "/pools/{poolId}/disableautoscale", operationId: "Pool_DisableAutoScale" },
  { method: "POST", path: "/pools/{poolId}/enableautoscale", operationId: "Pool_EnableAutoScale" },
  { method: "POST", path: "/pools/{poolId}/evaluateautoscale", operationId: "Pool_EvaluateAutoScale" },
  { method: "GET", path: "/pools/{poolId}/nodes", operationId: "ComputeNode_List" },
  { method: "GET", path: "/pools/{poolId}/nodes/{nodeId}", operationId: "ComputeNode_Get" },
  {
    method: "POST",
    path: "/pools/{poolId}/nodes/{nodeId}/disablescheduling",
    operationId: "ComputeNode_DisableScheduling",
  },
  {
    method: "POST",
    path: "/pools/{poolId}/nodes/{nodeId}/enablescheduling",
    operationId: "ComputeNode_EnableScheduling",
  },
  {
    method: "GET",
    path: "/pools/{poolId}/nodes/{nodeId}/files",
    operationId: "File_ListFromComputeNode",
  },
  {
    method: "GET",
    path: "/pools/{poolId}/nodes/{nodeId}/files/{fileName}",
    operationId: "File_GetFromComputeNode",
  },
  {
    method: "DELETE",
    path: "/pools/{poolId}/nodes/{nodeId}/files/{fileName}",
    operationId: "File_DeleteFromComputeNode",
  },
  {
    method: "HEAD",
    path: "/pools/{poolId}/nodes/{nodeId}/files/{fileName}",
    operationId: "File_GetNodeFilePropertiesFromComputeNode",
  },
  { method: "GET", path: "/pools/{poolId}/nodes/{nodeId}/rdp", operationId: "ComputeNode_GetRemoteDesktop" },
  { method: "POST", path: "/pools/{poolId}/nodes/{nodeId}/reboot", operationId: "ComputeNode_Reboot" },
  { method: "POST", path: "/pools/{poolId}/nodes/{nodeId}/reimage", operationId: "ComputeNode_Reimage" },
  {
    method: "GET",
    path: "/pools/{poolId}/nodes/{nodeId}/remoteloginsettings",
    operationId: "ComputeNode_GetRemoteLoginSettings",
  },
  { method: "POST", path: "/pools/{poolId}/nodes/{nodeId}/users", operationId: "ComputeNode_AddUser" },
  {
    method: "PUT",
    path: "/pools/{poolId}/nodes/{nodeId}/users/{userName}",
    operationId: "ComputeNode_UpdateUser",
  },
  {
    method: "DELETE",
    path: "/pools/{poolId}/nodes/{nodeId}/users/{userName}",
    operationId: "ComputeNode_DeleteUser",
  },
  { method: "POST", path: "/pools/{poolId}/removenodes", operationId: "Pool_RemoveNodes" },
  { method: "POST", path: "/pools/{poolId}/resize", operationId: "Pool_Resize" },
  { method: "POST", path: "/pools/{poolId}/stopresize", operationId: "Pool_StopResize" },
  { method: "POST", path: "/pools/{poolId}/updateproperties", operationId: "Pool_UpdateProperties" },
  { method: "POST", path: "/pools/{poolId}/upgradeos", operationId: "Pool_UpgradeOS" },
  { method: "GET", path: "/poolusagemetrics", operationId: "Pool_ListPoolUsageMetrics" },
] as const;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINTS;

/** Every operation id supported by {@link BatchClient.invoke}. */
export type OperationId = (typeof ENDPOINTS)[number]["operationId"];

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Parameters shared by every SDK operation. */
export interface RequestParams {
  /** Values substituted into `{placeholder}` segments of the path. */
  pathParams?: Readonly<Record<string, string | number>>;
  /** Query-string parameters; `undefined`, `null` and `""` are dropped. */
  query?: Readonly<Record<string, QueryValue>>;
  /** Extra request headers; `undefined` values are dropped. */
  headers?: Readonly<Record<string, string | undefined>>;
  /** Request body, serialized as JSON when defined. */
  body?: unknown;
  /** Caller cancellation signal forwarded to the underlying fetch. */
  signal?: AbortSignal;
}

/** Per-call options accepted by the generated SDK methods. */
export type RequestOptions = Pick<RequestParams, "headers" | "signal">;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Constructor options for {@link BatchClient}. */
export interface ClientOptions {
  /** Service root; defaults to `https://batch.core.windows.net`. */
  baseUrl?: string;
  /** `api-version` query value; defaults to the document version. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string;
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

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string | undefined;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

/** Headers and query parameters shared by every Batch operation. */
export interface CommonParams {
  /** Server-side processing budget in seconds. */
  timeout?: number;
  /** Caller-generated request identity (GUID). */
  clientRequestId?: string;
  /** Ask the service to echo `client-request-id` back. */
  returnClientRequestId?: boolean;
  /** RFC 1123 timestamp of the request. */
  ocpDate?: string;
  /** Conditional request on the resource ETag. */
  ifMatch?: string;
  /** Conditional request on the resource ETag. */
  ifNoneMatch?: string;
  /** Conditional request on `Last-Modified`. */
  ifModifiedSince?: string;
  /** Conditional request on `Last-Modified`. */
  ifUnmodifiedSince?: string;
}

/** Options for collection-listing operations. */
export interface ListOptions extends CommonParams {
  /** OData `$filter` clause. */
  filter?: string;
  /** OData `$select` clause. */
  select?: string;
  /** OData `$expand` clause. */
  expand?: string;
  /** Maximum number of items to return (1-1000). */
  maxResults?: number;
}

/** Common options plus the OData `$select`/`$expand` projection clauses. */
export interface ItemOptions extends CommonParams {
  /** OData `$select` clause. */
  select?: string;
  /** OData `$expand` clause. */
  expand?: string;
}

/** Options for operations that only take the shared parameters. */
export type CommonOptions = CommonParams;

/** Options for file operations, which support recursion and byte ranges. */
export interface FileOptions extends CommonParams {
  /** Treat the path as a directory and act recursively. */
  recursive?: boolean;
  /** Byte range to retrieve, formatted `bytes=start-End`. */
  ocpRange?: string;
}

const DEFAULT_BASE_URL = "https://batch.core.windows.net";
const DEFAULT_API_VERSION = "2016-07-01.3.1";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_PARAM = /\{([^{}]+)\}/g;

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

function commonParts(params: CommonParams): {
  query: Record<string, QueryValue>;
  headers: Record<string, string | undefined>;
} {
  return {
    query: { timeout: params.timeout },
    headers: {
      "client-request-id": params.clientRequestId,
      "return-client-request-id":
        params.returnClientRequestId === undefined ? undefined : String(params.returnClientRequestId),
      "ocp-date": params.ocpDate,
      "If-Match": params.ifMatch,
      "If-None-Match": params.ifNoneMatch,
      "If-Modified-Since": params.ifModifiedSince,
      "If-Unmodified-Since": params.ifUnmodifiedSince,
    },
  };
}

function buildRequest(
  common: CommonParams,
  parts: {
    pathParams?: Record<string, string | number>;
    query?: Record<string, QueryValue>;
    headers?: Record<string, string | undefined>;
    body?: unknown;
  } = {}
): RequestParams {
  const base = commonParts(common);
  const request: RequestParams = {
    query: { ...base.query, ...parts.query },
    headers: { ...base.headers, ...parts.headers },
  };
  if (parts.pathParams !== undefined) request.pathParams = parts.pathParams;
  if (parts.body !== undefined) request.body = parts.body;
  return request;
}

function batchErrorCode(body: unknown): string | undefined {
  if (body !== null && typeof body === "object" && "code" in body) {
    const code = (body as { code?: unknown }).code;
    if (typeof code === "string") return code;
  }
  return undefined;
}

function batchErrorMessage(body: unknown, status: number): string {
  if (body !== null && typeof body === "object" && "message" in body) {
    const message = (body as { message?: unknown }).message;
    if (typeof message === "string" && message.length > 0) {
      return `HTTP ${status}: ${message}`;
    }
  }
  return `HTTP ${status}`;
}

/**
 * Typed zero-dependency client for the Azure Batch service.
 *
 * @example
 * const client = new BatchClient({ accessToken: token });
 * const pools = await client.poolList({ filter: "state eq 'active'" });
 */
export class BatchClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Operation metadata for an operation id, if it is part of the document. */
  static endpoint(operationId: string): EndpointSpec | undefined {
    return SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams?: Readonly<Record<string, string | number>>,
    query?: Readonly<Record<string, QueryValue>>
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const resolved = path.replace(PATH_PARAM, (_match: string, key: string) => {
      const value = pathParams?.[key];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodeURIComponent(String(value));
    });
    const url = new URL(`${base}${resolved.startsWith("/") ? resolved : `/${resolved}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Execute any operation in {@link SDK_ENDPOINTS} by id. */
  async invoke(operationId: string, params: RequestParams = {}): Promise<JsonValue | undefined> {
    const endpoint = BatchClient.endpoint(operationId);
    if (!endpoint) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return this.send(endpoint, params);
  }

  private async send(endpoint: EndpointSpec, params: RequestParams): Promise<JsonValue | undefined> {
    const url = this.buildUrl(endpoint.path, params.pathParams, params.query);
    const hasBody = params.body !== undefined;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      params.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
        }
        for (const [key, value] of Object.entries(params.headers ?? {})) {
          if (value !== undefined) {
            headers.set(key, sanitizeHeaderValue(value));
          }
        }
        headers.set("Accept", "application/json");
        if (hasBody) {
          headers.set("Content-Type", "application/json; odata=minimalmetadata");
        }

        const init: RequestInit = {
          method: endpoint.method,
          headers,
          signal: controller.signal,
        };
        if (hasBody) {
          init.body = JSON.stringify(params.body);
        }

        const response = await this.fetchFn(url, init);
        const text = endpoint.method === "HEAD" ? "" : await response.text();
        const isJson = (response.headers.get("Content-Type") ?? "").includes("json");
        let parsed: unknown = text.length === 0 ? undefined : text;
        if (text.length > 0 && isJson) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError("Malformed JSON response", response.status, text);
            }
          }
        }

        if (response.ok) {
          return parsed as JsonValue | undefined;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          batchErrorMessage(parsed, response.status),
          response.status,
          parsed,
          batchErrorCode(parsed)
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
        params.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${endpoint.method} ${endpoint.path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  /** `GET /applications` — lists applications available on compute nodes. */
  applicationList(options: ListOptions = {}): Promise<JsonValue | undefined> {
    return this.invoke(
      "Application_List",
      buildRequest(options, {
        query: {
          "$filter": options.filter,
          "$select": options.select,
          "$expand": options.expand,
          maxresults: options.maxResults,
        },
      })
    );
  }

  /** `GET /applications/{applicationId}` — gets one application. */
  applicationGet(applicationId: string, options: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.invoke("Application_Get", buildRequest(options, { pathParams: { applicationId } }));
  }

  /** `GET /certificates` — lists certificates in the account. */
  certificateList(options: ListOptions = {}): Promise<JsonValue | undefined> {
    return this.invoke(
      "Certificate_List",
      buildRequest(options, {
        query: {
          "$filter": options.filter,
          "$select": options.select,
          "$expand": options.expand,
          maxresults: options.maxResults,
        },
      })
    );
  }

  /** `POST /certificates` — adds a certificate to the account. */
  certificateAdd(body: JsonValue, options: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.invoke("Certificate_Add", buildRequest(options, { body }));
  }

  /** `GET /certificates(thumbprintAlgorithm=...,thumbprint=...)` — gets a certificate. */
  certificateGet(
    thumbprintAlgorithm: string,
    thumbprint: string,
    options: ItemOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.invoke(
      "Certificate_Get",
      buildRequest(options, {
        pathParams: { thumbprintAlgorithm, thumbprint },
        query: { "$select": options.select, "$expand": options.expand },
      })
    );
  }

  /** `DELETE /certificates(...)` — deletes a certificate. */
  certificateDelete(
    thumbprintAlgorithm: string,
    thumbprint: string,
    options: CommonOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.invoke(
      "Certificate_Delete",
      buildRequest(options, { pathParams: { thumbprintAlgorithm, thumbprint } })
    );
  }

  /** `POST /certificates(...)/canceldelete` — cancels a failed deletion. */
  certificateCancelDeletion(
    thumbprintAlgorithm: string,
    thumbprint: string,
    options: CommonOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.invoke(
      "Certificate_CancelDeletion",
      buildRequest(options, { pathParams: { thumbprintAlgorithm, thumbprint } })
    );
  }

  /** `GET /jobs` — lists jobs. */
  jobList(options: ListOptions = {}): Promise<JsonValue | undefined> {
    return this.invoke(
      "Job_List",
      buildRequest(options, {
        query: {
          "$filter": options.filter,
          "$select": options.select,
          "$expand": options.expand,
          maxresults: options.maxResults,
        },
      })
    );
  }

  /** `POST /jobs` — adds a job. */
  jobAdd(body: JsonValue, options: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.invoke("Job_Add", buildRequest(options, { body }));
  }

  /** `GET /jobs/{jobId}` — gets a job. */
  jobGet(jobId: string, options: ItemOptions = {}): Promise<JsonValue | undefined> {
    return this.invoke(
      "Job_Get",
      buildRequest(options, {
        pathParams: { jobId },
        query: { "$select": options.select, "$expand": options.expand },
      })
    );
  }

  /** `PUT /jobs/{jobId}` — fully replaces updatable job properties. */
  jobUpdate(jobId: string, body: JsonValue, options: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.invoke("Job_Update", buildRequest(options, { pathParams: { jobId }, body }));
  }

  /** `PATCH /jobs/{jobId}` — partially updates job properties. */
  jobPatch(jobId: string, body: JsonValue, options: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.invoke("Job_Patch", buildRequest(options, { pathParams: { jobId }, body }));
  }

  /** `DELETE /jobs/{jobId}` — deletes a job and its tasks. */
  jobDelete(jobId: string, options: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.invoke("Job_Delete", buildRequest(options, { pathParams: { jobId } }));
  }

  /** `POST /jobs/{jobId}/addtaskcollection` — adds many tasks at once. */
  taskAddCollection(jobId: string, body: JsonValue, options: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.invoke("Task_AddCollection", buildRequest(options, { pathParams: { jobId }, body }));
  }

  /** `POST /jobs/{jobId}/disable` — disables a job. */
  jobDisable(jobId: string, body: JsonValue, options: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.invoke("Job_Disable", buildRequest(options, { pathParams: { jobId }, body }));
  }

  /** `POST /jobs/{jobId}/enable` — enables a job. */
  jobEnable(jobId: string, options: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.invoke("Job_Enable", buildRequest(options, { pathParams: { jobId } }));
  }

  /** `GET /jobs/{jobId}/jobpreparationandreleasetaskstatus` — preparation/release task status. */
  jobListPreparationAndReleaseTaskStatus(
    jobId: string,
    options: ListOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.invoke(
      "Job_ListPreparationAndReleaseTaskStatus",
      buildRequest(options, {
        pathParams: { jobId },
        query: { "$filter": options.filter, "$select": options.select, maxresults: options.maxResults },
      })
    );
  }

  /** `GET /jobs/{jobId}/tasks` — lists tasks of a job. */
  taskList(jobId: string, options: ListOptions = {}): Promise<JsonValue | undefined> {
    return this.invoke(
      "Task_List",
      buildRequest(options, {
        pathParams: { jobId },
        query: {
          "$filter": options.filter,
          "$select": options.select,
          "$expand": options.expand,
          maxresults: options.maxResults,
        },
      })
    );
  }

  /** `POST /jobs/{jobId}/tasks` — adds a task to a job. */
  taskAdd(jobId: string, body: JsonValue, options: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.invoke("Task_Add", buildRequest(options, { pathParams: { jobId }, body }));
  }

  /** `GET /jobs/{jobId}/tasks/{taskId}` — gets a task. */
  taskGet(jobId: string, taskId: string, options: ItemOptions = {}): Promise<JsonValue | undefined> {
    return this.invoke(
      "Task_Get",
      buildRequest(options, {
        pathParams: { jobId, taskId },
        query: { "$select": options.select, "$expand": options.expand },
      })
    );
  }

  /** `PUT /jobs/{jobId}/tasks/{taskId}` — updates a task. */
  taskUpdate(
    jobId: string,
    taskId: string,
    body: JsonValue,
    options: CommonOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.invoke("Task_Update", buildRequest(options, { pathParams: { jobId, taskId }, body }));
  }

  /** `DELETE /jobs/{jobId}/tasks/{taskId}` — deletes a task. */
  taskDelete(jobId: string, taskId: string, options: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.invoke("Task_Delete", buildRequest(options, { pathParams: { jobId, taskId } }));
  }

  /** `GET /jobs/{jobId}/tasks/{taskId}/files` — lists a task's files. */
  fileListFromTask(jobId: string, taskId: string, options: ListOptions = {}): Promise<JsonValue | undefined> {
    return this.invoke(
      "File_ListFromTask",
      buildRequest(options, {
        pathParams: { jobId, taskId },
        query: { "$filter": options.filter, maxresults: options.maxResults },
      })
    );
  }

  /** `GET /jobs/{jobId}/tasks/{taskId}/files/{fileName}` — reads a task file. */
  fileGetFromTask(
    jobId: string,
    taskId: string,
    fileName: string,
    options: FileOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.invoke(
      "File_GetFromTask",
      buildRequest(options, {
        pathParams: { jobId, taskId, fileName },
        headers: { "ocp-range": options.ocpRange },
      })
    );
  }

  /** `DELETE /jobs/{jobId}/tasks/{taskId}/files/{fileName}` — deletes a task file. */
  fileDeleteFromTask(
    jobId: string,
    taskId: string,
    fileName: string,
    options: FileOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.invoke(
      "File_DeleteFromTask",
      buildRequest(options, {
        pathParams: { jobId, taskId, fileName },
        query: { recursive: options.recursive },
      })
    );
  }

  /** `HEAD /jobs/{jobId}/tasks/{taskId}/files/{fileName}` — task file properties. */
  fileGetNodeFilePropertiesFromTask(
    jobId: string,
    taskId: string,
    fileName: string,
    options: CommonOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.invoke(
      "File_GetNodeFilePropertiesFromTask",
      buildRequest(options, { pathParams: { jobId, taskId, fileName } })
    );
  }

  /** `POST /jobs/{jobId}/tasks/{taskId}/reactivate` — reactivates a task. */
  taskReactivate(jobId: string, taskId: string, options: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.invoke("Task_Reactivate", buildRequest(options, { pathParams: { jobId, taskId } }));
  }

  /** `GET /jobs/{jobId}/tasks/{taskId}/subtasksinfo` — lists subtasks. */
  taskListSubtasks(jobId: string, taskId: string, options: ItemOptions = {}): Promise<JsonValue | undefined> {
    return this.invoke(
      "Task_ListSubtasks",
      buildRequest(options, { pathParams: { jobId, taskId }, query: { "$select": options.select } })
    );
  }

  /** `POST /jobs/{jobId}/tasks/{taskId}/terminate` — terminates a task. */
  taskTerminate(jobId: string, taskId: string, options: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.invoke("Task_Terminate", buildRequest(options, { pathParams: { jobId, taskId } }));
  }

  /** `POST /jobs/{jobId}/terminate` — terminates a job. */
  jobTerminate(jobId: string, body?: JsonValue, options: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.invoke("Job_Terminate", buildRequest(options, { pathParams: { jobId }, body }));
  }

  /** `GET /jobschedules` — lists job schedules. */
  jobScheduleList(options: ListOptions = {}): Promise<JsonValue | undefined> {
    return this.invoke(
      "JobSchedule_List",
      buildRequest(options, {
        query: {
          "$filter": options.filter,
          "$select": options.select,
          "$expand": options.expand,
          maxresults: options.maxResults,
        },
      })
    );
  }

  /** `POST /jobschedules` — adds a job schedule. */
  jobScheduleAdd(body: JsonValue, options: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.invoke("JobSchedule_Add", buildRequest(options, { body }));
  }

  /** `GET /jobschedules/{jobScheduleId}` — gets a job schedule. */
  jobScheduleGet(jobScheduleId: string, options: ItemOptions = {}): Promise<JsonValue | undefined> {
    return this.invoke(
      "JobSchedule_Get",
      buildRequest(options, {
        pathParams: { jobScheduleId },
        query: { "$select": options.select, "$expand": options.expand },
      })
    );
  }

  /** `PUT /jobschedules/{jobScheduleId}` — replaces a job schedule. */
  jobScheduleUpdate(
    jobScheduleId: string,
    body: JsonValue,
    options: CommonOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.invoke("JobSchedule_Update", buildRequest(options, { pathParams: { jobScheduleId }, body }));
  }

  /** `PATCH /jobschedules/{jobScheduleId}` — patches a job schedule. */
  jobSchedulePatch(
    jobScheduleId: string,
    body: JsonValue,
    options: CommonOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.invoke("JobSchedule_Patch", buildRequest(options, { pathParams: { jobScheduleId }, body }));
  }

  /** `DELETE /jobschedules/{jobScheduleId}` — deletes a job schedule. */
  jobScheduleDelete(jobScheduleId: string, options: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.invoke("JobSchedule_Delete", buildRequest(options, { pathParams: { jobScheduleId } }));
  }

  /** `HEAD /jobschedules/{jobScheduleId}` — checks a job schedule exists. */
  jobScheduleExists(jobScheduleId: string, options: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.invoke("JobSchedule_Exists", buildRequest(options, { pathParams: { jobScheduleId } }));
  }

  /** `POST /jobschedules/{jobScheduleId}/disable` — disables a job schedule. */
  jobScheduleDisable(jobScheduleId: string, options: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.invoke("JobSchedule_Disable", buildRequest(options, { pathParams: { jobScheduleId } }));
  }

  /** `POST /jobschedules/{jobScheduleId}/enable` — enables a job schedule. */
  jobScheduleEnable(jobScheduleId: string, options: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.invoke("JobSchedule_Enable", buildRequest(options, { pathParams: { jobScheduleId } }));
  }

  /** `GET /jobschedules/{jobScheduleId}/jobs` — lists jobs of a schedule. */
  jobListFromJobSchedule(jobScheduleId: string, options: ListOptions = {}): Promise<JsonValue | undefined> {
    return this.invoke(
      "Job_ListFromJobSchedule",
      buildRequest(options, {
        pathParams: { jobScheduleId },
        query: {
          "$filter": options.filter,
          "$select": options.select,
          "$expand": options.expand,
          maxresults: options.maxResults,
        },
      })
    );
  }

  /** `POST /jobschedules/{jobScheduleId}/terminate` — terminates a job schedule. */
  jobScheduleTerminate(jobScheduleId: string, options: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.invoke("JobSchedule_Terminate", buildRequest(options, { pathParams: { jobScheduleId } }));
  }

  /** `GET /lifetimejobstats` — lifetime job statistics. */
  jobGetAllLifetimeStatistics(options: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.invoke("Job_GetAllJobsLifetimeStatistics", buildRequest(options));
  }

  /** `GET /lifetimepoolstats` — lifetime pool statistics. */
  poolGetAllLifetimeStatistics(options: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.invoke("Pool_GetAllPoolsLifetimeStatistics", buildRequest(options));
  }

  /** `GET /nodeagentskus` — supported node agent SKUs. */
  accountListNodeAgentSkus(options: ListOptions = {}): Promise<JsonValue | undefined> {
    return this.invoke(
      "Account_ListNodeAgentSkus",
      buildRequest(options, { query: { "$filter": options.filter, maxresults: options.maxResults } })
    );
  }

  /** `GET /poolusagemetrics` — pool usage metrics. */
  poolListPoolUsageMetrics(options: ListOptions = {}): Promise<JsonValue | undefined> {
    return this.invoke(
      "Pool_ListPoolUsageMetrics",
      buildRequest(options, { query: { "$filter": options.filter, maxresults: options.maxResults } })
    );
  }

  /** `GET /pools` — lists pools. */
  poolList(options: ListOptions = {}): Promise<JsonValue | undefined> {
    return this.invoke(
      "Pool_List",
      buildRequest(options, {
        query: {
          "$filter": options.filter,
          "$select": options.select,
          "$expand": options.expand,
          maxresults: options.maxResults,
        },
      })
    );
  }

  /** `POST /pools` — adds a pool. */
  poolAdd(body: JsonValue, options: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.invoke("Pool_Add", buildRequest(options, { body }));
  }

  /** `GET /pools/{poolId}` — gets a pool. */
  poolGet(poolId: string, options: ItemOptions = {}): Promise<JsonValue | undefined> {
    return this.invoke(
      "Pool_Get",
      buildRequest(options, {
        pathParams: { poolId },
        query: { "$select": options.select, "$expand": options.expand },
      })
    );
  }

  /** `PATCH /pools/{poolId}` — patches pool properties. */
  poolPatch(poolId: string, body: JsonValue, options: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.invoke("Pool_Patch", buildRequest(options, { pathParams: { poolId }, body }));
  }

  /** `DELETE /pools/{poolId}` — deletes a pool. */
  poolDelete(poolId: string, options: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.invoke("Pool_Delete", buildRequest(options, { pathParams: { poolId } }));
  }

  /** `HEAD /pools/{poolId}` — checks a pool exists. */
  poolExists(poolId: string, options: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.invoke("Pool_Exists", buildRequest(options, { pathParams: { poolId } }));
  }

  /** `POST /pools/{poolId}/disableautoscale` — disables autoscale. */
  poolDisableAutoScale(poolId: string, options: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.invoke("Pool_DisableAutoScale", buildRequest(options, { pathParams: { poolId } }));
  }

  /** `POST /pools/{poolId}/enableautoscale` — enables autoscale. */
  poolEnableAutoScale(poolId: string, body: JsonValue, options: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.invoke("Pool_EnableAutoScale", buildRequest(options, { pathParams: { poolId }, body }));
  }

  /** `POST /pools/{poolId}/evaluateautoscale` — evaluates an autoscale formula. */
  poolEvaluateAutoScale(poolId: string, body: JsonValue, options: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.invoke("Pool_EvaluateAutoScale", buildRequest(options, { pathParams: { poolId }, body }));
  }

  /** `GET /pools/{poolId}/nodes` — lists compute nodes of a pool. */
  computeNodeList(poolId: string, options: ListOptions = {}): Promise<JsonValue | undefined> {
    return this.invoke(
      "ComputeNode_List",
      buildRequest(options, {
        pathParams: { poolId },
        query: { "$filter": options.filter, "$select": options.select, maxresults: options.maxResults },
      })
    );
  }

  /** `GET /pools/{poolId}/nodes/{nodeId}` — gets a compute node. */
  computeNodeGet(poolId: string, nodeId: string, options: ItemOptions = {}): Promise<JsonValue | undefined> {
    return this.invoke(
      "ComputeNode_Get",
      buildRequest(options, { pathParams: { poolId, nodeId }, query: { "$select": options.select } })
    );
  }

  /** `POST /pools/{poolId}/nodes/{nodeId}/disablescheduling` — disables scheduling. */
  computeNodeDisableScheduling(
    poolId: string,
    nodeId: string,
    body?: JsonValue,
    options: CommonOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.invoke(
      "ComputeNode_DisableScheduling",
      buildRequest(options, { pathParams: { poolId, nodeId }, body })
    );
  }

  /** `POST /pools/{poolId}/nodes/{nodeId}/enablescheduling` — enables scheduling. */
  computeNodeEnableScheduling(poolId: string, nodeId: string, options: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.invoke("ComputeNode_EnableScheduling", buildRequest(options, { pathParams: { poolId, nodeId } }));
  }

  /** `GET /pools/{poolId}/nodes/{nodeId}/files` — lists files on a node. */
  fileListFromComputeNode(
    poolId: string,
    nodeId: string,
    options: ListOptions & { recursive?: boolean } = {}
  ): Promise<JsonValue | undefined> {
    return this.invoke(
      "File_ListFromComputeNode",
      buildRequest(options, {
        pathParams: { poolId, nodeId },
        query: { "$filter": options.filter, recursive: options.recursive, maxresults: options.maxResults },
      })
    );
  }

  /** `GET /pools/{poolId}/nodes/{nodeId}/files/{fileName}` — reads a node file. */
  fileGetFromComputeNode(
    poolId: string,
    nodeId: string,
    fileName: string,
    options: FileOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.invoke(
      "File_GetFromComputeNode",
      buildRequest(options, {
        pathParams: { poolId, nodeId, fileName },
        headers: { "ocp-range": options.ocpRange },
      })
    );
  }

  /** `DELETE /pools/{poolId}/nodes/{nodeId}/files/{fileName}` — deletes a node file. */
  fileDeleteFromComputeNode(
    poolId: string,
    nodeId: string,
    fileName: string,
    options: FileOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.invoke(
      "File_DeleteFromComputeNode",
      buildRequest(options, {
        pathParams: { poolId, nodeId, fileName },
        query: { recursive: options.recursive },
      })
    );
  }

  /** `HEAD /pools/{poolId}/nodes/{nodeId}/files/{fileName}` — node file properties. */
  fileGetNodeFilePropertiesFromComputeNode(
    poolId: string,
    nodeId: string,
    fileName: string,
    options: CommonOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.invoke(
      "File_GetNodeFilePropertiesFromComputeNode",
      buildRequest(options, { pathParams: { poolId, nodeId, fileName } })
    );
  }

  /** `GET /pools/{poolId}/nodes/{nodeId}/rdp` — RDP file for a node. */
  computeNodeGetRemoteDesktop(poolId: string, nodeId: string, options: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.invoke("ComputeNode_GetRemoteDesktop", buildRequest(options, { pathParams: { poolId, nodeId } }));
  }

  /** `POST /pools/{poolId}/nodes/{nodeId}/reboot` — reboots a node. */
  computeNodeReboot(poolId: string, nodeId: string, options: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.invoke("ComputeNode_Reboot", buildRequest(options, { pathParams: { poolId, nodeId } }));
  }

  /** `POST /pools/{poolId}/nodes/{nodeId}/reimage` — reimages a node. */
  computeNodeReimage(
    poolId: string,
    nodeId: string,
    body?: JsonValue,
    options: CommonOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.invoke("ComputeNode_Reimage", buildRequest(options, { pathParams: { poolId, nodeId }, body }));
  }

  /** `GET /pools/{poolId}/nodes/{nodeId}/remoteloginsettings` — remote login settings. */
  computeNodeGetRemoteLoginSettings(poolId: string, nodeId: string, options: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.invoke("ComputeNode_GetRemoteLoginSettings", buildRequest(options, { pathParams: { poolId, nodeId } }));
  }

  /** `POST /pools/{poolId}/nodes/{nodeId}/users` — adds a user to a node. */
  computeNodeAddUser(poolId: string, nodeId: string, body: JsonValue, options: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.invoke("ComputeNode_AddUser", buildRequest(options, { pathParams: { poolId, nodeId }, body }));
  }

  /** `PUT /pools/{poolId}/nodes/{nodeId}/users/{userName}` — updates a node user. */
  computeNodeUpdateUser(
    poolId: string,
    nodeId: string,
    userName: string,
    body: JsonValue,
    options: CommonOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.invoke(
      "ComputeNode_UpdateUser",
      buildRequest(options, { pathParams: { poolId, nodeId, userName }, body })
    );
  }

  /** `DELETE /pools/{poolId}/nodes/{nodeId}/users/{userName}` — deletes a node user. */
  computeNodeDeleteUser(
    poolId: string,
    nodeId: string,
    userName: string,
    options: CommonOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.invoke("ComputeNode_DeleteUser", buildRequest(options, { pathParams: { poolId, nodeId, userName } }));
  }

  /** `POST /pools/{poolId}/removenodes` — removes nodes from a pool. */
  poolRemoveNodes(poolId: string, body: JsonValue, options: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.invoke("Pool_RemoveNodes", buildRequest(options, { pathParams: { poolId }, body }));
  }

  /** `POST /pools/{poolId}/resize` — resizes a pool. */
  poolResize(poolId: string, body: JsonValue, options: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.invoke("Pool_Resize", buildRequest(options, { pathParams: { poolId }, body }));
  }

  /** `POST /pools/{poolId}/stopresize` — stops a pool resize. */
  poolStopResize(poolId: string, options: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.invoke("Pool_StopResize", buildRequest(options, { pathParams: { poolId } }));
  }

  /** `POST /pools/{poolId}/updateproperties` — updates pool properties. */
  poolUpdateProperties(poolId: string, body: JsonValue, options: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.invoke("Pool_UpdateProperties", buildRequest(options, { pathParams: { poolId }, body }));
  }

  /** `POST /pools/{poolId}/upgradeos` — upgrades the pool OS version. */
  poolUpgradeOS(poolId: string, body: JsonValue, options: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.invoke("Pool_UpgradeOS", buildRequest(options, { pathParams: { poolId }, body }));
  }
}

/** Convenience factory mirroring `new BatchClient(options)`. */
export function createClient(options: ClientOptions = {}): BatchClient {
  return new BatchClient(options);
}
