/**
 * Zero-dependency TypeScript SDK for the Azure Batch service
 * (`apisguru-apis-windows.net-batch-batchservice-2016-02-01.3.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** A JSON value as returned by the Azure Batch service. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** A JSON object payload. */
export interface JsonObject {
  [key: string]: JsonValue;
}

/** HTTP verbs used by the Batch service. */
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD";

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/applications", operationId: "Application_List" },
  { method: "GET", path: "/applications/{applicationId}", operationId: "Application_Get" },
  { method: "GET", path: "/certificates", operationId: "Certificate_List" },
  { method: "POST", path: "/certificates", operationId: "Certificate_Add" },
  {
    method: "DELETE",
    path: "/certificates(thumbprintAlgorithm={thumbprintAlgorithm},thumbprint={thumbprint})",
    operationId: "Certificate_Delete",
  },
  {
    method: "GET",
    path: "/certificates(thumbprintAlgorithm={thumbprintAlgorithm},thumbprint={thumbprint})",
    operationId: "Certificate_Get",
  },
  {
    method: "POST",
    path: "/certificates(thumbprintAlgorithm={thumbprintAlgorithm},thumbprint={thumbprint})/canceldelete",
    operationId: "Certificate_CancelDeletion",
  },
  { method: "GET", path: "/jobs", operationId: "Job_List" },
  { method: "POST", path: "/jobs", operationId: "Job_Add" },
  { method: "DELETE", path: "/jobs/{jobId}", operationId: "Job_Delete" },
  { method: "GET", path: "/jobs/{jobId}", operationId: "Job_Get" },
  { method: "PATCH", path: "/jobs/{jobId}", operationId: "Job_Patch" },
  { method: "PUT", path: "/jobs/{jobId}", operationId: "Job_Update" },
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
  { method: "DELETE", path: "/jobs/{jobId}/tasks/{taskId}", operationId: "Task_Delete" },
  { method: "GET", path: "/jobs/{jobId}/tasks/{taskId}", operationId: "Task_Get" },
  { method: "PUT", path: "/jobs/{jobId}/tasks/{taskId}", operationId: "Task_Update" },
  { method: "GET", path: "/jobs/{jobId}/tasks/{taskId}/files", operationId: "File_ListFromTask" },
  {
    method: "DELETE",
    path: "/jobs/{jobId}/tasks/{taskId}/files/{fileName}",
    operationId: "File_DeleteFromTask",
  },
  { method: "GET", path: "/jobs/{jobId}/tasks/{taskId}/files/{fileName}", operationId: "File_GetFromTask" },
  {
    method: "HEAD",
    path: "/jobs/{jobId}/tasks/{taskId}/files/{fileName}",
    operationId: "File_GetNodeFilePropertiesFromTask",
  },
  { method: "GET", path: "/jobs/{jobId}/tasks/{taskId}/subtasksinfo", operationId: "Task_ListSubtasks" },
  { method: "POST", path: "/jobs/{jobId}/tasks/{taskId}/terminate", operationId: "Task_Terminate" },
  { method: "POST", path: "/jobs/{jobId}/terminate", operationId: "Job_Terminate" },
  { method: "GET", path: "/jobschedules", operationId: "JobSchedule_List" },
  { method: "POST", path: "/jobschedules", operationId: "JobSchedule_Add" },
  { method: "DELETE", path: "/jobschedules/{jobScheduleId}", operationId: "JobSchedule_Delete" },
  { method: "GET", path: "/jobschedules/{jobScheduleId}", operationId: "JobSchedule_Get" },
  { method: "HEAD", path: "/jobschedules/{jobScheduleId}", operationId: "JobSchedule_Exists" },
  { method: "PATCH", path: "/jobschedules/{jobScheduleId}", operationId: "JobSchedule_Patch" },
  { method: "PUT", path: "/jobschedules/{jobScheduleId}", operationId: "JobSchedule_Update" },
  { method: "POST", path: "/jobschedules/{jobScheduleId}/disable", operationId: "JobSchedule_Disable" },
  { method: "POST", path: "/jobschedules/{jobScheduleId}/enable", operationId: "JobSchedule_Enable" },
  { method: "GET", path: "/jobschedules/{jobScheduleId}/jobs", operationId: "Job_ListFromJobSchedule" },
  { method: "POST", path: "/jobschedules/{jobScheduleId}/terminate", operationId: "JobSchedule_Terminate" },
  { method: "GET", path: "/lifetimejobstats", operationId: "Job_GetAllJobsLifetimeStatistics" },
  { method: "GET", path: "/lifetimepoolstats", operationId: "Pool_GetAllPoolsLifetimeStatistics" },
  { method: "GET", path: "/nodeagentskus", operationId: "Account_ListNodeAgentSkus" },
  { method: "GET", path: "/pools", operationId: "Pool_List" },
  { method: "POST", path: "/pools", operationId: "Pool_Add" },
  { method: "DELETE", path: "/pools/{poolId}", operationId: "Pool_Delete" },
  { method: "GET", path: "/pools/{poolId}", operationId: "Pool_Get" },
  { method: "HEAD", path: "/pools/{poolId}", operationId: "Pool_Exists" },
  { method: "PATCH", path: "/pools/{poolId}", operationId: "Pool_Patch" },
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
  { method: "GET", path: "/pools/{poolId}/nodes/{nodeId}/files", operationId: "File_ListFromComputeNode" },
  {
    method: "DELETE",
    path: "/pools/{poolId}/nodes/{nodeId}/files/{fileName}",
    operationId: "File_DeleteFromComputeNode",
  },
  {
    method: "GET",
    path: "/pools/{poolId}/nodes/{nodeId}/files/{fileName}",
    operationId: "File_GetFromComputeNode",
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
    method: "DELETE",
    path: "/pools/{poolId}/nodes/{nodeId}/users/{userName}",
    operationId: "ComputeNode_DeleteUser",
  },
  {
    method: "PUT",
    path: "/pools/{poolId}/nodes/{nodeId}/users/{userName}",
    operationId: "ComputeNode_UpdateUser",
  },
  { method: "POST", path: "/pools/{poolId}/removenodes", operationId: "Pool_RemoveNodes" },
  { method: "POST", path: "/pools/{poolId}/resize", operationId: "Pool_Resize" },
  { method: "POST", path: "/pools/{poolId}/stopresize", operationId: "Pool_StopResize" },
  { method: "POST", path: "/pools/{poolId}/updateproperties", operationId: "Pool_UpdateProperties" },
  { method: "POST", path: "/pools/{poolId}/upgradeos", operationId: "Pool_UpgradeOS" },
  { method: "GET", path: "/poolusagemetrics", operationId: "Pool_ListPoolUsageMetrics" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Constructor options for {@link BatchClient}. */
export interface ClientOptions {
  /** Service root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Value of the required `api-version` query parameter. */
  apiVersion?: string;
  /** OAuth bearer token sent as `Authorization` when provided. */
  token?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/5xx and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  /** Query string parameters merged with the mandatory `api-version`. */
  query?: Record<string, QueryValue>;
  /** Extra headers for this call only. */
  headers?: Record<string, string>;
  /** JSON request body (POST/PUT/PATCH operations). */
  body?: JsonValue;
  /** Caller abort signal, forwarded to the underlying request. */
  signal?: AbortSignal;
}

/** Decoded response envelope returned by every SDK method. */
export interface BatchResult<T> {
  /** HTTP status code. */
  readonly status: number;
  /** Value of the `request-id` response header. */
  readonly requestId: string | undefined;
  /** Value of the `ETag` response header. */
  readonly etag: string | undefined;
  /** Value of the `Last-Modified` response header. */
  readonly lastModified: string | undefined;
  /** Parsed payload (`undefined` for empty bodies and HEAD requests). */
  readonly data: T;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: JsonValue | undefined;

  constructor(message: string, status: number, body: JsonValue | undefined) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://batch.core.windows.net";
const DEFAULT_API_VERSION = "2016-02-01.3.0";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);
const PATH_PARAM = /\{([A-Za-z0-9_]+)\}/g;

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

function parseJsonText(text: string): JsonValue | undefined {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as JsonValue;
  } catch {
    return text;
  }
}

