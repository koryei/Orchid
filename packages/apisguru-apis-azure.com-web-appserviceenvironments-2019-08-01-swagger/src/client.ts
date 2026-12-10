/**
 * Zero-dependency TypeScript SDK for the Azure App Service Environments API
 * (`apisguru-apis-azure.com-web-appserviceenvironments-2019-08-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
export type * from "./types";

import type {
  AddressResponse,
  AppServiceEnvironmentPatchResource,
  AppServiceEnvironmentResource,
  ArmResource,
  ClientOptions,
  EndpointSpec,
  FetchLike,
  HostingEnvironmentDiagnostics,
  InboundEnvironmentEndpointCollection,
  ListUsagesParams,
  ListWebAppsParams,
  Operation,
  OutboundEnvironmentEndpointCollection,
  PagingParams,
  QueryValue,
  RequestOptions,
  ResourceCollection,
  ResourceMetricDefinition,
  SkuInfo,
  StampCapacity,
  Usage,
  VirtualNetworkProfile,
  WorkerPoolResource,
} from "./types";

const BASE = "https://management.azure.com";
const VERSION = "2019-08-01";
const WEB = "Microsoft.Web/hostingEnvironments";
const ENV = `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/${WEB}`;
const SUB = `/subscriptions/{subscriptionId}/providers/${WEB}`;
const NAME = `${ENV}/{name}`;
const POOL = `${NAME}/workerPools/{workerPoolName}`;
const MULTI = `${NAME}/multiRolePools/default`;

/** Compact `[method, path, operationId]` routing table for every operation. */
const ROUTES: readonly (readonly [string, string, string])[] = [
  ["GET", SUB, "AppServiceEnvironments_List"],
  ["GET", ENV, "AppServiceEnvironments_ListByResourceGroup"],
  ["DELETE", NAME, "AppServiceEnvironments_Delete"],
  ["GET", NAME, "AppServiceEnvironments_Get"],
  ["PATCH", NAME, "AppServiceEnvironments_Update"],
  ["PUT", NAME, "AppServiceEnvironments_CreateOrUpdate"],
  ["GET", `${NAME}/capacities/compute`, "AppServiceEnvironments_ListCapacities"],
  ["GET", `${NAME}/capacities/virtualip`, "AppServiceEnvironments_GetVipInfo"],
  ["POST", `${NAME}/changeVirtualNetwork`, "AppServiceEnvironments_ChangeVnet"],
  ["GET", `${NAME}/diagnostics`, "AppServiceEnvironments_ListDiagnostics"],
  ["GET", `${NAME}/diagnostics/{diagnosticsName}`, "AppServiceEnvironments_GetDiagnosticsItem"],
  ["GET", `${NAME}/inboundNetworkDependenciesEndpoints`, "AppServiceEnvironments_GetInboundNetworkDependenciesEndpoints"],
  ["GET", `${NAME}/multiRolePools`, "AppServiceEnvironments_ListMultiRolePools"],
  ["GET", MULTI, "AppServiceEnvironments_GetMultiRolePool"],
  ["PATCH", MULTI, "AppServiceEnvironments_UpdateMultiRolePool"],
  ["PUT", MULTI, "AppServiceEnvironments_CreateOrUpdateMultiRolePool"],
  ["GET", `${MULTI}/instances/{instance}/metricdefinitions`, "AppServiceEnvironments_ListMultiRolePoolInstanceMetricDefinitions"],
  ["GET", `${MULTI}/metricdefinitions`, "AppServiceEnvironments_ListMultiRoleMetricDefinitions"],
  ["GET", `${MULTI}/skus`, "AppServiceEnvironments_ListMultiRolePoolSkus"],
  ["GET", `${MULTI}/usages`, "AppServiceEnvironments_ListMultiRoleUsages"],
  ["GET", `${NAME}/operations`, "AppServiceEnvironments_ListOperations"],
  ["GET", `${NAME}/outboundNetworkDependenciesEndpoints`, "AppServiceEnvironments_GetOutboundNetworkDependenciesEndpoints"],
  ["POST", `${NAME}/reboot`, "AppServiceEnvironments_Reboot"],
  ["POST", `${NAME}/resume`, "AppServiceEnvironments_Resume"],
  ["GET", `${NAME}/serverfarms`, "AppServiceEnvironments_ListAppServicePlans"],
  ["GET", `${NAME}/sites`, "AppServiceEnvironments_ListWebApps"],
  ["POST", `${NAME}/suspend`, "AppServiceEnvironments_Suspend"],
  ["GET", `${NAME}/usages`, "AppServiceEnvironments_ListUsages"],
  ["GET", `${NAME}/workerPools`, "AppServiceEnvironments_ListWorkerPools"],
  ["GET", POOL, "AppServiceEnvironments_GetWorkerPool"],
  ["PATCH", POOL, "AppServiceEnvironments_UpdateWorkerPool"],
  ["PUT", POOL, "AppServiceEnvironments_CreateOrUpdateWorkerPool"],
  ["GET", `${POOL}/instances/{instance}/metricdefinitions`, "AppServiceEnvironments_ListWorkerPoolInstanceMetricDefinitions"],
  ["GET", `${POOL}/metricdefinitions`, "AppServiceEnvironments_ListWebWorkerMetricDefinitions"],
  ["GET", `${POOL}/skus`, "AppServiceEnvironments_ListWorkerPoolSkus"],
  ["GET", `${POOL}/usages`, "AppServiceEnvironments_ListWebWorkerUsages"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly body: unknown
  ) {
    super(message);
    this.name = "ApiError";
  }
}

