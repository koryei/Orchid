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
 * Zero-dependency TypeScript SDK for the Apps Script API.
 * Only Web Standards are used: `fetch`, `URL`, `Headers` and `AbortController`.
 */

export type JsonValue = string | number | boolean | null | JsonObject | JsonValue[];
export interface JsonObject {
  readonly [key: string]: JsonValue;
}
export type QueryValue = string | number | boolean | readonly (string | number)[] | undefined;
export type CommonQuery = Record<string, QueryValue>;
export interface FetchLike {
  (input: string | URL | Request, init?: RequestInit): Promise<Response>;
}
export interface RequestOptions {
  readonly signal?: AbortSignal;
}
export interface TokenRefreshResult {
  readonly access_token: string;
}
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}
export interface ParamBag {
  readonly [key: string]: unknown;
}
export interface ClientOptions {
  readonly baseUrl?: string;
  readonly accessToken?: string;
  readonly headers?: Readonly<Record<string, string>>;
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
  readonly fetch?: FetchLike;
  readonly refreshAccessToken?: () => Promise<TokenRefreshResult>;
  readonly tokenUrl?: string;
  readonly clientId?: string;
  readonly clientSecret?: string;
}

export type UserAccessLevel = "USER_ACCESS_LEVEL_UNSPECIFIED" | "NONE" | "READ" | "WRITE" | "OWNER";
export type MetricsGranularity = "UNSPECIFIED_GRANULARITY" | "WEEKLY" | "DAILY";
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

export interface GoogleAppsScriptTypeUser {
  readonly domain?: string;
  readonly email?: string;
  readonly name?: string;
  readonly photoUrl?: string;
}
export interface File {
  readonly name?: string;
  readonly type?: string;
  readonly source?: string;
  readonly createTime?: string;
  readonly updateTime?: string;
  readonly lastModifyUser?: GoogleAppsScriptTypeUser;
}
export interface Content {
  readonly scriptId?: string;
  readonly files?: readonly File[];
}
export interface Project {
  readonly scriptId?: string;
  readonly title?: string;
  readonly parentId?: string;
  readonly createTime?: string;
  readonly updateTime?: string;
  readonly creator?: GoogleAppsScriptTypeUser;
  readonly lastModifyUser?: GoogleAppsScriptTypeUser;
}
export interface GoogleAppsScriptTypeWebAppConfig {
  readonly access?: UserAccessLevel;
  readonly executeAs?: string;
}
export interface GoogleAppsScriptTypeWebAppEntryPoint {
  readonly url?: string;
  readonly entryPointConfig?: GoogleAppsScriptTypeWebAppConfig;
}
export interface GoogleAppsScriptTypeExecutionApiConfig {
  readonly access?: UserAccessLevel;
}
export interface GoogleAppsScriptTypeExecutionApiEntryPoint {
  readonly entryPointConfig?: GoogleAppsScriptTypeExecutionApiConfig;
}
export interface GoogleAppsScriptTypeAddOnEntryPoint {
  readonly addOnType?: string;
  readonly description?: string;
  readonly helpUrl?: string;
  readonly postInstallTipUrl?: string;
  readonly reportIssueUrl?: string;
  readonly title?: string;
}
export interface EntryPoint {
  readonly entryPointType?: string;
  readonly webApp?: GoogleAppsScriptTypeWebAppEntryPoint;
  readonly executionApi?: GoogleAppsScriptTypeExecutionApiEntryPoint;
  readonly addOn?: GoogleAppsScriptTypeAddOnEntryPoint;
}
export interface DeploymentConfig {
  readonly scriptId?: string;
  readonly versionNumber?: number;
  readonly manifestFileName?: string;
  readonly description?: string;
}
export interface Deployment {
  readonly deploymentId?: string;
  readonly deploymentConfig?: DeploymentConfig;
  readonly updateTime?: string;
  readonly entryPoints?: readonly EntryPoint[];
}
export interface ListDeploymentsResponse {
  readonly deployments?: readonly Deployment[];
  readonly nextPageToken?: string;
}
export interface UpdateDeploymentRequest {
  readonly deploymentConfig?: DeploymentConfig;
}
export interface Version {
  readonly scriptId?: string;
  readonly versionNumber?: number;
  readonly description?: string;
  readonly createTime?: string;
}
export interface ListVersionsResponse {
  readonly versions?: readonly Version[];
  readonly nextPageToken?: string;
}
export interface MetricsValue {
  readonly value?: string;
  readonly endTime?: string;
}
export interface Metrics {
  readonly activeUsers?: readonly MetricsValue[];
  readonly totalExecutions?: readonly MetricsValue[];
  readonly failedExecutions?: readonly MetricsValue[];
}
export interface MetricsFilter {
  readonly deploymentId?: string;
}
export interface ExecutionRequest {
  readonly function: string;
  readonly parameters?: readonly unknown[];
  readonly devMode?: boolean;
  readonly sessionState?: string;
}
export interface ExecutionResponse {
  readonly result?: unknown;
}
export interface Status {
  readonly code?: number;
  readonly message?: string;
  readonly details?: readonly JsonObject[];
}
export interface Operation {
  readonly name?: string;
  readonly done?: boolean;
  readonly response?: ExecutionResponse;
  readonly error?: Status;
}
export interface GoogleAppsScriptTypeFunction {
  readonly name?: string;
}
export interface GoogleAppsScriptTypeFunctionSet {
  readonly values?: readonly GoogleAppsScriptTypeFunction[];
}
export interface GoogleAppsScriptTypeProcess {
  readonly projectName?: string;
  readonly functionName?: string;
  readonly processType?: ProcessType;
  readonly processStatus?: ProcessStatus;
  readonly userAccessLevel?: UserAccessLevel;
  readonly startTime?: string;
  readonly duration?: string;
  readonly runtimeVersion?: string;
}
export interface ScriptProcessFilter {
  readonly deploymentId?: string;
  readonly endTime?: string;
  readonly functionName?: string;
  readonly startTime?: string;
  readonly statuses?: readonly ProcessStatus[];
  readonly types?: readonly ProcessType[];
  readonly userAccessLevels?: readonly UserAccessLevel[];
}
export interface UserProcessFilter extends ScriptProcessFilter {
  readonly projectName?: string;
  readonly scriptId?: string;
}
export interface ListUserProcessesResponse {
  readonly processes?: readonly GoogleAppsScriptTypeProcess[];
  readonly nextPageToken?: string;
}
export interface ListScriptProcessesResponse {
  readonly processes?: readonly GoogleAppsScriptTypeProcess[];
  readonly nextPageToken?: string;
}
export interface CreateProjectRequest {
  readonly title?: string;
  readonly parentId?: string;
}
export interface Empty {
  readonly [key: string]: never;
}