/**
 * Typed client for the Azure Batch service.
 *
 * @example
 * const client = new BatchClient({ token: process.env.BATCH_TOKEN });
 * const pools = await client.poolList({ query: { $filter: "state eq 'active'" } });
 */
export class BatchClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for an endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, string> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const rendered = pathTemplate.replace(PATH_PARAM, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodeURIComponent(value);
    });
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = rendered.startsWith("/") ? rendered : `/${rendered}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Look up the OpenAPI descriptor for an operation id. */
  endpoint(operationId: string): EndpointSpec | undefined {
    return SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  }

  private async send<T>(
    method: HttpMethod,
    pathTemplate: string,
    pathParams: Record<string, string>,
    options: RequestOptions,
    read: (response: Response) => Promise<T>
  ): Promise<BatchResult<T>> {
    const url = this.buildUrl(pathTemplate, pathParams, options.query ?? {});
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        headers.set("Accept", "application/json");
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.token !== undefined && !headers.has("Authorization")) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        let payload: string | undefined;
        if (options.body !== undefined && method !== "GET" && method !== "HEAD") {
          payload = JSON.stringify(options.body);
          headers.set("Content-Type", "application/json; odata=minimalmetadata");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });

        if (response.ok) {
          return {
            status: response.status,
            requestId: response.headers.get("request-id") ?? undefined,
            etag: response.headers.get("ETag") ?? undefined,
            lastModified: response.headers.get("Last-Modified") ?? undefined,
            data: await read(response),
          };
        }

        const text = await response.text();
        const parsed = parseJsonText(text);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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

  private json(
    method: HttpMethod,
    pathTemplate: string,
    pathParams: Record<string, string>,
    options: RequestOptions = {}
  ): Promise<BatchResult<JsonValue | undefined>> {
    return this.send(method, pathTemplate, pathParams, options, async (response) =>
      parseJsonText(await response.text())
    );
  }

  private blob(
    method: HttpMethod,
    pathTemplate: string,
    pathParams: Record<string, string>,
    options: RequestOptions = {}
  ): Promise<BatchResult<Blob | undefined>> {
    return this.send(method, pathTemplate, pathParams, options, async (response) => response.blob());
  }

  private head(
    pathTemplate: string,
    pathParams: Record<string, string>,
    options: RequestOptions = {}
  ): Promise<BatchResult<undefined>> {
    return this.send("HEAD", pathTemplate, pathParams, options, async () => undefined);
  }

  /** `GET /applications` — Lists all of the applications available in the specified account. */
  applicationList(options: RequestOptions = {}): Promise<BatchResult<JsonValue | undefined>> {
    return this.json("GET", "/applications", {}, options);
  }

  /** `GET /applications/{applicationId}` — Gets information about the specified application. */
  applicationGet(applicationId: string, options: RequestOptions = {}): Promise<BatchResult<JsonValue | undefined>> {
    return this.json("GET", "/applications/{applicationId}", { applicationId }, options);
  }

  /** `GET /certificates` — Lists all of the certificates that have been added to the specified account. */
  certificateList(options: RequestOptions = {}): Promise<BatchResult<JsonValue | undefined>> {
    return this.json("GET", "/certificates", {}, options);
  }

  /** `POST /certificates` — Adds a certificate to the specified account. */
  certificateAdd(options: RequestOptions = {}): Promise<BatchResult<JsonValue | undefined>> {
    return this.json("POST", "/certificates", {}, options);
  }

  /** `DELETE /certificates(...)` — Deletes a certificate from the specified account. */
  certificateDelete(
    thumbprintAlgorithm: string,
    thumbprint: string,
    options: RequestOptions = {}
  ): Promise<BatchResult<JsonValue | undefined>> {
    return this.json(
      "DELETE",
      "/certificates(thumbprintAlgorithm={thumbprintAlgorithm},thumbprint={thumbprint})",
      { thumbprintAlgorithm, thumbprint },
      options
    );
  }

  /** `GET /certificates(...)` — Gets information about the specified certificate. */
  certificateGet(
    thumbprintAlgorithm: string,
    thumbprint: string,
    options: RequestOptions = {}
  ): Promise<BatchResult<JsonValue | undefined>> {
    return this.json(
      "GET",
      "/certificates(thumbprintAlgorithm={thumbprintAlgorithm},thumbprint={thumbprint})",
      { thumbprintAlgorithm, thumbprint },
      options
    );
  }

  /** `POST /certificates(...)/canceldelete` — Cancels a failed deletion of a certificate. */
  certificateCancelDeletion(
    thumbprintAlgorithm: string,
    thumbprint: string,
    options: RequestOptions = {}
  ): Promise<BatchResult<JsonValue | undefined>> {
    return this.json(
      "POST",
      "/certificates(thumbprintAlgorithm={thumbprintAlgorithm},thumbprint={thumbprint})/canceldelete",
      { thumbprintAlgorithm, thumbprint },
      options
    );
  }

  /** `GET /jobs` — Lists all of the jobs in the specified account. */
  jobList(options: RequestOptions = {}): Promise<BatchResult<JsonValue | undefined>> {
    return this.json("GET", "/jobs", {}, options);
  }

  /** `POST /jobs` — Adds a job to the specified account. */
  jobAdd(options: RequestOptions = {}): Promise<BatchResult<JsonValue | undefined>> {
    return this.json("POST", "/jobs", {}, options);
  }

  /** `DELETE /jobs/{jobId}` — Deletes a job. */
  jobDelete(jobId: string, options: RequestOptions = {}): Promise<BatchResult<JsonValue | undefined>> {
    return this.json("DELETE", "/jobs/{jobId}", { jobId }, options);
  }

  /** `GET /jobs/{jobId}` — Gets information about the specified job. */
  jobGet(jobId: string, options: RequestOptions = {}): Promise<BatchResult<JsonValue | undefined>> {
    return this.json("GET", "/jobs/{jobId}", { jobId }, options);
  }

  /** `PATCH /jobs/{jobId}` — Updates the properties of a job. */
  jobPatch(jobId: string, options: RequestOptions = {}): Promise<BatchResult<JsonValue | undefined>> {
    return this.json("PATCH", "/jobs/{jobId}", { jobId }, options);
  }

  /** `PUT /jobs/{jobId}` — Updates the properties of a job. */
  jobUpdate(jobId: string, options: RequestOptions = {}): Promise<BatchResult<JsonValue | undefined>> {
    return this.json("PUT", "/jobs/{jobId}", { jobId }, options);
  }

  /** `POST /jobs/{jobId}/addtaskcollection` — Adds a collection of tasks to the specified job. */
  taskAddCollection(jobId: string, options: RequestOptions = {}): Promise<BatchResult<JsonValue | undefined>> {
    return this.json("POST", "/jobs/{jobId}/addtaskcollection", { jobId }, options);
  }

  /** `POST /jobs/{jobId}/disable` — Disables the specified job, preventing new tasks from running. */
  jobDisable(jobId: string, options: RequestOptions = {}): Promise<BatchResult<JsonValue | undefined>> {
    return this.json("POST", "/jobs/{jobId}/disable", { jobId }, options);
  }

  /** `POST /jobs/{jobId}/enable` — Enables the specified job, allowing new tasks to run. */
  jobEnable(jobId: string, options: RequestOptions = {}): Promise<BatchResult<JsonValue | undefined>> {
    return this.json("POST", "/jobs/{jobId}/enable", { jobId }, options);
  }

  /** `GET /jobs/{jobId}/jobpreparationandreleasetaskstatus` — Lists Job Preparation and Release task status. */
  jobListPreparationAndReleaseTaskStatus(
    jobId: string,
    options: RequestOptions = {}
  ): Promise<BatchResult<JsonValue | undefined>> {
    return this.json("GET", "/jobs/{jobId}/jobpreparationandreleasetaskstatus", { jobId }, options);
  }

  /** `GET /jobs/{jobId}/tasks` — Lists all of the tasks associated with the specified job. */
  taskList(jobId: string, options: RequestOptions = {}): Promise<BatchResult<JsonValue | undefined>> {
    return this.json("GET", "/jobs/{jobId}/tasks", { jobId }, options);
  }

  /** `POST /jobs/{jobId}/tasks` — Adds a task to the specified job. */
  taskAdd(jobId: string, options: RequestOptions = {}): Promise<BatchResult<JsonValue | undefined>> {
    return this.json("POST", "/jobs/{jobId}/tasks", { jobId }, options);
  }

  /** `DELETE /jobs/{jobId}/tasks/{taskId}` — Deletes a task from the specified job. */
  taskDelete(jobId: string, taskId: string, options: RequestOptions = {}): Promise<BatchResult<JsonValue | undefined>> {
    return this.json("DELETE", "/jobs/{jobId}/tasks/{taskId}", { jobId, taskId }, options);
  }

  /** `GET /jobs/{jobId}/tasks/{taskId}` — Gets information about the specified task. */
  taskGet(jobId: string, taskId: string, options: RequestOptions = {}): Promise<BatchResult<JsonValue | undefined>> {
    return this.json("GET", "/jobs/{jobId}/tasks/{taskId}", { jobId, taskId }, options);
  }

  /** `PUT /jobs/{jobId}/tasks/{taskId}` — Updates the properties of the specified task. */
  taskUpdate(jobId: string, taskId: string, options: RequestOptions = {}): Promise<BatchResult<JsonValue | undefined>> {
    return this.json("PUT", "/jobs/{jobId}/tasks/{taskId}", { jobId, taskId }, options);
  }

  /** `GET /jobs/{jobId}/tasks/{taskId}/files` — Lists the files in a task directory. */
  fileListFromTask(
    jobId: string,
    taskId: string,
    options: RequestOptions = {}
  ): Promise<BatchResult<JsonValue | undefined>> {
    return this.json("GET", "/jobs/{jobId}/tasks/{taskId}/files", { jobId, taskId }, options);
  }

  /** `DELETE /jobs/{jobId}/tasks/{taskId}/files/{fileName}` — Deletes the specified task file. */
  fileDeleteFromTask(
    jobId: string,
    taskId: string,
    fileName: string,
    options: RequestOptions = {}
  ): Promise<BatchResult<JsonValue | undefined>> {
    return this.json("DELETE", "/jobs/{jobId}/tasks/{taskId}/files/{fileName}", { jobId, taskId, fileName }, options);
  }

  /** `GET /jobs/{jobId}/tasks/{taskId}/files/{fileName}` — Returns the content of the specified task file. */
  fileGetFromTask(
    jobId: string,
    taskId: string,
    fileName: string,
    options: RequestOptions = {}
  ): Promise<BatchResult<Blob | undefined>> {
    return this.blob("GET", "/jobs/{jobId}/tasks/{taskId}/files/{fileName}", { jobId, taskId, fileName }, options);
  }

  /** `HEAD /jobs/{jobId}/tasks/{taskId}/files/{fileName}` — Gets the properties of the specified task file. */
  fileGetNodeFilePropertiesFromTask(
    jobId: string,
    taskId: string,
    fileName: string,
    options: RequestOptions = {}
  ): Promise<BatchResult<undefined>> {
    return this.head("/jobs/{jobId}/tasks/{taskId}/files/{fileName}", { jobId, taskId, fileName }, options);
  }

  /** `GET /jobs/{jobId}/tasks/{taskId}/subtasksinfo` — Lists the subtasks of a multi-instance task. */
  taskListSubtasks(
    jobId: string,
    taskId: string,
    options: RequestOptions = {}
  ): Promise<BatchResult<JsonValue | undefined>> {
    return this.json("GET", "/jobs/{jobId}/tasks/{taskId}/subtasksinfo", { jobId, taskId }, options);
  }

  /** `POST /jobs/{jobId}/tasks/{taskId}/terminate` — Terminates the specified task. */
  taskTerminate(jobId: string, taskId: string, options: RequestOptions = {}): Promise<BatchResult<JsonValue | undefined>> {
    return this.json("POST", "/jobs/{jobId}/tasks/{taskId}/terminate", { jobId, taskId }, options);
  }

  /** `POST /jobs/{jobId}/terminate` — Terminates the specified job, marking it as completed. */
  jobTerminate(jobId: string, options: RequestOptions = {}): Promise<BatchResult<JsonValue | undefined>> {
    return this.json("POST", "/jobs/{jobId}/terminate", { jobId }, options);
  }

  /** `GET /jobschedules` — Lists all of the job schedules in the specified account. */
  jobScheduleList(options: RequestOptions = {}): Promise<BatchResult<JsonValue | undefined>> {
    return this.json("GET", "/jobschedules", {}, options);
  }

  /** `POST /jobschedules` — Adds a job schedule to the specified account. */
  jobScheduleAdd(options: RequestOptions = {}): Promise<BatchResult<JsonValue | undefined>> {
    return this.json("POST", "/jobschedules", {}, options);
  }

  /** `DELETE /jobschedules/{jobScheduleId}` — Deletes a job schedule from the specified account. */
  jobScheduleDelete(
    jobScheduleId: string,
    options: RequestOptions = {}
  ): Promise<BatchResult<JsonValue | undefined>> {
    return this.json("DELETE", "/jobschedules/{jobScheduleId}", { jobScheduleId }, options);
  }

  /** `GET /jobschedules/{jobScheduleId}` — Gets information about the specified job schedule. */
  jobScheduleGet(jobScheduleId: string, options: RequestOptions = {}): Promise<BatchResult<JsonValue | undefined>> {
    return this.json("GET", "/jobschedules/{jobScheduleId}", { jobScheduleId }, options);
  }

  /** `HEAD /jobschedules/{jobScheduleId}` — Checks the specified job schedule exists. */
  jobScheduleExists(jobScheduleId: string, options: RequestOptions = {}): Promise<BatchResult<undefined>> {
    return this.head("/jobschedules/{jobScheduleId}", { jobScheduleId }, options);
  }

  /** `PATCH /jobschedules/{jobScheduleId}` — Updates the properties of the specified job schedule. */
  jobSchedulePatch(
    jobScheduleId: string,
    options: RequestOptions = {}
  ): Promise<BatchResult<JsonValue | undefined>> {
    return this.json("PATCH", "/jobschedules/{jobScheduleId}", { jobScheduleId }, options);
  }

  /** `PUT /jobschedules/{jobScheduleId}` — Updates the properties of the specified job schedule. */
  jobScheduleUpdate(
    jobScheduleId: string,
    options: RequestOptions = {}
  ): Promise<BatchResult<JsonValue | undefined>> {
    return this.json("PUT", "/jobschedules/{jobScheduleId}", { jobScheduleId }, options);
  }

  /** `POST /jobschedules/{jobScheduleId}/disable` — Disables a job schedule. */
  jobScheduleDisable(
    jobScheduleId: string,
    options: RequestOptions = {}
  ): Promise<BatchResult<JsonValue | undefined>> {
    return this.json("POST", "/jobschedules/{jobScheduleId}/disable", { jobScheduleId }, options);
  }

  /** `POST /jobschedules/{jobScheduleId}/enable` — Enables a job schedule. */
  jobScheduleEnable(
    jobScheduleId: string,
    options: RequestOptions = {}
  ): Promise<BatchResult<JsonValue | undefined>> {
    return this.json("POST", "/jobschedules/{jobScheduleId}/enable", { jobScheduleId }, options);
  }

  /** `GET /jobschedules/{jobScheduleId}/jobs` — Lists the jobs created under the specified job schedule. */
  jobListFromJobSchedule(
    jobScheduleId: string,
    options: RequestOptions = {}
  ): Promise<BatchResult<JsonValue | undefined>> {
    return this.json("GET", "/jobschedules/{jobScheduleId}/jobs", { jobScheduleId }, options);
  }

  /** `POST /jobschedules/{jobScheduleId}/terminate` — Terminates a job schedule. */
  jobScheduleTerminate(
    jobScheduleId: string,
    options: RequestOptions = {}
  ): Promise<BatchResult<JsonValue | undefined>> {
    return this.json("POST", "/jobschedules/{jobScheduleId}/terminate", { jobScheduleId }, options);
  }

  /** `GET /lifetimejobstats` — Gets lifetime summary statistics for all of the jobs in the account. */
  jobGetAllJobsLifetimeStatistics(options: RequestOptions = {}): Promise<BatchResult<JsonValue | undefined>> {
    return this.json("GET", "/lifetimejobstats", {}, options);
  }

  /** `GET /lifetimepoolstats` — Gets lifetime summary statistics for all of the pools in the account. */
  poolGetAllPoolsLifetimeStatistics(options: RequestOptions = {}): Promise<BatchResult<JsonValue | undefined>> {
    return this.json("GET", "/lifetimepoolstats", {}, options);
  }

  /** `GET /nodeagentskus` — Lists all node agent SKUs supported by the Azure Batch service. */
  accountListNodeAgentSkus(options: RequestOptions = {}): Promise<BatchResult<JsonValue | undefined>> {
    return this.json("GET", "/nodeagentskus", {}, options);
  }

  /** `GET /pools` — Lists all of the pools in the specified account. */
  poolList(options: RequestOptions = {}): Promise<BatchResult<JsonValue | undefined>> {
    return this.json("GET", "/pools", {}, options);
  }

  /** `POST /pools` — Adds a pool to the specified account. */
  poolAdd(options: RequestOptions = {}): Promise<BatchResult<JsonValue | undefined>> {
    return this.json("POST", "/pools", {}, options);
  }

  /** `DELETE /pools/{poolId}` — Deletes a pool from the specified account. */
  poolDelete(poolId: string, options: RequestOptions = {}): Promise<BatchResult<JsonValue | undefined>> {
    return this.json("DELETE", "/pools/{poolId}", { poolId }, options);
  }

  /** `GET /pools/{poolId}` — Gets information about the specified pool. */
  poolGet(poolId: string, options: RequestOptions = {}): Promise<BatchResult<JsonValue | undefined>> {
    return this.json("GET", "/pools/{poolId}", { poolId }, options);
  }

  /** `HEAD /pools/{poolId}` — Gets basic properties of a pool. */
  poolExists(poolId: string, options: RequestOptions = {}): Promise<BatchResult<undefined>> {
    return this.head("/pools/{poolId}", { poolId }, options);
  }

  /** `PATCH /pools/{poolId}` — Updates the properties of a pool. */
  poolPatch(poolId: string, options: RequestOptions = {}): Promise<BatchResult<JsonValue | undefined>> {
    return this.json("PATCH", "/pools/{poolId}", { poolId }, options);
  }

  /** `POST /pools/{poolId}/disableautoscale` — Disables automatic scaling for a pool. */
  poolDisableAutoScale(poolId: string, options: RequestOptions = {}): Promise<BatchResult<JsonValue | undefined>> {
    return this.json("POST", "/pools/{poolId}/disableautoscale", { poolId }, options);
  }

  /** `POST /pools/{poolId}/enableautoscale` — Enables automatic scaling for a pool. */
  poolEnableAutoScale(poolId: string, options: RequestOptions = {}): Promise<BatchResult<JsonValue | undefined>> {
    return this.json("POST", "/pools/{poolId}/enableautoscale", { poolId }, options);
  }

  /** `POST /pools/{poolId}/evaluateautoscale` — Gets the result of evaluating an autoscale formula. */
  poolEvaluateAutoScale(poolId: string, options: RequestOptions = {}): Promise<BatchResult<JsonValue | undefined>> {
    return this.json("POST", "/pools/{poolId}/evaluateautoscale", { poolId }, options);
  }

  /** `GET /pools/{poolId}/nodes` — Lists the compute nodes in the specified pool. */
  computeNodeList(poolId: string, options: RequestOptions = {}): Promise<BatchResult<JsonValue | undefined>> {
    return this.json("GET", "/pools/{poolId}/nodes", { poolId }, options);
  }

  /** `GET /pools/{poolId}/nodes/{nodeId}` — Gets information about the specified compute node. */
  computeNodeGet(
    poolId: string,
    nodeId: string,
    options: RequestOptions = {}
  ): Promise<BatchResult<JsonValue | undefined>> {
    return this.json("GET", "/pools/{poolId}/nodes/{nodeId}", { poolId, nodeId }, options);
  }

  /** `POST /pools/{poolId}/nodes/{nodeId}/disablescheduling` — Disable task scheduling. */
  computeNodeDisableScheduling(
    poolId: string,
    nodeId: string,
    options: RequestOptions = {}
  ): Promise<BatchResult<JsonValue | undefined>> {
    return this.json("POST", "/pools/{poolId}/nodes/{nodeId}/disablescheduling", { poolId, nodeId }, options);
  }

  /** `POST /pools/{poolId}/nodes/{nodeId}/enablescheduling` — Enable task scheduling. */
  computeNodeEnableScheduling(
    poolId: string,
    nodeId: string,
    options: RequestOptions = {}
  ): Promise<BatchResult<JsonValue | undefined>> {
    return this.json("POST", "/pools/{poolId}/nodes/{nodeId}/enablescheduling", { poolId, nodeId }, options);
  }

  /** `GET /pools/{poolId}/nodes/{nodeId}/files` — Lists files in task directories on a node. */
  fileListFromComputeNode(
    poolId: string,
    nodeId: string,
    options: RequestOptions = {}
  ): Promise<BatchResult<JsonValue | undefined>> {
    return this.json("GET", "/pools/{poolId}/nodes/{nodeId}/files", { poolId, nodeId }, options);
  }

  /** `DELETE /pools/{poolId}/nodes/{nodeId}/files/{fileName}` — Deletes the specified node file. */
  fileDeleteFromComputeNode(
    poolId: string,
    nodeId: string,
    fileName: string,
    options: RequestOptions = {}
  ): Promise<BatchResult<JsonValue | undefined>> {
    return this.json(
      "DELETE",
      "/pools/{poolId}/nodes/{nodeId}/files/{fileName}",
      { poolId, nodeId, fileName },
      options
    );
  }

  /** `GET /pools/{poolId}/nodes/{nodeId}/files/{fileName}` — Returns the content of the specified node file. */
  fileGetFromComputeNode(
    poolId: string,
    nodeId: string,
    fileName: string,
    options: RequestOptions = {}
  ): Promise<BatchResult<Blob | undefined>> {
    return this.blob(
      "GET",
      "/pools/{poolId}/nodes/{nodeId}/files/{fileName}",
      { poolId, nodeId, fileName },
      options
    );
  }

  /** `HEAD /pools/{poolId}/nodes/{nodeId}/files/{fileName}` — Gets node file properties. */
  fileGetNodeFilePropertiesFromComputeNode(
    poolId: string,
    nodeId: string,
    fileName: string,
    options: RequestOptions = {}
  ): Promise<BatchResult<undefined>> {
    return this.head("/pools/{poolId}/nodes/{nodeId}/files/{fileName}", { poolId, nodeId, fileName }, options);
  }

  /** `GET /pools/{poolId}/nodes/{nodeId}/rdp` — Gets the Remote Desktop Protocol file for a node. */
  computeNodeGetRemoteDesktop(
    poolId: string,
    nodeId: string,
    options: RequestOptions = {}
  ): Promise<BatchResult<Blob | undefined>> {
    return this.blob("GET", "/pools/{poolId}/nodes/{nodeId}/rdp", { poolId, nodeId }, options);
  }

  /** `POST /pools/{poolId}/nodes/{nodeId}/reboot` — Restarts the specified compute node. */
  computeNodeReboot(
    poolId: string,
    nodeId: string,
    options: RequestOptions = {}
  ): Promise<BatchResult<JsonValue | undefined>> {
    return this.json("POST", "/pools/{poolId}/nodes/{nodeId}/reboot", { poolId, nodeId }, options);
  }

  /** `POST /pools/{poolId}/nodes/{nodeId}/reimage` — Reinstalls the operating system on a node. */
  computeNodeReimage(
    poolId: string,
    nodeId: string,
    options: RequestOptions = {}
  ): Promise<BatchResult<JsonValue | undefined>> {
    return this.json("POST", "/pools/{poolId}/nodes/{nodeId}/reimage", { poolId, nodeId }, options);
  }

  /** `GET /pools/{poolId}/nodes/{nodeId}/remoteloginsettings` — Gets remote login settings. */
  computeNodeGetRemoteLoginSettings(
    poolId: string,
    nodeId: string,
    options: RequestOptions = {}
  ): Promise<BatchResult<JsonValue | undefined>> {
    return this.json("GET", "/pools/{poolId}/nodes/{nodeId}/remoteloginsettings", { poolId, nodeId }, options);
  }

  /** `POST /pools/{poolId}/nodes/{nodeId}/users` — Adds a user account to the specified compute node. */
  computeNodeAddUser(
    poolId: string,
    nodeId: string,
    options: RequestOptions = {}
  ): Promise<BatchResult<JsonValue | undefined>> {
    return this.json("POST", "/pools/{poolId}/nodes/{nodeId}/users", { poolId, nodeId }, options);
  }

  /** `DELETE /pools/{poolId}/nodes/{nodeId}/users/{userName}` — Deletes a user account from a node. */
  computeNodeDeleteUser(
    poolId: string,
    nodeId: string,
    userName: string,
    options: RequestOptions = {}
  ): Promise<BatchResult<JsonValue | undefined>> {
    return this.json(
      "DELETE",
      "/pools/{poolId}/nodes/{nodeId}/users/{userName}",
      { poolId, nodeId, userName },
      options
    );
  }

  /** `PUT /pools/{poolId}/nodes/{nodeId}/users/{userName}` — Updates a user account on a node. */
  computeNodeUpdateUser(
    poolId: string,
    nodeId: string,
    userName: string,
    options: RequestOptions = {}
  ): Promise<BatchResult<JsonValue | undefined>> {
    return this.json("PUT", "/pools/{poolId}/nodes/{nodeId}/users/{userName}", { poolId, nodeId, userName }, options);
  }

  /** `POST /pools/{poolId}/removenodes` — Removes compute nodes from the specified pool. */
  poolRemoveNodes(poolId: string, options: RequestOptions = {}): Promise<BatchResult<JsonValue | undefined>> {
    return this.json("POST", "/pools/{poolId}/removenodes", { poolId }, options);
  }

  /** `POST /pools/{poolId}/resize` — Changes the number of compute nodes assigned to a pool. */
  poolResize(poolId: string, options: RequestOptions = {}): Promise<BatchResult<JsonValue | undefined>> {
    return this.json("POST", "/pools/{poolId}/resize", { poolId }, options);
  }

  /** `POST /pools/{poolId}/stopresize` — Stops an ongoing resize operation on the pool. */
  poolStopResize(poolId: string, options: RequestOptions = {}): Promise<BatchResult<JsonValue | undefined>> {
    return this.json("POST", "/pools/{poolId}/stopresize", { poolId }, options);
  }

  /** `POST /pools/{poolId}/updateproperties` — Updates the properties of a pool. */
  poolUpdateProperties(poolId: string, options: RequestOptions = {}): Promise<BatchResult<JsonValue | undefined>> {
    return this.json("POST", "/pools/{poolId}/updateproperties", { poolId }, options);
  }

  /** `POST /pools/{poolId}/upgradeos` — Upgrades the operating system of the specified pool. */
  poolUpgradeOS(poolId: string, options: RequestOptions = {}): Promise<BatchResult<JsonValue | undefined>> {
    return this.json("POST", "/pools/{poolId}/upgradeos", { poolId }, options);
  }

  /** `GET /poolusagemetrics` — Lists the usage metrics for the specified account. */
  poolListPoolUsageMetrics(options: RequestOptions = {}): Promise<BatchResult<JsonValue | undefined>> {
    return this.json("GET", "/poolusagemetrics", {}, options);
  }
}

/** Convenience factory mirroring `new BatchClient(options)`. */
export function createClient(options: ClientOptions = {}): BatchClient {
  return new BatchClient(options);
}
