/**
 * Zero-dependency TypeScript SDK for the Azure App Service Environments
 * management API (`apisguru-apis-azure.com-web-appserviceenvironments-2018-02-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import {
  UnsafeInputError,
  assertSafeBaseUrl,
  assertSafePathParam,
  assertSafePathTemplate,
  assertSafeToken,
  parseJsonSafely,
  redactError,
  sanitizeHeaderName,
  sanitizeHeaderValue,
} from "./security";
import {
  ENVIRONMENT_BASE,
  ENVIRONMENT_ENDPOINTS,
  MULTI_ROLE_BASE,
  RESOURCE_GROUP_BASE,
  SUBSCRIPTION_BASE,
  WORKER_POOL_BASE,
} from "./endpoints";
import type {
  AddressResponse,
  AppServiceEnvironmentCollection,
  AppServiceEnvironmentPatchResource,
  AppServiceEnvironmentResource,
  ClientOptions,
  EndpointSpec,
  EnvironmentParams,
  FetchLike,
  HostingEnvironmentDiagnostics,
  InboundEnvironmentEndpointCollection,
  MetricDefinition,
  Operation,
  OutboundEnvironmentEndpointCollection,
  PathValue,
  QueryValue,
  RequestOptions,
  Resource,
  ResourceCollection,
  ResourceMetricCollection,
  SkuInfoCollection,
  StampCapacityCollection,
  Usage,
  UsageCollection,
  VirtualNetworkProfile,
  WorkerPoolCollection,
  WorkerPoolResource,
} from "./types";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENVIRONMENT_ENDPOINTS;

/** Default API root of the OpenAPI document. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** Default `api-version` of the OpenAPI document. */
export const DEFAULT_API_VERSION = "2018-02-01";

const RETRYABLE_STATUS: ReadonlySet<number> = new Set([408, 425, 429, 500, 502, 503, 504]);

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

/** Input of the generic, operation-id addressed dispatch used by MCP tools. */
export interface CallInput {
  readonly pathParams?: Record<string, PathValue>;
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly apiVersion?: string;
  readonly signal?: AbortSignal;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Decode a response body, rejecting malformed JSON on a successful status. */
function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  const parsed = parseJsonSafely(text);
  if (parsed.ok) {
    return parsed.value;
  }
  if (ok) {
    throw new ApiError("Malformed JSON response", status, text);
  }
  return text;
}

/** Parse `Retry-After` (delta seconds or HTTP date) into milliseconds. */
function parseRetryAfter(header: string | null): number | null {
  if (header === null) {
    return null;
  }
  const trimmed = header.trim();
  if (trimmed.length === 0) {
    return null;
  }
  const seconds = Number(trimmed);
  if (Number.isFinite(seconds)) {
    return Math.max(0, seconds * 1000);
  }
  const date = Date.parse(trimmed);
  if (Number.isNaN(date)) {
    return null;
  }
  return Math.max(0, date - Date.now());
}

