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
  token?: string;
  refreshToken?: () => Promise<string>;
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

const routeFor = (operationId: string): SdkEndpoint => {
  const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  if (!found) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return found;
};

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-03-01";
const QUERY_NAMES: Record<string, string> = { filter: "$filter", select: "$select", maxResults: "maxresults" };
const MAX_PATH_PARAM_LENGTH = 1024;
const MAX_PAYLOAD_DEPTH = 12;
const BLOCKED_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const ENCODED_TRAVERSAL = /%2e|%2f|%5c/i;
const URL_SYNTAX = /[:?#@]/;

const SECRET_PATTERNS: readonly RegExp[] = [
  /(bearer\s+)[A-Za-z0-9._~+/=-]{3,}/gi,
  /((?:token|secret|password|key|authorization|sig)\s*[=:]\s*)["']?[A-Za-z0-9._~+/=-]{4,}["']?/gi,
];

/** Masks credentials so they can never reach an error message or a log line. */
export function redactSecrets(text: string): string {
  let out = String(text);
  for (const pattern of SECRET_PATTERNS) {
    out = out.replace(pattern, (_match, prefix: string) => `${prefix}[REDACTED]`);
  }
  return out;
}

function echo(value: string): string {
  return redactSecrets(value.replace(CONTROL_CHARS, "?")).slice(0, 200);
}

/** Rejects path parameters that could escape the route template or smuggle a URL. */
export function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (raw.length === 0 || raw.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error(`Unsafe path parameter: ${echo(raw)}`);
  }
  if (raw.includes("..") || raw.includes("\\") || CONTROL_CHARS.test(raw) || ENCODED_TRAVERSAL.test(raw)) {
    throw new Error(`Unsafe path parameter: ${echo(raw)}`);
  }
  if (URL_SYNTAX.test(raw) || /^[a-z][a-z0-9+.-]*:/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${echo(raw)}`);
  }
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    decoded = raw;
  }
  if (decoded.includes("..") || decoded.includes("\\") || CONTROL_CHARS.test(decoded) || URL_SYNTAX.test(decoded)) {
    throw new Error(`Unsafe path parameter: ${echo(raw)}`);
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
  if (normalized.split("/").includes("..")) {
    throw new Error("Unsafe path: traversal segment detected");
  }
  return normalized.startsWith("/") ? normalized : `/${normalized}`;
}

/** Validates the configured origin so a hostile base URL cannot redirect traffic. */
export function parseBaseUrl(baseUrl: string): URL {
  if (CONTROL_CHARS.test(baseUrl)) {
    throw new Error("Invalid characters in base URL");
  }
  const rawPath = baseUrl.replace(/^[a-z][a-z0-9+.-]*:\/\/[^/]*/i, "");
  if (rawPath.split("/").some((segment) => segment === ".." || segment === ".")) {
    throw new Error("Base URL path must not contain traversal segments");
  }
  let url: URL;
  try {
    url = new URL(baseUrl);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.username.length > 0 || url.password.length > 0) {
    throw new Error("Base URL must not contain embedded credentials");
  }
  return url;
}

const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;

export function assertSafeHeader(name: string, value: string): void {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name: ${echo(name)}`);
  }
  if (/[\r\n]/.test(value) || CONTROL_CHARS.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
}

/** Walks a decoded payload and rejects keys that could poison object prototypes. */
export function assertNoPrototypePollution(value: unknown, depth = 0): void {
  if (depth > MAX_PAYLOAD_DEPTH) {
    throw new Error("Input nesting too deep");
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertNoPrototypePollution(item, depth + 1);
    }
    return;
  }
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    if (BLOCKED_KEYS.has(key)) {
      throw new Error(`Blocked key in payload: ${echo(key)}`);
    }
    assertNoPrototypePollution(entry, depth + 1);
  }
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
    super(redactSecrets(message));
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
  private readonly refreshTokenFn: (() => Promise<string>) | undefined;
  private tokenValue: string | undefined;
  private refreshInFlight: Promise<string> | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.refreshTokenFn = options.refreshToken;
    this.tokenValue = options.token;
  }

  /** Drops the cached credential so the next request performs a single refresh. */
  invalidateToken(): void {
    this.tokenValue = undefined;
  }

  private refresh(): Promise<string> {
    const refreshFn = this.refreshTokenFn;
    if (!refreshFn) {
      return Promise.reject(new Error("No refresh handler configured"));
    }
    if (!this.refreshInFlight) {
      const pending = refreshFn()
        .then((token) => {
          if (typeof token !== "string" || token.length === 0) {
            throw new Error("Refresh handler returned an empty token");
          }
          this.tokenValue = token;
          return token;
        })
        .catch((error: unknown) => {
          throw new Error(redactSecrets(error instanceof Error ? error.message : String(error)));
        })
        .finally(() => {
          this.refreshInFlight = undefined;
        });
      this.refreshInFlight = pending;
    }
    return this.refreshInFlight;
  }

  /** Single-flight credential lookup: concurrent callers share one refresh. */
  private async currentToken(): Promise<string | undefined> {
    if (this.tokenValue) {
      return this.tokenValue;
    }
    if (this.refreshTokenFn) {
      return this.refresh();
    }
    return undefined;
  }

  private subscription(id: string | undefined): string {
    return requireValue("subscriptionId", id || this.subscriptionId || "");
  }

  private buildUrl(path: string, query: Query): string {
    const base = parseBaseUrl(this.baseUrl);
    const prefix = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${prefix}${path}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (prefix.length > 0 && !url.pathname.startsWith(prefix)) {
      throw new Error("URL path escaped the configured base path (SSRF blocked)");
    }
    if (url.pathname.split("/").includes("..")) {
      throw new Error("URL path contains traversal segment (SSRF blocked)");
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
    let payload: string | undefined;
    if (body !== undefined) {
      assertNoPrototypePollution(body);
      payload = JSON.stringify(body);
    }
    for (const [key, value] of Object.entries(this.headers)) {
      assertSafeHeader(key, value);
    }

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, value);
      }
      const token = await this.currentToken();
      if (token) {
        headers.set("authorization", `Bearer ${token}`);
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
        const surfaced =
          error instanceof ApiError
            ? error
            : new Error(redactSecrets(error instanceof Error ? error.message : String(error)));
        if (surfaced instanceof ApiError && surfaced.status < 500 && surfaced.status !== 429) {
          throw surfaced;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw surfaced;
      } finally {
        clearTimeout(timer);
      }
    }
    throw new Error("Request failed");
  }

  async exec<T = unknown>(operationId: string, params: object = {}): Promise<T> {
    const route = routeFor(operationId);
    const values: Record<string, string> = Object.create(null) as Record<string, string>;
    const query: Query = Object.create(null) as Query;
    for (const [key, value] of Object.entries(params)) {
      if (BLOCKED_KEYS.has(key)) {
        throw new Error(`Blocked key in request parameters: ${echo(key)}`);
      }
      if (key === "body" || (typeof value !== "string" && typeof value !== "number")) continue;
      if (route.path.includes(`{${key}}`)) {
        values[key] = String(value);
      } else {
        const queryName = QUERY_NAMES[key] ?? key;
        if (!/^[$A-Za-z0-9_.-]+$/.test(queryName)) {
          throw new Error(`Invalid query parameter name: ${echo(queryName)}`);
        }
        if (CONTROL_CHARS.test(String(value))) {
          throw new Error(`Invalid control character in query value: ${echo(key)}`);
        }
        query[queryName] = value;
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
    return this.exec<Many>("Jobs_Terminate", params) as Promise<void>;
  }
}

export function createClient(options: ClientOptions = {}): BatchAIClient {
  return new BatchAIClient(options);
}
