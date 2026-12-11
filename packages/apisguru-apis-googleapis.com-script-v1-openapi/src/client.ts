import {
  assertSafeJson,
  assertSafePathSegment,
  assertSafeRequestPath,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizeQueryValue,
} from "./security";

/**
 * Zero-dependency TypeScript SDK for the Apps Script API
 * (`apisguru-apis-googleapis.com-script-v1-openapi`).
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
  { method: "GET", path: "/v1/processes", operationId: "script.processes.list" },
  { method: "GET", path: "/v1/processes:listScriptProcesses", operationId: "script.processes.listScriptProcesses" },
  { method: "POST", path: "/v1/projects", operationId: "script.projects.create" },
  { method: "GET", path: "/v1/projects/{scriptId}", operationId: "script.projects.get" },
  { method: "GET", path: "/v1/projects/{scriptId}/content", operationId: "script.projects.getContent" },
  { method: "PUT", path: "/v1/projects/{scriptId}/content", operationId: "script.projects.updateContent" },
  { method: "GET", path: "/v1/projects/{scriptId}/deployments", operationId: "script.projects.deployments.list" },
  { method: "POST", path: "/v1/projects/{scriptId}/deployments", operationId: "script.projects.deployments.create" },
  {
    method: "DELETE",
    path: "/v1/projects/{scriptId}/deployments/{deploymentId}",
    operationId: "script.projects.deployments.delete",
  },
  {
    method: "GET",
    path: "/v1/projects/{scriptId}/deployments/{deploymentId}",
    operationId: "script.projects.deployments.get",
  },
  {
    method: "PUT",
    path: "/v1/projects/{scriptId}/deployments/{deploymentId}",
    operationId: "script.projects.deployments.update",
  },
  { method: "GET", path: "/v1/projects/{scriptId}/metrics", operationId: "script.projects.getMetrics" },
  { method: "GET", path: "/v1/projects/{scriptId}/versions", operationId: "script.projects.versions.list" },
  { method: "POST", path: "/v1/projects/{scriptId}/versions", operationId: "script.projects.versions.create" },
  { method: "GET", path: "/v1/projects/{scriptId}/versions/{versionNumber}", operationId: "script.projects.versions.get" },
  { method: "POST", path: "/v1/scripts/{scriptId}:run", operationId: "script.scripts.run" },
];

/** Dynamically typed JSON value used by Apps Script payloads. */
export type JsonValue = string | number | boolean | null | readonly JsonValue[] | { readonly [key: string]: JsonValue };

/** JSON object payload. */
export type JsonObject = { readonly [key: string]: JsonValue };

/** Process execution status filter values. */
export type ProcessStatus =
  | "PROCESS_STATUS_UNSPECIFIED"
  | "RUNNING"
  | "PAUSED"
  | "COMPLETED"
  | "CANCELED"
  | "FAILED"
  | "TIMED_OUT"
  | "UNKNOWN"
  | "DELAYED"
  | "EXECUTION_DISABLED";

/** Process type filter values. */
export type ProcessType =
  | "PROCESS_TYPE_UNSPECIFIED"
  | "ADD_ON"
  | "EXECUTION_API"
  | "TIME_DRIVEN"
  | "TRIGGER"
  | "WEBAPP"
  | "EDITOR"
  | "SIMPLE_TRIGGER"
  | "MENU"
  | "BATCH_TASK";

/** User access level filter values. */
export type UserAccessLevel = "USER_ACCESS_LEVEL_UNSPECIFIED" | "NONE" | "READ" | "WRITE" | "OWNER";

/** Metrics aggregation granularity. */
export type MetricsGranularity = "UNSPECIFIED_GRANULARITY" | "WEEKLY" | "DAILY";

/** A simple user profile resource. */
export interface GoogleAppsScriptTypeUser {
  readonly domain?: string;
  readonly email?: string;
  readonly name?: string;
  readonly photoUrl?: string;
}

/** A function declared in a script file. */
export interface GoogleAppsScriptTypeFunction {
  readonly name?: string;
  readonly parameters?: readonly string[];
}

