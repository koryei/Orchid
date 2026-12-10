/**
 * Zero-dependency TypeScript SDK for the Azure Batch data plane
 * (`apisguru-apis-azure.com-batch-batchservice-2019-08-01.10.0-swagger`).
 *
 * Web Standards only: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on. */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** HTTP method of a Batch operation. */
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD";

/** Any JSON object payload. */
export type Json = Record<string, unknown>;

/** Result of an operation without a JSON response body. */
export interface EmptyResult {
  readonly status: number;
  readonly headers: Headers;
}

/** Options accepted by every operation (query, header and control fields). */
export interface O {
  signal?: AbortSignal;
  clientRequestId?: string;
  returnClientRequestId?: boolean;
  ocpDate?: string;
  timeout?: number;
  ifMatch?: string;
  ifNoneMatch?: string;
  ifModifiedSince?: string;
  ifUnmodifiedSince?: string;
  ocpRange?: string;
  recursive?: boolean;
  filter?: string;
  select?: string;
  expand?: string;
  maxResults?: number;
  startTime?: string;
  endTime?: string;
}

/** Per-call options. */
export type RequestOptions = O;
/** Conditional-request options (`If-Match` family). */
export type ConditionalOptions = O;
/** Options shared by collection list operations. */
export type ListOptions = O;
/** Options of the file content operations. */
export type FileContentOptions = O;
/** Options of the file listing operations. */
export type FileListOptions = O;
/** Options of the Pool usage metrics operation. */
export type PoolUsageMetricsOptions = O;

/** Constructor options for {@link BatchClient}. */
export interface ClientOptions {
  /** Batch account endpoint, e.g. `https://account.region.batch.azure.com`. */
  baseUrl?: string;
  /** Batch data-plane API version, defaults to `2019-08-01.10.0`. */
  apiVersion?: string;
  /** `Authorization` header value. */
  authorization?: string;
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

/** Application summary returned by the Batch service. */
export interface ApplicationSummary {
  id?: string;
  displayName?: string;
  versions?: string[];
}

/** A page of applications. */
export interface ApplicationListResult {
  value?: ApplicationSummary[];
  "odata.nextLink"?: string;
}

/** Task counts of a Job. */
export interface TaskCounts {
  active?: number;
  running?: number;
  completed?: number;
  succeeded?: number;
  failed?: number;
}

/** A Certificate resource. */
export interface Certificate {
  thumbprint?: string;
  thumbprintAlgorithm?: string;
  url?: string;
  state?: string;
  publicData?: string;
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

/** Default Batch data-plane API version. */
export const DEFAULT_API_VERSION = "2019-08-01.10.0";

type Query = Record<string, QueryValue>;

const RETRYABLE = new Set([429, 502, 503, 504]);

const clean = (v: string): string => {
  if (/[\r\n]/.test(v)) throw new Error("Invalid CRLF sequence in header value");
  return v;
};

const seg = (v: string | number | boolean): string => {
  const s = String(v);
  if (/[\r\n]/.test(s)) throw new Error("Invalid CRLF sequence in path parameter");
  if (s.includes("..") || s.includes("\\")) throw new Error(`Unsafe path parameter: ${s}`);
  return encodeURIComponent(s);
};

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

const lq = (o: O): Query => ({
  $filter: o.filter,
  $select: o.select,
  $expand: o.expand,
  maxresults: o.maxResults,
});

const ck = (algorithm: string, thumbprint: string): string =>
  `certificates(thumbprintAlgorithm=${seg(algorithm)},thumbprint=${seg(thumbprint)})`;

const parse = (text: string, type: string | null, ok: boolean): unknown => {
  if (text.length === 0) return undefined;
  if (type !== null && !type.toLowerCase().includes("json")) return text;
  try {
    return JSON.parse(text);
  } catch {
    if (ok) throw new ApiError("Malformed JSON response", 200, text);
    return text;
  }
};

/**
 * Typed client for the Azure Batch data plane.
 *
 * @example
 * const client = new BatchClient({ baseUrl: "https://acct.region.batch.azure.com", authorization: token });
 * const jobs = await client.jobList();
 */
export class BatchClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly authorization: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeout: number;
  private readonly retries: number;
  private readonly baseDelay: number;
  private readonly fetchFn: FetchLike;