export interface ListProcessesParams extends ParamBag {
  readonly pageSize?: number;
  readonly pageToken?: string;
  readonly userProcessFilter?: UserProcessFilter;
}
export interface ListScriptProcessesParams extends ParamBag {
  readonly scriptId?: string;
  readonly pageSize?: number;
  readonly pageToken?: string;
  readonly scriptProcessFilter?: ScriptProcessFilter;
}
export interface CreateProjectParams extends ParamBag {
  readonly body?: CreateProjectRequest;
}
export interface GetProjectParams extends ParamBag {
  readonly scriptId: string;
}
export interface GetContentParams extends ParamBag {
  readonly scriptId: string;
  readonly versionNumber?: number;
}
export interface UpdateContentParams extends ParamBag {
  readonly scriptId: string;
  readonly body?: Content;
}
export interface ListDeploymentsParams extends ParamBag {
  readonly scriptId: string;
  readonly pageSize?: number;
  readonly pageToken?: string;
}
export interface CreateDeploymentParams extends ParamBag {
  readonly scriptId: string;
  readonly body?: DeploymentConfig;
}
export interface GetDeploymentParams extends ParamBag {
  readonly scriptId: string;
  readonly deploymentId: string;
}
export interface DeleteDeploymentParams extends ParamBag {
  readonly scriptId: string;
  readonly deploymentId: string;
}
export interface UpdateDeploymentParams extends ParamBag {
  readonly scriptId: string;
  readonly deploymentId: string;
  readonly body?: UpdateDeploymentRequest;
}
export interface GetMetricsParams extends ParamBag {
  readonly scriptId: string;
  readonly metricsGranularity?: MetricsGranularity;
  readonly metricsFilter?: MetricsFilter;
}
export interface ListVersionsParams extends ParamBag {
  readonly scriptId: string;
  readonly pageSize?: number;
  readonly pageToken?: string;
}
export interface CreateVersionParams extends ParamBag {
  readonly scriptId: string;
  readonly body?: Version;
}
export interface GetVersionParams extends ParamBag {
  readonly scriptId: string;
  readonly versionNumber: number;
}
export interface RunScriptParams extends ParamBag {
  readonly scriptId: string;
  readonly body?: ExecutionRequest | Record<string, unknown>;
}