/** A set of functions. No duplicates are permitted. */
export interface GoogleAppsScriptTypeFunctionSet {
  readonly values?: readonly GoogleAppsScriptTypeFunction[];
}

/** An individual file within a script project. */
export interface File {
  readonly createTime?: string;
  readonly functionSet?: GoogleAppsScriptTypeFunctionSet;
  readonly lastModifyUser?: GoogleAppsScriptTypeUser;
  readonly name?: string;
  readonly source?: string;
  readonly type?: "ENUM_TYPE_UNSPECIFIED" | "SERVER_JS" | "HTML" | "JSON";
  readonly updateTime?: string;
}

/** The Content resource. */
export interface Content {
  readonly files?: readonly File[];
  readonly scriptId?: string;
}

/** Request to create a script project. */
export interface CreateProjectRequest {
  readonly parentId?: string;
  readonly title?: string;
}

/** The script project resource. */
export interface Project {
  readonly createTime?: string;
  readonly creator?: GoogleAppsScriptTypeUser;
  readonly lastModifyUser?: GoogleAppsScriptTypeUser;
  readonly parentId?: string;
  readonly scriptId?: string;
  readonly title?: string;
  readonly updateTime?: string;
}

/** A resource representing a script project version. */
export interface Version {
  readonly createTime?: string;
  readonly description?: string;
  readonly scriptId?: string;
  readonly versionNumber?: number;
}

/** Metadata that defines how a deployment is configured. */
export interface DeploymentConfig {
  readonly description?: string;
  readonly manifestFileName?: string;
  readonly scriptId?: string;
  readonly versionNumber?: number;
}

/** Add-on entry point configuration. */
export interface GoogleAppsScriptTypeAddOnEntryPoint {
  readonly addOnType?: "UNKNOWN_ADDON_TYPE" | "GMAIL" | "DATA_STUDIO";
  readonly description?: string;
  readonly helpUrl?: string;
  readonly postInstallTipUrl?: string;
  readonly reportIssueUrl?: string;
  readonly title?: string;
}

/** API executable entry point configuration. */
export interface GoogleAppsScriptTypeExecutionApiConfig {
  readonly access?: "UNKNOWN_ACCESS" | "MYSELF" | "DOMAIN" | "ANYONE" | "ANYONE_ANONYMOUS";
}

/** An API executable entry point. */
export interface GoogleAppsScriptTypeExecutionApiEntryPoint {
  readonly entryPointConfig?: GoogleAppsScriptTypeExecutionApiConfig;
}

/** Web app entry point configuration. */
export interface GoogleAppsScriptTypeWebAppConfig {
  readonly access?: "UNKNOWN_ACCESS" | "MYSELF" | "DOMAIN" | "ANYONE" | "ANYONE_ANONYMOUS";
  readonly executeAs?: "UNKNOWN_EXECUTE_AS" | "USER_ACCESSING" | "USER_DEPLOYING";
}

/** A web application entry point. */
export interface GoogleAppsScriptTypeWebAppEntryPoint {
  readonly entryPointConfig?: GoogleAppsScriptTypeWebAppConfig;
  readonly url?: string;
}

/** A configuration that defines how a deployment is accessed externally. */
export interface EntryPoint {
  readonly addOn?: GoogleAppsScriptTypeAddOnEntryPoint;
  readonly entryPointType?: "ENTRY_POINT_TYPE_UNSPECIFIED" | "WEB_APP" | "EXECUTION_API" | "ADD_ON";
  readonly executionApi?: GoogleAppsScriptTypeExecutionApiEntryPoint;
  readonly webApp?: GoogleAppsScriptTypeWebAppEntryPoint;
}

/** Representation of a single script deployment. */
export interface Deployment {
  readonly deploymentConfig?: DeploymentConfig;
  readonly deploymentId?: string;
  readonly entryPoints?: readonly EntryPoint[];
  readonly updateTime?: string;
}

/** Request with deployment information to update an existing deployment. */
export interface UpdateDeploymentRequest {
  readonly deploymentConfig?: DeploymentConfig;
}

/** A generic empty message. */
export type Empty = Record<string, never>;

