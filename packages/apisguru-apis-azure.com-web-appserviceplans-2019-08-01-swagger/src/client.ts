/**
 * Zero-dependency TypeScript SDK for the Azure App Service Plans Resource
 * Provider (`apisguru-apis-azure.com-web-appserviceplans-2019-08-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVER_FARMS = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms";
const SERVER_FARM = `${SERVER_FARMS}/{name}`;
const HYBRID_RELAY = `${SERVER_FARM}/hybridConnectionNamespaces/{namespaceName}/relays/{relayName}`;
const VNET = `${SERVER_FARM}/virtualNetworkConnections/{vnetName}`;
const VNET_GATEWAY = `${VNET}/gateways/{gatewayName}`;
const VNET_ROUTE = `${VNET}/routes/{routeName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/serverfarms", operationId: "AppServicePlans_List" },
  { method: "GET", path: SERVER_FARMS, operationId: "AppServicePlans_ListByResourceGroup" },
  { method: "DELETE", path: SERVER_FARM, operationId: "AppServicePlans_Delete" },
  { method: "GET", path: SERVER_FARM, operationId: "AppServicePlans_Get" },
  { method: "PATCH", path: SERVER_FARM, operationId: "AppServicePlans_Update" },
  { method: "PUT", path: SERVER_FARM, operationId: "AppServicePlans_CreateOrUpdate" },
  { method: "GET", path: `${SERVER_FARM}/capabilities`, operationId: "AppServicePlans_ListCapabilities" },
  { method: "DELETE", path: HYBRID_RELAY, operationId: "AppServicePlans_DeleteHybridConnection" },
  { method: "GET", path: HYBRID_RELAY, operationId: "AppServicePlans_GetHybridConnection" },
  { method: "POST", path: `${HYBRID_RELAY}/listKeys`, operationId: "AppServicePlans_ListHybridConnectionKeys" },
  { method: "GET", path: `${HYBRID_RELAY}/sites`, operationId: "AppServicePlans_ListWebAppsByHybridConnection" },
  { method: "GET", path: `${SERVER_FARM}/hybridConnectionPlanLimits/limit`, operationId: "AppServicePlans_GetHybridConnectionPlanLimit" },
  { method: "GET", path: `${SERVER_FARM}/hybridConnectionRelays`, operationId: "AppServicePlans_ListHybridConnections" },
  { method: "POST", path: `${SERVER_FARM}/restartSites`, operationId: "AppServicePlans_RestartWebApps" },
  { method: "GET", path: `${SERVER_FARM}/sites`, operationId: "AppServicePlans_ListWebApps" },
  { method: "GET", path: `${SERVER_FARM}/skus`, operationId: "AppServicePlans_GetServerFarmSkus" },
  { method: "GET", path: `${SERVER_FARM}/usages`, operationId: "AppServicePlans_ListUsages" },
  { method: "GET", path: `${SERVER_FARM}/virtualNetworkConnections`, operationId: "AppServicePlans_ListVnets" },
  { method: "GET", path: VNET, operationId: "AppServicePlans_GetVnetFromServerFarm" },
  { method: "GET", path: VNET_GATEWAY, operationId: "AppServicePlans_GetVnetGateway" },
  { method: "PUT", path: VNET_GATEWAY, operationId: "AppServicePlans_UpdateVnetGateway" },
  { method: "GET", path: `${VNET}/routes`, operationId: "AppServicePlans_ListRoutesForVnet" },
  { method: "DELETE", path: VNET_ROUTE, operationId: "AppServicePlans_DeleteVnetRoute" },
  { method: "GET", path: VNET_ROUTE, operationId: "AppServicePlans_GetRouteForVnet" },
  { method: "PATCH", path: VNET_ROUTE, operationId: "AppServicePlans_UpdateVnetRoute" },
  { method: "PUT", path: VNET_ROUTE, operationId: "AppServicePlans_CreateOrUpdateVnetRoute" },
  { method: "POST", path: `${SERVER_FARM}/workers/{workerName}/reboot`, operationId: "AppServicePlans_RebootWorker" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Any JSON value returned by the App Service Plans API. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Resource specific properties bag (Azure flattens nested schemas here). */
export type ResourceProperties = { readonly [key: string]: JsonValue };

/** Azure resource envelope tracked by Azure Resource Manager. */
export interface ArmResource {
  readonly id?: string;
  readonly kind?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: { readonly [key: string]: string };
  readonly type?: string;
}

