/**
 * Zero-dependency TypeScript SDK for the Azure Batch AI Management API
 * (`apisguru-apis-azure.com-batchai-batchai-2018-05-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const WORKSPACES =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/workspaces";
const WORKSPACE = `${WORKSPACES}/{workspaceName}`;
const CLUSTERS = `${WORKSPACE}/clusters`;
const CLUSTER = `${CLUSTERS}/{clusterName}`;
const EXPERIMENTS = `${WORKSPACE}/experiments`;
const EXPERIMENT = `${EXPERIMENTS}/{experimentName}`;
const JOBS = `${EXPERIMENT}/jobs`;
const JOB = `${JOBS}/{jobName}`;
const FILE_SERVERS = `${WORKSPACE}/fileServers`;
const FILE_SERVER = `${FILE_SERVERS}/{fileServerName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.BatchAI/operations", operationId: "Operations_List" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.BatchAI/locations/{location}/usages",
    operationId: "Usages_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.BatchAI/workspaces",
    operationId: "Workspaces_List",
  },
  { method: "GET", path: WORKSPACES, operationId: "Workspaces_ListByResourceGroup" },
  { method: "DELETE", path: WORKSPACE, operationId: "Workspaces_Delete" },
  { method: "GET", path: WORKSPACE, operationId: "Workspaces_Get" },
  { method: "PATCH", path: WORKSPACE, operationId: "Workspaces_Update" },
  { method: "PUT", path: WORKSPACE, operationId: "Workspaces_Create" },
  { method: "GET", path: CLUSTERS, operationId: "Clusters_ListByWorkspace" },
  { method: "DELETE", path: CLUSTER, operationId: "Clusters_Delete" },
  { method: "GET", path: CLUSTER, operationId: "Clusters_Get" },
  { method: "PATCH", path: CLUSTER, operationId: "Clusters_Update" },
  { method: "PUT", path: CLUSTER, operationId: "Clusters_Create" },
  {
    method: "POST",
    path: `${CLUSTER}/listRemoteLoginInformation`,
    operationId: "Clusters_ListRemoteLoginInformation",
  },
  { method: "GET", path: EXPERIMENTS, operationId: "Experiments_ListByWorkspace" },
  { method: "DELETE", path: EXPERIMENT, operationId: "Experiments_Delete" },
  { method: "GET", path: EXPERIMENT, operationId: "Experiments_Get" },
  { method: "PUT", path: EXPERIMENT, operationId: "Experiments_Create" },
  { method: "GET", path: JOBS, operationId: "Jobs_ListByExperiment" },
  { method: "DELETE", path: JOB, operationId: "Jobs_Delete" },
  { method: "GET", path: JOB, operationId: "Jobs_Get" },
  { method: "PUT", path: JOB, operationId: "Jobs_Create" },
  { method: "POST", path: `${JOB}/listOutputFiles`, operationId: "Jobs_ListOutputFiles" },
  { method: "POST", path: `${JOB}/listRemoteLoginInformation`, operationId: "Jobs_ListRemoteLoginInformation" },
  { method: "POST", path: `${JOB}/terminate`, operationId: "Jobs_Terminate" },
  { method: "GET", path: FILE_SERVERS, operationId: "FileServers_ListByWorkspace" },
  { method: "DELETE", path: FILE_SERVER, operationId: "FileServers_Delete" },
  { method: "GET", path: FILE_SERVER, operationId: "FileServers_Get" },
  { method: "PUT", path: FILE_SERVER, operationId: "FileServers_Create" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A decoded JSON object returned by the Batch AI service. */
export type JsonObject = Record<string, unknown>;

/** An Azure proxy resource envelope. */
export interface BatchAiResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Record<string, string>;
  readonly properties?: JsonObject;
}

/** A paged collection returned by the Batch AI service. */
export interface ListResult<T = BatchAiResource> {
  readonly value?: T[];
  readonly nextLink?: string;
}

/** SSH login details of a compute node. */
export interface RemoteLoginInformation {
  readonly nodeId?: string;
  readonly ipAddress?: string;
  readonly port?: number;
}

