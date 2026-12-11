/**
 * Zero-dependency TypeScript SDK for the Azure App Service Plans Resource
 * Provider (`apisguru-apis-azure.com-web-appserviceplans-2016-09-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`,
 * and routes every untrusted value through the guards in `./guard` so that
 * SSRF, path traversal, prototype pollution, CRLF injection and credential
 * leakage are blocked before a request is issued.
 *
 * Every operation shares one generic dispatcher: a method passes its route
 * template plus the caller parameters, the dispatcher fills the `{placeholders}`
 * from those parameters and forwards whatever is left as query parameters.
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
const GATEWAY = `${VNET}/gateways/{gatewayName}`;
const ROUTE = `${VNET}/routes/{routeName}`;

/** `[method, path template, operationId suffix]` for every OpenAPI operation. */
const ROUTES: readonly (readonly [string, string, string])[] = [
  ["GET", FARMS, "List"],
  ["GET", RG_FARMS, "ListByResourceGroup"],
  ["DELETE", FARM, "Delete"],
  ["GET", FARM, "Get"],
  ["PATCH", FARM, "Update"],
  ["PUT", FARM, "CreateOrUpdate"],
  ["GET", `${FARM}/capabilities`, "ListCapabilities"],
  ["DELETE", HYBRID, "DeleteHybridConnection"],
  ["GET", HYBRID, "GetHybridConnection"],
  ["POST", `${HYBRID}/listKeys`, "ListHybridConnectionKeys"],
  ["GET", `${HYBRID}/sites`, "ListWebAppsByHybridConnection"],
  ["GET", `${FARM}/hybridConnectionPlanLimits/limit`, "GetHybridConnectionPlanLimit"],
  ["GET", `${FARM}/hybridConnectionRelays`, "ListHybridConnections"],
  ["GET", `${FARM}/metricdefinitions`, "ListMetricDefintions"],
  ["GET", `${FARM}/metrics`, "ListMetrics"],
  ["POST", `${FARM}/restartSites`, "RestartWebApps"],
  ["GET", `${FARM}/sites`, "ListWebApps"],
  ["GET", `${FARM}/skus`, "GetServerFarmSkus"],
  ["GET", `${FARM}/usages`, "ListUsages"],
  ["GET", `${FARM}/virtualNetworkConnections`, "ListVnets"],
  ["GET", VNET, "GetVnetFromServerFarm"],
  ["GET", GATEWAY, "GetVnetGateway"],
  ["PUT", GATEWAY, "UpdateVnetGateway"],
  ["GET", `${VNET}/routes`, "ListRoutesForVnet"],
  ["DELETE", ROUTE, "DeleteVnetRoute"],
  ["GET", ROUTE, "GetRouteForVnet"],
  ["PATCH", ROUTE, "UpdateVnetRoute"],
  ["PUT", ROUTE, "CreateOrUpdateVnetRoute"],
  ["POST", `${FARM}/workers/{workerName}/reboot`, "RebootWorker"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, id]) => ({
  method,
  path,
  operationId: `AppServicePlans_${id}`,
}));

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