  constructor(o: ClientOptions = {}) {
    this.baseUrl = o.baseUrl ?? "https://batch.azure.com";
    this.apiVersion = o.apiVersion ?? DEFAULT_API_VERSION;
    this.authorization = o.authorization;
    this.headers = o.headers ?? {};
    this.timeout = o.timeoutMs ?? 15_000;
    this.retries = o.maxRetries ?? 2;
    this.baseDelay = o.baseDelayMs ?? 50;
    this.fetchFn = o.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(p: string, q: Query = {}): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const url = new URL(`${base}${p.startsWith("/") ? p : `/${p}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [k, v] of Object.entries(q)) {
      if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, String(v));
    }
    return url;
  }

  private head(o: O): Headers {
    const h = new Headers();
    for (const [k, v] of Object.entries(this.headers)) h.set(k, clean(v));
    if (this.authorization) h.set("Authorization", clean(this.authorization));
    h.set("Accept", "application/json");
    h.set("ocp-date", o.ocpDate ?? new Date().toUTCString());
    if (o.clientRequestId) h.set("client-request-id", clean(o.clientRequestId));
    if (o.returnClientRequestId !== undefined) h.set("return-client-request-id", String(o.returnClientRequestId));
    if (o.ifMatch) h.set("If-Match", clean(o.ifMatch));
    if (o.ifNoneMatch) h.set("If-None-Match", clean(o.ifNoneMatch));
    if (o.ifModifiedSince) h.set("If-Modified-Since", clean(o.ifModifiedSince));
    if (o.ifUnmodifiedSince) h.set("If-Unmodified-Since", clean(o.ifUnmodifiedSince));
    if (o.ocpRange) h.set("ocp-range", clean(o.ocpRange));
    return h;
  }

