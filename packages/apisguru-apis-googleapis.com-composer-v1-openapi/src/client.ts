/**
 * Zero-dependency TypeScript SDK for the Cloud Composer API
 * (`apisguru-apis-googleapis.com-composer-v1-openapi`).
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
  { method: "POST", path: "/v1/{environment}:databaseFailover", operationId: "composer.projects.locations.environments.databaseFailover" },
  { method: "POST", path: "/v1/{environment}:executeAirflowCommand", operationId: "composer.projects.locations.environments.executeAirflowCommand" },
  { method: "GET", path: "/v1/{environment}:fetchDatabaseProperties", operationId: "composer.projects.locations.environments.fetchDatabaseProperties" },
  { method: "POST", path: "/v1/{environment}:loadSnapshot", operationId: "composer.projects.locations.environments.loadSnapshot" },
  { method: "POST", path: "/v1/{environment}:pollAirflowCommand", operationId: "composer.projects.locations.environments.pollAirflowCommand" },
  { method: "POST", path: "/v1/{environment}:saveSnapshot", operationId: "composer.projects.locations.environments.saveSnapshot" },
  { method: "POST", path: "/v1/{environment}:stopAirflowCommand", operationId: "composer.projects.locations.environments.stopAirflowCommand" },
  { method: "DELETE", path: "/v1/{name}", operationId: "composer.projects.locations.operations.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "composer.projects.locations.operations.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "composer.projects.locations.environments.patch" },
  { method: "PUT", path: "/v1/{name}", operationId: "composer.projects.locations.environments.userWorkloadsSecrets.update" },
  { method: "GET", path: "/v1/{name}/operations", operationId: "composer.projects.locations.operations.list" },
  { method: "GET", path: "/v1/{parent}/environments", operationId: "composer.projects.locations.environments.list" },
  { method: "POST", path: "/v1/{parent}/environments", operationId: "composer.projects.locations.environments.create" },
  { method: "GET", path: "/v1/{parent}/imageVersions", operationId: "composer.projects.locations.imageVersions.list" },
  { method: "GET", path: "/v1/{parent}/userWorkloadsConfigMaps", operationId: "composer.projects.locations.environments.userWorkloadsConfigMaps.list" },
  { method: "POST", path: "/v1/{parent}/userWorkloadsConfigMaps", operationId: "composer.projects.locations.environments.userWorkloadsConfigMaps.create" },
  { method: "GET", path: "/v1/{parent}/userWorkloadsSecrets", operationId: "composer.projects.locations.environments.userWorkloadsSecrets.list" },
  { method: "POST", path: "/v1/{parent}/userWorkloadsSecrets", operationId: "composer.projects.locations.environments.userWorkloadsSecrets.create" },
  { method: "GET", path: "/v1/{parent}/workloads", operationId: "composer.projects.locations.environments.workloads.list" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The `Status` error model used by long-running operations. */
export interface Status {
  code?: number;
  message?: string;
  details?: readonly Record<string, unknown>[];
}

/** A long-running operation resource. */
export interface Operation {
  name?: string;
  metadata?: Record<string, unknown>;
  done?: boolean;
  error?: Status;
  response?: Record<string, unknown>;
}

/** A generic empty message. */
export interface Empty {}

/** Represents a whole or partial calendar date. */
export interface CalendarDate {
  year?: number;
  month?: number;
  day?: number;
}

/** Configuration for data storage in the environment. */
export interface StorageConfig {
  bucket?: string;
}

/** Configuration information for an environment. */
export interface EnvironmentConfig {
  airflowUri?: string;
  airflowByoidUri?: string;
  dagGcsPrefix?: string;
  gkeCluster?: string;
  nodeCount?: number;
  environmentSize?: string;
  resilienceMode?: string;
  readonly [key: string]: unknown;
}

/** An environment for running orchestration tasks. */
export interface Environment {
  name?: string;
  config?: EnvironmentConfig;
  labels?: Record<string, string>;
  state?: string;
  storageConfig?: StorageConfig;
  createTime?: string;
  updateTime?: string;
  uuid?: string;
  satisfiesPzs?: boolean;
}

/** A user workloads ConfigMap used by Airflow tasks. */
export interface UserWorkloadsConfigMap {
  name?: string;
  data?: Record<string, string>;
}

/** A user workloads Secret used by Airflow tasks. */
export interface UserWorkloadsSecret {
  name?: string;
  data?: Record<string, string>;
}