/** Description of a SKU for a scalable resource. */
export interface SkuDescription {
  readonly capabilities?: readonly { readonly name?: string; readonly reason?: string; readonly value?: string }[];
  readonly capacity?: number;
  readonly family?: string;
  readonly locations?: readonly string[];
  readonly name?: string;
  readonly size?: string;
  readonly skuCapacity?: { readonly default?: number; readonly maximum?: number; readonly minimum?: number; readonly scaleType?: string };
  readonly tier?: string;
}

/** App Service plan resource. */
export interface AppServicePlan extends ArmResource {
  readonly properties?: ResourceProperties;
  readonly sku?: SkuDescription;
}

/** Collection of App Service plans. */
export interface AppServicePlanCollection {
  readonly nextLink?: string;
  readonly value: readonly AppServicePlan[];
}

/** ARM resource for an App Service plan patch request. */
export interface AppServicePlanPatchResource extends ArmResource {
  readonly properties?: ResourceProperties;
}

/** Describes the capabilities/features allowed for a specific SKU. */
export interface Capability {
  readonly name?: string;
  readonly reason?: string;
  readonly value?: string;
}

/** Hybrid Connection contract. */
export interface HybridConnection extends ArmResource {
  readonly properties?: ResourceProperties;
}

/** Hybrid Connection key contract (send key name and value). */
export interface HybridConnectionKey extends ArmResource {
  readonly properties?: { readonly sendKeyName?: string; readonly sendKeyValue?: string };
}