/** A single compute resource usage record. */
export interface Usage {
  readonly currentValue?: number;
  readonly limit?: number;
  readonly name?: { value?: string; localizedValue?: string };
  readonly unit?: string;
}

/** A REST API operation supported by the provider. */
export interface Operation {
  readonly name?: string;
  readonly origin?: string;
  readonly display?: JsonObject;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** Management endpoint, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Azure subscription id used for `{subscriptionId}` path parameters. */
  subscriptionId?: string;
  /** OAuth2 bearer token sent in the `Authorization` header. */
  token?: string;
  /** API version query parameter (default `2018-05-01`). */
  apiVersion?: string;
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

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Path parameters carrying an optional subscription override. */
export interface SubscriptionParams {
  subscriptionId?: string;
}

/** Path parameters for a single workspace. */
export interface WorkspaceParams extends SubscriptionParams {
  resourceGroupName: string;
  workspaceName: string;
}

/** Path parameters for a single cluster. */
export interface ClusterParams extends WorkspaceParams {
  clusterName: string;
}

/** Path parameters for a single experiment. */
export interface ExperimentParams extends WorkspaceParams {
  experimentName: string;
}

/** Path parameters for a single job. */
export interface JobParams extends ExperimentParams {
  jobName: string;
}

/** Path parameters for a single file server. */
export interface FileServerParams extends WorkspaceParams {
  fileServerName: string;
}

/** Parameters for `Usages_List`. */
export interface UsagesParams extends SubscriptionParams {
  location: string;
}

/** Parameters accepted by list operations that support paging. */
export interface ListParams {
  maxResults?: number;
}

/** Parameters for `Jobs_ListOutputFiles`. */
export interface ListOutputFilesParams extends JobParams, ListParams {
  outputDirectoryId: string;
  directory?: string;
  linkExpiryInMinutes?: number;
}

/** Path parameters for the subscription-scoped workspace list. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-05-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

function fillPath(template: string, params: Record<string, string | undefined>): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match: string, key: string) => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

function toPathParams(params: object): Record<string, string | undefined> {
  const out: Record<string, string | undefined> = {};
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === "string") {
      out[key] = value;
    }
  }
  return out;
}

/**
 * Typed client for the Azure Batch AI Management API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, token });
 * const workspaces = await client.workspacesListByResourceGroup({ resourceGroupName: "rg" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly subscriptionId: string | undefined;
  private readonly token: string | undefined;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId;
    this.token = options.token;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 100;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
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

  /** `GET /providers/Microsoft.BatchAI/operations` — list provider operations. */
  async operationsList(options: RequestOptions = {}): Promise<ListResult<Operation>> {
    return this.request<ListResult<Operation>>("GET", "/providers/Microsoft.BatchAI/operations", {}, undefined, options);
  }

