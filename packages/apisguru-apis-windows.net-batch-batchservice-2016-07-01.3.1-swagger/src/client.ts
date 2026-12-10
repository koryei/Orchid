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

/**
 * Compact table of every OpenAPI operation, one per line:
 * `<method> <path> <operationId>`.
 */
const TABLE = `GET /applications Application_List
GET /applications/{applicationId} Application_Get
GET /certificates Certificate_List
POST /certificates Certificate_Add
GET /certificates(thumbprintAlgorithm={thumbprintAlgorithm},thumbprint={thumbprint}) Certificate_Get
DELETE /certificates(thumbprintAlgorithm={thumbprintAlgorithm},thumbprint={thumbprint}) Certificate_Delete
POST /certificates(thumbprintAlgorithm={thumbprintAlgorithm},thumbprint={thumbprint})/canceldelete Certificate_CancelDeletion
GET /jobs Job_List
POST /jobs Job_Add
GET /jobs/{jobId} Job_Get
PUT /jobs/{jobId} Job_Update
PATCH /jobs/{jobId} Job_Patch
DELETE /jobs/{jobId} Job_Delete
POST /jobs/{jobId}/addtaskcollection Task_AddCollection
POST /jobs/{jobId}/disable Job_Disable
POST /jobs/{jobId}/enable Job_Enable
GET /jobs/{jobId}/jobpreparationandreleasetaskstatus Job_ListPreparationAndReleaseTaskStatus
GET /jobs/{jobId}/tasks Task_List
POST /jobs/{jobId}/tasks Task_Add
GET /jobs/{jobId}/tasks/{taskId} Task_Get
PUT /jobs/{jobId}/tasks/{taskId} Task_Update
DELETE /jobs/{jobId}/tasks/{taskId} Task_Delete
GET /jobs/{jobId}/tasks/{taskId}/files File_ListFromTask
GET /jobs/{jobId}/tasks/{taskId}/files/{fileName} File_GetFromTask
DELETE /jobs/{jobId}/tasks/{taskId}/files/{fileName} File_DeleteFromTask
HEAD /jobs/{jobId}/tasks/{taskId}/files/{fileName} File_GetNodeFilePropertiesFromTask
POST /jobs/{jobId}/tasks/{taskId}/reactivate Task_Reactivate
GET /jobs/{jobId}/tasks/{taskId}/subtasksinfo Task_ListSubtasks
POST /jobs/{jobId}/tasks/{taskId}/terminate Task_Terminate
POST /jobs/{jobId}/terminate Job_Terminate
GET /jobschedules JobSchedule_List
POST /jobschedules JobSchedule_Add
GET /jobschedules/{jobScheduleId} JobSchedule_Get
PUT /jobschedules/{jobScheduleId} JobSchedule_Update
PATCH /jobschedules/{jobScheduleId} JobSchedule_Patch
DELETE /jobschedules/{jobScheduleId} JobSchedule_Delete
HEAD /jobschedules/{jobScheduleId} JobSchedule_Exists
POST /jobschedules/{jobScheduleId}/disable JobSchedule_Disable
POST /jobschedules/{jobScheduleId}/enable JobSchedule_Enable
GET /jobschedules/{jobScheduleId}/jobs Job_ListFromJobSchedule
POST /jobschedules/{jobScheduleId}/terminate JobSchedule_Terminate
GET /lifetimejobstats Job_GetAllJobsLifetimeStatistics
GET /lifetimepoolstats Pool_GetAllPoolsLifetimeStatistics
GET /nodeagentskus Account_ListNodeAgentSkus
GET /pools Pool_List
POST /pools Pool_Add
GET /pools/{poolId} Pool_Get
PATCH /pools/{poolId} Pool_Patch
DELETE /pools/{poolId} Pool_Delete
HEAD /pools/{poolId} Pool_Exists
POST /pools/{poolId}/disableautoscale Pool_DisableAutoScale
POST /pools/{poolId}/enableautoscale Pool_EnableAutoScale
POST /pools/{poolId}/evaluateautoscale Pool_EvaluateAutoScale
GET /pools/{poolId}/nodes ComputeNode_List
GET /pools/{poolId}/nodes/{nodeId} ComputeNode_Get
POST /pools/{poolId}/nodes/{nodeId}/disablescheduling ComputeNode_DisableScheduling
POST /pools/{poolId}/nodes/{nodeId}/enablescheduling ComputeNode_EnableScheduling
GET /pools/{poolId}/nodes/{nodeId}/files File_ListFromComputeNode
GET /pools/{poolId}/nodes/{nodeId}/files/{fileName} File_GetFromComputeNode
DELETE /pools/{poolId}/nodes/{nodeId}/files/{fileName} File_DeleteFromComputeNode
HEAD /pools/{poolId}/nodes/{nodeId}/files/{fileName} File_GetNodeFilePropertiesFromComputeNode
GET /pools/{poolId}/nodes/{nodeId}/rdp ComputeNode_GetRemoteDesktop
POST /pools/{poolId}/nodes/{nodeId}/reboot ComputeNode_Reboot
POST /pools/{poolId}/nodes/{nodeId}/reimage ComputeNode_Reimage
GET /pools/{poolId}/nodes/{nodeId}/remoteloginsettings ComputeNode_GetRemoteLoginSettings
POST /pools/{poolId}/nodes/{nodeId}/users ComputeNode_AddUser
PUT /pools/{poolId}/nodes/{nodeId}/users/{userName} ComputeNode_UpdateUser
DELETE /pools/{poolId}/nodes/{nodeId}/users/{userName} ComputeNode_DeleteUser
POST /pools/{poolId}/removenodes Pool_RemoveNodes
POST /pools/{poolId}/resize Pool_Resize
POST /pools/{poolId}/stopresize Pool_StopResize
POST /pools/{poolId}/updateproperties Pool_UpdateProperties
POST /pools/{poolId}/upgradeos Pool_UpgradeOS
GET /poolusagemetrics Pool_ListPoolUsageMetrics`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = TABLE.split("\n").map((line) => {
  const [method, path, operationId] = line.split(" ");
  return { method: method as HttpMethod, path: path ?? "", operationId: operationId ?? "" };
});