  private async send(
    m: HttpMethod,
    p: string,
    o: O,
    q?: Query,
    b?: unknown
  ): Promise<{ status: number; headers: Headers; text: string }> {
    const url = this.buildUrl(p, { ...(q ?? {}), timeout: o.timeout });
    let last: unknown = null;

    for (let i = 0; i <= this.retries; i += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeout);
      const forward = (): void => controller.abort();
      o.signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = this.head(o);
        let payload: string | undefined;
        if (b !== undefined) {
          headers.set("Content-Type", "application/json; odata=minimalmetadata");
          payload = JSON.stringify(b);
        }
        const response = await this.fetchFn(url, {
          method: m,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        if (response.ok) return { status: response.status, headers: response.headers, text };
        const parsed = parse(text, response.headers.get("content-type"), false);
        if (RETRYABLE.has(response.status) && i < this.retries) {
          await sleep(this.delay(response, i));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${m} ${p}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) throw error;
        last = error;
        if (i < this.retries) {
          await sleep(this.baseDelay * (i + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        o.signal?.removeEventListener("abort", forward);
      }
    }

    throw last instanceof Error ? last : new Error(`Request failed: ${m} ${p}`);
  }

  private delay(response: Response, attempt: number): number {
    const after = Number(response.headers.get("retry-after") ?? "0");
    if (Number.isFinite(after) && after > 0) return Math.min(after * 1000, 2_000);
    return this.baseDelay * (attempt + 1);
  }

  /** Decoded JSON request. */
  private async r<T>(m: HttpMethod, p: string, o: O = {}, q?: Query, b?: unknown): Promise<T> {
    const res = await this.send(m, p, o, q, b);
    return parse(res.text, res.headers.get("content-type"), true) as T;
  }

  /** Request whose body is ignored. */
  private async e(m: HttpMethod, p: string, o: O = {}, q?: Query, b?: unknown): Promise<EmptyResult> {
    const res = await this.send(m, p, o, q, b);
    return { status: res.status, headers: res.headers };
  }

  /** Request returning raw text (file content, RDP). */
  private async t(m: HttpMethod, p: string, o: O = {}): Promise<string> {
    return (await this.send(m, p, o)).text;
  }

  /** Low-level request used by every typed method. */
  request<T>(m: HttpMethod, p: string, q: Query = {}, b?: unknown, o: O = {}): Promise<T> {
    return this.r<T>(m, p, o, q, b);
  }

  applicationList(o: O = {}) {
    return this.r<ApplicationListResult>("GET", "/applications", o, lq(o));
  }
  applicationGet(id: string, o: O = {}) {
    return this.r<ApplicationSummary>("GET", `/applications/${seg(id)}`, o, { $select: o.select });
  }

  certificateList(o: O = {}) {
    return this.r<Json>("GET", "/certificates", o, lq(o));
  }
  certificateAdd(body: Json, o: O = {}) {
    return this.e("POST", "/certificates", o, undefined, body);
  }
  certificateGet(algorithm: string, thumbprint: string, o: O = {}) {
    return this.r<Certificate>("GET", `/${ck(algorithm, thumbprint)}`, o, { $select: o.select });
  }
  certificateDelete(algorithm: string, thumbprint: string, o: O = {}) {
    return this.e("DELETE", `/${ck(algorithm, thumbprint)}`, o);
  }
  certificateCancelDeletion(algorithm: string, thumbprint: string, o: O = {}) {
    return this.e("POST", `/${ck(algorithm, thumbprint)}/canceldelete`, o);
  }

  jobList(o: O = {}) {
    return this.r<Json>("GET", "/jobs", o, lq(o));
  }
  jobAdd(body: Json, o: O = {}) {
    return this.e("POST", "/jobs", o, undefined, body);
  }
  jobGet(id: string, o: O = {}) {
    return this.r<Json>("GET", `/jobs/${seg(id)}`, o, { $select: o.select, $expand: o.expand });
  }
  jobUpdate(id: string, body: Json, o: O = {}) {
    return this.e("PUT", `/jobs/${seg(id)}`, o, undefined, body);
  }
  jobPatch(id: string, body: Json, o: O = {}) {
    return this.e("PATCH", `/jobs/${seg(id)}`, o, undefined, body);
  }
  jobDelete(id: string, o: O = {}) {
    return this.e("DELETE", `/jobs/${seg(id)}`, o);
  }
  jobDisable(id: string, body: Json, o: O = {}) {
    return this.e("POST", `/jobs/${seg(id)}/disable`, o, undefined, body);
  }
  jobEnable(id: string, o: O = {}) {
    return this.e("POST", `/jobs/${seg(id)}/enable`, o);
  }
  jobTerminate(id: string, body: Json | undefined, o: O = {}) {
    return this.e("POST", `/jobs/${seg(id)}/terminate`, o, undefined, body);
  }
  jobListPreparationAndReleaseTaskStatus(id: string, o: O = {}) {
    return this.r<Json>("GET", `/jobs/${seg(id)}/jobpreparationandreleasetaskstatus`, o, lq(o));
  }
  jobGetTaskCounts(id: string, o: O = {}) {
    return this.r<TaskCounts>("GET", `/jobs/${seg(id)}/taskcounts`, o);
  }
  jobGetAllLifetimeStatistics(o: O = {}) {
    return this.r<Json>("GET", "/lifetimejobstats", o);
  }
  jobListFromJobSchedule(id: string, o: O = {}) {
    return this.r<Json>("GET", `/jobschedules/${seg(id)}/jobs`, o, lq(o));
  }

  jobScheduleList(o: O = {}) {
    return this.r<Json>("GET", "/jobschedules", o, lq(o));
  }
  jobScheduleAdd(body: Json, o: O = {}) {
    return this.e("POST", "/jobschedules", o, undefined, body);
  }
  jobScheduleGet(id: string, o: O = {}) {
    return this.r<Json>("GET", `/jobschedules/${seg(id)}`, o, { $select: o.select, $expand: o.expand });
  }
  jobScheduleUpdate(id: string, body: Json, o: O = {}) {
    return this.e("PUT", `/jobschedules/${seg(id)}`, o, undefined, body);
  }
  jobSchedulePatch(id: string, body: Json, o: O = {}) {
    return this.e("PATCH", `/jobschedules/${seg(id)}`, o, undefined, body);
  }
  jobScheduleDelete(id: string, o: O = {}) {
    return this.e("DELETE", `/jobschedules/${seg(id)}`, o);
  }
  async jobScheduleExists(id: string, o: O = {}): Promise<boolean> {
    try {
      await this.e("HEAD", `/jobschedules/${seg(id)}`, o);
      return true;
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) return false;
      throw error;
    }
  }
  jobScheduleDisable(id: string, o: O = {}) {
    return this.e("POST", `/jobschedules/${seg(id)}/disable`, o);
  }
  jobScheduleEnable(id: string, o: O = {}) {
    return this.e("POST", `/jobschedules/${seg(id)}/enable`, o);
  }
  jobScheduleTerminate(id: string, o: O = {}) {
    return this.e("POST", `/jobschedules/${seg(id)}/terminate`, o);
  }

  taskList(jobId: string, o: O = {}) {
    return this.r<Json>("GET", `/jobs/${seg(jobId)}/tasks`, o, lq(o));
  }
  taskAdd(jobId: string, body: Json, o: O = {}) {
    return this.e("POST", `/jobs/${seg(jobId)}/tasks`, o, undefined, body);
  }
  taskAddCollection(jobId: string, body: Json, o: O = {}) {
    return this.r<Json>("POST", `/jobs/${seg(jobId)}/addtaskcollection`, o, undefined, body);
  }
  taskGet(jobId: string, taskId: string, o: O = {}) {
    return this.r<Json>("GET", `/jobs/${seg(jobId)}/tasks/${seg(taskId)}`, o, {
      $select: o.select,
      $expand: o.expand,
    });
  }
  taskUpdate(jobId: string, taskId: string, body: Json, o: O = {}) {
    return this.e("PUT", `/jobs/${seg(jobId)}/tasks/${seg(taskId)}`, o, undefined, body);
  }
  taskDelete(jobId: string, taskId: string, o: O = {}) {
    return this.e("DELETE", `/jobs/${seg(jobId)}/tasks/${seg(taskId)}`, o);
  }
  taskReactivate(jobId: string, taskId: string, o: O = {}) {
    return this.e("POST", `/jobs/${seg(jobId)}/tasks/${seg(taskId)}/reactivate`, o);
  }
  taskListSubtasks(jobId: string, taskId: string, o: O = {}) {
    return this.r<Json>("GET", `/jobs/${seg(jobId)}/tasks/${seg(taskId)}/subtasksinfo`, o, { $select: o.select });
  }
  taskTerminate(jobId: string, taskId: string, o: O = {}) {
    return this.e("POST", `/jobs/${seg(jobId)}/tasks/${seg(taskId)}/terminate`, o);
  }

  fileListFromTask(jobId: string, taskId: string, o: O = {}) {
    return this.r<Json>("GET", `/jobs/${seg(jobId)}/tasks/${seg(taskId)}/files`, o, {
      ...lq(o),
      recursive: o.recursive,
    });
  }
  fileGetFromTask(jobId: string, taskId: string, filePath: string, o: O = {}) {
    return this.t("GET", `/jobs/${seg(jobId)}/tasks/${seg(taskId)}/files/${seg(filePath)}`, o);
  }
  fileGetPropertiesFromTask(jobId: string, taskId: string, filePath: string, o: O = {}) {
    return this.e("HEAD", `/jobs/${seg(jobId)}/tasks/${seg(taskId)}/files/${seg(filePath)}`, o);
  }
  fileDeleteFromTask(jobId: string, taskId: string, filePath: string, o: O = {}) {
    return this.e("DELETE", `/jobs/${seg(jobId)}/tasks/${seg(taskId)}/files/${seg(filePath)}`, o, {
      recursive: o.recursive,
    });
  }
  fileListFromComputeNode(poolId: string, nodeId: string, o: O = {}) {
    return this.r<Json>("GET", `/pools/${seg(poolId)}/nodes/${seg(nodeId)}/files`, o, {
      ...lq(o),
      recursive: o.recursive,
    });
  }
  fileGetFromComputeNode(poolId: string, nodeId: string, filePath: string, o: O = {}) {
    return this.t("GET", `/pools/${seg(poolId)}/nodes/${seg(nodeId)}/files/${seg(filePath)}`, o);
  }
  fileGetPropertiesFromComputeNode(poolId: string, nodeId: string, filePath: string, o: O = {}) {
    return this.e("HEAD", `/pools/${seg(poolId)}/nodes/${seg(nodeId)}/files/${seg(filePath)}`, o);
  }
  fileDeleteFromComputeNode(poolId: string, nodeId: string, filePath: string, o: O = {}) {
    return this.e("DELETE", `/pools/${seg(poolId)}/nodes/${seg(nodeId)}/files/${seg(filePath)}`, o, {
      recursive: o.recursive,
    });
  }

  poolList(o: O = {}) {
    return this.r<Json>("GET", "/pools", o, lq(o));
  }
  poolAdd(body: Json, o: O = {}) {
    return this.e("POST", "/pools", o, undefined, body);
  }
  poolGet(id: string, o: O = {}) {
    return this.r<Json>("GET", `/pools/${seg(id)}`, o, { $select: o.select, $expand: o.expand });
  }
  poolPatch(id: string, body: Json, o: O = {}) {
    return this.e("PATCH", `/pools/${seg(id)}`, o, undefined, body);
  }
  poolDelete(id: string, o: O = {}) {
    return this.e("DELETE", `/pools/${seg(id)}`, o);
  }
  async poolExists(id: string, o: O = {}): Promise<boolean> {
    try {
      await this.e("HEAD", `/pools/${seg(id)}`, o);
      return true;
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) return false;
      throw error;
    }
  }
  poolDisableAutoScale(id: string, o: O = {}) {
    return this.e("POST", `/pools/${seg(id)}/disableautoscale`, o);
  }
  poolEnableAutoScale(id: string, body: Json, o: O = {}) {
    return this.e("POST", `/pools/${seg(id)}/enableautoscale`, o, undefined, body);
  }
  poolEvaluateAutoScale(id: string, body: Json, o: O = {}) {
    return this.r<Json>("POST", `/pools/${seg(id)}/evaluateautoscale`, o, undefined, body);
  }
  poolRemoveNodes(id: string, body: Json, o: O = {}) {
    return this.e("POST", `/pools/${seg(id)}/removenodes`, o, undefined, body);
  }
  poolResize(id: string, body: Json, o: O = {}) {
    return this.e("POST", `/pools/${seg(id)}/resize`, o, undefined, body);
  }
  poolStopResize(id: string, o: O = {}) {
    return this.e("POST", `/pools/${seg(id)}/stopresize`, o);
  }
  poolUpdateProperties(id: string, body: Json, o: O = {}) {
    return this.e("POST", `/pools/${seg(id)}/updateproperties`, o, undefined, body);
  }
  poolGetAllLifetimeStatistics(o: O = {}) {
    return this.r<Json>("GET", "/lifetimepoolstats", o);
  }
  poolListUsageMetrics(o: O = {}) {
    return this.r<Json>("GET", "/poolusagemetrics", o, {
      ...lq(o),
      starttime: o.startTime,
      endtime: o.endTime,
    });
  }

  computeNodeList(poolId: string, o: O = {}) {
    return this.r<Json>("GET", `/pools/${seg(poolId)}/nodes`, o, {
      $filter: o.filter,
      $select: o.select,
      maxresults: o.maxResults,
    });
  }
  computeNodeGet(poolId: string, nodeId: string, o: O = {}) {
    return this.r<Json>("GET", `/pools/${seg(poolId)}/nodes/${seg(nodeId)}`, o, { $select: o.select });
  }
  computeNodeDisableScheduling(poolId: string, nodeId: string, body: Json | undefined, o: O = {}) {
    return this.e("POST", `/pools/${seg(poolId)}/nodes/${seg(nodeId)}/disablescheduling`, o, undefined, body);
  }
  computeNodeEnableScheduling(poolId: string, nodeId: string, o: O = {}) {
    return this.e("POST", `/pools/${seg(poolId)}/nodes/${seg(nodeId)}/enablescheduling`, o);
  }
  computeNodeGetRemoteDesktop(poolId: string, nodeId: string, o: O = {}) {
    return this.t("GET", `/pools/${seg(poolId)}/nodes/${seg(nodeId)}/rdp`, o);
  }
  computeNodeReboot(poolId: string, nodeId: string, body: Json | undefined, o: O = {}) {
    return this.e("POST", `/pools/${seg(poolId)}/nodes/${seg(nodeId)}/reboot`, o, undefined, body);
  }
  computeNodeReimage(poolId: string, nodeId: string, body: Json | undefined, o: O = {}) {
    return this.e("POST", `/pools/${seg(poolId)}/nodes/${seg(nodeId)}/reimage`, o, undefined, body);
  }
  computeNodeGetRemoteLoginSettings(poolId: string, nodeId: string, o: O = {}) {
    return this.r<Json>("GET", `/pools/${seg(poolId)}/nodes/${seg(nodeId)}/remoteloginsettings`, o);
  }
  computeNodeUploadBatchServiceLogs(poolId: string, nodeId: string, body: Json, o: O = {}) {
    return this.r<Json>("POST", `/pools/${seg(poolId)}/nodes/${seg(nodeId)}/uploadbatchservicelogs`, o, undefined, body);
  }
  computeNodeAddUser(poolId: string, nodeId: string, body: Json, o: O = {}) {
    return this.e("POST", `/pools/${seg(poolId)}/nodes/${seg(nodeId)}/users`, o, undefined, body);
  }
  computeNodeUpdateUser(poolId: string, nodeId: string, userName: string, body: Json, o: O = {}) {
    return this.e("PUT", `/pools/${seg(poolId)}/nodes/${seg(nodeId)}/users/${seg(userName)}`, o, undefined, body);
  }
  computeNodeDeleteUser(poolId: string, nodeId: string, userName: string, o: O = {}) {
    return this.e("DELETE", `/pools/${seg(poolId)}/nodes/${seg(nodeId)}/users/${seg(userName)}`, o);
  }

  accountListPoolNodeCounts(o: O = {}) {
    return this.r<Json>("GET", "/nodecounts", o, { $filter: o.filter, maxresults: o.maxResults });
  }
  accountListSupportedImages(o: O = {}) {
    return this.r<Json>("GET", "/supportedimages", o, { $filter: o.filter, maxresults: o.maxResults });
  }
}

/** Convenience factory mirroring `new BatchClient(options)`. */
export function createClient(options: ClientOptions = {}): BatchClient {
  return new BatchClient(options);
}

const ROUTES = `GET /applications Application_List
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
GET /jobs/{jobId}/taskcounts Job_GetTaskCounts
GET /jobs/{jobId}/tasks Task_List
POST /jobs/{jobId}/tasks Task_Add
GET /jobs/{jobId}/tasks/{taskId} Task_Get
PUT /jobs/{jobId}/tasks/{taskId} Task_Update
DELETE /jobs/{jobId}/tasks/{taskId} Task_Delete
GET /jobs/{jobId}/tasks/{taskId}/files File_ListFromTask
GET /jobs/{jobId}/tasks/{taskId}/files/{filePath} File_GetFromTask
DELETE /jobs/{jobId}/tasks/{taskId}/files/{filePath} File_DeleteFromTask
HEAD /jobs/{jobId}/tasks/{taskId}/files/{filePath} File_GetPropertiesFromTask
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
GET /lifetimejobstats Job_GetAllLifetimeStatistics
GET /lifetimepoolstats Pool_GetAllLifetimeStatistics
GET /nodecounts Account_ListPoolNodeCounts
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
GET /pools/{poolId}/nodes/{nodeId}/files/{filePath} File_GetFromComputeNode
DELETE /pools/{poolId}/nodes/{nodeId}/files/{filePath} File_DeleteFromComputeNode
HEAD /pools/{poolId}/nodes/{nodeId}/files/{filePath} File_GetPropertiesFromComputeNode
GET /pools/{poolId}/nodes/{nodeId}/rdp ComputeNode_GetRemoteDesktop
POST /pools/{poolId}/nodes/{nodeId}/reboot ComputeNode_Reboot
POST /pools/{poolId}/nodes/{nodeId}/reimage ComputeNode_Reimage
GET /pools/{poolId}/nodes/{nodeId}/remoteloginsettings ComputeNode_GetRemoteLoginSettings
POST /pools/{poolId}/nodes/{nodeId}/uploadbatchservicelogs ComputeNode_UploadBatchServiceLogs
POST /pools/{poolId}/nodes/{nodeId}/users ComputeNode_AddUser
PUT /pools/{poolId}/nodes/{nodeId}/users/{userName} ComputeNode_UpdateUser
DELETE /pools/{poolId}/nodes/{nodeId}/users/{userName} ComputeNode_DeleteUser
POST /pools/{poolId}/removenodes Pool_RemoveNodes
POST /pools/{poolId}/resize Pool_Resize
POST /pools/{poolId}/stopresize Pool_StopResize
POST /pools/{poolId}/updateproperties Pool_UpdateProperties
GET /poolusagemetrics Pool_ListUsageMetrics
GET /supportedimages Account_ListSupportedImages`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.split("\n").map((line) => {
  const [method = "", path = "", operationId = ""] = line.split(" ");
  return { method, path, operationId };
});