/** Response with the list of deployments for a script project. */
export interface ListDeploymentsResponse {
  readonly deployments?: readonly Deployment[];
  readonly nextPageToken?: string;
}

/** Response with the list of versions for a script project. */
export interface ListVersionsResponse {
  readonly nextPageToken?: string;
  readonly versions?: readonly Version[];
}

/** Representation of a single script process execution. */
export interface GoogleAppsScriptTypeProcess {
  readonly duration?: string;
  readonly functionName?: string;
  readonly processStatus?: ProcessStatus;
  readonly processType?: ProcessType;
  readonly projectName?: string;
  readonly runtimeVersion?: "RUNTIME_VERSION_UNSPECIFIED" | "DEPRECATED_ES5" | "V8";
  readonly startTime?: string;
  readonly userAccessLevel?: UserAccessLevel;
}

/** Response with the list of Process resources. */
export interface ListUserProcessesResponse {
  readonly nextPageToken?: string;
  readonly processes?: readonly GoogleAppsScriptTypeProcess[];
}

/** Response with the list of Process resources for a script. */
export interface ListScriptProcessesResponse {
  readonly nextPageToken?: string;
  readonly processes?: readonly GoogleAppsScriptTypeProcess[];
}

/** Metrics value that holds a number of executions counted. */
export interface MetricsValue {
  readonly endTime?: string;
  readonly startTime?: string;
  readonly value?: string;
}

/** Resource containing usage stats for a given script. */
export interface Metrics {
  readonly activeUsers?: readonly MetricsValue[];
  readonly failedExecutions?: readonly MetricsValue[];
  readonly totalExecutions?: readonly MetricsValue[];
}

/** A request to run a function in a script. */
export interface ExecutionRequest {
  readonly devMode?: boolean;
  readonly function?: string;
  readonly parameters?: readonly JsonValue[];
  readonly sessionState?: string;
}

/** An object that provides the return value of an executed function. */
export interface ExecutionResponse {
  readonly result?: JsonValue;
}

/** Status object returned when a script function throws an exception. */
export interface Status {
  readonly code?: number;
  readonly details?: readonly JsonObject[];
  readonly message?: string;
}

/** A representation of an execution of an Apps Script function started with run. */
export interface Operation {
  readonly done?: boolean;
  readonly error?: Status;
  readonly response?: JsonObject;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | readonly string[] | null | undefined;

/** Result of an OAuth token refresh exchange. */
export interface TokenRefreshResult {
  readonly access_token?: string;
  readonly expires_in?: number;
  readonly token_type?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth 2.0 access token sent as a bearer `Authorization` header. */
  accessToken?: string;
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
  /** OAuth refresh hook; its result replaces the bearer token used afterwards. */
  refreshAccessToken?: () => Promise<TokenRefreshResult>;
  /** Fixed token endpoint used to refresh the access token. */
  tokenUrl?: string;
  /** Client identifier sent to the token endpoint. */
  clientId?: string;
  /** Client secret sent to the token endpoint (never logged). */
  clientSecret?: string;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** The common Google API query parameters accepted by every operation. */
export interface CommonQuery {
  readonly xgafv?: "1" | "2";
  readonly accessToken?: string;
  readonly alt?: "json" | "media" | "proto";
  readonly callback?: string;
  readonly fields?: string;
  readonly key?: string;
  readonly oauthToken?: string;
  readonly prettyPrint?: boolean;
  readonly quotaUser?: string;
  readonly uploadProtocol?: string;
  readonly uploadType?: string;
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

const DEFAULT_BASE_URL = "https://script.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

function commonQuery(params: CommonQuery): Record<string, QueryValue> {
  return {
    "$.xgafv": params.xgafv,
    access_token: params.accessToken,
    alt: params.alt,
    callback: params.callback,
    fields: params.fields,
    key: params.key,
    oauth_token: params.oauthToken,
    prettyPrint: params.prettyPrint,
    quotaUser: params.quotaUser,
    upload_protocol: params.uploadProtocol,
    uploadType: params.uploadType,
  };
}

function fillPath(template: string, params: Readonly<Record<string, string | number>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
    const value = params[name];
    if (value === undefined || value === null || value === "") {
      throw new Error(`Missing path parameter: ${name}`);
    }
    const text = String(value);
    assertSafePathSegment(name, text);
    return encodeURIComponent(text);
  });
}

function appendQuery(url: URL, query: Readonly<Record<string, QueryValue>>): void {
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (typeof value === "object") {
      for (const item of value) {
        url.searchParams.append(key, sanitizeQueryValue(item));
      }
      continue;
    }
    url.searchParams.set(key, sanitizeQueryValue(String(value)));
  }
}

