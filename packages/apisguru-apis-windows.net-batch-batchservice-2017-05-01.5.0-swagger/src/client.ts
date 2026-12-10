/**
 * Zero-dependency TypeScript SDK for the Azure Batch service
 * (`apisguru-apis-windows.net-batch-batchservice-2017-05-01.5.0-swagger`).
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
export const SDK_ENDPOINTS = [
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
    path: "/jobs/{jobId}/tasks/{taskId}/files/{filePath}",
    operationId: "File_DeleteFromTask",
  },
  { method: "GET", path: "/jobs/{jobId}/tasks/{taskId}/files/{filePath}", operationId: "File_GetFromTask" },
  {
    method: "HEAD",
    path: "/jobs/{jobId}/tasks/{taskId}/files/{filePath}",
    operationId: "File_GetPropertiesFromTask",
  },
  { method: "POST", path: "/jobs/{jobId}/tasks/{taskId}/reactivate", operationId: "Task_Reactivate" },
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
  { method: "GET", path: "/lifetimejobstats", operationId: "Job_GetAllLifetimeStatistics" },
  { method: "GET", path: "/lifetimepoolstats", operationId: "Pool_GetAllLifetimeStatistics" },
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
    path: "/pools/{poolId}/nodes/{nodeId}/files/{filePath}",
    operationId: "File_DeleteFromComputeNode",
  },
  {
    method: "GET",
    path: "/pools/{poolId}/nodes/{nodeId}/files/{filePath}",
    operationId: "File_GetFromComputeNode",
  },
  {
    method: "HEAD",
    path: "/pools/{poolId}/nodes/{nodeId}/files/{filePath}",
    operationId: "File_GetPropertiesFromComputeNode",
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
  { method: "GET", path: "/poolusagemetrics", operationId: "Pool_ListUsageMetrics" },
] as const satisfies readonly EndpointSpec[];

/** Union of every operation id implemented by this SDK. */
export type OperationId = (typeof SDK_ENDPOINTS)[number]["operationId"];

const ENDPOINT_INDEX: ReadonlyMap<string, EndpointSpec> = new Map(
  SDK_ENDPOINTS.map((endpoint): [string, EndpointSpec] => [endpoint.operationId, endpoint])
);