/** ImageVersion information. */
export interface ImageVersion {
  imageVersionId?: string;
  isDefault?: boolean;
  supportedPythonVersions?: readonly string[];
  creationDisabled?: boolean;
  upgradeDisabled?: boolean;
  releaseDate?: CalendarDate;
}

/** The response message for Operations.ListOperations. */
export interface ListOperationsResponse {
  operations?: readonly Operation[];
  nextPageToken?: string;
}

/** The environments in a project and location. */
export interface ListEnvironmentsResponse {
  environments?: readonly Environment[];
  nextPageToken?: string;
}

/** The ImageVersions in a project and location. */
export interface ListImageVersionsResponse {
  imageVersions?: readonly ImageVersion[];
  nextPageToken?: string;
}

/** The user workloads ConfigMaps for a given environment. */
export interface ListUserWorkloadsConfigMapsResponse {
  userWorkloadsConfigMaps?: readonly UserWorkloadsConfigMap[];
  nextPageToken?: string;
}

/** The user workloads Secrets for a given environment. */
export interface ListUserWorkloadsSecretsResponse {
  userWorkloadsSecrets?: readonly UserWorkloadsSecret[];
  nextPageToken?: string;
}

/** Information about a single workload. */
export interface ComposerWorkload {
  name?: string;
  type?: string;
  status?: Record<string, unknown>;
}

/** Response to ListWorkloadsRequest. */
export interface ListWorkloadsResponse {
  workloads?: readonly ComposerWorkload[];
  nextPageToken?: string;
}

/** Request to trigger database failover. */
export interface DatabaseFailoverRequest {
  readonly [key: string]: unknown;
}

/** Execute Airflow Command request. */
export interface ExecuteAirflowCommandRequest {
  command?: string;
  subcommand?: string;
  parameters?: readonly string[];
}

/** Response to ExecuteAirflowCommandRequest. */
export interface ExecuteAirflowCommandResponse {
  executionId?: string;
  pod?: string;
  podNamespace?: string;
  error?: string;
}

/** Poll Airflow Command request. */
export interface PollAirflowCommandRequest {
  executionId?: string;
  pod?: string;
  podNamespace?: string;
  nextLineNumber?: number;
}

/** A single line of command output. */
export interface Line {
  lineNumber?: number;
  content?: string;
}

/** Information about how a command ended. */
export interface ExitInfo {
  exitCode?: number;
  error?: string;
}

/** Response to PollAirflowCommandRequest. */
export interface PollAirflowCommandResponse {
  output?: readonly Line[];
  outputEnd?: boolean;
  exitInfo?: ExitInfo;
}

/** Stop Airflow Command request. */
export interface StopAirflowCommandRequest {
  executionId?: string;
  pod?: string;
  podNamespace?: string;
  force?: boolean;
}

/** Response to StopAirflowCommandRequest. */
export interface StopAirflowCommandResponse {
  isDone?: boolean;
  output?: readonly string[];
}

/** Request to load a snapshot into an environment. */
export interface LoadSnapshotRequest {
  snapshotPath?: string;
  skipPypiPackagesInstallation?: boolean;
  skipEnvironmentVariablesSetting?: boolean;
  skipAirflowOverridesSetting?: boolean;
  skipGcsDataCopying?: boolean;
}

/** Request to create a snapshot of an environment. */
export interface SaveSnapshotRequest {
  snapshotLocation?: string;
}

/** Response for FetchDatabasePropertiesRequest. */
export interface FetchDatabasePropertiesResponse {
  primaryGceZone?: string;
  secondaryGceZone?: string;
  isFailoverReplicaAvailable?: boolean;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent in the `Authorization` header when provided. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Query parameters merged into every request (e.g. `key`, `prettyPrint`). */
  queryDefaults?: Record<string, QueryValue>;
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
  /** Extra query parameters for this call. */
  query?: Readonly<Record<string, QueryValue>>;
}

/** Paging parameters shared by the list operations. */
export interface PageParams {
  pageSize?: number;
  pageToken?: string;
}

/** Parameters accepted by {@link OrchidClient.patchEnvironment}. */
export interface PatchEnvironmentParams {
  updateMask?: string;
}

/** Parameters accepted by {@link OrchidClient.listOperations}. */
export interface ListOperationsParams extends PageParams {
  filter?: string;
}

/** Parameters accepted by {@link OrchidClient.listImageVersions}. */
export interface ListImageVersionsParams extends PageParams {
  includePastReleases?: boolean;
}