/** Filter applied to `GET /v1/processes`. */
export interface UserProcessFilter {
  readonly deploymentId?: string;
  readonly endTime?: string;
  readonly functionName?: string;
  readonly projectName?: string;
  readonly scriptId?: string;
  readonly startTime?: string;
  readonly statuses?: readonly ProcessStatus[];
  readonly types?: readonly ProcessType[];
  readonly userAccessLevels?: readonly UserAccessLevel[];
}

/** Filter applied to `GET /v1/processes:listScriptProcesses`. */
export interface ScriptProcessFilter {
  readonly deploymentId?: string;
  readonly endTime?: string;
  readonly functionName?: string;
  readonly startTime?: string;
  readonly statuses?: readonly ProcessStatus[];
  readonly types?: readonly ProcessType[];
  readonly userAccessLevels?: readonly UserAccessLevel[];
}

/** Metrics filter applied to `GET /v1/projects/{scriptId}/metrics`. */
export interface MetricsFilter {
  readonly deploymentId?: string;
}

/** Parameters of `GET /v1/processes`. */
export interface ListProcessesParams extends CommonQuery {
  readonly pageSize?: number;
  readonly pageToken?: string;
  readonly userProcessFilter?: UserProcessFilter;
}

/** Parameters of `GET /v1/processes:listScriptProcesses`. */
export interface ListScriptProcessesParams extends CommonQuery {
  readonly pageSize?: number;
  readonly pageToken?: string;
  readonly scriptId?: string;
  readonly scriptProcessFilter?: ScriptProcessFilter;
}

/** Parameters of `POST /v1/projects`. */
export interface CreateProjectParams extends CommonQuery {
  readonly body?: CreateProjectRequest;
}

/** Parameters of `GET /v1/projects/{scriptId}`. */
export interface GetProjectParams extends CommonQuery {
  readonly scriptId: string;
}

/** Parameters of `GET /v1/projects/{scriptId}/content`. */
export interface GetContentParams extends CommonQuery {
  readonly scriptId: string;
  readonly versionNumber?: number;
}

/** Parameters of `PUT /v1/projects/{scriptId}/content`. */
export interface UpdateContentParams extends CommonQuery {
  readonly scriptId: string;
  readonly body?: Content;
}

/** Parameters of `GET /v1/projects/{scriptId}/deployments`. */
export interface ListDeploymentsParams extends CommonQuery {
  readonly scriptId: string;
  readonly pageSize?: number;
  readonly pageToken?: string;
}

/** Parameters of `POST /v1/projects/{scriptId}/deployments`. */
export interface CreateDeploymentParams extends CommonQuery {
  readonly scriptId: string;
  readonly body?: DeploymentConfig;
}

/** Parameters of `DELETE /v1/projects/{scriptId}/deployments/{deploymentId}`. */
export interface DeleteDeploymentParams extends CommonQuery {
  readonly scriptId: string;
  readonly deploymentId: string;
}

/** Parameters of `GET /v1/projects/{scriptId}/deployments/{deploymentId}`. */
export interface GetDeploymentParams extends CommonQuery {
  readonly scriptId: string;
  readonly deploymentId: string;
}

/** Parameters of `PUT /v1/projects/{scriptId}/deployments/{deploymentId}`. */
export interface UpdateDeploymentParams extends CommonQuery {
  readonly scriptId: string;
  readonly deploymentId: string;
  readonly body?: UpdateDeploymentRequest;
}

/** Parameters of `GET /v1/projects/{scriptId}/metrics`. */
export interface GetMetricsParams extends CommonQuery {
  readonly scriptId: string;
  readonly metricsFilter?: MetricsFilter;
  readonly metricsGranularity?: MetricsGranularity;
}

