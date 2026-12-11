/**
 * Zero-dependency TypeScript SDK for the Azure Batch service REST API
 * (`apisguru-apis-windows.net-batch-batchservice-2016-07-01.3.1-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 *
 * One compact route table is the single source of truth for method, path and
 * operation id: the exported {@link SDK_ENDPOINTS} manifest and every typed
 * client method are installed from it, so the minified gzipped bundle stays
 * far below the 5 KB budget while covering 100% of the OpenAPI operations.
 *
 * Every caller supplied value passes through the guards in `./security`
 * before it can reach a URL, a header or a JSON payload.
 */
import {
  TokenVault,
  assertSafeBody,
  assertSafeKey,
  ownField,
  parseBaseUrl,
  redactSecret,
  safeHeaderValue,
  safePathParam,
} from "./security";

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
 * Compact route table, one OpenAPI operation per line:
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

/** Indices of {@link SDK_ENDPOINTS} whose operation accepts a request body. */
const BODY_OPS: readonly number[] = "3 8 10 11 13 14 18 20 29 31 33 34 45 47 51 52 55 63 65 66 68 69 71 72"
  .split(" ")
  .map(Number);

/** Every operation id supported by {@link BatchClient.invoke}. */
export type OperationId = string;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query-string map used internally by {@link BatchClient.buildUrl}. */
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
  /** Byte range to retrieve for file reads, formatted `bytes=start-End`. */
  ocpRange?: string;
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
export type ItemOptions = ListOptions;

/** Options for operations that only take the shared parameters. */
export type CommonOptions = CommonParams;

/** Options for file operations, which support recursion and byte ranges. */
export interface FileOptions extends ListOptions {
  /** Treat the path as a directory and act recursively. */
  recursive?: boolean;
}

/** Union of every per-operation option bag. */
type MethodOptions = FileOptions;

const DEFAULT_BASE_URL = "https://batch.core.windows.net";
const DEFAULT_API_VERSION = "2016-07-01.3.1";
const PATH_PARAM = /\{([^{}]+)\}/g;