/** Every operation, packed as `"METHOD path|operationId"` (single source of truth). */
const ROUTES = [
  "GET /v1/processes|script.processes.list",
  "GET /v1/processes:listScriptProcesses|script.processes.listScriptProcesses",
  "POST /v1/projects|script.projects.create",
  "GET /v1/projects/{scriptId}|script.projects.get",
  "GET /v1/projects/{scriptId}/content|script.projects.getContent",
  "PUT /v1/projects/{scriptId}/content|script.projects.updateContent",
  "GET /v1/projects/{scriptId}/deployments|script.projects.deployments.list",
  "POST /v1/projects/{scriptId}/deployments|script.projects.deployments.create",
  "DELETE /v1/projects/{scriptId}/deployments/{deploymentId}|script.projects.deployments.delete",
  "GET /v1/projects/{scriptId}/deployments/{deploymentId}|script.projects.deployments.get",
  "PUT /v1/projects/{scriptId}/deployments/{deploymentId}|script.projects.deployments.update",
  "GET /v1/projects/{scriptId}/metrics|script.projects.getMetrics",
  "GET /v1/projects/{scriptId}/versions|script.projects.versions.list",
  "POST /v1/projects/{scriptId}/versions|script.projects.versions.create",
  "GET /v1/projects/{scriptId}/versions/{versionNumber}|script.projects.versions.get",
  "POST /v1/scripts/{scriptId}:run|script.scripts.run",
] as const;

function parse(entry: string): readonly [string, string, string] {
  const bar = entry.indexOf("|");
  const operation = entry.slice(0, bar);
  const space = operation.indexOf(" ");
  return [operation.slice(0, space), operation.slice(space + 1), entry.slice(bar + 1)];
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map((entry) => {
  const [method, path, operationId] = parse(entry);
  return { method, path, operationId };
});

const DEFAULT_BASE_URL = "https://script.googleapis.com";
const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const ALIASES: Record<string, string> = {
  accessToken: "access_token",
  oauthToken: "oauth_token",
  uploadProtocol: "upload_protocol",
  xgafv: "$.xgafv",
};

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

/** Error raised when the OAuth token refresh itself fails. */
export class RefreshError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RefreshError";
  }
}

/** True when a rejection came from an aborted request rather than the transport. */
function isAbort(error: unknown): boolean {
  if (error instanceof Error && error.name === "AbortError") {
    return true;
  }
  return error instanceof Error && /abort/i.test(error.message);
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted === true) {
      reject(new Error("Request aborted"));
      return;
    }
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(new Error("Request aborted"));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.trim().length === 0) {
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

function fillPath(template: string, params: Readonly<Record<string, unknown>>): string {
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
    if (Array.isArray(value)) {
      for (const item of value) {
        url.searchParams.append(key, sanitizeQueryValue(String(item)));
      }
      continue;
    }
    url.searchParams.set(key, sanitizeQueryValue(String(value)));
  }
}