/** Hybrid Connection limits contract. */
export interface HybridConnectionLimits extends ArmResource {
  readonly properties?: { readonly current?: number; readonly maximum?: number };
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

/** Virtual Network information contract. */
export interface VnetInfo extends ArmResource {
  readonly properties?: ResourceProperties;
}

/** Virtual Network route contract. */
export interface VnetRoute extends ArmResource {
  readonly properties?: ResourceProperties;
}

/** The Virtual Network gateway contract. */
export interface VnetGateway extends ArmResource {
  readonly properties?: { readonly vnetName?: string; readonly vpnPackageUri?: string };
}

/** Usage of a quota resource. */
export interface Usage {
  readonly currentValue?: number;
  readonly limit?: number;
  readonly name?: { readonly localizedValue?: string; readonly value?: string };
  readonly nextResetTime?: string;
  readonly unit?: string;
}

/** Collection of CSM usage quotas. */
export interface UsageCollection {
  readonly nextLink?: string;
  readonly value: readonly Usage[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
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
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Path parameters shared by every server farm operation. */
export interface ServerFarmParams {
  subscriptionId: string;
  resourceGroupName: string;
  name: string;
  apiVersion?: string;
}

/** Path parameters of a Hybrid Connection operation. */
export interface HybridConnectionParams extends ServerFarmParams {
  namespaceName: string;
  relayName: string;
}

/** Path parameters of a Virtual Network operation. */
export interface VnetParams extends ServerFarmParams {
  vnetName: string;
}

/** Path parameters of a Virtual Network gateway operation. */
export interface VnetGatewayParams extends VnetParams {
  gatewayName: string;
}

/** Path parameters of a Virtual Network route operation. */
export interface VnetRouteParams extends VnetParams {
  routeName: string;
}

/** Options accepted by `list`. */
export interface ListParams {
  subscriptionId: string;
  detailed?: boolean;
  apiVersion?: string;
}

/** Options accepted by `listWebApps`. */
export interface ListWebAppsParams extends ServerFarmParams {
  skipToken?: string;
  filter?: string;
  top?: string;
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
const DEFAULT_API_VERSION = "2019-08-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return encodeURIComponent(value);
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
 * Typed client for the Azure App Service Plans Resource Provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const plans = await client.listByResourceGroup({ subscriptionId, resourceGroupName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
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

  private farm(params: ServerFarmParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      `/providers/Microsoft.Web/serverfarms/${encodeSegment(params.name, "name")}`
    );
  }

  private vnet(params: VnetParams): string {
    return `${this.farm(params)}/virtualNetworkConnections/${encodeSegment(params.vnetName, "vnetName")}`;
  }

  private relay(params: HybridConnectionParams): string {
    return (
      `${this.farm(params)}/hybridConnectionNamespaces/${encodeSegment(params.namespaceName, "namespaceName")}` +
      `/relays/${encodeSegment(params.relayName, "relayName")}`
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/serverfarms` */
  async list(params: ListParams, options: RequestOptions = {}): Promise<AppServicePlanCollection> {
    const path = `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.Web/serverfarms`;
    return this.request<AppServicePlanCollection>(
      "GET",
      path,
      { detailed: params.detailed, "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms` */
  async listByResourceGroup(params: ServerFarmParams, options: RequestOptions = {}): Promise<AppServicePlanCollection> {
    const path = `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}/providers/Microsoft.Web/serverfarms`;
    return this.request<AppServicePlanCollection>("GET", path, this.query(params), undefined, options);
  }

  /** `DELETE .../serverfarms/{name}` */
  async delete(params: ServerFarmParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", this.farm(params), this.query(params), undefined, options);
  }

  /** `GET .../serverfarms/{name}` */
  async get(params: ServerFarmParams, options: RequestOptions = {}): Promise<AppServicePlan> {
    return this.request<AppServicePlan>("GET", this.farm(params), this.query(params), undefined, options);
  }

  /** `PATCH .../serverfarms/{name}` */
  async update(
    params: ServerFarmParams & { body: AppServicePlanPatchResource },
    options: RequestOptions = {}
  ): Promise<AppServicePlan> {
    return this.request<AppServicePlan>("PATCH", this.farm(params), this.query(params), params.body, options);
  }

  /** `PUT .../serverfarms/{name}` */
  async createOrUpdate(
    params: ServerFarmParams & { body: AppServicePlan },
    options: RequestOptions = {}
  ): Promise<AppServicePlan> {
    return this.request<AppServicePlan>("PUT", this.farm(params), this.query(params), params.body, options);
  }

  /** `GET .../serverfarms/{name}/capabilities` */
  async listCapabilities(params: ServerFarmParams, options: RequestOptions = {}): Promise<readonly Capability[]> {
    return this.request<readonly Capability[]>("GET", `${this.farm(params)}/capabilities`, this.query(params), undefined, options);
  }

  /** `DELETE .../hybridConnectionNamespaces/{namespaceName}/relays/{relayName}` */
  async deleteHybridConnection(params: HybridConnectionParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", this.relay(params), this.query(params), undefined, options);
  }

  /** `GET .../hybridConnectionNamespaces/{namespaceName}/relays/{relayName}` */
  async getHybridConnection(params: HybridConnectionParams, options: RequestOptions = {}): Promise<HybridConnection> {
    return this.request<HybridConnection>("GET", this.relay(params), this.query(params), undefined, options);
  }

  /** `POST .../relays/{relayName}/listKeys` */
  async listHybridConnectionKeys(params: HybridConnectionParams, options: RequestOptions = {}): Promise<HybridConnectionKey> {
    return this.request<HybridConnectionKey>("POST", `${this.relay(params)}/listKeys`, this.query(params), undefined, options);
  }

  /** `GET .../relays/{relayName}/sites` */
  async listWebAppsByHybridConnection(
    params: HybridConnectionParams,
    options: RequestOptions = {}
  ): Promise<ResourceCollection> {
    return this.request<ResourceCollection>("GET", `${this.relay(params)}/sites`, this.query(params), undefined, options);
  }

  /** `GET .../serverfarms/{name}/hybridConnectionPlanLimits/limit` */
  async getHybridConnectionPlanLimit(
    params: ServerFarmParams,
    options: RequestOptions = {}
  ): Promise<HybridConnectionLimits> {
    return this.request<HybridConnectionLimits>(
      "GET",
      `${this.farm(params)}/hybridConnectionPlanLimits/limit`,
      this.query(params),
      undefined,
      options
    );
  }

  /** `GET .../serverfarms/{name}/hybridConnectionRelays` */
  async listHybridConnections(params: ServerFarmParams, options: RequestOptions = {}): Promise<HybridConnectionCollection> {
    return this.request<HybridConnectionCollection>(
      "GET",
      `${this.farm(params)}/hybridConnectionRelays`,
      this.query(params),
      undefined,
      options
    );
  }

  /** `POST .../serverfarms/{name}/restartSites` */
  async restartWebApps(
    params: ServerFarmParams & { softRestart?: boolean },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "POST",
      `${this.farm(params)}/restartSites`,
      { ...this.query(params), softRestart: params.softRestart },
      undefined,
      options
    );
  }

  /** `GET .../serverfarms/{name}/sites` */
  async listWebApps(params: ListWebAppsParams, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>(
      "GET",
      `${this.farm(params)}/sites`,
      {
        ...this.query(params),
        $skipToken: params.skipToken,
        $filter: params.filter,
        $top: params.top,
      },
      undefined,
      options
    );
  }

  /** `GET .../serverfarms/{name}/skus` */
  async getServerFarmSkus(params: ServerFarmParams, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", `${this.farm(params)}/skus`, this.query(params), undefined, options);
  }

  /** `GET .../serverfarms/{name}/usages` */
  async listUsages(
    params: ServerFarmParams & { filter?: string },
    options: RequestOptions = {}
  ): Promise<UsageCollection> {
    return this.request<UsageCollection>(
      "GET",
      `${this.farm(params)}/usages`,
      { ...this.query(params), $filter: params.filter },
      undefined,
      options
    );
  }

  /** `GET .../serverfarms/{name}/virtualNetworkConnections` */
  async listVnets(params: ServerFarmParams, options: RequestOptions = {}): Promise<readonly VnetInfo[]> {
    return this.request<readonly VnetInfo[]>(
      "GET",
      `${this.farm(params)}/virtualNetworkConnections`,
      this.query(params),
      undefined,
      options
    );
  }

  /** `GET .../virtualNetworkConnections/{vnetName}` */
  async getVnetFromServerFarm(params: VnetParams, options: RequestOptions = {}): Promise<VnetInfo> {
    return this.request<VnetInfo>("GET", this.vnet(params), this.query(params), undefined, options);
  }

  /** `GET .../virtualNetworkConnections/{vnetName}/gateways/{gatewayName}` */
  async getVnetGateway(params: VnetGatewayParams, options: RequestOptions = {}): Promise<VnetGateway> {
    return this.request<VnetGateway>(
      "GET",
      `${this.vnet(params)}/gateways/${encodeSegment(params.gatewayName, "gatewayName")}`,
      this.query(params),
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
      `${this.vnet(params)}/gateways/${encodeSegment(params.gatewayName, "gatewayName")}`,
      this.query(params),
      params.body,
      options
    );
  }

  /** `GET .../virtualNetworkConnections/{vnetName}/routes` */
  async listRoutesForVnet(params: VnetParams, options: RequestOptions = {}): Promise<readonly VnetRoute[]> {
    return this.request<readonly VnetRoute[]>("GET", `${this.vnet(params)}/routes`, this.query(params), undefined, options);
  }

  /** `DELETE .../virtualNetworkConnections/{vnetName}/routes/{routeName}` */
  async deleteVnetRoute(params: VnetRouteParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", this.route(params), this.query(params), undefined, options);
  }

  /** `GET .../virtualNetworkConnections/{vnetName}/routes/{routeName}` */
  async getRouteForVnet(params: VnetRouteParams, options: RequestOptions = {}): Promise<readonly VnetRoute[]> {
    return this.request<readonly VnetRoute[]>("GET", this.route(params), this.query(params), undefined, options);
  }

  /** `PATCH .../virtualNetworkConnections/{vnetName}/routes/{routeName}` */
  async updateVnetRoute(
    params: VnetRouteParams & { body: VnetRoute },
    options: RequestOptions = {}
  ): Promise<VnetRoute> {
    return this.request<VnetRoute>("PATCH", this.route(params), this.query(params), params.body, options);
  }

  /** `PUT .../virtualNetworkConnections/{vnetName}/routes/{routeName}` */
  async createOrUpdateVnetRoute(
    params: VnetRouteParams & { body: VnetRoute },
    options: RequestOptions = {}
  ): Promise<VnetRoute> {
    return this.request<VnetRoute>("PUT", this.route(params), this.query(params), params.body, options);
  }

  /** `POST .../serverfarms/{name}/workers/{workerName}/reboot` */
  async rebootWorker(
    params: ServerFarmParams & { workerName: string },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "POST",
      `${this.farm(params)}/workers/${encodeSegment(params.workerName, "workerName")}/reboot`,
      this.query(params),
      undefined,
      options
    );
  }

  private route(params: VnetRouteParams): string {
    return `${this.vnet(params)}/routes/${encodeSegment(params.routeName, "routeName")}`;
  }

  private query(params: { apiVersion?: string }): Record<string, QueryValue> {
    return { "api-version": params.apiVersion ?? this.apiVersion };
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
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
        options.signal?.removeEventListener("abort", forwardAbort);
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