function enc(value: string | number | boolean): string {
  const raw = String(value);
  if (/[\r\n]/.test(raw)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  if (raw.includes("..") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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
 * Typed client for the Azure App Service Environments API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: process.env.AZURE_SUBSCRIPTION_ID });
 * const envs = await client.list();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE;
    this.apiVersion = options.apiVersion ?? VERSION;
    this.subscriptionId = options.subscriptionId;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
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

  /** Resolve and encode a subscription id from an argument or the client default. */
  private sub(subscriptionId?: string): string {
    const resolved = subscriptionId ?? this.subscriptionId;
    if (!resolved) {
      throw new Error("Missing required path parameter: subscriptionId");
    }
    return enc(resolved);
  }

  /** App Service Environment path, optionally extended with a route tail. */
  private env(subscriptionId: string | undefined, resourceGroupName: string, name: string, tail = ""): string {
    const sub = this.sub(subscriptionId);
    return `/subscriptions/${sub}/resourceGroups/${enc(resourceGroupName)}/providers/${WEB}/${enc(name)}${tail}`;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/hostingEnvironments` — list all App Service Environments. */
  list(params: PagingParams = {}, options: RequestOptions = {}): Promise<ResourceCollection<AppServiceEnvironmentResource>> {
    const path = `/subscriptions/${this.sub(params.subscriptionId)}/providers/${WEB}`;
    return this.send("GET", path, options, undefined, { $top: params.top, $skipToken: params.skipToken });
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments` — list by resource group. */
  listByResourceGroup(
    resourceGroupName: string,
    params: PagingParams = {},
    options: RequestOptions = {}
  ): Promise<ResourceCollection<AppServiceEnvironmentResource>> {
    const sub = this.sub(params.subscriptionId);
    const path = `/subscriptions/${sub}/resourceGroups/${enc(resourceGroupName)}/providers/${WEB}`;
    return this.send("GET", path, options, undefined, { $top: params.top, $skipToken: params.skipToken });
  }

  /** `DELETE .../hostingEnvironments/{name}` — delete an App Service Environment. */
  delete(
    resourceGroupName: string,
    name: string,
    forceDelete?: boolean,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send("DELETE", this.env(subscriptionId, resourceGroupName, name), options, undefined, { forceDelete });
  }

  /** `GET .../hostingEnvironments/{name}` — get the properties of an App Service Environment. */
  get(
    resourceGroupName: string,
    name: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<AppServiceEnvironmentResource> {
    return this.send("GET", this.env(subscriptionId, resourceGroupName, name), options);
  }

  /** `PATCH .../hostingEnvironments/{name}` — update an App Service Environment. */
  update(
    resourceGroupName: string,
    name: string,
    body: AppServiceEnvironmentPatchResource,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<AppServiceEnvironmentResource> {
    return this.send("PATCH", this.env(subscriptionId, resourceGroupName, name), options, body);
  }

  /** `PUT .../hostingEnvironments/{name}` — create or update an App Service Environment. */
  createOrUpdate(
    resourceGroupName: string,
    name: string,
    body: AppServiceEnvironmentResource,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<AppServiceEnvironmentResource> {
    return this.send("PUT", this.env(subscriptionId, resourceGroupName, name), options, body);
  }

  /** `GET .../capacities/compute` — list worker capacities of an App Service Environment. */
  listCapacities(
    resourceGroupName: string,
    name: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<ResourceCollection<StampCapacity>> {
    return this.send("GET", this.env(subscriptionId, resourceGroupName, name, "/capacities/compute"), options);
  }

  /** `GET .../capacities/virtualip` — get IP addresses assigned to an App Service Environment. */
  getVipInfo(
    resourceGroupName: string,
    name: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<AddressResponse> {
    return this.send("GET", this.env(subscriptionId, resourceGroupName, name, "/capacities/virtualip"), options);
  }

  /** `POST .../changeVirtualNetwork` — move an App Service Environment to a different VNET. */
  changeVnet(
    resourceGroupName: string,
    name: string,
    body: VirtualNetworkProfile,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.send("POST", this.env(subscriptionId, resourceGroupName, name, "/changeVirtualNetwork"), options, body);
  }

  /** `GET .../diagnostics` — list diagnostic information for an App Service Environment. */
  listDiagnostics(
    resourceGroupName: string,
    name: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<HostingEnvironmentDiagnostics[]> {
    return this.send("GET", this.env(subscriptionId, resourceGroupName, name, "/diagnostics"), options);
  }

  /** `GET .../diagnostics/{diagnosticsName}` — get a diagnostics item. */
  getDiagnosticsItem(
    resourceGroupName: string,
    name: string,
    diagnosticsName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<HostingEnvironmentDiagnostics> {
    const tail = `/diagnostics/${enc(diagnosticsName)}`;
    return this.send("GET", this.env(subscriptionId, resourceGroupName, name, tail), options);
  }

  /** `GET .../inboundNetworkDependenciesEndpoints` — inbound network dependencies. */
  getInboundNetworkDependenciesEndpoints(
    resourceGroupName: string,
    name: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<InboundEnvironmentEndpointCollection> {
    const tail = "/inboundNetworkDependenciesEndpoints";
    return this.send("GET", this.env(subscriptionId, resourceGroupName, name, tail), options);
  }

  /** `GET .../multiRolePools` — list multi-role pools. */
  listMultiRolePools(
    resourceGroupName: string,
    name: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<ResourceCollection<WorkerPoolResource>> {
    return this.send("GET", this.env(subscriptionId, resourceGroupName, name, "/multiRolePools"), options);
  }

  /** `GET .../multiRolePools/default` — get multi-role pool properties. */
  getMultiRolePool(
    resourceGroupName: string,
    name: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<WorkerPoolResource> {
    return this.send("GET", this.env(subscriptionId, resourceGroupName, name, "/multiRolePools/default"), options);
  }

  /** `PATCH .../multiRolePools/default` — update a multi-role pool. */
  updateMultiRolePool(
    resourceGroupName: string,
    name: string,
    body: WorkerPoolResource,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<WorkerPoolResource> {
    const tail = "/multiRolePools/default";
    return this.send("PATCH", this.env(subscriptionId, resourceGroupName, name, tail), options, body);
  }

  /** `PUT .../multiRolePools/default` — create or update a multi-role pool. */
  createOrUpdateMultiRolePool(
    resourceGroupName: string,
    name: string,
    body: WorkerPoolResource,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<WorkerPoolResource> {
    const tail = "/multiRolePools/default";
    return this.send("PUT", this.env(subscriptionId, resourceGroupName, name, tail), options, body);
  }

  /** `GET .../multiRolePools/default/instances/{instance}/metricdefinitions`. */
  listMultiRolePoolInstanceMetricDefinitions(
    resourceGroupName: string,
    name: string,
    instance: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<ResourceCollection<ResourceMetricDefinition>> {
    const tail = `/multiRolePools/default/instances/${enc(instance)}/metricdefinitions`;
    return this.send("GET", this.env(subscriptionId, resourceGroupName, name, tail), options);
  }

  /** `GET .../multiRolePools/default/metricdefinitions` — multi-role pool metric definitions. */
  listMultiRoleMetricDefinitions(
    resourceGroupName: string,
    name: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<ResourceCollection<ResourceMetricDefinition>> {
    const tail = "/multiRolePools/default/metricdefinitions";
    return this.send("GET", this.env(subscriptionId, resourceGroupName, name, tail), options);
  }

  /** `GET .../multiRolePools/default/skus` — available SKUs for scaling a multi-role pool. */
  listMultiRolePoolSkus(
    resourceGroupName: string,
    name: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<ResourceCollection<SkuInfo>> {
    return this.send("GET", this.env(subscriptionId, resourceGroupName, name, "/multiRolePools/default/skus"), options);
  }

  /** `GET .../multiRolePools/default/usages` — usage metrics for a multi-role pool. */
  listMultiRoleUsages(
    resourceGroupName: string,
    name: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<ResourceCollection<Usage>> {
    const tail = "/multiRolePools/default/usages";
    return this.send("GET", this.env(subscriptionId, resourceGroupName, name, tail), options);
  }

  /** `GET .../operations` — list currently running operations. */
  listOperations(
    resourceGroupName: string,
    name: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<Operation[]> {
    return this.send("GET", this.env(subscriptionId, resourceGroupName, name, "/operations"), options);
  }

  /** `GET .../outboundNetworkDependenciesEndpoints` — outbound network dependencies. */
  getOutboundNetworkDependenciesEndpoints(
    resourceGroupName: string,
    name: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<OutboundEnvironmentEndpointCollection> {
    const tail = "/outboundNetworkDependenciesEndpoints";
    return this.send("GET", this.env(subscriptionId, resourceGroupName, name, tail), options);
  }

  /** `POST .../reboot` — reboot all machines in an App Service Environment. */
  reboot(
    resourceGroupName: string,
    name: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send("POST", this.env(subscriptionId, resourceGroupName, name, "/reboot"), options);
  }

  /** `POST .../resume` — resume an App Service Environment. */
  resume(
    resourceGroupName: string,
    name: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.send("POST", this.env(subscriptionId, resourceGroupName, name, "/resume"), options);
  }

  /** `GET .../serverfarms` — list App Service plans in an App Service Environment. */
  listAppServicePlans(
    resourceGroupName: string,
    name: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<ResourceCollection<ArmResource>> {
    return this.send("GET", this.env(subscriptionId, resourceGroupName, name, "/serverfarms"), options);
  }

  /** `GET .../sites` — list apps in an App Service Environment. */
  listWebApps(
    resourceGroupName: string,
    name: string,
    params: ListWebAppsParams = {},
    options: RequestOptions = {}
  ): Promise<ResourceCollection<ArmResource>> {
    const path = this.env(params.subscriptionId, resourceGroupName, name, "/sites");
    return this.send("GET", path, options, undefined, { propertiesToInclude: params.propertiesToInclude });
  }

  /** `POST .../suspend` — suspend an App Service Environment. */
  suspend(
    resourceGroupName: string,
    name: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.send("POST", this.env(subscriptionId, resourceGroupName, name, "/suspend"), options);
  }

  /** `GET .../usages` — global usage metrics of an App Service Environment. */
  listUsages(
    resourceGroupName: string,
    name: string,
    params: ListUsagesParams = {},
    options: RequestOptions = {}
  ): Promise<ResourceCollection<ArmResource>> {
    const path = this.env(params.subscriptionId, resourceGroupName, name, "/usages");
    return this.send("GET", path, options, undefined, { $filter: params.filter, $skipToken: params.skipToken });
  }

  /** `GET .../workerPools` — list worker pools. */
  listWorkerPools(
    resourceGroupName: string,
    name: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<ResourceCollection<WorkerPoolResource>> {
    return this.send("GET", this.env(subscriptionId, resourceGroupName, name, "/workerPools"), options);
  }

  /** `GET .../workerPools/{workerPoolName}` — get worker pool properties. */
  getWorkerPool(
    resourceGroupName: string,
    name: string,
    workerPoolName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<WorkerPoolResource> {
    const tail = `/workerPools/${enc(workerPoolName)}`;
    return this.send("GET", this.env(subscriptionId, resourceGroupName, name, tail), options);
  }

  /** `PATCH .../workerPools/{workerPoolName}` — update a worker pool. */
  updateWorkerPool(
    resourceGroupName: string,
    name: string,
    workerPoolName: string,
    body: WorkerPoolResource,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<WorkerPoolResource> {
    const tail = `/workerPools/${enc(workerPoolName)}`;
    return this.send("PATCH", this.env(subscriptionId, resourceGroupName, name, tail), options, body);
  }

  /** `PUT .../workerPools/{workerPoolName}` — create or update a worker pool. */
  createOrUpdateWorkerPool(
    resourceGroupName: string,
    name: string,
    workerPoolName: string,
    body: WorkerPoolResource,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<WorkerPoolResource> {
    const tail = `/workerPools/${enc(workerPoolName)}`;
    return this.send("PUT", this.env(subscriptionId, resourceGroupName, name, tail), options, body);
  }

  /** `GET .../workerPools/{workerPoolName}/instances/{instance}/metricdefinitions`. */
  listWorkerPoolInstanceMetricDefinitions(
    resourceGroupName: string,
    name: string,
    workerPoolName: string,
    instance: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<ResourceCollection<ResourceMetricDefinition>> {
    const tail = `/workerPools/${enc(workerPoolName)}/instances/${enc(instance)}/metricdefinitions`;
    return this.send("GET", this.env(subscriptionId, resourceGroupName, name, tail), options);
  }

  /** `GET .../workerPools/{workerPoolName}/metricdefinitions` — worker pool metric definitions. */
  listWebWorkerMetricDefinitions(
    resourceGroupName: string,
    name: string,
    workerPoolName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<ResourceCollection<ResourceMetricDefinition>> {
    const tail = `/workerPools/${enc(workerPoolName)}/metricdefinitions`;
    return this.send("GET", this.env(subscriptionId, resourceGroupName, name, tail), options);
  }

  /** `GET .../workerPools/{workerPoolName}/skus` — available SKUs for scaling a worker pool. */
  listWorkerPoolSkus(
    resourceGroupName: string,
    name: string,
    workerPoolName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<ResourceCollection<SkuInfo>> {
    const tail = `/workerPools/${enc(workerPoolName)}/skus`;
    return this.send("GET", this.env(subscriptionId, resourceGroupName, name, tail), options);
  }

  /** `GET .../workerPools/{workerPoolName}/usages` — usage metrics for a worker pool. */
  listWebWorkerUsages(
    resourceGroupName: string,
    name: string,
    workerPoolName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<ResourceCollection<Usage>> {
    const tail = `/workerPools/${enc(workerPoolName)}/usages`;
    return this.send("GET", this.env(subscriptionId, resourceGroupName, name, tail), options);
  }

  /** Execute one operation with timeout, abort forwarding and retry handling. */
  private async send<T>(
    method: string,
    path: string,
    options: RequestOptions = {},
    body?: unknown,
    query?: Record<string, QueryValue>
  ): Promise<T> {
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      options.signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers(this.headers);
        headers.set("Accept", "application/json");
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return parsed as T;
        }
        const wait = Number(response.headers.get("Retry-After") ?? 0);
        const retryable = response.status === 429 || (response.status - 502 >>> 0) < 3;
        if (retryable && attempt < this.maxRetries) {
          await sleep(wait > 0 ? Math.min(wait * 1e3, 2e3) : this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forward);
      }
    }
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