/** Parse a `Retry-After` header (delta-seconds or an HTTP date) into milliseconds. */
function retryAfterMs(header: string | null, now: number): number | undefined {
  if (header === null || header.trim().length === 0) {
    return undefined;
  }
  const seconds = Number(header);
  if (Number.isFinite(seconds)) {
    return seconds > 0 ? seconds * 1000 : undefined;
  }
  const date = Date.parse(header);
  if (Number.isNaN(date)) {
    return undefined;
  }
  const delta = date - now;
  return delta > 0 ? delta : undefined;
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
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    appendQuery(url, query);
    return url;
  }

  /**
   * Execute operation `index` of the route table: path parameters are read from
   * `params` by placeholder name, every other option becomes a query parameter
   * (nested option objects flatten as `filter.field`) and `params.body` is the
   * JSON request body.
   */
  invoke<T>(index: number, params: ParamBag, options: RequestOptions = {}): Promise<T> {
    const [method, path] = parse(ROUTES[index] ?? "");
    const query: Record<string, QueryValue> = {};
    for (const [key, value] of Object.entries(params)) {
      if (key === "body" || path.includes(`{${key}}`)) {
        continue;
      }
      const name = ALIASES[key] ?? key;
      if (value !== null && typeof value === "object" && !Array.isArray(value)) {
        for (const [sub, item] of Object.entries(value as Record<string, unknown>)) {
          query[`${name}.${sub}`] = item as QueryValue;
        }
      } else if (value !== undefined) {
        query[name] = value as QueryValue;
      }
    }
    return this.send<T>(method, path, params, query, params.body, options);
  }

  listProcesses(params: ListProcessesParams = {}, options?: RequestOptions): Promise<ListUserProcessesResponse> {
    return this.invoke(0, params, options);
  }

  listScriptProcesses(
    params: ListScriptProcessesParams = {},
    options?: RequestOptions
  ): Promise<ListScriptProcessesResponse> {
    return this.invoke(1, params, options);
  }

  createProject(params: CreateProjectParams = {}, options?: RequestOptions): Promise<Project> {
    return this.invoke(2, params, options);
  }

  getProject(params: GetProjectParams, options?: RequestOptions): Promise<Project> {
    return this.invoke(3, params, options);
  }

  getContent(params: GetContentParams, options?: RequestOptions): Promise<Content> {
    return this.invoke(4, params, options);
  }

  updateContent(params: UpdateContentParams, options?: RequestOptions): Promise<Content> {
    return this.invoke(5, params, options);
  }

  listDeployments(params: ListDeploymentsParams, options?: RequestOptions): Promise<ListDeploymentsResponse> {
    return this.invoke(6, params, options);
  }

  createDeployment(params: CreateDeploymentParams, options?: RequestOptions): Promise<Deployment> {
    return this.invoke(7, params, options);
  }

  deleteDeployment(params: DeleteDeploymentParams, options?: RequestOptions): Promise<Empty> {
    return this.invoke(8, params, options);
  }

  getDeployment(params: GetDeploymentParams, options?: RequestOptions): Promise<Deployment> {
    return this.invoke(9, params, options);
  }

  updateDeployment(params: UpdateDeploymentParams, options?: RequestOptions): Promise<Deployment> {
    return this.invoke(10, params, options);
  }

  getMetrics(params: GetMetricsParams, options?: RequestOptions): Promise<Metrics> {
    return this.invoke(11, params, options);
  }

  listVersions(params: ListVersionsParams, options?: RequestOptions): Promise<ListVersionsResponse> {
    return this.invoke(12, params, options);
  }

  createVersion(params: CreateVersionParams, options?: RequestOptions): Promise<Version> {
    return this.invoke(13, params, options);
  }

  getVersion(params: GetVersionParams, options?: RequestOptions): Promise<Version> {
    return this.invoke(14, params, options);
  }

  runScript(params: RunScriptParams, options?: RequestOptions): Promise<Operation> {
    return this.invoke(15, params, options);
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
   * Fetch a fresh access token from the OAuth token endpoint or the injected
   * hook. Every failure is normalised into a `RefreshError` so callers never
   * mistake a refresh failure for a retryable transport error.
   */
  private async requestToken(): Promise<string> {
    let token: string | undefined;
    try {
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
    } catch (error) {
      const reason = error instanceof Error ? error.message : "token endpoint unreachable";
      throw new RefreshError(redactSecrets(reason, [this.accessToken, this.clientSecret]));
    }
    if (token === undefined || token.length === 0) {
      throw new RefreshError("OAuth refresh failed");
    }
    this.accessToken = token;
    return token;
  }

  /**
   * Refresh the access token exactly once for concurrent callers: every request
   * that hits a 401 while a refresh is in flight awaits the same promise, so the
   * token endpoint is never called in parallel and no token leaks between them.
   */
  private refreshToken(): Promise<string> {
    if (this.refreshing !== undefined) {
      return this.refreshing;
    }
    const pending = this.requestToken().finally(() => {
      this.refreshing = undefined;
    });
    this.refreshing = pending;
    return pending;
  }

  private async send<T>(
    method: string,
    pathTemplate: string,
    pathParams: Readonly<Record<string, unknown>>,
    query: Readonly<Record<string, QueryValue>>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    if (body !== undefined && body !== null && typeof body === "object") {
      assertSafeJson(body);
    }
    const url = this.buildUrl(fillPath(pathTemplate, pathParams), query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let refreshed = false;
    let attempt = 0;

    while (attempt <= this.maxRetries) {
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
          attempt += 1;
          await sleep(this.retryDelay(response, attempt), options.signal);
          continue;
        }
        throw new ApiError(
          redactSecrets(`HTTP ${response.status} for ${method} ${pathTemplate}`, [this.accessToken]),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError || error instanceof RefreshError) {
          throw error;
        }
        if (options.signal?.aborted === true || isAbort(error)) {
          throw new Error("Request aborted");
        }
        attempt += 1;
        if (attempt > this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * attempt, options.signal);
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw new Error(`Request failed: ${method} ${pathTemplate}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const header = retryAfterMs(response.headers.get("Retry-After"), Date.now());
    if (header !== undefined) {
      return Math.min(header, 2_000);
    }
    return this.baseDelayMs * attempt;
  }
}

/** Convenience factory mirroring the `OrchidClient` constructor. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
