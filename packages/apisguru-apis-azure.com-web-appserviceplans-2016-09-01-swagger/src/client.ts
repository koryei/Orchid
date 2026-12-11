/**
 * Zero-dependency TypeScript SDK for the Azure App Service Plans Resource
 * Provider (`apisguru-apis-azure.com-web-appserviceplans-2016-09-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`,
 * and routes every untrusted value through the guards in `./guard` so that
 * SSRF, path traversal, prototype pollution, CRLF injection and credential
 * leakage are blocked before a request is issued.
 */

import {
  assertSafeJson,
  headerName,
  headerValue,
  normalizeBaseUrl,
  pathSegment,
  queryValue,
  redactText,
} from "./guard";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const FARMS = "/subscriptions/{subscriptionId}/providers/Microsoft.Web/serverfarms";
const RG_FARMS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms";
const FARM = `${RG_FARMS}/{name}`;
const HYBRID = `${FARM}/hybridConnectionNamespaces/{namespaceName}/relays/{relayName}`;
const VNET = `${FARM}/virtualNetworkConnections/{vnetName}`;
const ROUTE = `${VNET}/routes/{routeName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: FARMS, operationId: "AppServicePlans_List" },
  { method: "GET", path: RG_FARMS, operationId: "AppServicePlans_ListByResourceGroup" },
  { method: "DELETE", path: FARM, operationId: "AppServicePlans_Delete" },
  { method: "GET", path: FARM, operationId: "AppServicePlans_Get" },
  { method: "PATCH", path: FARM, operationId: "AppServicePlans_Update" },
  { method: "PUT", path: FARM, operationId: "AppServicePlans_CreateOrUpdate" },
  { method: "GET", path: `${FARM}/capabilities`, operationId: "AppServicePlans_ListCapabilities" },
  { method: "DELETE", path: HYBRID, operationId: "AppServicePlans_DeleteHybridConnection" },
  { method: "GET", path: HYBRID, operationId: "AppServicePlans_GetHybridConnection" },
  { method: "POST", path: `${HYBRID}/listKeys`, operationId: "AppServicePlans_ListHybridConnectionKeys" },
  { method: "GET", path: `${HYBRID}/sites`, operationId: "AppServicePlans_ListWebAppsByHybridConnection" },
  { method: "GET", path: `${FARM}/hybridConnectionPlanLimits/limit`, operationId: "AppServicePlans_GetHybridConnectionPlanLimit" },
  { method: "GET", path: `${FARM}/hybridConnectionRelays`, operationId: "AppServicePlans_ListHybridConnections" },
  { method: "GET", path: `${FARM}/metricdefinitions`, operationId: "AppServicePlans_ListMetricDefintions" },
  { method: "GET", path: `${FARM}/metrics`, operationId: "AppServicePlans_ListMetrics" },
  { method: "POST", path: `${FARM}/restartSites`, operationId: "AppServicePlans_RestartWebApps" },
  { method: "GET", path: `${FARM}/sites`, operationId: "AppServicePlans_ListWebApps" },
  { method: "GET", path: `${FARM}/skus`, operationId: "AppServicePlans_GetServerFarmSkus" },
  { method: "GET", path: `${FARM}/usages`, operationId: "AppServicePlans_ListUsages" },
  { method: "GET", path: `${FARM}/virtualNetworkConnections`, operationId: "AppServicePlans_ListVnets" },
  { method: "GET", path: VNET, operationId: "AppServicePlans_GetVnetFromServerFarm" },
  { method: "GET", path: `${VNET}/gateways/{gatewayName}`, operationId: "AppServicePlans_GetVnetGateway" },
  { method: "PUT", path: `${VNET}/gateways/{gatewayName}`, operationId: "AppServicePlans_UpdateVnetGateway" },
  { method: "GET", path: `${VNET}/routes`, operationId: "AppServicePlans_ListRoutesForVnet" },
  { method: "DELETE", path: ROUTE, operationId: "AppServicePlans_DeleteVnetRoute" },
  { method: "GET", path: ROUTE, operationId: "AppServicePlans_GetRouteForVnet" },
  { method: "PATCH", path: ROUTE, operationId: "AppServicePlans_UpdateVnetRoute" },
  { method: "PUT", path: ROUTE, operationId: "AppServicePlans_CreateOrUpdateVnetRoute" },
  { method: "POST", path: `${FARM}/workers/{workerName}/reboot`, operationId: "AppServicePlans_RebootWorker" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Base ARM resource shape shared by every response model. */
export interface AzureResource {
  readonly id?: string;
  readonly kind?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Description of a SKU for a scalable resource. */
export interface SkuDescription {
  readonly capabilities?: readonly SkuCapability[];
  readonly capacity?: number;
  readonly family?: string;
  readonly locations?: readonly string[];
  readonly name?: string;
  readonly size?: string;
  readonly skuCapacity?: SkuCapacity;
  readonly tier?: string;
}

/** Describes a capability permitted for a specific SKU. */
export interface SkuCapability {
  readonly name?: string;
  readonly reason?: string;
  readonly value?: string;
}

/** Scale options of an App Service plan SKU. */
export interface SkuCapacity {
  readonly default?: number;
  readonly maximum?: number;
  readonly minimum?: number;
  readonly scaleType?: string;
}

/** AppServicePlan resource specific properties. */
export interface AppServicePlanProperties {
  readonly adminSiteName?: string;
  readonly geoRegion?: string;
  readonly hostingEnvironmentProfile?: HostingEnvironmentProfile;
  readonly isSpot?: boolean;
  readonly maximumNumberOfWorkers?: number;
  readonly name?: string;
  readonly numberOfSites?: number;
  readonly perSiteScaling?: boolean;
  readonly provisioningState?: "Succeeded" | "Failed" | "Canceled" | "InProgress" | "Deleting";
  readonly reserved?: boolean;
  readonly resourceGroup?: string;
  readonly spotExpirationTime?: string;
  readonly status?: "Ready" | "Pending" | "Creating";
  readonly subscription?: string;
  readonly targetWorkerCount?: number;
  readonly targetWorkerSizeId?: number;
  readonly workerTierName?: string;
}

/** Specification for an App Service Environment. */
export interface HostingEnvironmentProfile {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** App Service plan. */
export interface AppServicePlan extends AzureResource {
  readonly properties?: AppServicePlanProperties;
  readonly sku?: SkuDescription;
}

/** ARM resource for an App Service plan patch payload. */
export interface AppServicePlanPatchResource extends AzureResource {
  readonly properties?: AppServicePlanProperties;
}

/** Collection of App Service plans. */
export interface AppServicePlanCollection {
  readonly nextLink?: string;
  readonly value: readonly AppServicePlan[];
}

/** Describes a capability permitted for a specific SKU. */
export type CapabilityList = readonly SkuCapability[];

/** Hybrid Connection contract. */
export interface HybridConnection extends AzureResource {
  readonly properties?: {
    readonly hostname?: string;
    readonly port?: number;
    readonly relayArmUri?: string;
    readonly relayName?: string;
    readonly sendKeyName?: string;
    readonly sendKeyValue?: string;
    readonly serviceBusNamespace?: string;
    readonly serviceBusSuffix?: string;
  };
}

/** Hybrid Connection key contract. */
export interface HybridConnectionKey extends AzureResource {
  readonly properties?: {
    readonly sendKeyName?: string;
    readonly sendKeyValue?: string;
  };
}

/** Hybrid Connection limits contract. */
export interface HybridConnectionLimits extends AzureResource {
  readonly properties?: {
    readonly current?: number;
    readonly maximum?: number;
  };
}

/** Collection of Hybrid Connections. */
export interface HybridConnectionCollection {
  readonly nextLink?: string;
  readonly value: readonly HybridConnection[];
}

/** Collection of resource names. */
export interface ResourceCollection {
  readonly nextLink?: string;
  readonly value: readonly string[];
}

/** Name of a metric for any resource. */
export interface ResourceMetricName {
  readonly localizedValue?: string;
  readonly value?: string;
}

/** Metadata for one metric. */
export interface ResourceMetricDefinition extends AzureResource {
  readonly properties?: {
    readonly id?: string;
    readonly metricAvailabilities?: readonly { readonly retention?: string; readonly timeGrain?: string }[];
    readonly name?: ResourceMetricName;
    readonly primaryAggregationType?: string;
    readonly properties?: Record<string, string>;
    readonly resourceUri?: string;
    readonly unit?: string;
  };
}

/** Collection of metric definitions. */
export interface ResourceMetricDefinitionCollection {
  readonly nextLink?: string;
  readonly value: readonly ResourceMetricDefinition[];
}

/** Object representing a metric for any resource. */
export interface ResourceMetric {
  readonly endTime?: string;
  readonly id?: string;
  readonly metricValues?: readonly {
    readonly average?: number;
    readonly count?: number;
    readonly maximum?: number;
    readonly minimum?: number;
    readonly properties?: readonly { readonly key?: string; readonly value?: string }[];
    readonly timestamp?: string;
    readonly total?: number;
  }[];
  readonly name?: ResourceMetricName;
  readonly properties?: readonly { readonly key?: string; readonly value?: string }[];
  readonly resourceId?: string;
  readonly startTime?: string;
  readonly timeGrain?: string;
  readonly unit?: string;
}

/** Collection of metric responses. */
export interface ResourceMetricCollection {
  readonly nextLink?: string;
  readonly value: readonly ResourceMetric[];
}

/** Usage of a quota resource. */
export interface CsmUsageQuota {
  readonly currentValue?: number;
  readonly limit?: number;
  readonly name?: { readonly localizedValue?: string; readonly value?: string };
  readonly nextResetTime?: string;
  readonly unit?: string;
}

/** Collection of CSM usage quotas. */
export interface CsmUsageQuotaCollection {
  readonly nextLink?: string;
  readonly value: readonly CsmUsageQuota[];
}

/** Collection of App Service apps. */
export interface WebAppCollection {
  readonly nextLink?: string;
  readonly value: readonly AzureResource[];
}

/** Virtual Network information contract. */
export interface VnetInfo extends AzureResource {
  readonly properties?: {
    readonly certBlob?: string;
    readonly certThumbprint?: string;
    readonly dnsServers?: string;
    readonly resyncRequired?: boolean;
    readonly routes?: readonly VnetRoute[];
    readonly vnetResourceId?: string;
  };
}

/** Virtual Network route contract. */
export interface VnetRoute extends AzureResource {
  readonly properties?: {
    readonly endAddress?: string;
    readonly name?: string;
    readonly routeType?: "DEFAULT" | "INHERITED" | "STATIC";
    readonly startAddress?: string;
  };
}

/** The Virtual Network gateway contract. */
export interface VnetGateway extends AzureResource {
  readonly properties?: {
    readonly vnetName?: string;
    readonly vpnPackageUri?: string;
  };
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
  /**
   * Lazy bearer-token provider, e.g. an OAuth refresh callback.
   *
   * Concurrent requests share a single in-flight refresh so a token can never
   * be refreshed twice in parallel (refresh race / token leakage).
   */
  getAccessToken?: () => Promise<string>;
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

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Common ARM addressing parameters. */
export interface ScopeParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Addressing parameters including a resource group. */
export interface ResourceGroupParams extends ScopeParams {
  resourceGroupName: string;
}

/** Addressing parameters for one App Service plan. */
export interface ServerFarmParams extends ResourceGroupParams {
  name: string;
}

/** Addressing parameters for a Hybrid Connection in a plan. */
export interface HybridConnectionParams extends ServerFarmParams {
  namespaceName: string;
  relayName: string;
}

/** Addressing parameters for a Virtual Network of a plan. */
export interface VnetParams extends ServerFarmParams {
  vnetName: string;
}

/** Addressing parameters for a Virtual Network gateway. */
export interface VnetGatewayParams extends VnetParams {
  gatewayName: string;
}

/** Addressing parameters for a Virtual Network route. */
export interface VnetRouteParams extends VnetParams {
  routeName: string;
}

/** Addressing parameters for a worker machine. */
export interface WorkerParams extends ServerFarmParams {
  workerName: string;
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
const DEFAULT_API_VERSION = "2016-09-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const MAX_RETRY_DELAY_MS = 2_000;

function segment(value: string, label: string): string {
  return pathSegment(value, label);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Has the caller aborted?
 *
 * Kept as a free function so the compiler never narrows the signal across the
 * try/catch of a request attempt.
 */
function callerAborted(signal: AbortSignal | undefined): boolean {
  return signal !== undefined && signal.aborted;
}

/** Error representing a caller abort, preserving the caller's reason. */
function abortError(signal: AbortSignal | undefined): Error {
  const reason: unknown = signal?.reason;
  if (reason instanceof Error) {
    return reason;
  }
  return new Error("The operation was aborted.");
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
 * Typed client for the Azure App Service Plans Resource Provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const plans = await client.list({ subscriptionId: sub });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly getAccessToken: (() => Promise<string>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private pendingToken: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.getAccessToken = options.getAccessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Resolve the bearer token, single-flighting concurrent refreshes. */
  private async token(): Promise<string | undefined> {
    if (this.accessToken !== undefined) {
      return this.accessToken;
    }
    if (this.getAccessToken === undefined) {
      return undefined;
    }
    if (this.pendingToken === null) {
      this.pendingToken = this.getAccessToken().finally(() => {
        this.pendingToken = null;
      });
    }
    return this.pendingToken;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = normalizeBaseUrl(this.baseUrl);
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (/\/\//.test(relative)) {
      throw new Error("Suspicious path: duplicate slash (SSRF blocked)");
    }
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, queryValue(key, String(value)));
      }
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/serverfarms` */
  async list(
    params: ScopeParams & { detailed?: boolean },
    options: RequestOptions = {}
  ): Promise<AppServicePlanCollection> {
    return this.request<AppServicePlanCollection>(
      "GET",
      `/subscriptions/${segment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.Web/serverfarms`,
      { detailed: params.detailed, "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms` */
  async listByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<AppServicePlanCollection> {
    return this.request<AppServicePlanCollection>(
      "GET",
      `${this.groupPath(params)}/serverfarms`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE .../serverfarms/{name}` */
  async delete(params: ServerFarmParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      this.farmPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../serverfarms/{name}` */
  async get(params: ServerFarmParams, options: RequestOptions = {}): Promise<AppServicePlan> {
    return this.request<AppServicePlan>(
      "GET",
      this.farmPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PATCH .../serverfarms/{name}` */
  async update(
    params: ServerFarmParams & { body: AppServicePlanPatchResource },
    options: RequestOptions = {}
  ): Promise<AppServicePlan> {
    return this.request<AppServicePlan>(
      "PATCH",
      this.farmPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `PUT .../serverfarms/{name}` */
  async createOrUpdate(
    params: ServerFarmParams & { body: AppServicePlan },
    options: RequestOptions = {}
  ): Promise<AppServicePlan> {
    return this.request<AppServicePlan>(
      "PUT",
      this.farmPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `GET .../serverfarms/{name}/capabilities` */
  async listCapabilities(params: ServerFarmParams, options: RequestOptions = {}): Promise<CapabilityList> {
    return this.request<CapabilityList>(
      "GET",
      `${this.farmPath(params)}/capabilities`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE .../hybridConnectionNamespaces/{namespaceName}/relays/{relayName}` */
  async deleteHybridConnection(params: HybridConnectionParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      this.hybridPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../hybridConnectionNamespaces/{namespaceName}/relays/{relayName}` */
  async getHybridConnection(
    params: HybridConnectionParams,
    options: RequestOptions = {}
  ): Promise<HybridConnection> {
    return this.request<HybridConnection>(
      "GET",
      this.hybridPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../relays/{relayName}/listKeys` */
  async listHybridConnectionKeys(
    params: HybridConnectionParams,
    options: RequestOptions = {}
  ): Promise<HybridConnectionKey> {
    return this.request<HybridConnectionKey>(
      "POST",
      `${this.hybridPath(params)}/listKeys`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../relays/{relayName}/sites` */
  async listWebAppsByHybridConnection(
    params: HybridConnectionParams,
    options: RequestOptions = {}
  ): Promise<ResourceCollection> {
    return this.request<ResourceCollection>(
      "GET",
      `${this.hybridPath(params)}/sites`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../serverfarms/{name}/hybridConnectionPlanLimits/limit` */
  async getHybridConnectionPlanLimit(
    params: ServerFarmParams,
    options: RequestOptions = {}
  ): Promise<HybridConnectionLimits> {
    return this.request<HybridConnectionLimits>(
      "GET",
      `${this.farmPath(params)}/hybridConnectionPlanLimits/limit`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../serverfarms/{name}/hybridConnectionRelays` */
  async listHybridConnections(
    params: ServerFarmParams,
    options: RequestOptions = {}
  ): Promise<HybridConnectionCollection> {
    return this.request<HybridConnectionCollection>(
      "GET",
      `${this.farmPath(params)}/hybridConnectionRelays`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../serverfarms/{name}/metricdefinitions` */
  async listMetricDefinitions(
    params: ServerFarmParams,
    options: RequestOptions = {}
  ): Promise<ResourceMetricDefinitionCollection> {
    return this.request<ResourceMetricDefinitionCollection>(
      "GET",
      `${this.farmPath(params)}/metricdefinitions`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../serverfarms/{name}/metrics` */
  async listMetrics(
    params: ServerFarmParams & { details?: boolean; filter?: string },
    options: RequestOptions = {}
  ): Promise<ResourceMetricCollection> {
    return this.request<ResourceMetricCollection>(
      "GET",
      `${this.farmPath(params)}/metrics`,
      { details: params.details, $filter: params.filter, "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../serverfarms/{name}/restartSites` */
  async restartWebApps(
    params: ServerFarmParams & { softRestart?: boolean },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      "POST",
      `${this.farmPath(params)}/restartSites`,
      { softRestart: params.softRestart, "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../serverfarms/{name}/sites` */
  async listWebApps(
    params: ServerFarmParams & { skipToken?: string; filter?: string; top?: string },
    options: RequestOptions = {}
  ): Promise<WebAppCollection> {
    return this.request<WebAppCollection>(
      "GET",
      `${this.farmPath(params)}/sites`,
      {
        $skipToken: params.skipToken,
        $filter: params.filter,
        $top: params.top,
        "api-version": params.apiVersion ?? this.apiVersion,
      },
      undefined,
      options
    );
  }

  /** `GET .../serverfarms/{name}/skus` */
  async getServerFarmSkus(
    params: ServerFarmParams,
    options: RequestOptions = {}
  ): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>(
      "GET",
      `${this.farmPath(params)}/skus`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../serverfarms/{name}/usages` */
  async listUsages(
    params: ServerFarmParams & { filter?: string },
    options: RequestOptions = {}
  ): Promise<CsmUsageQuotaCollection> {
    return this.request<CsmUsageQuotaCollection>(
      "GET",
      `${this.farmPath(params)}/usages`,
      { $filter: params.filter, "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../serverfarms/{name}/virtualNetworkConnections` */
  async listVnets(params: ServerFarmParams, options: RequestOptions = {}): Promise<readonly VnetInfo[]> {
    return this.request<readonly VnetInfo[]>(
      "GET",
      `${this.farmPath(params)}/virtualNetworkConnections`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../virtualNetworkConnections/{vnetName}` */
  async getVnetFromServerFarm(params: VnetParams, options: RequestOptions = {}): Promise<VnetInfo> {
    return this.request<VnetInfo>(
      "GET",
      this.vnetPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../virtualNetworkConnections/{vnetName}/gateways/{gatewayName}` */
  async getVnetGateway(params: VnetGatewayParams, options: RequestOptions = {}): Promise<VnetGateway> {
    return this.request<VnetGateway>(
      "GET",
      this.gatewayPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../virtualNetworkConnections/{vnetName}/gateways/{gatewayName}` */
  async updateVnetGateway(
    params: VnetGatewayParams & { body: VnetGateway },
    options: RequestOptions = {}
  ): Promise<VnetGateway> {
    return this.request<VnetGateway>(
      "PUT",
      this.gatewayPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `GET .../virtualNetworkConnections/{vnetName}/routes` */
  async listRoutesForVnet(params: VnetParams, options: RequestOptions = {}): Promise<readonly VnetRoute[]> {
    return this.request<readonly VnetRoute[]>(
      "GET",
      `${this.vnetPath(params)}/routes`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE .../virtualNetworkConnections/{vnetName}/routes/{routeName}` */
  async deleteVnetRoute(params: VnetRouteParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      this.routePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../virtualNetworkConnections/{vnetName}/routes/{routeName}` */
  async getRouteForVnet(params: VnetRouteParams, options: RequestOptions = {}): Promise<readonly VnetRoute[]> {
    return this.request<readonly VnetRoute[]>(
      "GET",
      this.routePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PATCH .../virtualNetworkConnections/{vnetName}/routes/{routeName}` */
  async updateVnetRoute(
    params: VnetRouteParams & { body: VnetRoute },
    options: RequestOptions = {}
  ): Promise<VnetRoute> {
    return this.request<VnetRoute>(
      "PATCH",
      this.routePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `PUT .../virtualNetworkConnections/{vnetName}/routes/{routeName}` */
  async createOrUpdateVnetRoute(
    params: VnetRouteParams & { body: VnetRoute },
    options: RequestOptions = {}
  ): Promise<VnetRoute> {
    return this.request<VnetRoute>(
      "PUT",
      this.routePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `POST .../serverfarms/{name}/workers/{workerName}/reboot` */
  async rebootWorker(params: WorkerParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "POST",
      `${this.farmPath(params)}/workers/${segment(params.workerName, "workerName")}/reboot`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private groupPath(params: ResourceGroupParams): string {
    return (
      `/subscriptions/${segment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${segment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Web"
    );
  }

  private farmPath(params: ServerFarmParams): string {
    return `${this.groupPath(params)}/serverfarms/${segment(params.name, "name")}`;
  }

  private hybridPath(params: HybridConnectionParams): string {
    return (
      `${this.farmPath(params)}/hybridConnectionNamespaces/` +
      `${segment(params.namespaceName, "namespaceName")}/relays/${segment(params.relayName, "relayName")}`
    );
  }

  private vnetPath(params: VnetParams): string {
    return `${this.farmPath(params)}/virtualNetworkConnections/${segment(params.vnetName, "vnetName")}`;
  }

  private gatewayPath(params: VnetGatewayParams): string {
    return `${this.vnetPath(params)}/gateways/${segment(params.gatewayName, "gatewayName")}`;
  }

  private routePath(params: VnetRouteParams): string {
    return `${this.vnetPath(params)}/routes/${segment(params.routeName, "routeName")}`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    if (body !== undefined) {
      assertSafeJson(body, "request body");
    }

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      // An already-aborted caller never spends a token refresh or a network
      // round trip, and is never retried.
      if (callerAborted(options.signal)) {
        throw abortError(options.signal);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(headerName(key), headerValue(value));
        }
        headers.set("Accept", "application/json");
        const token = await this.token();
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${headerValue(token)}`);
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
        throw new ApiError(
          redactText(`HTTP ${response.status} for ${method} ${path}`, token),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (callerAborted(options.signal)) {
          throw abortError(options.signal);
        }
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

    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, MAX_RETRY_DELAY_MS);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