  /** `GET .../locations/{location}/usages` — quota and usage for a location. */
  async usagesList(params: UsagesParams, options: RequestOptions = {}): Promise<ListResult<Usage>> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.BatchAI/locations/{location}/usages", {
      subscriptionId: params.subscriptionId ?? this.subscriptionId,
      location: params.location,
    });
    return this.request<ListResult<Usage>>("GET", path, {}, undefined, options);
  }

  /** `GET .../providers/Microsoft.BatchAI/workspaces` — workspaces in a subscription. */
  async workspacesList(params: ListParams & SubscriptionParams = {}, options: RequestOptions = {}): Promise<ListResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.BatchAI/workspaces", {
      subscriptionId: params.subscriptionId ?? this.subscriptionId,
    });
    return this.request<ListResult>("GET", path, { maxresults: params.maxResults }, undefined, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/workspaces`. */
  async workspacesListByResourceGroup(
    params: ResourceGroupParams & ListParams,
    options: RequestOptions = {}
  ): Promise<ListResult> {
    const path = fillPath(WORKSPACES, this.pathParams(params));
    return this.request<ListResult>("GET", path, { maxresults: params.maxResults }, undefined, options);
  }

  /** `DELETE .../workspaces/{workspaceName}`. */
  async workspacesDelete(params: WorkspaceParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", fillPath(WORKSPACE, this.pathParams(params)), {}, undefined, options);
  }

  /** `GET .../workspaces/{workspaceName}`. */
  async workspacesGet(params: WorkspaceParams, options: RequestOptions = {}): Promise<BatchAiResource> {
    return this.request<BatchAiResource>("GET", fillPath(WORKSPACE, this.pathParams(params)), {}, undefined, options);
  }

  /** `PATCH .../workspaces/{workspaceName}`. */
  async workspacesUpdate(
    params: WorkspaceParams & { body: { tags?: Record<string, string> } },
    options: RequestOptions = {}
  ): Promise<BatchAiResource> {
    return this.request<BatchAiResource>(
      "PATCH",
      fillPath(WORKSPACE, this.pathParams(params)),
      {},
      params.body,
      options
    );
  }

  /** `PUT .../workspaces/{workspaceName}`. */
  async workspacesCreate(
    params: WorkspaceParams & { body: { location: string; tags?: Record<string, string> } },
    options: RequestOptions = {}
  ): Promise<BatchAiResource> {
    return this.request<BatchAiResource>("PUT", fillPath(WORKSPACE, this.pathParams(params)), {}, params.body, options);
  }

  /** `GET .../workspaces/{workspaceName}/clusters`. */
  async clustersListByWorkspace(params: WorkspaceParams & ListParams, options: RequestOptions = {}): Promise<ListResult> {
    const path = fillPath(CLUSTERS, this.pathParams(params));
    return this.request<ListResult>("GET", path, { maxresults: params.maxResults }, undefined, options);
  }

  /** `DELETE .../clusters/{clusterName}`. */
  async clustersDelete(params: ClusterParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", fillPath(CLUSTER, this.pathParams(params)), {}, undefined, options);
  }

  /** `GET .../clusters/{clusterName}`. */
  async clustersGet(params: ClusterParams, options: RequestOptions = {}): Promise<BatchAiResource> {
    return this.request<BatchAiResource>("GET", fillPath(CLUSTER, this.pathParams(params)), {}, undefined, options);
  }

  /** `PATCH .../clusters/{clusterName}`. */
  async clustersUpdate(params: ClusterParams & { body: JsonObject }, options: RequestOptions = {}): Promise<BatchAiResource> {
    return this.request<BatchAiResource>("PATCH", fillPath(CLUSTER, this.pathParams(params)), {}, params.body, options);
  }

  /** `PUT .../clusters/{clusterName}`. */
  async clustersCreate(params: ClusterParams & { body: JsonObject }, options: RequestOptions = {}): Promise<BatchAiResource> {
    return this.request<BatchAiResource>("PUT", fillPath(CLUSTER, this.pathParams(params)), {}, params.body, options);
  }

  /** `POST .../clusters/{clusterName}/listRemoteLoginInformation`. */
  async clustersListRemoteLoginInformation(
    params: ClusterParams,
    options: RequestOptions = {}
  ): Promise<ListResult<RemoteLoginInformation>> {
    return this.request<ListResult<RemoteLoginInformation>>(
      "POST",
      fillPath(`${CLUSTER}/listRemoteLoginInformation`, this.pathParams(params)),
      {},
      undefined,
      options
    );
  }

  /** `GET .../workspaces/{workspaceName}/experiments`. */
  async experimentsListByWorkspace(
    params: WorkspaceParams & ListParams,
    options: RequestOptions = {}
  ): Promise<ListResult> {
    const path = fillPath(EXPERIMENTS, this.pathParams(params));
    return this.request<ListResult>("GET", path, { maxresults: params.maxResults }, undefined, options);
  }

  /** `DELETE .../experiments/{experimentName}`. */
  async experimentsDelete(params: ExperimentParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", fillPath(EXPERIMENT, this.pathParams(params)), {}, undefined, options);
  }

  /** `GET .../experiments/{experimentName}`. */
  async experimentsGet(params: ExperimentParams, options: RequestOptions = {}): Promise<BatchAiResource> {
    return this.request<BatchAiResource>("GET", fillPath(EXPERIMENT, this.pathParams(params)), {}, undefined, options);
  }

  /** `PUT .../experiments/{experimentName}`. */
  async experimentsCreate(params: ExperimentParams, options: RequestOptions = {}): Promise<BatchAiResource> {
    return this.request<BatchAiResource>("PUT", fillPath(EXPERIMENT, this.pathParams(params)), {}, undefined, options);
  }

  /** `GET .../experiments/{experimentName}/jobs`. */
  async jobsListByExperiment(params: ExperimentParams & ListParams, options: RequestOptions = {}): Promise<ListResult> {
    const path = fillPath(JOBS, this.pathParams(params));
    return this.request<ListResult>("GET", path, { maxresults: params.maxResults }, undefined, options);
  }

  /** `DELETE .../jobs/{jobName}`. */
  async jobsDelete(params: JobParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", fillPath(JOB, this.pathParams(params)), {}, undefined, options);
  }

  /** `GET .../jobs/{jobName}`. */
  async jobsGet(params: JobParams, options: RequestOptions = {}): Promise<BatchAiResource> {
    return this.request<BatchAiResource>("GET", fillPath(JOB, this.pathParams(params)), {}, undefined, options);
  }

  /** `PUT .../jobs/{jobName}`. */
  async jobsCreate(params: JobParams & { body: JsonObject }, options: RequestOptions = {}): Promise<BatchAiResource> {
    return this.request<BatchAiResource>("PUT", fillPath(JOB, this.pathParams(params)), {}, params.body, options);
  }

  /** `POST .../jobs/{jobName}/listOutputFiles`. */
  async jobsListOutputFiles(params: ListOutputFilesParams, options: RequestOptions = {}): Promise<ListResult> {
    const path = fillPath(`${JOB}/listOutputFiles`, this.pathParams(params));
    return this.request<ListResult>(
      "POST",
      path,
      {
        outputdirectoryid: params.outputDirectoryId,
        directory: params.directory,
        linkexpiryinminutes: params.linkExpiryInMinutes,
        maxresults: params.maxResults,
      },
      undefined,
      options
    );
  }

  /** `POST .../jobs/{jobName}/listRemoteLoginInformation`. */
  async jobsListRemoteLoginInformation(
    params: JobParams,
    options: RequestOptions = {}
  ): Promise<ListResult<RemoteLoginInformation>> {
    return this.request<ListResult<RemoteLoginInformation>>(
      "POST",
      fillPath(`${JOB}/listRemoteLoginInformation`, this.pathParams(params)),
      {},
      undefined,
      options
    );
  }

  /** `POST .../jobs/{jobName}/terminate`. */
  async jobsTerminate(params: JobParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", fillPath(`${JOB}/terminate`, this.pathParams(params)), {}, undefined, options);
  }

  /** `GET .../workspaces/{workspaceName}/fileServers`. */
  async fileServersListByWorkspace(
    params: WorkspaceParams & ListParams,
    options: RequestOptions = {}
  ): Promise<ListResult> {
    const path = fillPath(FILE_SERVERS, this.pathParams(params));
    return this.request<ListResult>("GET", path, { maxresults: params.maxResults }, undefined, options);
  }

  /** `DELETE .../fileServers/{fileServerName}`. */
  async fileServersDelete(params: FileServerParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", fillPath(FILE_SERVER, this.pathParams(params)), {}, undefined, options);
  }

  /** `GET .../fileServers/{fileServerName}`. */
  async fileServersGet(params: FileServerParams, options: RequestOptions = {}): Promise<BatchAiResource> {
    return this.request<BatchAiResource>("GET", fillPath(FILE_SERVER, this.pathParams(params)), {}, undefined, options);
  }

  /** `PUT .../fileServers/{fileServerName}`. */
  async fileServersCreate(
    params: FileServerParams & { body: JsonObject },
    options: RequestOptions = {}
  ): Promise<BatchAiResource> {
    return this.request<BatchAiResource>("PUT", fillPath(FILE_SERVER, this.pathParams(params)), {}, params.body, options);
  }

  private pathParams(params: object & SubscriptionParams): Record<string, string | undefined> {
    const record = toPathParams(params);
    record.subscriptionId = params.subscriptionId ?? this.subscriptionId;
    return record;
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
        if (this.token !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.token}`));
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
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