/** Look up one operation descriptor by id. */
export function findEndpoint(operationId: OperationId): EndpointSpec | undefined {
  return ENDPOINT_INDEX.get(operationId);
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Per-call parameters for {@link OrchidClient.call}. */
export interface OperationParams {
  /** Values substituted into `{placeholders}` of the operation path. */
  readonly path?: Readonly<Record<string, PathValue>>;
  /** Query-string parameters (plus `api-version`, added automatically). */
  readonly query?: Readonly<Record<string, QueryValue>>;
  /** JSON request body for operations that accept one. */
  readonly body?: unknown;
  /** Extra request headers. */
  readonly headers?: Readonly<Record<string, string>>;
  /** Cancellation signal forwarded to `fetch`. */
  readonly signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://batch.core.windows.net`. */
  baseUrl?: string;
  /** `api-version` query value (default `2017-05-01.5.0`). */
  apiVersion?: string;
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

/** Shape of the `BatchError` payload returned by the service on failure. */
export interface BatchErrorBody {
  readonly code?: string;
  readonly message?: { readonly lang?: string; readonly value?: string };
  readonly values?: readonly { readonly key?: string; readonly value?: string }[];
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class BatchApiError extends Error {
  readonly status: number;
  readonly code: string | undefined;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "BatchApiError";
    this.status = status;
    this.code = extractErrorCode(body);
    this.body = body;
  }
}

/** Standard OData list envelope used by most Batch collection operations. */
export interface ListResult<T> {
  readonly "odata.nextLink"?: string;
  readonly value?: readonly T[];
}

/** A name-value pair attached to a Batch resource. */
export interface MetadataItem {
  readonly name: string;
  readonly value: string;
}

/** Subset of the `CloudPool` resource. */
export interface PoolSummary {
  readonly id?: string;
  readonly displayName?: string;
  readonly vmSize?: string;
  readonly state?: string;
  readonly allocationState?: string;
  readonly currentDedicatedNodes?: number;
  readonly targetDedicatedNodes?: number;
  readonly enableAutoScale?: boolean;
}

/** Subset of the `CloudJob` resource. */
export interface JobSummary {
  readonly id?: string;
  readonly displayName?: string;
  readonly state?: string;
  readonly priority?: number;
  readonly poolInfo?: { readonly poolId?: string };
}

/** Subset of the `CloudTask` resource. */
export interface TaskSummary {
  readonly id?: string;
  readonly displayName?: string;
  readonly state?: string;
  readonly commandLine?: string;
}

/** Subset of the `ComputeNode` resource. */
export interface ComputeNodeSummary {
  readonly id?: string;
  readonly state?: string;
  readonly ipAddress?: string;
  readonly schedulingState?: string;
  readonly vmSize?: string;
}

/** One `PoolUsageMetrics` aggregation interval. */
export interface PoolUsageMetrics {
  readonly poolId: string;
  readonly startTime: string;
  readonly endTime: string;
  readonly vmSize: string;
  readonly totalCoreHours: number;
  readonly dataIngressGiB: number;
  readonly dataEgressGiB: number;
}

/** Result of evaluating an autoscale formula. */
export interface AutoScaleRun {
  readonly results?: string;
  readonly timestamp: string;
  readonly error?: { readonly code?: string; readonly message?: string };
}

/** Remote login settings for a compute node. */
export interface ComputeNodeGetRemoteLoginSettingsResult {
  readonly remoteLoginIPAddress: string;
  readonly remoteLoginPort: number;
}

/** Typed method surface: one callable per OpenAPI operation. */
export type OperationApi = {
  readonly [K in OperationId]: <T = unknown>(params?: OperationParams) => Promise<T>;
};

const DEFAULT_BASE_URL = "https://batch.core.windows.net";
const DEFAULT_API_VERSION = "2017-05-01.5.0";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);

function extractErrorCode(body: unknown): string | undefined {
  if (typeof body === "object" && body !== null && "code" in body) {
    const code = (body as { code?: unknown }).code;
    if (typeof code === "string") {
      return code;
    }
  }
  return undefined;
}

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

function fillPath(template: string, params: Readonly<Record<string, PathValue>>): string {
  return template.replace(/\{([^{}]+)\}/g, (_match: string, name: string): string => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    const text = String(value);
    if (/[\r\n]/.test(text)) {
      throw new Error(`Invalid CRLF sequence in path parameter: ${name}`);
    }
    return encodeURIComponent(text);
  });
}

function createOperationApi(client: OrchidClient): OperationApi {
  const methods: Record<string, (params?: OperationParams) => Promise<unknown>> = {};
  for (const endpoint of SDK_ENDPOINTS) {
    methods[endpoint.operationId] = (params?: OperationParams) => client.call(endpoint.operationId, params);
  }
  return methods as OperationApi;
}