/**
 * Typed client for the Azure App Service Environments management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN, subscriptionId });
 * const environments = await client.listEnvironments();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;
  private readonly fetchFn: FetchLike;
  private tokenInFlight: Promise<string | undefined> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxDelayMs = options.maxDelayMs ?? 2_000;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /**
   * Build a same-origin URL for a known endpoint path template.
   *
   * Rejects protocol smuggling, origin overrides, traversal payloads and
   * CRLF injection in both path parameters and query values.
   */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = assertSafeBaseUrl(new URL(this.baseUrl));
    const template = assertSafePathTemplate(pathTemplate);
    const resolved = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const provided = pathParams[key];
      const value = provided === undefined && key === "subscriptionId" ? this.subscriptionId : provided;
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return assertSafePathParam(String(value));
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin || url.host !== base.host) {
      throw new UnsafeInputError("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, sanitizeHeaderValue(String(value)));
      }
    }
    return url;
  }

  /** Query parameters of one call, always carrying `api-version`. */
  private versionQuery(options: RequestOptions, extra: Record<string, QueryValue> = {}): Record<string, QueryValue> {
    return { ...extra, "api-version": options.apiVersion ?? this.apiVersion };
  }

  /**
   * Dispatch one operation by its OpenAPI operation id.
   *
   * This is the single entry point every MCP tool handler uses, so the tool
   * surface and the typed methods can never drift apart.
   */
  call(operationId: string, input: CallInput = {}): Promise<unknown> {
    const endpoint = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (endpoint === undefined) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    const query = { ...input.query, "api-version": input.apiVersion ?? this.apiVersion };
    return this.request<unknown>(endpoint.method, endpoint.path, input.pathParams ?? {}, query, input.body, {
      signal: input.signal,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/hostingEnvironments` */
  listEnvironments(options: RequestOptions = {}): Promise<AppServiceEnvironmentCollection> {
    return this.request("GET", SUBSCRIPTION_BASE, {}, this.versionQuery(options), undefined, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../hostingEnvironments` */
  listByResourceGroup(resourceGroupName: string, options: RequestOptions = {}): Promise<AppServiceEnvironmentCollection> {
    return this.request("GET", RESOURCE_GROUP_BASE, { resourceGroupName }, this.versionQuery(options), undefined, options);
  }

  /** `GET .../hostingEnvironments/{name}` */
  getEnvironment<T = AppServiceEnvironmentResource>(params: EnvironmentParams, options: RequestOptions = {}): Promise<T> {
    return this.request("GET", ENVIRONMENT_BASE, { ...params }, this.versionQuery(options), undefined, options);
  }

  /** `PUT .../hostingEnvironments/{name}` */
  createOrUpdateEnvironment(
    params: EnvironmentParams,
    body: AppServiceEnvironmentResource,
    options: RequestOptions = {}
  ): Promise<AppServiceEnvironmentResource> {
    return this.request("PUT", ENVIRONMENT_BASE, { ...params }, this.versionQuery(options), body, options);
  }

  /** `PATCH .../hostingEnvironments/{name}` */
  updateEnvironment(
    params: EnvironmentParams,
    body: AppServiceEnvironmentPatchResource,
    options: RequestOptions = {}
  ): Promise<AppServiceEnvironmentResource> {
    return this.request("PATCH", ENVIRONMENT_BASE, { ...params }, this.versionQuery(options), body, options);
  }

  /** `DELETE .../hostingEnvironments/{name}` */
  async deleteEnvironment(params: EnvironmentParams, forceDelete?: boolean, options: RequestOptions = {}): Promise<void> {
    await this.request("DELETE", ENVIRONMENT_BASE, { ...params }, this.versionQuery(options, { forceDelete }), undefined, options);
  }

  /** `GET .../{name}/capacities/compute` */
  listCapacities(params: EnvironmentParams, options: RequestOptions = {}): Promise<StampCapacityCollection> {
    return this.request("GET", `${ENVIRONMENT_BASE}/capacities/compute`, { ...params }, this.versionQuery(options), undefined, options);
  }

  /** `GET .../{name}/capacities/virtualip` */
  listVips(params: EnvironmentParams, options: RequestOptions = {}): Promise<AddressResponse> {
    return this.request("GET", `${ENVIRONMENT_BASE}/capacities/virtualip`, { ...params }, this.versionQuery(options), undefined, options);
  }

  /** `POST .../{name}/changeVirtualNetwork` */
  changeVnet(params: EnvironmentParams, body: VirtualNetworkProfile, options: RequestOptions = {}): Promise<ResourceCollection<Resource>> {
    return this.request("POST", `${ENVIRONMENT_BASE}/changeVirtualNetwork`, { ...params }, this.versionQuery(options), body, options);
  }

  /** `GET .../{name}/diagnostics` */
  listDiagnostics(params: EnvironmentParams, options: RequestOptions = {}): Promise<readonly HostingEnvironmentDiagnostics[]> {
    return this.request("GET", `${ENVIRONMENT_BASE}/diagnostics`, { ...params }, this.versionQuery(options), undefined, options);
  }

  /** `GET .../{name}/diagnostics/{diagnosticsName}` */
  getDiagnosticsItem(
    params: EnvironmentParams & { readonly diagnosticsName: string },
    options: RequestOptions = {}
  ): Promise<HostingEnvironmentDiagnostics> {
    return this.request("GET", `${ENVIRONMENT_BASE}/diagnostics/{diagnosticsName}`, { ...params }, this.versionQuery(options), undefined, options);
  }

  /** `GET .../{name}/inboundNetworkDependenciesEndpoints` */
  getInboundNetworkDependenciesEndpoints(
    params: EnvironmentParams,
    options: RequestOptions = {}
  ): Promise<InboundEnvironmentEndpointCollection> {
    return this.request(
      "GET",
      `${ENVIRONMENT_BASE}/inboundNetworkDependenciesEndpoints`,
      { ...params },
      this.versionQuery(options),
      undefined,
      options
    );
  }

  /** `GET .../{name}/metricdefinitions` */
  listMetricDefinitions(params: EnvironmentParams, options: RequestOptions = {}): Promise<MetricDefinition> {
    return this.request("GET", `${ENVIRONMENT_BASE}/metricdefinitions`, { ...params }, this.versionQuery(options), undefined, options);
  }

  /** `GET .../{name}/metrics` */
  listMetrics(
    params: EnvironmentParams,
    query: { readonly details?: boolean; readonly filter?: string } = {},
    options: RequestOptions = {}
  ): Promise<ResourceMetricCollection> {
    const extra = { details: query.details, $filter: query.filter };
    return this.request("GET", `${ENVIRONMENT_BASE}/metrics`, { ...params }, this.versionQuery(options, extra), undefined, options);
  }

  /** `GET .../{name}/multiRolePools` */
  listMultiRolePools(params: EnvironmentParams, options: RequestOptions = {}): Promise<WorkerPoolCollection> {
    return this.request("GET", `${ENVIRONMENT_BASE}/multiRolePools`, { ...params }, this.versionQuery(options), undefined, options);
  }

  /** `GET .../multiRolePools/default` */
  getMultiRolePool(params: EnvironmentParams, options: RequestOptions = {}): Promise<WorkerPoolResource> {
    return this.request("GET", MULTI_ROLE_BASE, { ...params }, this.versionQuery(options), undefined, options);
  }

  /** `PUT .../multiRolePools/default` */
  createOrUpdateMultiRolePool(params: EnvironmentParams, body: WorkerPoolResource, options: RequestOptions = {}): Promise<WorkerPoolResource> {
    return this.request("PUT", MULTI_ROLE_BASE, { ...params }, this.versionQuery(options), body, options);
  }

  /** `PATCH .../multiRolePools/default` */
  updateMultiRolePool(params: EnvironmentParams, body: WorkerPoolResource, options: RequestOptions = {}): Promise<WorkerPoolResource> {
    return this.request("PATCH", MULTI_ROLE_BASE, { ...params }, this.versionQuery(options), body, options);
  }

  /** `GET .../multiRolePools/default/instances/{instance}/metricdefinitions` */
  listMultiRolePoolInstanceMetricDefinitions(
    params: EnvironmentParams & { readonly instance: string },
    options: RequestOptions = {}
  ): Promise<ResourceMetricCollection> {
    return this.request(
      "GET",
      `${MULTI_ROLE_BASE}/instances/{instance}/metricdefinitions`,
      { ...params },
      this.versionQuery(options),
      undefined,
      options
    );
  }

  /** `GET .../multiRolePools/default/instances/{instance}/metrics` */
  listMultiRolePoolInstanceMetrics(
    params: EnvironmentParams & { readonly instance: string },
    query: { readonly details?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<ResourceMetricCollection> {
    return this.request(
      "GET",
      `${MULTI_ROLE_BASE}/instances/{instance}/metrics`,
      { ...params },
      this.versionQuery(options, { details: query.details }),
      undefined,
      options
    );
  }

  /** `GET .../multiRolePools/default/metricdefinitions` */
  listMultiRoleMetricDefinitions(params: EnvironmentParams, options: RequestOptions = {}): Promise<ResourceMetricCollection> {
    return this.request("GET", `${MULTI_ROLE_BASE}/metricdefinitions`, { ...params }, this.versionQuery(options), undefined, options);
  }

  /** `GET .../multiRolePools/default/metrics` */
  listMultiRoleMetrics(
    params: EnvironmentParams,
    query: {
      readonly startTime?: string;
      readonly endTime?: string;
      readonly timeGrain?: string;
      readonly details?: boolean;
      readonly filter?: string;
    } = {},
    options: RequestOptions = {}
  ): Promise<ResourceMetricCollection> {
    const extra = {
      startTime: query.startTime,
      endTime: query.endTime,
      timeGrain: query.timeGrain,
      details: query.details,
      $filter: query.filter,
    };
    return this.request("GET", `${MULTI_ROLE_BASE}/metrics`, { ...params }, this.versionQuery(options, extra), undefined, options);
  }

  /** `GET .../multiRolePools/default/skus` */
  listMultiRolePoolSkus(params: EnvironmentParams, options: RequestOptions = {}): Promise<SkuInfoCollection> {
    return this.request("GET", `${MULTI_ROLE_BASE}/skus`, { ...params }, this.versionQuery(options), undefined, options);
  }

  /** `GET .../multiRolePools/default/usages` */
  listMultiRoleUsages(params: EnvironmentParams, options: RequestOptions = {}): Promise<UsageCollection> {
    return this.request("GET", `${MULTI_ROLE_BASE}/usages`, { ...params }, this.versionQuery(options), undefined, options);
  }

  /** `GET .../{name}/operations` */
  listOperations(params: EnvironmentParams, options: RequestOptions = {}): Promise<readonly Operation[]> {
    return this.request("GET", `${ENVIRONMENT_BASE}/operations`, { ...params }, this.versionQuery(options), undefined, options);
  }

  /** `GET .../{name}/outboundNetworkDependenciesEndpoints` */
  getOutboundNetworkDependenciesEndpoints(
    params: EnvironmentParams,
    options: RequestOptions = {}
  ): Promise<OutboundEnvironmentEndpointCollection> {
    return this.request(
      "GET",
      `${ENVIRONMENT_BASE}/outboundNetworkDependenciesEndpoints`,
      { ...params },
      this.versionQuery(options),
      undefined,
      options
    );
  }

  /** `POST .../{name}/reboot` */
  async reboot(params: EnvironmentParams, options: RequestOptions = {}): Promise<void> {
    await this.request("POST", `${ENVIRONMENT_BASE}/reboot`, { ...params }, this.versionQuery(options), undefined, options);
  }

  /** `POST .../{name}/resume` */
  resume<T = ResourceCollection<Resource>>(params: EnvironmentParams, options: RequestOptions = {}): Promise<T> {
    return this.request("POST", `${ENVIRONMENT_BASE}/resume`, { ...params }, this.versionQuery(options), undefined, options);
  }

  /** `POST .../{name}/suspend` */
  suspend<T = ResourceCollection<Resource>>(params: EnvironmentParams, options: RequestOptions = {}): Promise<T> {
    return this.request("POST", `${ENVIRONMENT_BASE}/suspend`, { ...params }, this.versionQuery(options), undefined, options);
  }

  /** `GET .../{name}/serverfarms` */
  listAppServicePlans(params: EnvironmentParams, options: RequestOptions = {}): Promise<ResourceCollection<Resource>> {
    return this.request("GET", `${ENVIRONMENT_BASE}/serverfarms`, { ...params }, this.versionQuery(options), undefined, options);
  }

  /** `GET .../{name}/sites` */
  listWebApps(params: EnvironmentParams, propertiesToInclude?: string, options: RequestOptions = {}): Promise<ResourceCollection<Resource>> {
    return this.request("GET", `${ENVIRONMENT_BASE}/sites`, { ...params }, this.versionQuery(options, { propertiesToInclude }), undefined, options);
  }

  /** `GET .../{name}/usages` */
  listUsages(params: EnvironmentParams, filter?: string, options: RequestOptions = {}): Promise<ResourceCollection<Usage>> {
    return this.request("GET", `${ENVIRONMENT_BASE}/usages`, { ...params }, this.versionQuery(options, { $filter: filter }), undefined, options);
  }

  /** `GET .../{name}/workerPools` */
  listWorkerPools(params: EnvironmentParams, options: RequestOptions = {}): Promise<WorkerPoolCollection> {
    return this.request("GET", `${ENVIRONMENT_BASE}/workerPools`, { ...params }, this.versionQuery(options), undefined, options);
  }

  /** `GET .../workerPools/{workerPoolName}` */
  getWorkerPool(params: EnvironmentParams & { readonly workerPoolName: string }, options: RequestOptions = {}): Promise<WorkerPoolResource> {
    return this.request("GET", WORKER_POOL_BASE, { ...params }, this.versionQuery(options), undefined, options);
  }

  /** `PUT .../workerPools/{workerPoolName}` */
  createOrUpdateWorkerPool(
    params: EnvironmentParams & { readonly workerPoolName: string },
    body: WorkerPoolResource,
    options: RequestOptions = {}
  ): Promise<WorkerPoolResource> {
    return this.request("PUT", WORKER_POOL_BASE, { ...params }, this.versionQuery(options), body, options);
  }

  /** `PATCH .../workerPools/{workerPoolName}` */
  updateWorkerPool(
    params: EnvironmentParams & { readonly workerPoolName: string },
    body: WorkerPoolResource,
    options: RequestOptions = {}
  ): Promise<WorkerPoolResource> {
    return this.request("PATCH", WORKER_POOL_BASE, { ...params }, this.versionQuery(options), body, options);
  }

  /** `GET .../workerPools/{workerPoolName}/instances/{instance}/metricdefinitions` */
  listWorkerPoolInstanceMetricDefinitions(
    params: EnvironmentParams & { readonly workerPoolName: string; readonly instance: string },
    options: RequestOptions = {}
  ): Promise<ResourceMetricCollection> {
    return this.request(
      "GET",
      `${WORKER_POOL_BASE}/instances/{instance}/metricdefinitions`,
      { ...params },
      this.versionQuery(options),
      undefined,
      options
    );
  }

  /** `GET .../workerPools/{workerPoolName}/instances/{instance}/metrics` */
  listWorkerPoolInstanceMetrics(
    params: EnvironmentParams & { readonly workerPoolName: string; readonly instance: string },
    query: { readonly details?: boolean; readonly filter?: string } = {},
    options: RequestOptions = {}
  ): Promise<ResourceMetricCollection> {
    const extra = { details: query.details, $filter: query.filter };
    return this.request(
      "GET",
      `${WORKER_POOL_BASE}/instances/{instance}/metrics`,
      { ...params },
      this.versionQuery(options, extra),
      undefined,
      options
    );
  }

  /** `GET .../workerPools/{workerPoolName}/metricdefinitions` */
  listWebWorkerMetricDefinitions(
    params: EnvironmentParams & { readonly workerPoolName: string },
    options: RequestOptions = {}
  ): Promise<ResourceMetricCollection> {
    return this.request("GET", `${WORKER_POOL_BASE}/metricdefinitions`, { ...params }, this.versionQuery(options), undefined, options);
  }

  /** `GET .../workerPools/{workerPoolName}/metrics` */
  listWebWorkerMetrics(
    params: EnvironmentParams & { readonly workerPoolName: string },
    query: { readonly details?: boolean; readonly filter?: string } = {},
    options: RequestOptions = {}
  ): Promise<ResourceMetricCollection> {
    const extra = { details: query.details, $filter: query.filter };
    return this.request("GET", `${WORKER_POOL_BASE}/metrics`, { ...params }, this.versionQuery(options, extra), undefined, options);
  }

  /** `GET .../workerPools/{workerPoolName}/skus` */
  listWorkerPoolSkus(params: EnvironmentParams & { readonly workerPoolName: string }, options: RequestOptions = {}): Promise<SkuInfoCollection> {
    return this.request("GET", `${WORKER_POOL_BASE}/skus`, { ...params }, this.versionQuery(options), undefined, options);
  }

  /** `GET .../workerPools/{workerPoolName}/usages` */
  listWebWorkerUsages(params: EnvironmentParams & { readonly workerPoolName: string }, options: RequestOptions = {}): Promise<UsageCollection> {
    return this.request("GET", `${WORKER_POOL_BASE}/usages`, { ...params }, this.versionQuery(options), undefined, options);
  }

  /**
   * Resolve the bearer token. Concurrent callers share one in-flight refresh so
   * a rotating OAuth token is only fetched once per race window.
   */
  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken !== "function") {
      return this.accessToken;
    }
    if (this.tokenInFlight) {
      return this.tokenInFlight;
    }
    const provider = this.accessToken;
    const pending = (async () => provider())();
    this.tokenInFlight = pending;
    try {
      return await pending;
    } finally {
      this.tokenInFlight = null;
    }
  }

  private delayFor(attempt: number): number {
    return Math.min(this.baseDelayMs * 2 ** attempt, this.maxDelayMs);
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const token = await this.resolveToken();
    const secret = token === undefined ? undefined : assertSafeToken(token);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (options.signal?.aborted) {
        throw new Error(`Request aborted: ${method} ${pathTemplate}`);
      }
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (secret !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${secret}`));
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();

        if (response.ok) {
          return parseBody(text, true, response.status) as T;
        }
        const parsed = parseBody(text, false, response.status);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = parseRetryAfter(response.headers.get("Retry-After"));
          await sleep(retryAfter ?? this.delayFor(attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (!timedOut && options.signal?.aborted) {
          throw new Error(`Request aborted: ${method} ${pathTemplate}`);
        }
        lastError = redactError(error, secret);
        if (attempt < this.maxRetries) {
          await sleep(this.delayFor(attempt));
          continue;
        }
        throw lastError;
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
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