/** Specification for an App Service Environment. */
export interface HostingEnvironmentProfile {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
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

/** Capabilities of an App Service plan. */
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

/** Virtual Network route contract. */
export interface VnetRoute extends AzureResource {
  readonly properties?: {
    readonly endAddress?: string;
    readonly name?: string;
    readonly routeType?: "DEFAULT" | "INHERITED" | "STATIC";
    readonly startAddress?: string;
  };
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
const PLACEHOLDER = /\{([^{}]+)\}/g;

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
  return reason instanceof Error ? reason : new Error("The operation was aborted.");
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
    return this.call("GET", FARMS, params, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms` */
  async listByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<AppServicePlanCollection> {
    return this.call("GET", RG_FARMS, params, options);
  }

  /** `DELETE .../serverfarms/{name}` */
  async delete(params: ServerFarmParams, options: RequestOptions = {}): Promise<void> {
    await this.call("DELETE", FARM, params, options);
  }

  /** `GET .../serverfarms/{name}` */
  async get(params: ServerFarmParams, options: RequestOptions = {}): Promise<AppServicePlan> {
    return this.call("GET", FARM, params, options);
  }

  /** `PATCH .../serverfarms/{name}` */
  async update(
    params: ServerFarmParams & { body: AppServicePlanPatchResource },
    options: RequestOptions = {}
  ): Promise<AppServicePlan> {
    return this.call("PATCH", FARM, params, options);
  }

  /** `PUT .../serverfarms/{name}` */
  async createOrUpdate(
    params: ServerFarmParams & { body: AppServicePlan },
    options: RequestOptions = {}
  ): Promise<AppServicePlan> {
    return this.call("PUT", FARM, params, options);
  }

  /** `GET .../serverfarms/{name}/capabilities` */
  async listCapabilities(params: ServerFarmParams, options: RequestOptions = {}): Promise<CapabilityList> {
    return this.call("GET", `${FARM}/capabilities`, params, options);
  }

  /** `DELETE .../hybridConnectionNamespaces/{namespaceName}/relays/{relayName}` */
  async deleteHybridConnection(params: HybridConnectionParams, options: RequestOptions = {}): Promise<void> {
    await this.call("DELETE", HYBRID, params, options);
  }

  /** `GET .../hybridConnectionNamespaces/{namespaceName}/relays/{relayName}` */
  async getHybridConnection(
    params: HybridConnectionParams,
    options: RequestOptions = {}
  ): Promise<HybridConnection> {
    return this.call("GET", HYBRID, params, options);
  }

  /** `POST .../relays/{relayName}/listKeys` */
  async listHybridConnectionKeys(
    params: HybridConnectionParams,
    options: RequestOptions = {}
  ): Promise<HybridConnectionKey> {
    return this.call("POST", `${HYBRID}/listKeys`, params, options);
  }

  /** `GET .../relays/{relayName}/sites` */
  async listWebAppsByHybridConnection(
    params: HybridConnectionParams,
    options: RequestOptions = {}
  ): Promise<ResourceCollection> {
    return this.call("GET", `${HYBRID}/sites`, params, options);
  }

  /** `GET .../serverfarms/{name}/hybridConnectionPlanLimits/limit` */
  async getHybridConnectionPlanLimit(
    params: ServerFarmParams,
    options: RequestOptions = {}
  ): Promise<HybridConnectionLimits> {
    return this.call("GET", `${FARM}/hybridConnectionPlanLimits/limit`, params, options);
  }

  /** `GET .../serverfarms/{name}/hybridConnectionRelays` */
  async listHybridConnections(
    params: ServerFarmParams,
    options: RequestOptions = {}
  ): Promise<HybridConnectionCollection> {
    return this.call("GET", `${FARM}/hybridConnectionRelays`, params, options);
  }

  /** `GET .../serverfarms/{name}/metricdefinitions` */
  async listMetricDefinitions(
    params: ServerFarmParams,
    options: RequestOptions = {}
  ): Promise<ResourceMetricDefinitionCollection> {
    return this.call("GET", `${FARM}/metricdefinitions`, params, options);
  }

  /** `GET .../serverfarms/{name}/metrics` */
  async listMetrics(
    params: ServerFarmParams & { details?: boolean; filter?: string },
    options: RequestOptions = {}
  ): Promise<ResourceMetricCollection> {
    return this.call("GET", `${FARM}/metrics`, params, options, { $filter: params.filter });
  }

  /** `POST .../serverfarms/{name}/restartSites` */
  async restartWebApps(
    params: ServerFarmParams & { softRestart?: boolean },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.call("POST", `${FARM}/restartSites`, params, options);
  }

  /** `GET .../serverfarms/{name}/sites` */
  async listWebApps(
    params: ServerFarmParams & { skipToken?: string; filter?: string; top?: string },
    options: RequestOptions = {}
  ): Promise<WebAppCollection> {
    return this.call("GET", `${FARM}/sites`, params, options, {
      $skipToken: params.skipToken,
      $filter: params.filter,
      $top: params.top,
    });
  }

  /** `GET .../serverfarms/{name}/skus` */
  async getServerFarmSkus(
    params: ServerFarmParams,
    options: RequestOptions = {}
  ): Promise<Record<string, unknown>> {
    return this.call("GET", `${FARM}/skus`, params, options);
  }

  /** `GET .../serverfarms/{name}/usages` */
  async listUsages(
    params: ServerFarmParams & { filter?: string },
    options: RequestOptions = {}
  ): Promise<CsmUsageQuotaCollection> {
    return this.call("GET", `${FARM}/usages`, params, options, { $filter: params.filter });
  }

  /** `GET .../serverfarms/{name}/virtualNetworkConnections` */
  async listVnets(params: ServerFarmParams, options: RequestOptions = {}): Promise<readonly VnetInfo[]> {
    return this.call("GET", `${FARM}/virtualNetworkConnections`, params, options);
  }

  /** `GET .../virtualNetworkConnections/{vnetName}` */
  async getVnetFromServerFarm(params: VnetParams, options: RequestOptions = {}): Promise<VnetInfo> {
    return this.call("GET", VNET, params, options);
  }

  /** `GET .../virtualNetworkConnections/{vnetName}/gateways/{gatewayName}` */
  async getVnetGateway(params: VnetGatewayParams, options: RequestOptions = {}): Promise<VnetGateway> {
    return this.call("GET", GATEWAY, params, options);
  }

  /** `PUT .../virtualNetworkConnections/{vnetName}/gateways/{gatewayName}` */
  async updateVnetGateway(
    params: VnetGatewayParams & { body: VnetGateway },
    options: RequestOptions = {}
  ): Promise<VnetGateway> {
    return this.call("PUT", GATEWAY, params, options);
  }

  /** `GET .../virtualNetworkConnections/{vnetName}/routes` */
  async listRoutesForVnet(params: VnetParams, options: RequestOptions = {}): Promise<readonly VnetRoute[]> {
    return this.call("GET", `${VNET}/routes`, params, options);
  }

  /** `DELETE .../virtualNetworkConnections/{vnetName}/routes/{routeName}` */
  async deleteVnetRoute(params: VnetRouteParams, options: RequestOptions = {}): Promise<void> {
    await this.call("DELETE", ROUTE, params, options);
  }

  /** `GET .../virtualNetworkConnections/{vnetName}/routes/{routeName}` */
  async getRouteForVnet(params: VnetRouteParams, options: RequestOptions = {}): Promise<readonly VnetRoute[]> {
    return this.call("GET", ROUTE, params, options);
  }

  /** `PATCH .../virtualNetworkConnections/{vnetName}/routes/{routeName}` */
  async updateVnetRoute(
    params: VnetRouteParams & { body: VnetRoute },
    options: RequestOptions = {}
  ): Promise<VnetRoute> {
    return this.call("PATCH", ROUTE, params, options);
  }

  /** `PUT .../virtualNetworkConnections/{vnetName}/routes/{routeName}` */
  async createOrUpdateVnetRoute(
    params: VnetRouteParams & { body: VnetRoute },
    options: RequestOptions = {}
  ): Promise<VnetRoute> {
    return this.call("PUT", ROUTE, params, options);
  }

  /** `POST .../serverfarms/{name}/workers/{workerName}/reboot` */
  async rebootWorker(params: WorkerParams, options: RequestOptions = {}): Promise<void> {
    await this.call("POST", `${FARM}/workers/{workerName}/reboot`, params, options);
  }

  /**
   * Fill a route template from `params` and dispatch it.
   *
   * `extra` renames caller fields to their wire names for handlers whose
   * parameter names are nicer than the OpenAPI query names.
   */
  private async call<T>(
    method: string,
    template: string,
    params: object,
    options: RequestOptions,
    extra: Record<string, QueryValue> = {}
  ): Promise<T> {
    const fields = params as Record<string, unknown>;
    const used = new Set<string>();
    const path = template.replace(PLACEHOLDER, (match: string, key: string) => {
      used.add(key);
      const value = fields[key];
      return typeof value === "string" ? pathSegment(value, key) : match;
    });
    const version = fields.apiVersion;
    const query: Record<string, QueryValue> = {
      ...extra,
      "api-version": typeof version === "string" ? version : this.apiVersion,
    };
    for (const [key, value] of Object.entries(fields)) {
      if (!used.has(key) && key !== "body" && key !== "apiVersion") {
        query[key] = value as QueryValue;
      }
    }
    return this.request<T>(method, path, query, fields.body, options);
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