/** Parameters of `GET /v1/projects/{scriptId}/versions`. */
export interface ListVersionsParams extends CommonQuery {
  readonly scriptId: string;
  readonly pageSize?: number;
  readonly pageToken?: string;
}

/** Parameters of `POST /v1/projects/{scriptId}/versions`. */
export interface CreateVersionParams extends CommonQuery {
  readonly scriptId: string;
  readonly body?: Version;
}

/** Parameters of `GET /v1/projects/{scriptId}/versions/{versionNumber}`. */
export interface GetVersionParams extends CommonQuery {
  readonly scriptId: string;
  readonly versionNumber: number;
}

/** Parameters of `POST /v1/scripts/{scriptId}:run`. */
export interface RunScriptParams extends CommonQuery {
  readonly scriptId: string;
  readonly body?: ExecutionRequest;
}

/**
 * Typed client for the Apps Script API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.ACCESS_TOKEN });
 * const project = await client.getProject({ scriptId: "abc123" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly refreshHook: (() => Promise<TokenRefreshResult>) | undefined;
  private readonly tokenUrl: string | undefined;
  private readonly clientId: string | undefined;
  private readonly clientSecret: string | undefined;
  private refreshing: Promise<string> | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.refreshHook = options.refreshAccessToken;
    this.tokenUrl = options.tokenUrl;
    this.clientId = options.clientId;
    this.clientSecret = options.clientSecret;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Readonly<Record<string, QueryValue>> = {}): URL {
    assertSafeRequestPath(path);
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    appendQuery(url, query);
    return url;
  }

  /** `GET /v1/processes` — list processes made by or on behalf of a user. */
  async listProcesses(
    params: ListProcessesParams = {},
    options: RequestOptions = {}
  ): Promise<ListUserProcessesResponse> {
    return this.send<ListUserProcessesResponse>(
      "GET",
      "/v1/processes",
      {},
      {
        ...commonQuery(params),
        pageSize: params.pageSize,
        pageToken: params.pageToken,
        "userProcessFilter.deploymentId": params.userProcessFilter?.deploymentId,
        "userProcessFilter.endTime": params.userProcessFilter?.endTime,
        "userProcessFilter.functionName": params.userProcessFilter?.functionName,
        "userProcessFilter.projectName": params.userProcessFilter?.projectName,
        "userProcessFilter.scriptId": params.userProcessFilter?.scriptId,
        "userProcessFilter.startTime": params.userProcessFilter?.startTime,
        "userProcessFilter.statuses": params.userProcessFilter?.statuses,
        "userProcessFilter.types": params.userProcessFilter?.types,
        "userProcessFilter.userAccessLevels": params.userProcessFilter?.userAccessLevels,
      },
      undefined,
      options
    );
  }

  /** `GET /v1/processes:listScriptProcesses` — list a script's executed processes. */
  async listScriptProcesses(
    params: ListScriptProcessesParams = {},
    options: RequestOptions = {}
  ): Promise<ListScriptProcessesResponse> {
    return this.send<ListScriptProcessesResponse>(
      "GET",
      "/v1/processes:listScriptProcesses",
      {},
      {
        ...commonQuery(params),
        pageSize: params.pageSize,
        pageToken: params.pageToken,
        scriptId: params.scriptId,
        "scriptProcessFilter.deploymentId": params.scriptProcessFilter?.deploymentId,
        "scriptProcessFilter.endTime": params.scriptProcessFilter?.endTime,
        "scriptProcessFilter.functionName": params.scriptProcessFilter?.functionName,
        "scriptProcessFilter.startTime": params.scriptProcessFilter?.startTime,
        "scriptProcessFilter.statuses": params.scriptProcessFilter?.statuses,
        "scriptProcessFilter.types": params.scriptProcessFilter?.types,
        "scriptProcessFilter.userAccessLevels": params.scriptProcessFilter?.userAccessLevels,
      },
      undefined,
      options
    );
  }

  /** `POST /v1/projects` — creates a new, empty script project. */
  async createProject(params: CreateProjectParams = {}, options: RequestOptions = {}): Promise<Project> {
    return this.send<Project>("POST", "/v1/projects", {}, commonQuery(params), params.body, options);
  }

  /** `GET /v1/projects/{scriptId}` — gets a script project's metadata. */
  async getProject(params: GetProjectParams, options: RequestOptions = {}): Promise<Project> {
    return this.send<Project>(
      "GET",
      "/v1/projects/{scriptId}",
      { scriptId: params.scriptId },
      commonQuery(params),
      undefined,
      options
    );
  }

  /** `GET /v1/projects/{scriptId}/content` — gets the project's files. */
  async getContent(params: GetContentParams, options: RequestOptions = {}): Promise<Content> {
    return this.send<Content>(
      "GET",
      "/v1/projects/{scriptId}/content",
      { scriptId: params.scriptId },
      { ...commonQuery(params), versionNumber: params.versionNumber },
      undefined,
      options
    );
  }

  /** `PUT /v1/projects/{scriptId}/content` — replaces the project's files. */
  async updateContent(params: UpdateContentParams, options: RequestOptions = {}): Promise<Content> {
    return this.send<Content>(
      "PUT",
      "/v1/projects/{scriptId}/content",
      { scriptId: params.scriptId },
      commonQuery(params),
      params.body,
      options
    );
  }

  /** `GET /v1/projects/{scriptId}/deployments` — lists the project's deployments. */
  async listDeployments(
    params: ListDeploymentsParams,
    options: RequestOptions = {}
  ): Promise<ListDeploymentsResponse> {
    return this.send<ListDeploymentsResponse>(
      "GET",
      "/v1/projects/{scriptId}/deployments",
      { scriptId: params.scriptId },
      { ...commonQuery(params), pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** `POST /v1/projects/{scriptId}/deployments` — creates a deployment. */
  async createDeployment(params: CreateDeploymentParams, options: RequestOptions = {}): Promise<Deployment> {
    return this.send<Deployment>(
      "POST",
      "/v1/projects/{scriptId}/deployments",
      { scriptId: params.scriptId },
      commonQuery(params),
      params.body,
      options
    );
  }

  /** `DELETE /v1/projects/{scriptId}/deployments/{deploymentId}` — deletes a deployment. */
  async deleteDeployment(params: DeleteDeploymentParams, options: RequestOptions = {}): Promise<Empty> {
    return this.send<Empty>(
      "DELETE",
      "/v1/projects/{scriptId}/deployments/{deploymentId}",
      { scriptId: params.scriptId, deploymentId: params.deploymentId },
      commonQuery(params),
      undefined,
      options
    );
  }

  /** `GET /v1/projects/{scriptId}/deployments/{deploymentId}` — gets a deployment. */
  async getDeployment(params: GetDeploymentParams, options: RequestOptions = {}): Promise<Deployment> {
    return this.send<Deployment>(
      "GET",
      "/v1/projects/{scriptId}/deployments/{deploymentId}",
      { scriptId: params.scriptId, deploymentId: params.deploymentId },
      commonQuery(params),
      undefined,
      options
    );
  }

  /** `PUT /v1/projects/{scriptId}/deployments/{deploymentId}` — updates a deployment. */
  async updateDeployment(params: UpdateDeploymentParams, options: RequestOptions = {}): Promise<Deployment> {
    return this.send<Deployment>(
      "PUT",
      "/v1/projects/{scriptId}/deployments/{deploymentId}",
      { scriptId: params.scriptId, deploymentId: params.deploymentId },
      commonQuery(params),
      params.body,
      options
    );
  }

  /** `GET /v1/projects/{scriptId}/metrics` — gets metrics data for a script. */
  async getMetrics(params: GetMetricsParams, options: RequestOptions = {}): Promise<Metrics> {
    return this.send<Metrics>(
      "GET",
      "/v1/projects/{scriptId}/metrics",
      { scriptId: params.scriptId },
      {
        ...commonQuery(params),
        "metricsFilter.deploymentId": params.metricsFilter?.deploymentId,
        metricsGranularity: params.metricsGranularity,
      },
      undefined,
      options
    );
  }

  /** `GET /v1/projects/{scriptId}/versions` — lists the project's versions. */
  async listVersions(params: ListVersionsParams, options: RequestOptions = {}): Promise<ListVersionsResponse> {
    return this.send<ListVersionsResponse>(
      "GET",
      "/v1/projects/{scriptId}/versions",
      { scriptId: params.scriptId },
      { ...commonQuery(params), pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** `POST /v1/projects/{scriptId}/versions` — creates an immutable version. */
  async createVersion(params: CreateVersionParams, options: RequestOptions = {}): Promise<Version> {
    return this.send<Version>(
      "POST",
      "/v1/projects/{scriptId}/versions",
      { scriptId: params.scriptId },
      commonQuery(params),
      params.body,
      options
    );
  }

  /** `GET /v1/projects/{scriptId}/versions/{versionNumber}` — gets a version. */
  async getVersion(params: GetVersionParams, options: RequestOptions = {}): Promise<Version> {
    return this.send<Version>(
      "GET",
      "/v1/projects/{scriptId}/versions/{versionNumber}",
      { scriptId: params.scriptId, versionNumber: params.versionNumber },
      commonQuery(params),
      undefined,
      options
    );
  }

  /** `POST /v1/scripts/{scriptId}:run` — runs a function in a script project. */
  async runScript(params: RunScriptParams, options: RequestOptions = {}): Promise<Operation> {
    return this.send<Operation>(
      "POST",
      "/v1/scripts/{scriptId}:run",
      { scriptId: params.scriptId },
      commonQuery(params),
      params.body,
      options
    );
  }

  private buildHeaders(payload: string | undefined): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
    }
    headers.set("Accept", "application/json");
    if (this.accessToken !== undefined) {
      headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
    }
    if (payload !== undefined) {
      headers.set("Content-Type", "application/json");
    }
    return headers;
  }

  /**
   * Refresh the access token exactly once for concurrent callers: every request
   * that hits a 401 while a refresh is in flight awaits the same promise, so the
   * token endpoint is never called in parallel and no token can leak between them.
   */
  private refreshToken(): Promise<string> {
    if (this.refreshing !== undefined) {
      return this.refreshing;
    }
    const pending = (async (): Promise<string> => {
      try {
        let token: string | undefined;
        if (this.refreshHook !== undefined) {
          token = (await this.refreshHook()).access_token;
        } else if (this.tokenUrl !== undefined) {
          const body = new URLSearchParams({ grant_type: "refresh_token" });
          if (this.clientId !== undefined) {
            body.set("client_id", this.clientId);
          }
          if (this.clientSecret !== undefined) {
            body.set("client_secret", this.clientSecret);
          }
          const response = await this.fetchFn(new URL(this.tokenUrl), {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: body.toString(),
          });
          const payload: unknown = await response.json();
          if (payload !== null && typeof payload === "object" && "access_token" in payload) {
            const value = (payload as { access_token?: unknown }).access_token;
            token = typeof value === "string" ? value : undefined;
          }
        }
        if (token === undefined || token.length === 0) {
          throw new Error("OAuth refresh failed");
        }
        this.accessToken = token;
        return token;
      } finally {
        this.refreshing = undefined;
      }
    })();
    this.refreshing = pending;
    return pending;
  }

  private async send<T>(
    method: string,
    pathTemplate: string,
    pathParams: Readonly<Record<string, string | number>>,
    query: Readonly<Record<string, QueryValue>>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    if (body !== undefined && body !== null && typeof body === "object") {
      assertSafeJson(body);
    }
    const url = this.buildUrl(fillPath(pathTemplate, pathParams), query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = null;
    let refreshed = false;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = this.buildHeaders(payload);
        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();

        if (response.status === 401 && !refreshed && (this.refreshHook !== undefined || this.tokenUrl !== undefined)) {
          refreshed = true;
          await this.refreshToken();
          continue;
        }

        const parsed = parseBody(text, response.ok);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          redactSecrets(`HTTP ${response.status} for ${method} ${pathTemplate}`, [this.accessToken]),
          response.status,
          parsed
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
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