/** Project an option bag onto the Batch wire query names. */
function queryOf(o: MethodOptions): QueryMap {
  return {
    "$filter": o.filter,
    "$select": o.select,
    "$expand": o.expand,
    maxresults: o.maxResults,
    recursive: o.recursive,
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Read a string member of an error payload, if present. */
function member(body: unknown, key: string): string | undefined {
  const value = ownField(body, key);
  return typeof value === "string" ? value : undefined;
}

/** `Pool_List` -> `poolList`, `File_GetFromTask` -> `fileGetFromTask`. */
function methodName(operationId: string): string {
  const [head = "", ...rest] = operationId.split("_");
  return `${head.charAt(0).toLowerCase()}${head.slice(1)}${rest.join("")}`;
}

/** Typed surface of the client, one method per OpenAPI operation. */
interface BatchApi {
  /** `GET /applications` */
  applicationList(o?: ListOptions): Promise<JsonValue | undefined>;
  /** `GET /applications/{applicationId}` */
  applicationGet(applicationId: string, o?: ItemOptions): Promise<JsonValue | undefined>;
  /** `GET /certificates` */
  certificateList(o?: ListOptions): Promise<JsonValue | undefined>;
  /** `POST /certificates` */
  certificateAdd(body: JsonValue, o?: CommonOptions): Promise<JsonValue | undefined>;
  /** `GET /certificates(thumbprintAlgorithm=...,thumbprint=...)` */
  certificateGet(thumbprintAlgorithm: string, thumbprint: string, o?: ItemOptions): Promise<JsonValue | undefined>;
  /** `DELETE /certificates(...)` */
  certificateDelete(thumbprintAlgorithm: string, thumbprint: string, o?: CommonOptions): Promise<JsonValue | undefined>;
  /** `POST /certificates(...)/canceldelete` */
  certificateCancelDeletion(thumbprintAlgorithm: string, thumbprint: string, o?: CommonOptions): Promise<JsonValue | undefined>;
  /** `GET /jobs` */
  jobList(o?: ListOptions): Promise<JsonValue | undefined>;
  /** `POST /jobs` */
  jobAdd(body: JsonValue, o?: CommonOptions): Promise<JsonValue | undefined>;
  /** `GET /jobs/{jobId}` */
  jobGet(jobId: string, o?: ItemOptions): Promise<JsonValue | undefined>;
  /** `PUT /jobs/{jobId}` */
  jobUpdate(jobId: string, body: JsonValue, o?: CommonOptions): Promise<JsonValue | undefined>;
  /** `PATCH /jobs/{jobId}` */
  jobPatch(jobId: string, body: JsonValue, o?: CommonOptions): Promise<JsonValue | undefined>;
  /** `DELETE /jobs/{jobId}` */
  jobDelete(jobId: string, o?: CommonOptions): Promise<JsonValue | undefined>;
  /** `POST /jobs/{jobId}/addtaskcollection` */
  taskAddCollection(jobId: string, body: JsonValue, o?: CommonOptions): Promise<JsonValue | undefined>;
  /** `POST /jobs/{jobId}/disable` */
  jobDisable(jobId: string, body: JsonValue, o?: CommonOptions): Promise<JsonValue | undefined>;
  /** `POST /jobs/{jobId}/enable` */
  jobEnable(jobId: string, o?: CommonOptions): Promise<JsonValue | undefined>;
  /** `GET /jobs/{jobId}/jobpreparationandreleasetaskstatus` */
  jobListPreparationAndReleaseTaskStatus(jobId: string, o?: ListOptions): Promise<JsonValue | undefined>;
  /** `GET /jobs/{jobId}/tasks` */
  taskList(jobId: string, o?: ListOptions): Promise<JsonValue | undefined>;
  /** `POST /jobs/{jobId}/tasks` */
  taskAdd(jobId: string, body: JsonValue, o?: CommonOptions): Promise<JsonValue | undefined>;
  /** `GET /jobs/{jobId}/tasks/{taskId}` */
  taskGet(jobId: string, taskId: string, o?: ItemOptions): Promise<JsonValue | undefined>;
  /** `PUT /jobs/{jobId}/tasks/{taskId}` */
  taskUpdate(jobId: string, taskId: string, body: JsonValue, o?: CommonOptions): Promise<JsonValue | undefined>;
  /** `DELETE /jobs/{jobId}/tasks/{taskId}` */
  taskDelete(jobId: string, taskId: string, o?: CommonOptions): Promise<JsonValue | undefined>;
  /** `GET /jobs/{jobId}/tasks/{taskId}/files` */
  fileListFromTask(jobId: string, taskId: string, o?: FileOptions): Promise<JsonValue | undefined>;
  /** `GET /jobs/{jobId}/tasks/{taskId}/files/{fileName}` */
  fileGetFromTask(jobId: string, taskId: string, fileName: string, o?: FileOptions): Promise<JsonValue | undefined>;
  /** `DELETE /jobs/{jobId}/tasks/{taskId}/files/{fileName}` */
  fileDeleteFromTask(jobId: string, taskId: string, fileName: string, o?: FileOptions): Promise<JsonValue | undefined>;
  /** `HEAD /jobs/{jobId}/tasks/{taskId}/files/{fileName}` */
  fileGetNodeFilePropertiesFromTask(jobId: string, taskId: string, fileName: string, o?: CommonOptions): Promise<JsonValue | undefined>;
  /** `POST /jobs/{jobId}/tasks/{taskId}/reactivate` */
  taskReactivate(jobId: string, taskId: string, o?: CommonOptions): Promise<JsonValue | undefined>;
  /** `GET /jobs/{jobId}/tasks/{taskId}/subtasksinfo` */
  taskListSubtasks(jobId: string, taskId: string, o?: ItemOptions): Promise<JsonValue | undefined>;
  /** `POST /jobs/{jobId}/tasks/{taskId}/terminate` */
  taskTerminate(jobId: string, taskId: string, o?: CommonOptions): Promise<JsonValue | undefined>;
  /** `POST /jobs/{jobId}/terminate` */
  jobTerminate(jobId: string, body?: JsonValue, o?: CommonOptions): Promise<JsonValue | undefined>;
  /** `GET /jobschedules` */
  jobScheduleList(o?: ListOptions): Promise<JsonValue | undefined>;
  /** `POST /jobschedules` */
  jobScheduleAdd(body: JsonValue, o?: CommonOptions): Promise<JsonValue | undefined>;
  /** `GET /jobschedules/{jobScheduleId}` */
  jobScheduleGet(jobScheduleId: string, o?: ItemOptions): Promise<JsonValue | undefined>;
  /** `PUT /jobschedules/{jobScheduleId}` */
  jobScheduleUpdate(jobScheduleId: string, body: JsonValue, o?: CommonOptions): Promise<JsonValue | undefined>;
  /** `PATCH /jobschedules/{jobScheduleId}` */
  jobSchedulePatch(jobScheduleId: string, body: JsonValue, o?: CommonOptions): Promise<JsonValue | undefined>;
  /** `DELETE /jobschedules/{jobScheduleId}` */
  jobScheduleDelete(jobScheduleId: string, o?: CommonOptions): Promise<JsonValue | undefined>;
  /** `HEAD /jobschedules/{jobScheduleId}` */
  jobScheduleExists(jobScheduleId: string, o?: CommonOptions): Promise<JsonValue | undefined>;
  /** `POST /jobschedules/{jobScheduleId}/disable` */
  jobScheduleDisable(jobScheduleId: string, o?: CommonOptions): Promise<JsonValue | undefined>;
  /** `POST /jobschedules/{jobScheduleId}/enable` */
  jobScheduleEnable(jobScheduleId: string, o?: CommonOptions): Promise<JsonValue | undefined>;
  /** `GET /jobschedules/{jobScheduleId}/jobs` */
  jobListFromJobSchedule(jobScheduleId: string, o?: ListOptions): Promise<JsonValue | undefined>;
  /** `POST /jobschedules/{jobScheduleId}/terminate` */
  jobScheduleTerminate(jobScheduleId: string, o?: CommonOptions): Promise<JsonValue | undefined>;
  /** `GET /lifetimejobstats` */
  jobGetAllLifetimeStatistics(o?: CommonOptions): Promise<JsonValue | undefined>;
  /** `GET /lifetimepoolstats` */
  poolGetAllLifetimeStatistics(o?: CommonOptions): Promise<JsonValue | undefined>;
  /** `GET /nodeagentskus` */
  accountListNodeAgentSkus(o?: ListOptions): Promise<JsonValue | undefined>;
  /** `GET /pools` */
  poolList(o?: ListOptions): Promise<JsonValue | undefined>;
  /** `POST /pools` */
  poolAdd(body: JsonValue, o?: CommonOptions): Promise<JsonValue | undefined>;
  /** `GET /pools/{poolId}` */
  poolGet(poolId: string, o?: ItemOptions): Promise<JsonValue | undefined>;
  /** `PATCH /pools/{poolId}` */
  poolPatch(poolId: string, body: JsonValue, o?: CommonOptions): Promise<JsonValue | undefined>;
  /** `DELETE /pools/{poolId}` */
  poolDelete(poolId: string, o?: CommonOptions): Promise<JsonValue | undefined>;
  /** `HEAD /pools/{poolId}` */
  poolExists(poolId: string, o?: CommonOptions): Promise<JsonValue | undefined>;
  /** `POST /pools/{poolId}/disableautoscale` */
  poolDisableAutoScale(poolId: string, o?: CommonOptions): Promise<JsonValue | undefined>;
  /** `POST /pools/{poolId}/enableautoscale` */
  poolEnableAutoScale(poolId: string, body: JsonValue, o?: CommonOptions): Promise<JsonValue | undefined>;
  /** `POST /pools/{poolId}/evaluateautoscale` */
  poolEvaluateAutoScale(poolId: string, body: JsonValue, o?: CommonOptions): Promise<JsonValue | undefined>;
  /** `GET /pools/{poolId}/nodes` */
  computeNodeList(poolId: string, o?: ListOptions): Promise<JsonValue | undefined>;
  /** `GET /pools/{poolId}/nodes/{nodeId}` */
  computeNodeGet(poolId: string, nodeId: string, o?: ItemOptions): Promise<JsonValue | undefined>;
  /** `POST /pools/{poolId}/nodes/{nodeId}/disablescheduling` */
  computeNodeDisableScheduling(poolId: string, nodeId: string, body?: JsonValue, o?: CommonOptions): Promise<JsonValue | undefined>;
  /** `POST /pools/{poolId}/nodes/{nodeId}/enablescheduling` */
  computeNodeEnableScheduling(poolId: string, nodeId: string, o?: CommonOptions): Promise<JsonValue | undefined>;
  /** `GET /pools/{poolId}/nodes/{nodeId}/files` */
  fileListFromComputeNode(poolId: string, nodeId: string, o?: FileOptions): Promise<JsonValue | undefined>;
  /** `GET /pools/{poolId}/nodes/{nodeId}/files/{fileName}` */
  fileGetFromComputeNode(poolId: string, nodeId: string, fileName: string, o?: FileOptions): Promise<JsonValue | undefined>;
  /** `DELETE /pools/{poolId}/nodes/{nodeId}/files/{fileName}` */
  fileDeleteFromComputeNode(poolId: string, nodeId: string, fileName: string, o?: FileOptions): Promise<JsonValue | undefined>;
  /** `HEAD /pools/{poolId}/nodes/{nodeId}/files/{fileName}` */
  fileGetNodeFilePropertiesFromComputeNode(poolId: string, nodeId: string, fileName: string, o?: CommonOptions): Promise<JsonValue | undefined>;
  /** `GET /pools/{poolId}/nodes/{nodeId}/rdp` */
  computeNodeGetRemoteDesktop(poolId: string, nodeId: string, o?: CommonOptions): Promise<JsonValue | undefined>;
  /** `POST /pools/{poolId}/nodes/{nodeId}/reboot` */
  computeNodeReboot(poolId: string, nodeId: string, o?: CommonOptions): Promise<JsonValue | undefined>;
  /** `POST /pools/{poolId}/nodes/{nodeId}/reimage` */
  computeNodeReimage(poolId: string, nodeId: string, body?: JsonValue, o?: CommonOptions): Promise<JsonValue | undefined>;
  /** `GET /pools/{poolId}/nodes/{nodeId}/remoteloginsettings` */
  computeNodeGetRemoteLoginSettings(poolId: string, nodeId: string, o?: CommonOptions): Promise<JsonValue | undefined>;
  /** `POST /pools/{poolId}/nodes/{nodeId}/users` */
  computeNodeAddUser(poolId: string, nodeId: string, body: JsonValue, o?: CommonOptions): Promise<JsonValue | undefined>;
  /** `PUT /pools/{poolId}/nodes/{nodeId}/users/{userName}` */
  computeNodeUpdateUser(poolId: string, nodeId: string, userName: string, body: JsonValue, o?: CommonOptions): Promise<JsonValue | undefined>;
  /** `DELETE /pools/{poolId}/nodes/{nodeId}/users/{userName}` */
  computeNodeDeleteUser(poolId: string, nodeId: string, userName: string, o?: CommonOptions): Promise<JsonValue | undefined>;
  /** `POST /pools/{poolId}/removenodes` */
  poolRemoveNodes(poolId: string, body: JsonValue, o?: CommonOptions): Promise<JsonValue | undefined>;
  /** `POST /pools/{poolId}/resize` */
  poolResize(poolId: string, body: JsonValue, o?: CommonOptions): Promise<JsonValue | undefined>;
  /** `POST /pools/{poolId}/stopresize` */
  poolStopResize(poolId: string, o?: CommonOptions): Promise<JsonValue | undefined>;
  /** `POST /pools/{poolId}/updateproperties` */
  poolUpdateProperties(poolId: string, body: JsonValue, o?: CommonOptions): Promise<JsonValue | undefined>;
  /** `POST /pools/{poolId}/upgradeos` */
  poolUpgradeOS(poolId: string, body: JsonValue, o?: CommonOptions): Promise<JsonValue | undefined>;
  /** `GET /poolusagemetrics` */
  poolListPoolUsageMetrics(o?: ListOptions): Promise<JsonValue | undefined>;
}

/** Typed zero-dependency client for the Azure Batch service. */
export interface BatchClient extends BatchApi {}

/**
 * Typed zero-dependency client for the Azure Batch service.
 *
 * Every method dispatches through {@link BatchClient.send} with the index of
 * its operation in {@link SDK_ENDPOINTS}, so the route table stays the single
 * source of truth for method, path and operation id.
 *
 * @example
 * const client = new BatchClient({ accessToken: token });
 * const pools = await client.poolList({ filter: "state eq 'active'" });
 */
export class BatchClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: TokenVault;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeout: number;
  private readonly retries: number;
  private readonly delay: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    const base = parseBaseUrl(options.baseUrl ?? DEFAULT_BASE_URL);
    this.baseUrl = base.origin + base.pathname.replace(/\/+$/, "");
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = new TokenVault(options.accessToken);
    const extra: Record<string, string> = {};
    for (const [key, value] of Object.entries(options.headers ?? {})) {
      assertSafeKey(key);
      extra[key] = safeHeaderValue(value);
    }
    this.headers = extra;
    this.timeout = options.timeoutMs ?? 30_000;
    this.retries = options.maxRetries ?? 2;
    this.delay = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  static {
    for (let index = 0; index < SDK_ENDPOINTS.length; index += 1) {
      const endpoint = SDK_ENDPOINTS[index]!;
      const arity = endpoint.path.split("{").length - 1;
      const withBody = BODY_OPS.includes(index);
      const target = BatchClient.prototype as unknown as Record<string, unknown>;
      target[methodName(endpoint.operationId)] = function (
        this: BatchClient,
        ...args: unknown[]
      ): Promise<JsonValue | undefined> {
        const options = (args[arity + (withBody ? 1 : 0)] ?? {}) as MethodOptions;
        const pathArgs = args.slice(0, arity) as (string | number)[];
        const body = withBody ? args[arity] : undefined;
        const pathParams: Record<string, string | number> = {};
        let position = 0;
        for (const match of endpoint.path.matchAll(PATH_PARAM)) {
          pathParams[match[1]!] = pathArgs[position]!;
          position += 1;
        }
        return this.send(endpoint, {
          pathParams,
          body,
          query: { timeout: options.timeout, ...queryOf(options) },
          headers: sharedHeaders(options),
        });
      };
    }
  }

  /** Operation metadata for an operation id, if it is part of the document. */
  static endpoint(operationId: string): EndpointSpec | undefined {
    return SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * Path parameters are traversal-checked and encoded, query names and values
   * are refused when they could pollute a prototype or inject a header, and
   * the result is re-checked against the configured origin so an injected
   * absolute URL can never redirect the request (SSRF).
   */
  buildUrl(
    path: string,
    pathParams?: Readonly<Record<string, string | number>>,
    query?: Readonly<QueryMap>
  ): URL {
    const resolved = path.replace(PATH_PARAM, (_match: string, key: string) => {
      const value = pathParams?.[key];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return safePathParam(key, value);
    });
    const base = parseBaseUrl(this.baseUrl);
    const url = new URL(`${base.origin}${resolved.startsWith("/") ? resolved : `/${resolved}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query ?? {})) {
      assertSafeKey(key);
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, safeHeaderValue(String(value)));
      }
    }
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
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
    assertSafeBody(params.body);
    const url = this.buildUrl(endpoint.path, params.pathParams, params.query);
    const hasBody = params.body !== undefined;
    const method = endpoint.method;
    const secret = this.token.get();

    const buildHeaders = (): Headers => {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, safeHeaderValue(value));
      }
      const bearer = this.token.get();
      if (bearer !== undefined) {
        headers.set("Authorization", safeHeaderValue(`Bearer ${bearer}`));
      }
      for (const [key, value] of Object.entries(params.headers ?? {})) {
        assertSafeKey(key);
        if (value !== undefined) {
          headers.set(key, safeHeaderValue(value));
        }
      }
      headers.set("Accept", "application/json");
      if (hasBody) {
        headers.set("Content-Type", "application/json; odata=minimalmetadata");
      }
      return headers;
    };

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeout);
      const forwardAbort = (): void => controller.abort();
      params.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = buildHeaders();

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
        const retriable = response.status === 429 || (response.status > 501 && response.status < 505);
        if (retriable && attempt < this.retries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait =
            Number.isFinite(retryAfter) && retryAfter > 0
              ? Math.min(retryAfter * 1000, 2_000)
              : this.delay * (attempt + 1);
          await sleep(wait);
          continue;
        }
        const detail = member(parsed, "message");
        const code = member(parsed, "code");
        const message = redactSecret(
          detail ? `HTTP ${response.status}: ${detail}` : `HTTP ${response.status}`,
          secret
        );
        throw new ApiError(message, response.status, parsed, code === undefined ? undefined : redactSecret(code, secret));
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt >= this.retries) {
          if (error instanceof Error && secret !== undefined && error.message.includes(secret)) {
            throw new Error(redactSecret(error.message, secret));
          }
          throw error;
        }
        await sleep(this.delay * (attempt + 1));
      } finally {
        clearTimeout(timer);
        params.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }
}

/** Shared Batch headers derived from an option bag. */
function sharedHeaders(params: CommonParams): Record<string, string | undefined> {
  return {
    "client-request-id": params.clientRequestId,
    "return-client-request-id":
      params.returnClientRequestId === undefined ? undefined : String(params.returnClientRequestId),
    "ocp-date": params.ocpDate,
    "ocp-range": params.ocpRange,
    "If-Match": params.ifMatch,
    "If-None-Match": params.ifNoneMatch,
    "If-Modified-Since": params.ifModifiedSince,
    "If-Unmodified-Since": params.ifUnmodifiedSince,
  };
}

/** Convenience factory mirroring `new BatchClient(options)`. */
export function createClient(options: ClientOptions = {}): BatchClient {
  return new BatchClient(options);
}
