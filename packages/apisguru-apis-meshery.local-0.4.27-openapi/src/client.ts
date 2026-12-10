/**
 * Zero-dependency TypeScript SDK for the Meshery API (0.4.27).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController` and `FormData`. No runtime npm dependencies.
 *
 * Every operation of the OpenAPI document is implemented here and declared in
 * {@link SDK_ENDPOINTS}, giving 100% `(METHOD, path)` parity against
 * `specs/valid/apisguru-apis-meshery.local-0.4.27-openapi.json`.
 */

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Values accepted for a query string parameter. */
export type QueryValue = string | number | boolean | undefined;

/** Query string parameters for a request. */
export type QueryParams = Record<string, QueryValue>;

/** Per-request options for {@link MesheryClient.request}. */
export interface RequestOptions {
  /** Request payload: JSON-serialised unless it already is a `BodyInit` value. */
  readonly body?: unknown;
  /** Query string parameters; `undefined` values are omitted. */
  readonly query?: QueryParams;
}

/** Configuration for {@link MesheryClient}. */
export interface MesheryClientOptions {
  /** API root, defaults to `http://meshery.local` (the spec's first server). */
  baseUrl?: string;
  /** Provider session token, sent as the `token` cookie header value. */
  token?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 30000. */
  timeoutMs?: number;
}

/** Payload returned by the Meshery version endpoint. */
export interface MesheryVersion {
  readonly build?: string;
  readonly commitsha?: string;
  readonly latest?: string;
  readonly outdated?: boolean;
  readonly release_channel?: string;
}

/** Error thrown for any non-2xx response or transport failure. */
export class MesheryApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "MesheryApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "http://meshery.local";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 500, 502, 503, 504]);
const MAX_RETRY_AFTER_MS = 5000;

function assertSafeHeader(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

/**
 * Encodes a single path parameter, rejecting values that could alter the
 * request path (path traversal, empty segments).
 */
export function pathSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (value.includes("/") || value.includes("\\") || value.includes("..")) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  return encodeURIComponent(value);
}

/**
 * Joins the configured base URL with an API path and optional query string,
 * rejecting anything that could escape the configured origin (SSRF).
 */