/**
 * Typed client for the Azure Batch service.
 *
 * @example
 * const client = new OrchidClient();
 * const pools = await client.listPools();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly api: OperationApi;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.api = createOperationApi(this);
  }

  /** Build a URL for a known endpoint path, guarding against SSRF and traversal. */
  buildUrl(path: string, query: Readonly<Record<string, QueryValue>> = {}): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const baseUrl = new URL(base);
    if (baseUrl.protocol !== "https:" && baseUrl.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${baseUrl.protocol}`);
    }
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.origin !== baseUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const basePath = baseUrl.pathname.replace(/\/+$/, "");
    if (basePath && url.pathname !== basePath && !url.pathname.startsWith(`${basePath}/`)) {
      throw new Error("Path traversal outside base path blocked");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Execute one OpenAPI operation by id. */
  async call<T = unknown>(operationId: OperationId, params: OperationParams = {}): Promise<T> {
    const endpoint = ENDPOINT_INDEX.get(operationId);
    if (!endpoint) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    const path = fillPath(endpoint.path, params.path ?? {});
    return this.request<T>(endpoint.method, path, params);
  }

  /** `GET /pools` */
  listPools(params: OperationParams = {}): Promise<ListResult<PoolSummary>> {
    return this.call("Pool_List", params);
  }

  /** `GET /pools/{poolId}` */
  getPool(poolId: string, params: OperationParams = {}): Promise<PoolSummary> {
    return this.call("Pool_Get", { ...params, path: { ...params.path, poolId } });
  }

  /** `GET /jobs` */
  listJobs(params: OperationParams = {}): Promise<ListResult<JobSummary>> {
    return this.call("Job_List", params);
  }

  /** `GET /jobs/{jobId}/tasks` */
  listTasks(jobId: string, params: OperationParams = {}): Promise<ListResult<TaskSummary>> {
    return this.call("Task_List", { ...params, path: { ...params.path, jobId } });
  }

  /** `GET /jobs/{jobId}/tasks/{taskId}` */
  getTask(jobId: string, taskId: string, params: OperationParams = {}): Promise<TaskSummary> {
    return this.call("Task_Get", { ...params, path: { ...params.path, jobId, taskId } });
  }

  /** `POST /jobs/{jobId}/tasks` */
  addTask(jobId: string, body: unknown, params: OperationParams = {}): Promise<void> {
    return this.call("Task_Add", { ...params, path: { ...params.path, jobId }, body });
  }

  /** `POST /jobs/{jobId}/terminate` */
  terminateJob(jobId: string, params: OperationParams = {}): Promise<void> {
    return this.call("Job_Terminate", { ...params, path: { ...params.path, jobId } });
  }

  /** `GET /pools/{poolId}/nodes` */
  listNodes(poolId: string, params: OperationParams = {}): Promise<ListResult<ComputeNodeSummary>> {
    return this.call("ComputeNode_List", { ...params, path: { ...params.path, poolId } });
  }

  /** `GET /pools/{poolId}/nodes/{nodeId}/remoteloginsettings` */
  getRemoteLoginSettings(
    poolId: string,
    nodeId: string,
    params: OperationParams = {}
  ): Promise<ComputeNodeGetRemoteLoginSettingsResult> {
    return this.call("ComputeNode_GetRemoteLoginSettings", {
      ...params,
      path: { ...params.path, poolId, nodeId },
    });
  }

  /** `GET /poolusagemetrics` */
  listPoolUsageMetrics(params: OperationParams = {}): Promise<ListResult<PoolUsageMetrics>> {
    return this.call("Pool_ListUsageMetrics", params);
  }

  private async request<T>(method: string, path: string, params: OperationParams): Promise<T> {
    const query: Record<string, QueryValue> = { ...params.query };
    if (query["api-version"] === undefined) {
      query["api-version"] = this.apiVersion;
    }
    const url = this.buildUrl(path, query);
    const hasBody = params.body !== undefined && method !== "GET" && method !== "HEAD";

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      params.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(params.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        let body: string | undefined;
        if (hasBody) {
          headers.set("Content-Type", "application/json; odata=minimalmetadata");
          body = JSON.stringify(params.body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body,
          signal: controller.signal,
        });

        if (response.ok) {
          return await this.parseResponse<T>(response);
        }

        const text = await response.text();
        const parsed = parseLoose(text);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new BatchApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof BatchApiError) {
          throw error;
        }
        if (attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        params.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  private async parseResponse<T>(response: Response): Promise<T> {
    const text = await response.text();
    if (text.length === 0) {
      return undefined as unknown as T;
    }
    const contentType = response.headers.get("Content-Type") ?? "";
    if (contentType.includes("json")) {
      try {
        return JSON.parse(text) as T;
      } catch {
        throw new BatchApiError("Malformed JSON response", response.status, text);
      }
    }
    return text as unknown as T;
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

function parseLoose(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
