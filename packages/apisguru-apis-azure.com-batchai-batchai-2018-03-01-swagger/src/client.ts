/**
 * Zero-dependency TypeScript SDK for the Azure Batch AI Management API (2018-03-01).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 * Every operation is one compact row in the route table below.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  apiVersion?: string;
  subscriptionId?: string;
}

export interface PagedParams {
  filter?: string;
  select?: string;
  maxResults?: number;
}

export interface SubscriptionScope {
  subscriptionId: string;
}

export interface ResourceGroupScope extends SubscriptionScope {
  resourceGroupName: string;
}

export interface ClusterScope extends ResourceGroupScope {
  clusterName: string;
}

export interface FileServerScope extends ResourceGroupScope {
  fileServerName: string;
}

export interface JobScope extends ResourceGroupScope {
  jobName: string;
}

export interface CreateClusterParams extends ClusterScope {
  body: unknown;
}

export interface UpdateClusterParams extends ClusterScope {
  body: unknown;
}

export interface CreateFileServerParams extends FileServerScope {
  body: unknown;
}

export interface CreateJobParams extends JobScope {
  body: unknown;
}

export interface ListOutputFilesParams extends JobScope {
  outputdirectoryid: string;
  directory?: string;
  linkexpiryinminutes?: number;
  maxResults?: number;
}

export interface Entity {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  tags?: Record<string, string>;
  properties?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface ListResult<T> {
  value?: T[];
  nextLink?: string;
}

export type One = Entity | undefined;
export type Many = ListResult<Entity> | undefined;

const S = "/subscriptions/{subscriptionId}";
const G = "/resourceGroups/{resourceGroupName}";
const B = "/providers/Microsoft.BatchAI";

const ROUTE_ROWS = [
  `GET ${B}/operations Operations_List`,
  `GET ${S}${B}/clusters Clusters_List`,
  `GET ${S}${B}/fileServers FileServers_List`,
  `GET ${S}${B}/jobs Jobs_List`,
  `GET ${S}${B}/locations/{location}/usages Usage_List`,
  `GET ${S}${G}${B}/clusters Clusters_ListByResourceGroup`,
  `DELETE ${S}${G}${B}/clusters/{clusterName} Clusters_Delete`,
  `GET ${S}${G}${B}/clusters/{clusterName} Clusters_Get`,
  `PATCH ${S}${G}${B}/clusters/{clusterName} Clusters_Update`,
  `PUT ${S}${G}${B}/clusters/{clusterName} Clusters_Create`,
  `POST ${S}${G}${B}/clusters/{clusterName}/listRemoteLoginInformation Clusters_ListRemoteLoginInformation`,
  `GET ${S}${G}${B}/fileServers FileServers_ListByResourceGroup`,
  `DELETE ${S}${G}${B}/fileServers/{fileServerName} FileServers_Delete`,
  `GET ${S}${G}${B}/fileServers/{fileServerName} FileServers_Get`,
  `PUT ${S}${G}${B}/fileServers/{fileServerName} FileServers_Create`,
  `GET ${S}${G}${B}/jobs Jobs_ListByResourceGroup`,
  `DELETE ${S}${G}${B}/jobs/{jobName} Jobs_Delete`,
  `GET ${S}${G}${B}/jobs/{jobName} Jobs_Get`,
  `PUT ${S}${G}${B}/jobs/{jobName} Jobs_Create`,
  `POST ${S}${G}${B}/jobs/{jobName}/listOutputFiles Jobs_ListOutputFiles`,
  `POST ${S}${G}${B}/jobs/{jobName}/listRemoteLoginInformation Jobs_ListRemoteLoginInformation`,
  `POST ${S}${G}${B}/jobs/{jobName}/terminate Jobs_Terminate`,
];

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = ROUTE_ROWS.map((row) => {
  const [method = "", path = "", operationId = ""] = row.split(" ");
  return { method, path, operationId };
});

const routeFor = (operationId: string): SdkEndpoint =>
  SDK_ENDPOINTS.find((entry) => entry.operationId === operationId) ?? SDK_ENDPOINTS[0]!;

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-03-01";
const QUERY_NAMES: Record<string, string> = { filter: "$filter", select: "$select", maxResults: "maxresults" };

export function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (raw.length === 0 || raw.includes("..") || raw.includes("\\") || /[\r\n\u0000]/.test(raw) || /%2e/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

export function buildPath(template: string, params: Record<string, string>): string {
  const resolved = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(value);
  });
  const normalized = resolved.replace(/\/{2,}/g, "/");
  return normalized.startsWith("/") ? normalized : `/${normalized}`;
}

function requireValue(name: string, value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${name} is required`);
  }
  return value;
}

const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

type Query = Record<string, string | number | undefined>;

export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.status = status;
    this.body = body;
  }
}

export class BatchAIClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
  }

  private subscription(id: string | undefined): string {
    return requireValue("subscriptionId", id || this.subscriptionId || "");
  }

  private buildUrl(path: string, query: Query): string {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const url = new URL(`${base.origin}${base.pathname.replace(/\/+$/, "")}${path}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url.toString();
  }

  private async request<T>(method: string, path: string, query: Query, body?: unknown): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        if (/[\r\n]/.test(value)) {
          throw new Error("Invalid CRLF sequence in header value");
        }
        headers.set(key, value);
      }
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        let parsed: unknown;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable = response.status === 429 || response.status >= 502;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") || 0);
          await delay(retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw new Error("Request failed");
  }

  async exec<T = unknown>(operationId: string, params: object = {}): Promise<T> {
    const route = routeFor(operationId);
    const values: Record<string, string> = {};
    const query: Query = {};
    for (const [key, value] of Object.entries(params)) {
      if (key === "body" || (typeof value !== "string" && typeof value !== "number")) continue;
      if (route.path.includes(`{${key}}`)) {
        values[key] = String(value);
      } else {
        query[QUERY_NAMES[key] ?? key] = value;
      }
    }
    if (route.path.includes("{subscriptionId}")) {
      values.subscriptionId = this.subscription(values.subscriptionId);
    }
    const body = (params as { body?: unknown }).body;
    return this.request<T>(route.method, buildPath(route.path, values), query, body);
  }

  listOperations(): Promise<Many> {
    return this.exec<Many>("Operations_List");
  }

  listClusters(params: SubscriptionScope & PagedParams): Promise<Many> {
    return this.exec<Many>("Clusters_List", params);
  }

  listFileServers(params: SubscriptionScope & PagedParams): Promise<Many> {
    return this.exec<Many>("FileServers_List", params);
  }

  listJobs(params: SubscriptionScope & PagedParams): Promise<Many> {
    return this.exec<Many>("Jobs_List", params);
  }

  listUsages(params: SubscriptionScope & { location: string }): Promise<Many> {
    return this.exec<Many>("Usage_List", params);
  }

  listClustersByResourceGroup(params: ResourceGroupScope & PagedParams): Promise<Many> {
    return this.exec<Many>("Clusters_ListByResourceGroup", params);
  }

  deleteCluster(params: ClusterScope): Promise<void> {
    return this.exec<void>("Clusters_Delete", params);
  }

  getCluster(params: ClusterScope): Promise<One> {
    return this.exec<One>("Clusters_Get", params);
  }

  updateCluster(params: UpdateClusterParams): Promise<One> {
    return this.exec<One>("Clusters_Update", params);
  }

  createCluster(params: CreateClusterParams): Promise<One> {
    return this.exec<One>("Clusters_Create", params);
  }

  listClusterRemoteLoginInformation(params: ClusterScope): Promise<Many> {
    return this.exec<Many>("Clusters_ListRemoteLoginInformation", params);
  }

  listFileServersByResourceGroup(params: ResourceGroupScope & PagedParams): Promise<Many> {
    return this.exec<Many>("FileServers_ListByResourceGroup", params);
  }

  deleteFileServer(params: FileServerScope): Promise<void> {
    return this.exec<void>("FileServers_Delete", params);
  }

  getFileServer(params: FileServerScope): Promise<One> {
    return this.exec<One>("FileServers_Get", params);
  }

  createFileServer(params: CreateFileServerParams): Promise<One> {
    return this.exec<One>("FileServers_Create", params);
  }

  listJobsByResourceGroup(params: ResourceGroupScope & PagedParams): Promise<Many> {
    return this.exec<Many>("Jobs_ListByResourceGroup", params);
  }

  deleteJob(params: JobScope): Promise<void> {
    return this.exec<void>("Jobs_Delete", params);
  }

  getJob(params: JobScope): Promise<One> {
    return this.exec<One>("Jobs_Get", params);
  }

  createJob(params: CreateJobParams): Promise<One> {
    return this.exec<One>("Jobs_Create", params);
  }

  listOutputFiles(params: ListOutputFilesParams): Promise<Many> {
    requireValue("outputdirectoryid", params.outputdirectoryid);
    return this.exec<Many>("Jobs_ListOutputFiles", params);
  }

  listJobRemoteLoginInformation(params: JobScope): Promise<Many> {
    return this.exec<Many>("Jobs_ListRemoteLoginInformation", params);
  }

  terminateJob(params: JobScope): Promise<void> {
    return this.exec<void>("Jobs_Terminate", params);
  }
}

export function createClient(options: ClientOptions = {}): BatchAIClient {
  return new BatchAIClient(options);
}