/** Every operation id supported by {@link BatchClient.invoke}. */
export type OperationId = string;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query-string map used by {@link BatchClient.buildUrl}. */
type QueryMap = Record<string, QueryValue>;

/** Parameters shared by every SDK operation. */
export interface RequestParams {
  /** Values substituted into `{placeholder}` segments of the path. */
  pathParams?: Readonly<Record<string, string | number>>;
  /** Query-string parameters; `undefined`, `null` and `""` are dropped. */
  query?: Readonly<QueryMap>;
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
const PATH_PARAM = /\{([^{}]+)\}/g;

/** Project the OData clauses of a listing call onto their wire names. */
function q(options: ListOptions): QueryMap {
  return {
    "$filter": options.filter,
    "$select": options.select,
    "$expand": options.expand,
    maxresults: options.maxResults,
  };
}

function headerValue(value: string): string {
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

interface RequestParts {
  pathParams?: Record<string, string | number>;
  query?: QueryMap;
  headers?: Record<string, string | undefined>;
  body?: unknown;
}

/** Merge the shared Batch parameters with per-operation request parts. */
function buildRequest(params: CommonParams, parts: RequestParts = {}): RequestParams {
  return {
    pathParams: parts.pathParams,
    body: parts.body,
    query: { timeout: params.timeout, ...parts.query },
    headers: {
      "client-request-id": params.clientRequestId,
      "return-client-request-id":
        params.returnClientRequestId === undefined ? undefined : String(params.returnClientRequestId),
      "ocp-date": params.ocpDate,
      "If-Match": params.ifMatch,
      "If-None-Match": params.ifNoneMatch,
      "If-Modified-Since": params.ifModifiedSince,
      "If-Unmodified-Since": params.ifUnmodifiedSince,
      ...parts.headers,
    },
  };
}

/** Read a string member of an error payload, if present. */
function member(body: unknown, key: string): string | undefined {
  if (body !== null && typeof body === "object" && key in body) {
    const value = (body as Record<string, unknown>)[key];
    if (typeof value === "string") return value;
  }
  return undefined;
}

/**
 * Typed zero-dependency client for the Azure Batch service.
 *
 * Every typed method dispatches through {@link BatchClient.run} with the index
 * of its operation in {@link SDK_ENDPOINTS}, so the endpoint table stays the
 * single source of truth for method, path and operation id.
 *
 * @example
 * const client = new BatchClient({ accessToken: token });
 * const pools = await client.poolList({ filter: "state eq 'active'" });
 */
export class BatchClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeout: number;
  private readonly retries: number;
  private readonly delay: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeout = options.timeoutMs ?? 30_000;
    this.retries = options.maxRetries ?? 2;
    this.delay = options.baseDelayMs ?? 50;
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
    query?: Readonly<QueryMap>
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
    const method = endpoint.method;

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeout);
      const forwardAbort = (): void => controller.abort();
      params.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, headerValue(value));
        }
        if (this.token !== undefined) {
          headers.set("Authorization", headerValue(`Bearer ${this.token}`));
        }
        for (const [key, value] of Object.entries(params.headers ?? {})) {
          if (value !== undefined) {
            headers.set(key, headerValue(value));
          }
        }
        headers.set("Accept", "application/json");
        if (hasBody) {
          headers.set("Content-Type", "application/json; odata=minimalmetadata");
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (hasBody) {
          init.body = JSON.stringify(params.body);
        }

        const response = await this.fetchFn(url, init);
        const text = method === "HEAD" ? "" : await response.text();
        let parsed: unknown = text.length === 0 ? undefined : text;
        if (text.length > 0 && (response.headers.get("Content-Type") ?? "").includes("json")) {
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
        if ([429, 502, 503, 504].includes(response.status) && attempt < this.retries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        const detail = member(parsed, "message");
        throw new ApiError(
          detail ? `HTTP ${response.status}: ${detail}` : `HTTP ${response.status}`,
          response.status,
          parsed,
          member(parsed, "code")
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt >= this.retries) {
          throw error;
        }
        await sleep(this.delay * (attempt + 1));
      } finally {
        clearTimeout(timer);
        params.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.delay * (attempt + 1);
  }

  /** Dispatch operation `index` of {@link SDK_ENDPOINTS} with shared params merged in. */
  private run(index: number, options: CommonParams, parts: RequestParts = {}): Promise<JsonValue | undefined> {
    return this.send(SDK_ENDPOINTS[index]!, buildRequest(options, parts));
  }

  /** Dispatch operation `index`, mapping positional path values onto the path template. */
  private call(
    index: number,
    options: CommonParams,
    pathArgs: readonly (string | number)[] = [],
    parts: RequestParts = {}
  ): Promise<JsonValue | undefined> {
    const pathParams: Record<string, string | number> = {};
    let position = 0;
    for (const match of SDK_ENDPOINTS[index]!.path.matchAll(PATH_PARAM)) {
      pathParams[match[1]!] = pathArgs[position]!;
      position += 1;
    }
    return this.run(index, options, { ...parts, pathParams });
  }

  /** `GET /applications` — lists applications available on compute nodes. */
  applicationList(o: ListOptions = {}): Promise<JsonValue | undefined> {
    return this.run(0, o, { query: q(o) });
  }

  /** `GET /applications/{applicationId}` — gets one application. */
  applicationGet(applicationId: string, o: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.call(1, o, [applicationId]);
  }

  /** `GET /certificates` — lists certificates in the account. */
  certificateList(o: ListOptions = {}): Promise<JsonValue | undefined> {
    return this.run(2, o, { query: q(o) });
  }

  /** `POST /certificates` — adds a certificate to the account. */
  certificateAdd(body: JsonValue, o: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.run(3, o, { body });
  }

  /** `GET /certificates(thumbprintAlgorithm=...,thumbprint=...)` — gets a certificate. */
  certificateGet(
    thumbprintAlgorithm: string,
    thumbprint: string,
    o: ItemOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.call(4, o, [thumbprintAlgorithm, thumbprint], {
      query: { "$select": o.select, "$expand": o.expand },
    });
  }

  /** `DELETE /certificates(...)` — deletes a certificate. */
  certificateDelete(
    thumbprintAlgorithm: string,
    thumbprint: string,
    o: CommonOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.call(5, o, [thumbprintAlgorithm, thumbprint]);
  }

  /** `POST /certificates(...)/canceldelete` — cancels a failed deletion. */
  certificateCancelDeletion(
    thumbprintAlgorithm: string,
    thumbprint: string,
    o: CommonOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.call(6, o, [thumbprintAlgorithm, thumbprint]);
  }

  /** `GET /jobs` — lists jobs. */
  jobList(o: ListOptions = {}): Promise<JsonValue | undefined> {
    return this.run(7, o, { query: q(o) });
  }

  /** `POST /jobs` — adds a job. */
  jobAdd(body: JsonValue, o: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.run(8, o, { body });
  }

  /** `GET /jobs/{jobId}` — gets a job. */
  jobGet(jobId: string, o: ItemOptions = {}): Promise<JsonValue | undefined> {
    return this.call(9, o, [jobId], { query: { "$select": o.select, "$expand": o.expand } });
  }

  /** `PUT /jobs/{jobId}` — fully replaces updatable job properties. */
  jobUpdate(jobId: string, body: JsonValue, o: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.call(10, o, [jobId], { body });
  }

  /** `PATCH /jobs/{jobId}` — partially updates job properties. */
  jobPatch(jobId: string, body: JsonValue, o: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.call(11, o, [jobId], { body });
  }

  /** `DELETE /jobs/{jobId}` — deletes a job and its tasks. */
  jobDelete(jobId: string, o: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.call(12, o, [jobId]);
  }

  /** `POST /jobs/{jobId}/addtaskcollection` — adds many tasks at once. */
  taskAddCollection(jobId: string, body: JsonValue, o: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.call(13, o, [jobId], { body });
  }

  /** `POST /jobs/{jobId}/disable` — disables a job. */
  jobDisable(jobId: string, body: JsonValue, o: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.call(14, o, [jobId], { body });
  }

  /** `POST /jobs/{jobId}/enable` — enables a job. */
  jobEnable(jobId: string, o: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.call(15, o, [jobId]);
  }

  /** `GET /jobs/{jobId}/jobpreparationandreleasetaskstatus` — preparation/release task status. */
  jobListPreparationAndReleaseTaskStatus(
    jobId: string,
    o: ListOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.call(16, o, [jobId], {
      query: { "$filter": o.filter, "$select": o.select, maxresults: o.maxResults },
    });
  }

  /** `GET /jobs/{jobId}/tasks` — lists tasks of a job. */
  taskList(jobId: string, o: ListOptions = {}): Promise<JsonValue | undefined> {
    return this.call(17, o, [jobId], { query: q(o) });
  }

  /** `POST /jobs/{jobId}/tasks` — adds a task to a job. */
  taskAdd(jobId: string, body: JsonValue, o: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.call(18, o, [jobId], { body });
  }

  /** `GET /jobs/{jobId}/tasks/{taskId}` — gets a task. */
  taskGet(jobId: string, taskId: string, o: ItemOptions = {}): Promise<JsonValue | undefined> {
    return this.call(19, o, [jobId, taskId], { query: { "$select": o.select, "$expand": o.expand } });
  }

  /** `PUT /jobs/{jobId}/tasks/{taskId}` — updates a task. */
  taskUpdate(
    jobId: string,
    taskId: string,
    body: JsonValue,
    o: CommonOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.call(20, o, [jobId, taskId], { body });
  }

  /** `DELETE /jobs/{jobId}/tasks/{taskId}` — deletes a task. */
  taskDelete(jobId: string, taskId: string, o: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.call(21, o, [jobId, taskId]);
  }

  /** `GET /jobs/{jobId}/tasks/{taskId}/files` — lists a task's files. */
  fileListFromTask(jobId: string, taskId: string, o: ListOptions = {}): Promise<JsonValue | undefined> {
    return this.call(22, o, [jobId, taskId], {
      query: { "$filter": o.filter, maxresults: o.maxResults },
    });
  }

  /** `GET /jobs/{jobId}/tasks/{taskId}/files/{fileName}` — reads a task file. */
  fileGetFromTask(
    jobId: string,
    taskId: string,
    fileName: string,
    o: FileOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.call(23, o, [jobId, taskId, fileName], { headers: { "ocp-range": o.ocpRange } });
  }

  /** `DELETE /jobs/{jobId}/tasks/{taskId}/files/{fileName}` — deletes a task file. */
  fileDeleteFromTask(
    jobId: string,
    taskId: string,
    fileName: string,
    o: FileOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.call(24, o, [jobId, taskId, fileName], { query: { recursive: o.recursive } });
  }

  /** `HEAD /jobs/{jobId}/tasks/{taskId}/files/{fileName}` — task file properties. */
  fileGetNodeFilePropertiesFromTask(
    jobId: string,
    taskId: string,
    fileName: string,
    o: CommonOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.call(25, o, [jobId, taskId, fileName]);
  }

  /** `POST /jobs/{jobId}/tasks/{taskId}/reactivate` — reactivates a task. */
  taskReactivate(jobId: string, taskId: string, o: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.call(26, o, [jobId, taskId]);
  }

  /** `GET /jobs/{jobId}/tasks/{taskId}/subtasksinfo` — lists subtasks. */
  taskListSubtasks(jobId: string, taskId: string, o: ItemOptions = {}): Promise<JsonValue | undefined> {
    return this.call(27, o, [jobId, taskId], { query: { "$select": o.select } });
  }

  /** `POST /jobs/{jobId}/tasks/{taskId}/terminate` — terminates a task. */
  taskTerminate(jobId: string, taskId: string, o: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.call(28, o, [jobId, taskId]);
  }

  /** `POST /jobs/{jobId}/terminate` — terminates a job. */
  jobTerminate(jobId: string, body?: JsonValue, o: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.call(29, o, [jobId], { body });
  }

  /** `GET /jobschedules` — lists job schedules. */
  jobScheduleList(o: ListOptions = {}): Promise<JsonValue | undefined> {
    return this.run(30, o, { query: q(o) });
  }

  /** `POST /jobschedules` — adds a job schedule. */
  jobScheduleAdd(body: JsonValue, o: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.run(31, o, { body });
  }

  /** `GET /jobschedules/{jobScheduleId}` — gets a job schedule. */
  jobScheduleGet(jobScheduleId: string, o: ItemOptions = {}): Promise<JsonValue | undefined> {
    return this.call(32, o, [jobScheduleId], {
      query: { "$select": o.select, "$expand": o.expand },
    });
  }

  /** `PUT /jobschedules/{jobScheduleId}` — replaces a job schedule. */
  jobScheduleUpdate(
    jobScheduleId: string,
    body: JsonValue,
    o: CommonOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.call(33, o, [jobScheduleId], { body });
  }

  /** `PATCH /jobschedules/{jobScheduleId}` — patches a job schedule. */
  jobSchedulePatch(
    jobScheduleId: string,
    body: JsonValue,
    o: CommonOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.call(34, o, [jobScheduleId], { body });
  }

  /** `DELETE /jobschedules/{jobScheduleId}` — deletes a job schedule. */
  jobScheduleDelete(jobScheduleId: string, o: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.call(35, o, [jobScheduleId]);
  }

  /** `HEAD /jobschedules/{jobScheduleId}` — checks a job schedule exists. */
  jobScheduleExists(jobScheduleId: string, o: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.call(36, o, [jobScheduleId]);
  }

  /** `POST /jobschedules/{jobScheduleId}/disable` — disables a job schedule. */
  jobScheduleDisable(jobScheduleId: string, o: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.call(37, o, [jobScheduleId]);
  }

  /** `POST /jobschedules/{jobScheduleId}/enable` — enables a job schedule. */
  jobScheduleEnable(jobScheduleId: string, o: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.call(38, o, [jobScheduleId]);
  }

  /** `GET /jobschedules/{jobScheduleId}/jobs` — lists jobs of a schedule. */
  jobListFromJobSchedule(jobScheduleId: string, o: ListOptions = {}): Promise<JsonValue | undefined> {
    return this.call(39, o, [jobScheduleId], { query: q(o) });
  }

  /** `POST /jobschedules/{jobScheduleId}/terminate` — terminates a job schedule. */
  jobScheduleTerminate(jobScheduleId: string, o: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.call(40, o, [jobScheduleId]);
  }

  /** `GET /lifetimejobstats` — lifetime job statistics. */
  jobGetAllLifetimeStatistics(o: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.run(41, o);
  }

  /** `GET /lifetimepoolstats` — lifetime pool statistics. */
  poolGetAllLifetimeStatistics(o: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.run(42, o);
  }

  /** `GET /nodeagentskus` — supported node agent SKUs. */
  accountListNodeAgentSkus(o: ListOptions = {}): Promise<JsonValue | undefined> {
    return this.run(43, o, { query: { "$filter": o.filter, maxresults: o.maxResults } });
  }

  /** `GET /pools` — lists pools. */
  poolList(o: ListOptions = {}): Promise<JsonValue | undefined> {
    return this.run(44, o, { query: q(o) });
  }

  /** `POST /pools` — adds a pool. */
  poolAdd(body: JsonValue, o: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.run(45, o, { body });
  }

  /** `GET /pools/{poolId}` — gets a pool. */
  poolGet(poolId: string, o: ItemOptions = {}): Promise<JsonValue | undefined> {
    return this.call(46, o, [poolId], { query: { "$select": o.select, "$expand": o.expand } });
  }

  /** `PATCH /pools/{poolId}` — patches pool properties. */
  poolPatch(poolId: string, body: JsonValue, o: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.call(47, o, [poolId], { body });
  }

  /** `DELETE /pools/{poolId}` — deletes a pool. */
  poolDelete(poolId: string, o: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.call(48, o, [poolId]);
  }

  /** `HEAD /pools/{poolId}` — checks a pool exists. */
  poolExists(poolId: string, o: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.call(49, o, [poolId]);
  }

  /** `POST /pools/{poolId}/disableautoscale` — disables autoscale. */
  poolDisableAutoScale(poolId: string, o: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.call(50, o, [poolId]);
  }

  /** `POST /pools/{poolId}/enableautoscale` — enables autoscale. */
  poolEnableAutoScale(poolId: string, body: JsonValue, o: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.call(51, o, [poolId], { body });
  }

  /** `POST /pools/{poolId}/evaluateautoscale` — evaluates an autoscale formula. */
  poolEvaluateAutoScale(poolId: string, body: JsonValue, o: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.call(52, o, [poolId], { body });
  }

  /** `GET /pools/{poolId}/nodes` — lists compute nodes of a pool. */
  computeNodeList(poolId: string, o: ListOptions = {}): Promise<JsonValue | undefined> {
    return this.call(53, o, [poolId], {
      query: { "$filter": o.filter, "$select": o.select, maxresults: o.maxResults },
    });
  }

  /** `GET /pools/{poolId}/nodes/{nodeId}` — gets a compute node. */
  computeNodeGet(poolId: string, nodeId: string, o: ItemOptions = {}): Promise<JsonValue | undefined> {
    return this.call(54, o, [poolId, nodeId], { query: { "$select": o.select } });
  }

  /** `POST /pools/{poolId}/nodes/{nodeId}/disablescheduling` — disables scheduling. */
  computeNodeDisableScheduling(
    poolId: string,
    nodeId: string,
    body?: JsonValue,
    o: CommonOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.call(55, o, [poolId, nodeId], { body });
  }

  /** `POST /pools/{poolId}/nodes/{nodeId}/enablescheduling` — enables scheduling. */
  computeNodeEnableScheduling(
    poolId: string,
    nodeId: string,
    o: CommonOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.call(56, o, [poolId, nodeId]);
  }

  /** `GET /pools/{poolId}/nodes/{nodeId}/files` — lists files on a node. */
  fileListFromComputeNode(
    poolId: string,
    nodeId: string,
    o: ListOptions & { recursive?: boolean } = {}
  ): Promise<JsonValue | undefined> {
    return this.call(57, o, [poolId, nodeId], {
      query: { "$filter": o.filter, recursive: o.recursive, maxresults: o.maxResults },
    });
  }

  /** `GET /pools/{poolId}/nodes/{nodeId}/files/{fileName}` — reads a node file. */
  fileGetFromComputeNode(
    poolId: string,
    nodeId: string,
    fileName: string,
    o: FileOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.call(58, o, [poolId, nodeId, fileName], { headers: { "ocp-range": o.ocpRange } });
  }

  /** `DELETE /pools/{poolId}/nodes/{nodeId}/files/{fileName}` — deletes a node file. */
  fileDeleteFromComputeNode(
    poolId: string,
    nodeId: string,
    fileName: string,
    o: FileOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.call(59, o, [poolId, nodeId, fileName], { query: { recursive: o.recursive } });
  }

  /** `HEAD /pools/{poolId}/nodes/{nodeId}/files/{fileName}` — node file properties. */
  fileGetNodeFilePropertiesFromComputeNode(
    poolId: string,
    nodeId: string,
    fileName: string,
    o: CommonOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.call(60, o, [poolId, nodeId, fileName]);
  }

  /** `GET /pools/{poolId}/nodes/{nodeId}/rdp` — RDP file for a node. */
  computeNodeGetRemoteDesktop(
    poolId: string,
    nodeId: string,
    o: CommonOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.call(61, o, [poolId, nodeId]);
  }

  /** `POST /pools/{poolId}/nodes/{nodeId}/reboot` — reboots a node. */
  computeNodeReboot(poolId: string, nodeId: string, o: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.call(62, o, [poolId, nodeId]);
  }

  /** `POST /pools/{poolId}/nodes/{nodeId}/reimage` — reimages a node. */
  computeNodeReimage(
    poolId: string,
    nodeId: string,
    body?: JsonValue,
    o: CommonOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.call(63, o, [poolId, nodeId], { body });
  }

  /** `GET /pools/{poolId}/nodes/{nodeId}/remoteloginsettings` — remote login settings. */
  computeNodeGetRemoteLoginSettings(
    poolId: string,
    nodeId: string,
    o: CommonOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.call(64, o, [poolId, nodeId]);
  }

  /** `POST /pools/{poolId}/nodes/{nodeId}/users` — adds a user to a node. */
  computeNodeAddUser(
    poolId: string,
    nodeId: string,
    body: JsonValue,
    o: CommonOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.call(65, o, [poolId, nodeId], { body });
  }

  /** `PUT /pools/{poolId}/nodes/{nodeId}/users/{userName}` — updates a node user. */
  computeNodeUpdateUser(
    poolId: string,
    nodeId: string,
    userName: string,
    body: JsonValue,
    o: CommonOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.call(66, o, [poolId, nodeId, userName], { body });
  }

  /** `DELETE /pools/{poolId}/nodes/{nodeId}/users/{userName}` — deletes a node user. */
  computeNodeDeleteUser(
    poolId: string,
    nodeId: string,
    userName: string,
    o: CommonOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.call(67, o, [poolId, nodeId, userName]);
  }

  /** `POST /pools/{poolId}/removenodes` — removes nodes from a pool. */
  poolRemoveNodes(poolId: string, body: JsonValue, o: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.call(68, o, [poolId], { body });
  }

  /** `POST /pools/{poolId}/resize` — resizes a pool. */
  poolResize(poolId: string, body: JsonValue, o: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.call(69, o, [poolId], { body });
  }

  /** `POST /pools/{poolId}/stopresize` — stops a pool resize. */
  poolStopResize(poolId: string, o: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.call(70, o, [poolId]);
  }

  /** `POST /pools/{poolId}/updateproperties` — updates pool properties. */
  poolUpdateProperties(poolId: string, body: JsonValue, o: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.call(71, o, [poolId], { body });
  }

  /** `POST /pools/{poolId}/upgradeos` — upgrades the pool OS version. */
  poolUpgradeOS(poolId: string, body: JsonValue, o: CommonOptions = {}): Promise<JsonValue | undefined> {
    return this.call(72, o, [poolId], { body });
  }

  /** `GET /poolusagemetrics` — pool usage metrics. */
  poolListPoolUsageMetrics(o: ListOptions = {}): Promise<JsonValue | undefined> {
    return this.run(73, o, { query: { "$filter": o.filter, maxresults: o.maxResults } });
  }
}

/** Convenience factory mirroring `new BatchClient(options)`. */
export function createClient(options: ClientOptions = {}): BatchClient {
  return new BatchClient(options);
}