/** Parameters accepted by {@link OrchidClient.listWorkloads}. */
export interface ListWorkloadsParams extends PageParams {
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

/** Internal call description shared by every typed method. */
interface CallParams {
  path?: Readonly<Record<string, string>>;
  query?: Readonly<Record<string, QueryValue>>;
  body?: unknown;
  signal?: AbortSignal;
}

const DEFAULT_BASE_URL = "https://composer.googleapis.com";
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

/**
 * Expand an OpenAPI path template, rejecting traversal and empty segments.
 * Slashes inside a parameter value are preserved (resource names are paths).
 */
export function expandPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match: string, key: string): string => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return value
      .split("/")
      .map((segment: string): string => {
        if (segment.length === 0 || segment === "." || segment === "..") {
          throw new Error(`Invalid path segment for ${key}`);
        }
        return encodeURIComponent(segment);
      })
      .join("/");
  });
}

/**
 * Typed client for the Cloud Composer API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GOOGLE_TOKEN });
 * const envs = await client.listEnvironments("projects/p/locations/us-central1");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly queryDefaults: Readonly<Record<string, QueryValue>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.queryDefaults = options.queryDefaults ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `POST /v1/{environment}:databaseFailover` */
  databaseFailover(environment: string, body: DatabaseFailoverRequest = {}, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{environment}:databaseFailover", { path: { environment }, body, ...options });
  }

  /** `POST /v1/{environment}:executeAirflowCommand` */
  executeAirflowCommand(environment: string, body: ExecuteAirflowCommandRequest = {}, options: RequestOptions = {}): Promise<ExecuteAirflowCommandResponse> {
    return this.request<ExecuteAirflowCommandResponse>("POST", "/v1/{environment}:executeAirflowCommand", { path: { environment }, body, ...options });
  }

  /** `GET /v1/{environment}:fetchDatabaseProperties` */
  fetchDatabaseProperties(environment: string, options: RequestOptions = {}): Promise<FetchDatabasePropertiesResponse> {
    return this.request<FetchDatabasePropertiesResponse>("GET", "/v1/{environment}:fetchDatabaseProperties", { path: { environment }, ...options });
  }

  /** `POST /v1/{environment}:loadSnapshot` */
  loadSnapshot(environment: string, body: LoadSnapshotRequest = {}, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{environment}:loadSnapshot", { path: { environment }, body, ...options });
  }

  /** `POST /v1/{environment}:pollAirflowCommand` */
  pollAirflowCommand(environment: string, body: PollAirflowCommandRequest = {}, options: RequestOptions = {}): Promise<PollAirflowCommandResponse> {
    return this.request<PollAirflowCommandResponse>("POST", "/v1/{environment}:pollAirflowCommand", { path: { environment }, body, ...options });
  }

  /** `POST /v1/{environment}:saveSnapshot` */
  saveSnapshot(environment: string, body: SaveSnapshotRequest = {}, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{environment}:saveSnapshot", { path: { environment }, body, ...options });
  }

  /** `POST /v1/{environment}:stopAirflowCommand` */
  stopAirflowCommand(environment: string, body: StopAirflowCommandRequest = {}, options: RequestOptions = {}): Promise<StopAirflowCommandResponse> {
    return this.request<StopAirflowCommandResponse>("POST", "/v1/{environment}:stopAirflowCommand", { path: { environment }, body, ...options });
  }

  /** `DELETE /v1/{name}` — deletes a long-running operation. */
  deleteOperation(name: string, options: RequestOptions = {}): Promise<Empty> {
    return this.request<Empty>("DELETE", "/v1/{name}", { path: { name }, ...options });
  }

  /** `GET /v1/{name}` — gets the latest state of a long-running operation. */
  getOperation(name: string, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>("GET", "/v1/{name}", { path: { name }, ...options });
  }

  /** `PATCH /v1/{name}` — updates an environment. */
  patchEnvironment(name: string, body: Environment = {}, params: PatchEnvironmentParams = {}, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>("PATCH", "/v1/{name}", {
      path: { name },
      body,
      query: { updateMask: params.updateMask, ...options.query },
      signal: options.signal,
    });
  }

  /** `PUT /v1/{name}` — updates a user workloads Secret. */
  updateUserWorkloadsSecret(name: string, body: UserWorkloadsSecret = {}, options: RequestOptions = {}): Promise<UserWorkloadsSecret> {
    return this.request<UserWorkloadsSecret>("PUT", "/v1/{name}", { path: { name }, body, ...options });
  }

  /** `GET /v1/{name}/operations` — lists operations on a resource. */
  listOperations(name: string, params: ListOperationsParams = {}, options: RequestOptions = {}): Promise<ListOperationsResponse> {
    return this.request<ListOperationsResponse>("GET", "/v1/{name}/operations", {
      path: { name },
      query: { filter: params.filter, pageSize: params.pageSize, pageToken: params.pageToken, ...options.query },
      signal: options.signal,
    });
  }

  /** `GET /v1/{parent}/environments` — lists environments. */
  listEnvironments(parent: string, params: PageParams = {}, options: RequestOptions = {}): Promise<ListEnvironmentsResponse> {
    return this.request<ListEnvironmentsResponse>("GET", "/v1/{parent}/environments", {
      path: { parent },
      query: { pageSize: params.pageSize, pageToken: params.pageToken, ...options.query },
      signal: options.signal,
    });
  }

  /** `POST /v1/{parent}/environments` — creates an environment. */
  createEnvironment(parent: string, body: Environment = {}, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/environments", { path: { parent }, body, ...options });
  }

  /** `GET /v1/{parent}/imageVersions` — lists ImageVersions for a location. */
  listImageVersions(parent: string, params: ListImageVersionsParams = {}, options: RequestOptions = {}): Promise<ListImageVersionsResponse> {
    return this.request<ListImageVersionsResponse>("GET", "/v1/{parent}/imageVersions", {
      path: { parent },
      query: {
        includePastReleases: params.includePastReleases,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
        ...options.query,
      },
      signal: options.signal,
    });
  }

  /** `GET /v1/{parent}/userWorkloadsConfigMaps` — lists user workloads ConfigMaps. */
  listUserWorkloadsConfigMaps(parent: string, params: PageParams = {}, options: RequestOptions = {}): Promise<ListUserWorkloadsConfigMapsResponse> {
    return this.request<ListUserWorkloadsConfigMapsResponse>("GET", "/v1/{parent}/userWorkloadsConfigMaps", {
      path: { parent },
      query: { pageSize: params.pageSize, pageToken: params.pageToken, ...options.query },
      signal: options.signal,
    });
  }

  /** `POST /v1/{parent}/userWorkloadsConfigMaps` — creates a user workloads ConfigMap. */
  createUserWorkloadsConfigMap(parent: string, body: UserWorkloadsConfigMap = {}, options: RequestOptions = {}): Promise<UserWorkloadsConfigMap> {
    return this.request<UserWorkloadsConfigMap>("POST", "/v1/{parent}/userWorkloadsConfigMaps", { path: { parent }, body, ...options });
  }

  /** `GET /v1/{parent}/userWorkloadsSecrets` — lists user workloads Secrets. */
  listUserWorkloadsSecrets(parent: string, params: PageParams = {}, options: RequestOptions = {}): Promise<ListUserWorkloadsSecretsResponse> {
    return this.request<ListUserWorkloadsSecretsResponse>("GET", "/v1/{parent}/userWorkloadsSecrets", {
      path: { parent },
      query: { pageSize: params.pageSize, pageToken: params.pageToken, ...options.query },
      signal: options.signal,
    });
  }

  /** `POST /v1/{parent}/userWorkloadsSecrets` — creates a user workloads Secret. */
  createUserWorkloadsSecret(parent: string, body: UserWorkloadsSecret = {}, options: RequestOptions = {}): Promise<UserWorkloadsSecret> {
    return this.request<UserWorkloadsSecret>("POST", "/v1/{parent}/userWorkloadsSecrets", { path: { parent }, body, ...options });
  }

  /** `GET /v1/{parent}/workloads` — lists workloads in an environment. */
  listWorkloads(parent: string, params: ListWorkloadsParams = {}, options: RequestOptions = {}): Promise<ListWorkloadsResponse> {
    return this.request<ListWorkloadsResponse>("GET", "/v1/{parent}/workloads", {
      path: { parent },
      query: { filter: params.filter, pageSize: params.pageSize, pageToken: params.pageToken, ...options.query },
      signal: options.signal,
    });
  }

  private async request<T>(method: string, template: string, params: CallParams): Promise<T> {
    const path = expandPath(template, params.path ?? {});
    const url = this.buildUrl(path, { ...this.queryDefaults, ...params.query });
    const payload = params.body === undefined ? undefined : JSON.stringify(params.body);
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
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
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
        params.signal?.removeEventListener("abort", forwardAbort);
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