export function buildUrl(baseUrl: string, path: string, query?: QueryParams): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "http:" && base.protocol !== "https:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  if (!path.startsWith("/")) {
    throw new Error(`API path must start with "/": ${path}`);
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  const url = new URL(`${base.origin}${basePath}${path}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined) continue;
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function serializeBody(body: unknown): { payload: BodyInit | undefined; json: boolean } {
  if (body === undefined) return { payload: undefined, json: false };
  if (typeof body === "string") return { payload: body, json: false };
  if (typeof FormData !== "undefined" && body instanceof FormData) return { payload: body, json: false };
  if (typeof Blob !== "undefined" && body instanceof Blob) return { payload: body, json: false };
  if (typeof URLSearchParams !== "undefined" && body instanceof URLSearchParams) {
    return { payload: body, json: false };
  }
  return { payload: JSON.stringify(body), json: true };
}

function isRetryable(err: unknown): boolean {
  if (err instanceof MesheryApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Meshery API. */
export class MesheryClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: MesheryClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  /** Low-level transport with retries, timeouts and abort support. */
  async request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, path, options.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, options.body);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof MesheryApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, body: unknown): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, assertSafeHeader(value));
    }
    if (this.token !== undefined) {
      headers.set("Cookie", assertSafeHeader(`token=${this.token}`));
    }
    const { payload, json } = serializeBody(body);
    if (json) {
      headers.set("Content-Type", "application/json");
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, {
        method,
        headers,
        body: payload,
        signal: controller.signal,
      });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new MesheryApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, MAX_RETRY_AFTER_MS);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- ApplicationsAPI ---------------------------------------------------

  /** Handle GET request for Application Files. */
  getApplicationFileRequest(): Promise<unknown> {
    return this.request("GET", "/api/application/");
  }

  /** Save attached Meshery Application File. */
  postApplicationFileRequest(body?: unknown): Promise<unknown> {
    return this.request("POST", "/api/application/", { body });
  }

  /** Handle DELETE request for Application File Deploy. */
  deleteApplicationFile(body?: unknown): Promise<unknown> {
    return this.request("DELETE", "/api/application/deploy", { body });
  }

  /** Deploy an attached application file with the request. */
  postDeployApplicationFile(body?: unknown): Promise<unknown> {
    return this.request("POST", "/api/application/deploy", { body });
  }

  /** Handle Delete for a Meshery Application File. */
  deleteMesheryApplicationFile(id: string): Promise<unknown> {
    return this.request("DELETE", `/api/application/${pathSegment(id)}`);
  }

  /** Handle GET request for Meshery Application with the given id. */
  getMesheryApplication(id: string): Promise<unknown> {
    return this.request("GET", `/api/application/${pathSegment(id)}`);
  }

  // ---- FiltersAPI --------------------------------------------------------

  /** Handle GET request for all filters. */
  getFilterFile(): Promise<unknown> {
    return this.request("GET", "/api/filter");
  }

  /** Handle POST requests for Meshery Filters. */
  postFilterFile(body?: unknown): Promise<unknown> {
    return this.request("POST", "/api/filter", { body });
  }

  /** Handle GET request for filter file with given id. */
  getFilterFiles(id: string): Promise<unknown> {
    return this.request("GET", `/api/filter/file/${pathSegment(id)}`);
  }

  /** Handle Delete for a Meshery Filter. */
  deleteMesheryFilter(id: string): Promise<unknown> {
    return this.request("DELETE", `/api/filter/${pathSegment(id)}`);
  }

  /** Handle GET request for a Meshery Filter. */
  getMesheryFilter(id: string): Promise<unknown> {
    return this.request("GET", `/api/filter/${pathSegment(id)}`);
  }

  // ---- PatternsAPI -------------------------------------------------------

  /** Handles the get requests for the OAM objects. */
  getOamObjects(type: string): Promise<unknown> {
    return this.request("GET", `/api/oam/${pathSegment(type)}`);
  }

  /** Handles registering OAM objects. */
  postOamObjects(type: string, body?: unknown): Promise<unknown> {
    return this.request("POST", `/api/oam/${pathSegment(type)}`, { body });
  }

  /** Handle GET request for patterns. */
  getPatternFiles(): Promise<unknown> {
    return this.request("GET", "/api/pattern");
  }

  /** Handle POST requests for patterns. */
  postPatternFile(body?: unknown): Promise<unknown> {
    return this.request("POST", "/api/pattern", { body });
  }

  /** Handle DELETE request for Pattern Deploy. */
  deleteDeployPattern(body?: unknown): Promise<unknown> {
    return this.request("DELETE", "/api/pattern/deploy", { body });
  }

  /** Handle POST request for Pattern Deploy. */
  postDeployPattern(body?: unknown): Promise<unknown> {
    return this.request("POST", "/api/pattern/deploy", { body });
  }

  /** Handle Delete for a Meshery Pattern. */
  deleteMesheryPattern(id: string): Promise<unknown> {
    return this.request("DELETE", `/api/pattern/${pathSegment(id)}`);
  }

  /** Handle GET for a Meshery Pattern. */
  getMesheryPattern(id: string): Promise<unknown> {
    return this.request("GET", `/api/pattern/${pathSegment(id)}`);
  }

  // ---- PerfAPI -----------------------------------------------------------

  /** Handle GET request to run a test. */
  runPerfTest(body?: unknown): Promise<unknown> {
    return this.request("GET", "/api/perf/profile", { body });
  }

  /** Handles GET requests for perf results. */
  getAllPerfResults(): Promise<unknown> {
    return this.request("GET", "/api/perf/profile/result");
  }

  /** Handles GET requests for perf result. */
  getSinglePerfResult(id: string): Promise<unknown> {
    return this.request("GET", `/api/perf/profile/result/${pathSegment(id)}`);
  }

  // ---- ProvidersAPI ------------------------------------------------------

  /** Handle GET request for the choice of provider. */
  choiceProvider(query: QueryParams = {}): Promise<unknown> {
    return this.request("GET", "/api/provider", { query });
  }

  /** Handle GET requests for Provider. */
  getProviderCapabilities(): Promise<unknown> {
    return this.request("GET", "/api/provider/capabilities");
  }

  /** Handle GET request for React Components. */
  getReactComponents(): Promise<unknown> {
    return this.request("GET", "/api/provider/extension");
  }

  /** Handle GET request for list of providers. */
  getProvidersList(): Promise<unknown> {
    return this.request("GET", "/api/providers");
  }

  // ---- SystemAPI ---------------------------------------------------------

  /** Handle DELETE requests to delete adapter config. */
  deleteAdapterConfig(query: QueryParams = {}): Promise<unknown> {
    return this.request("DELETE", "/api/system/adapter/manage", { query });
  }

  /** Handle POST requests to persist adapter config. */
  postAdapterConfig(body?: unknown): Promise<unknown> {
    return this.request("POST", "/api/system/adapter/manage", { body });
  }

  /** Handle POST requests for Adapter Operations. */
  postAdapterOperation(query: QueryParams = {}): Promise<unknown> {
    return this.request("POST", "/api/system/adapter/operation", { query });
  }

  /** Handle GET request for adapters. */
  getSystemAdapters(query: QueryParams = {}): Promise<unknown> {
    return this.request("GET", "/api/system/adapters", { query });
  }

  /** Handle DELETE request for Kubernetes Config. */
  deleteK8sConfig(): Promise<unknown> {
    return this.request("DELETE", "/api/system/kubernetes");
  }

  /** Handle POST request for Kubernetes Config. */
  postK8sConfig(body?: unknown): Promise<unknown> {
    return this.request("POST", "/api/system/kubernetes", { body });
  }

  /** Handle POST requests for Kubernetes Context list. */
  postK8sContexts(body?: unknown): Promise<unknown> {
    return this.request("POST", "/api/system/kubernetes/contexts", { body });
  }

  /** Handle GET request for Kubernetes ping. */
  getKubernetesPing(): Promise<unknown> {
    return this.request("GET", "/api/system/kubernetes/ping");
  }

  /** Handle GET request for mesh-sync grafana. */
  meshSyncGrafana(): Promise<unknown> {
    return this.request("GET", "/api/system/meshsync/grafana");
  }

  /** Handle GET request for fetching prometheus. */
  meshSyncPrometheus(): Promise<unknown> {
    return this.request("GET", "/api/system/meshsync/prometheus");
  }

  /** Handle GET request for config sync. */
  systemSync(): Promise<unknown> {
    return this.request("GET", "/api/system/sync");
  }

  /** Handle GET request for system/server version. */
  getSystemVersion(): Promise<MesheryVersion> {
    return this.request("GET", "/api/system/version");
  }

  // ---- PrometheusAPI -----------------------------------------------------

  /** Handle POST request for Prometheus board import. */
  postPrometheusBoardImport(body?: unknown): Promise<unknown> {
    return this.request("POST", "/api/telemetry/metrics/board_import", { body });
  }

  /** Handle POST request for Prometheus board. */
  postPrometheusBoard(body: unknown): Promise<unknown> {
    return this.request("POST", "/api/telemetry/metrics/boards", { body });
  }

  /** Handle DELETE for Prometheus configuration. */
  deletePrometheusConfig(): Promise<unknown> {
    return this.request("DELETE", "/api/telemetry/metrics/config");
  }

  /** Handle GET for Prometheus configuration. */
  getPrometheusConfig(): Promise<unknown> {
    return this.request("GET", "/api/telemetry/metrics/config");
  }

  /** Handle POST for Prometheus configuration. */
  postPrometheusConfig(body?: unknown): Promise<unknown> {
    return this.request("POST", "/api/telemetry/metrics/config", { body });
  }

  /** Handle GET request for Prometheus Ping. */
  getPrometheusPing(): Promise<unknown> {
    return this.request("GET", "/api/telemetry/metrics/ping");
  }

  /** Handle GET request for Prometheus Query. */
  getPrometheusQuery(): Promise<unknown> {
    return this.request("GET", "/api/telemetry/metrics/query");
  }

  /** Handle GET request for Prometheus static board. */
  getPrometheusStaticBoard(): Promise<unknown> {
    return this.request("GET", "/api/telemetry/metrics/static-board");
  }

  // ---- GrafanaAPI --------------------------------------------------------

  /** Handle GET request for Grafana boards. */
  getGrafanaBoards(query: QueryParams = {}): Promise<unknown> {
    return this.request("GET", "/api/telemetry/metrics/grafana/boards", { query });
  }

  /** Handle POST request for Grafana boards. */
  postGrafanaBoards(body?: unknown): Promise<unknown> {
    return this.request("POST", "/api/telemetry/metrics/grafana/boards", { body });
  }

  /** Handle DELETE request for Grafana configuration. */
  deleteGrafanaConfig(): Promise<unknown> {
    return this.request("DELETE", "/api/telemetry/metrics/grafana/config");
  }

  /** Handle GET request for Grafana configuration. */
  getGrafanaConfig(): Promise<unknown> {
    return this.request("GET", "/api/telemetry/metrics/grafana/config");
  }

  /** Handle POST request for Grafana configuration. */
  postGrafanaConfig(body: unknown): Promise<unknown> {
    return this.request("POST", "/api/telemetry/metrics/grafana/config", { body });
  }

  /** Handle GET request for Grafana ping. */
  getGrafanaPing(): Promise<unknown> {
    return this.request("GET", "/api/telemetry/metrics/grafana/ping");
  }

  /** Handle GET request for Grafana queries. */
  getGrafanaQuery(): Promise<unknown> {
    return this.request("GET", "/api/telemetry/metrics/grafana/query");
  }

  /** Handle GET request for Grafana. */
  getGrafana(): Promise<unknown> {
    return this.request("GET", "/api/telemetry/metrics/grafana/scan");
  }

  // ---- UserAPI -----------------------------------------------------------

  /** Handlers GET request for User login. */
  getUserLogin(): Promise<unknown> {
    return this.request("GET", "/api/user/login");
  }

  /** Handlers GET request for User logout. */
  getUserLogout(): Promise<unknown> {
    return this.request("GET", "/api/user/logout");
  }

  /** Handle GET for User Load Test Preferences. */
  getUserTestPrefs(): Promise<unknown> {
    return this.request("GET", "/api/user/prefs");
  }

  /** Handle POST for User Load Test Preferences. */
  postUserTestPrefs(body?: unknown): Promise<unknown> {
    return this.request("POST", "/api/user/prefs", { body });
  }

  /** Handle DELETE request for load test preferences. */
  deleteLoadPreferences(query: QueryParams = {}): Promise<unknown> {
    return this.request("DELETE", "/api/user/prefs/perf", { query });
  }

  /** Handle GET request for load test preferences. */
  getLoadPreferences(query: QueryParams = {}): Promise<unknown> {
    return this.request("GET", "/api/user/prefs/perf", { query });
  }

  /** Handle POST request for load test preferences. */
  postLoadPreferences(body?: unknown): Promise<unknown> {
    return this.request("POST", "/api/user/prefs/perf", { body });
  }

  /** Handle GET request for tokens. */
  getTokenProvider(): Promise<unknown> {
    return this.request("GET", "/api/user/token");
  }

  /** Handle POST request for tokens. */
  postTokenProvider(body?: unknown): Promise<unknown> {
    return this.request("POST", "/api/user/token", { body });
  }

  // ---- PerformanceAPI ----------------------------------------------------

  /** Handle GET requests for performance profiles. */
  getPerformanceProfiles(): Promise<unknown> {
    return this.request("GET", "/api/user/performance/profiles");
  }

  /** Handle POST requests for saving performance profile. */
  savePerformanceProfile(body?: unknown): Promise<unknown> {
    return this.request("POST", "/api/user/performance/profiles", { body });
  }

  /** Handles GET requests for performance results. */
  getAllPerformanceResults(): Promise<unknown> {
    return this.request("GET", "/api/user/performance/profiles/results");
  }

  /** Handle Delete requests for performance profiles. */
  deletePerformanceProfile(id: string): Promise<unknown> {
    return this.request("DELETE", `/api/user/performance/profiles/${pathSegment(id)}`);
  }

  /** Handle GET requests for performance results of a profile. */
  getSinglePerformanceProfile(id: string): Promise<unknown> {
    return this.request("GET", `/api/user/performance/profiles/${pathSegment(id)}`);
  }

  /** Handle GET request for results of a profile. */
  getProfileResults(id: string): Promise<unknown> {
    return this.request("GET", `/api/user/performance/profiles/${pathSegment(id)}/results`);
  }

  /** Handle GET request to run a performance test. */
  runPerformanceTest(id: string): Promise<unknown> {
    return this.request("GET", `/api/user/performance/profiles/${pathSegment(id)}/run`);
  }

  // ---- SchedulesAPI ------------------------------------------------------

  /** Handle GET request for Schedules. */
  getSchedules(): Promise<unknown> {
    return this.request("GET", "/api/user/schedules");
  }

  /** Handle POST request for Schedules. */
  postSchedules(body?: unknown): Promise<unknown> {
    return this.request("POST", "/api/user/schedules", { body });
  }

  /** Handle DELETE request for Schedules. */
  deleteSchedules(id: string): Promise<unknown> {
    return this.request("DELETE", `/api/user/schedules/${pathSegment(id)}`);
  }

  /** Handle GET request for Schedules. */
  getSingleSchedule(id: string): Promise<unknown> {
    return this.request("GET", `/api/user/schedules/${pathSegment(id)}`);
  }

  // ---- provider UI -------------------------------------------------------

  /** Handle GET request to provider UI. */
  getProvider(): Promise<unknown> {
    return this.request("GET", "/provider");
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/api/application/", operationId: "idGetApplicationFileRequest" },
  { method: "POST", path: "/api/application/", operationId: "idPostApplicationFileRequest" },
  { method: "DELETE", path: "/api/application/deploy", operationId: "idDeleteApplicationFile" },
  { method: "POST", path: "/api/application/deploy", operationId: "idPostDeployApplicationFile" },
  { method: "DELETE", path: "/api/application/{id}", operationId: "idDeleteMesheryApplicationFile" },
  { method: "GET", path: "/api/application/{id}", operationId: "idGetMesheryApplication" },
  { method: "GET", path: "/api/filter", operationId: "idGetFilterFile" },
  { method: "POST", path: "/api/filter", operationId: "idPostFilterFile" },
  { method: "GET", path: "/api/filter/file/{id}", operationId: "idGetFilterFiles" },
  { method: "DELETE", path: "/api/filter/{id}", operationId: "idDeleteMesheryFilter" },
  { method: "GET", path: "/api/filter/{id}", operationId: "idGetMesheryFilter" },
  { method: "GET", path: "/api/oam/{type}", operationId: "idGETOAMMesheryPattern" },
  { method: "POST", path: "/api/oam/{type}", operationId: "idPOSTOAMMesheryPattern" },
  { method: "GET", path: "/api/pattern", operationId: "idGetPatternFiles" },
  { method: "POST", path: "/api/pattern", operationId: "idPostPatternFile" },
  { method: "DELETE", path: "/api/pattern/deploy", operationId: "idDeleteDeployPattern" },
  { method: "POST", path: "/api/pattern/deploy", operationId: "idPostDeployPattern" },
  { method: "DELETE", path: "/api/pattern/{id}", operationId: "idDeleteMesheryPattern" },
  { method: "GET", path: "/api/pattern/{id}", operationId: "idGetMesheryPattern" },
  { method: "GET", path: "/api/perf/profile", operationId: "idRunPerfTest" },
  { method: "GET", path: "/api/perf/profile/result", operationId: "idGetAllPerfResults" },
  { method: "GET", path: "/api/perf/profile/result/{id}", operationId: "idGetSinglePerfResult" },
  { method: "GET", path: "/api/provider", operationId: "idChoiceProvider" },
  { method: "GET", path: "/api/provider/capabilities", operationId: "idGetProviderCapabilities" },
  { method: "GET", path: "/api/provider/extension", operationId: "idReactComponents" },
  { method: "GET", path: "/api/providers", operationId: "idGetProvidersList" },
  { method: "DELETE", path: "/api/system/adapter/manage", operationId: "idDeleteAdapterConfig" },
  { method: "POST", path: "/api/system/adapter/manage", operationId: "idPostAdapterConfig" },
  { method: "POST", path: "/api/system/adapter/operation", operationId: "idPostAdapterOperation" },
  { method: "GET", path: "/api/system/adapters", operationId: "idGetSystemAdapters" },
  { method: "DELETE", path: "/api/system/kubernetes", operationId: "idDeleteK8SConfig" },
  { method: "POST", path: "/api/system/kubernetes", operationId: "idPostK8SConfig" },
  { method: "POST", path: "/api/system/kubernetes/contexts", operationId: "idPostK8SContexts" },
  { method: "GET", path: "/api/system/kubernetes/ping", operationId: "idGetKubernetesPing" },
  { method: "GET", path: "/api/system/meshsync/grafana", operationId: "idMeshSyncGrafana" },
  { method: "GET", path: "/api/system/meshsync/prometheus", operationId: "idMeshSyncPrometheus" },
  { method: "GET", path: "/api/system/sync", operationId: "idSystemSync" },
  { method: "GET", path: "/api/system/version", operationId: "idGetSystemVersion" },
  { method: "POST", path: "/api/telemetry/metrics/board_import", operationId: "idPostPrometheusBoardImport" },
  { method: "POST", path: "/api/telemetry/metrics/boards", operationId: "idPostPrometheusBoard" },
  { method: "DELETE", path: "/api/telemetry/metrics/config", operationId: "idDeletePrometheusConfig" },
  { method: "GET", path: "/api/telemetry/metrics/config", operationId: "idGetPrometheusConfig" },
  { method: "POST", path: "/api/telemetry/metrics/config", operationId: "idPostPrometheusConfig" },
  { method: "GET", path: "/api/telemetry/metrics/grafana/boards", operationId: "idGetGrafanaBoards" },
  { method: "POST", path: "/api/telemetry/metrics/grafana/boards", operationId: "idPostGrafanaBoards" },
  { method: "DELETE", path: "/api/telemetry/metrics/grafana/config", operationId: "idDeleteGrafanaConfig" },
  { method: "GET", path: "/api/telemetry/metrics/grafana/config", operationId: "idGetGrafanaConfig" },
  { method: "POST", path: "/api/telemetry/metrics/grafana/config", operationId: "idPostGrafanaConfig" },
  { method: "GET", path: "/api/telemetry/metrics/grafana/ping", operationId: "idGetGrafanaPing" },
  { method: "GET", path: "/api/telemetry/metrics/grafana/query", operationId: "idGetGrafanaQuery" },
  { method: "GET", path: "/api/telemetry/metrics/grafana/scan", operationId: "idGetGrafana" },
  { method: "GET", path: "/api/telemetry/metrics/ping", operationId: "idGetPrometheusPing" },
  { method: "GET", path: "/api/telemetry/metrics/query", operationId: "idGetPrometheusQuery" },
  { method: "GET", path: "/api/telemetry/metrics/static-board", operationId: "idGetPrometheusStaticBoard" },
  { method: "GET", path: "/api/user/login", operationId: "idGetUserLogin" },
  { method: "GET", path: "/api/user/logout", operationId: "idGetUserLogout" },
  { method: "GET", path: "/api/user/performance/profiles", operationId: "idGetPerformanceProfiles" },
  { method: "POST", path: "/api/user/performance/profiles", operationId: "idSavePerformanceProfile" },
  { method: "GET", path: "/api/user/performance/profiles/results", operationId: "idGetAllPerformanceResults" },
  { method: "DELETE", path: "/api/user/performance/profiles/{id}", operationId: "idDeletePerformanceProfile" },
  { method: "GET", path: "/api/user/performance/profiles/{id}", operationId: "idGetSinglePerformanceProfile" },
  { method: "GET", path: "/api/user/performance/profiles/{id}/results", operationId: "idGETProfileResults" },
  { method: "GET", path: "/api/user/performance/profiles/{id}/run", operationId: "idRunPerformanceTest" },
  { method: "GET", path: "/api/user/prefs", operationId: "idGetUserTestPrefs" },
  { method: "POST", path: "/api/user/prefs", operationId: "idPostUserTestPrefs" },
  { method: "DELETE", path: "/api/user/prefs/perf", operationId: "idDeleteLoadPreferences" },
  { method: "GET", path: "/api/user/prefs/perf", operationId: "idGetLoadPreferences" },
  { method: "POST", path: "/api/user/prefs/perf", operationId: "idPostLoadPreferences" },
  { method: "GET", path: "/api/user/schedules", operationId: "idGetSchedules" },
  { method: "POST", path: "/api/user/schedules", operationId: "idPostSchedules" },
  { method: "DELETE", path: "/api/user/schedules/{id}", operationId: "idDeleteSchedules" },
  { method: "GET", path: "/api/user/schedules/{id}", operationId: "idGetSingleSchedule" },
  { method: "GET", path: "/api/user/token", operationId: "idGetTokenProvider" },
  { method: "POST", path: "/api/user/token", operationId: "idPostTokenProvider" },
  { method: "GET", path: "/provider", operationId: "idProvider" },
];
