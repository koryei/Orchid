/**
 * Zero-dependency TypeScript SDK for the Azure App Service Plans management
 * API (`apisguru-apis-azure.com-web-appserviceplans-2018-02-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SF_SUB = "/subscriptions/{subscriptionId}/providers/Microsoft.Web/serverfarms";
const SF_RG =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms";
const SF_PLAN = `${SF_RG}/{name}`;
const SF_RELAY = `${SF_PLAN}/hybridConnectionNamespaces/{namespaceName}/relays/{relayName}`;
const SF_VNET = `${SF_PLAN}/virtualNetworkConnections/{vnetName}`;
const SF_ROUTE = `${SF_VNET}/routes/{routeName}`;
const SF_GATEWAY = `${SF_VNET}/gateways/{gatewayName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SF_SUB, operationId: "AppServicePlans_List" },
  { method: "GET", path: SF_RG, operationId: "AppServicePlans_ListByResourceGroup" },
  { method: "DELETE", path: SF_PLAN, operationId: "AppServicePlans_Delete" },
  { method: "GET", path: SF_PLAN, operationId: "AppServicePlans_Get" },
  { method: "PATCH", path: SF_PLAN, operationId: "AppServicePlans_Update" },
  { method: "PUT", path: SF_PLAN, operationId: "AppServicePlans_CreateOrUpdate" },
  { method: "GET", path: `${SF_PLAN}/capabilities`, operationId: "AppServicePlans_ListCapabilities" },
  { method: "DELETE", path: SF_RELAY, operationId: "AppServicePlans_DeleteHybridConnection" },
  { method: "GET", path: SF_RELAY, operationId: "AppServicePlans_GetHybridConnection" },
  {
    method: "POST",
    path: `${SF_RELAY}/listKeys`,
    operationId: "AppServicePlans_ListHybridConnectionKeys",
  },
  {
    method: "GET",
    path: `${SF_RELAY}/sites`,
    operationId: "AppServicePlans_ListWebAppsByHybridConnection",
  },
  {
    method: "GET",
    path: `${SF_PLAN}/hybridConnectionPlanLimits/limit`,
    operationId: "AppServicePlans_GetHybridConnectionPlanLimit",
  },
  {
    method: "GET",
    path: `${SF_PLAN}/hybridConnectionRelays`,
    operationId: "AppServicePlans_ListHybridConnections",
  },
  {
    method: "GET",
    path: `${SF_PLAN}/metricdefinitions`,
    operationId: "AppServicePlans_ListMetricDefintions",
  },
  { method: "GET", path: `${SF_PLAN}/metrics`, operationId: "AppServicePlans_ListMetrics" },
  { method: "POST", path: `${SF_PLAN}/restartSites`, operationId: "AppServicePlans_RestartWebApps" },
  { method: "GET", path: `${SF_PLAN}/sites`, operationId: "AppServicePlans_ListWebApps" },
  { method: "GET", path: `${SF_PLAN}/skus`, operationId: "AppServicePlans_GetServerFarmSkus" },
  { method: "GET", path: `${SF_PLAN}/usages`, operationId: "AppServicePlans_ListUsages" },
  {
    method: "GET",
    path: `${SF_PLAN}/virtualNetworkConnections`,
    operationId: "AppServicePlans_ListVnets",
  },
  { method: "GET", path: SF_VNET, operationId: "AppServicePlans_GetVnetFromServerFarm" },
  { method: "GET", path: SF_GATEWAY, operationId: "AppServicePlans_GetVnetGateway" },
  { method: "PUT", path: SF_GATEWAY, operationId: "AppServicePlans_UpdateVnetGateway" },
  { method: "GET", path: `${SF_VNET}/routes`, operationId: "AppServicePlans_ListRoutesForVnet" },
  { method: "DELETE", path: SF_ROUTE, operationId: "AppServicePlans_DeleteVnetRoute" },
  { method: "GET", path: SF_ROUTE, operationId: "AppServicePlans_GetRouteForVnet" },
  { method: "PATCH", path: SF_ROUTE, operationId: "AppServicePlans_UpdateVnetRoute" },
  { method: "PUT", path: SF_ROUTE, operationId: "AppServicePlans_CreateOrUpdateVnetRoute" },
  {
    method: "POST",
    path: `${SF_PLAN}/workers/{workerName}/reboot`,
    operationId: "AppServicePlans_RebootWorker",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON object returned by operations without a precise schema. */
export type JsonObject = Record<string, unknown>;

/** Parameters shared by every operation. */
export interface CommonParams {
  /** Your Azure subscription ID (GUID formatted string). */
  subscriptionId: string;
  /** Overrides the client `api-version` query parameter. */
  apiVersion?: string;
  /** Aborts the in-flight request. */
  signal?: AbortSignal;
}

/** Parameters for operations scoped to a resource group. */
export interface ResourceGroupParams extends CommonParams {
  /** Name of the resource group to which the resource belongs. */
  resourceGroupName: string;
}

/** Parameters for operations scoped to a single App Service plan. */
export interface PlanParams extends ResourceGroupParams {
  /** Name of the App Service plan. */
  name: string;
}

/** Parameters for operations scoped to a Hybrid Connection relay. */
export interface RelayParams extends PlanParams {
  /** Name of the Service Bus namespace. */
  namespaceName: string;
  /** Name of the Service Bus relay. */
  relayName: string;
}

/** Parameters for operations scoped to a Virtual Network. */
export interface VnetParams extends PlanParams {
  /** Name of the Virtual Network. */
  vnetName: string;
}

/** Parameters for operations scoped to a Virtual Network route. */
export interface RouteParams extends VnetParams {
  /** Name of the Virtual Network route. */
  routeName: string;
}

/** Parameters for operations scoped to a Virtual Network gateway. */
export interface GatewayParams extends VnetParams {
  /** Name of the gateway (only `primary` is supported). */
  gatewayName: string;
}

/** Parameters for operations scoped to a worker machine. */
export interface WorkerParams extends PlanParams {
  /** Name of worker machine, which typically starts with RD. */
  workerName: string;
}

/** A SKU capability. */
export interface Capability {
  readonly name?: string;
  readonly reason?: string;
  readonly value?: string;
}

/** Description of a SKU for a scalable resource. */
export interface SkuDescription {
  readonly capabilities?: readonly Capability[];
  readonly capacity?: number;
  readonly family?: string;
  readonly locations?: readonly string[];
  readonly name?: string;
  readonly size?: string;
  readonly tier?: string;
  readonly skuCapacity?: JsonObject;
}

/** Azure resource envelope shared by tracked resources. */
export interface ArmResource {
  readonly id?: string;
  readonly kind?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** An App Service plan. */
export interface AppServicePlan extends ArmResource {
  readonly properties?: JsonObject;
  readonly sku?: SkuDescription;
}

/** Collection of App Service plans. */
export interface AppServicePlanCollection {
  readonly value?: readonly AppServicePlan[];
  readonly nextLink?: string;
}

/** A web app. */
export interface Site extends ArmResource {
  readonly identity?: JsonObject;
  readonly properties?: JsonObject;
}

/** Collection of web apps. */
export interface SiteCollection {
  readonly value?: readonly Site[];
  readonly nextLink?: string;
}

/** A Hybrid Connection contract. */
export interface HybridConnection extends ArmResource {
  readonly properties?: JsonObject;
}

/** Collection of Hybrid Connections. */
export interface HybridConnectionCollection {
  readonly value?: readonly HybridConnection[];
  readonly nextLink?: string;
}

/** Hybrid Connection limits contract. */
export interface HybridConnectionLimits extends ArmResource {
  readonly properties?: JsonObject;
}

/** Hybrid Connection key contract. */
export interface HybridConnectionKey extends ArmResource {
  readonly properties?: JsonObject;
}

/** Collection of resource names. */
export interface ResourceCollection {
  readonly value?: readonly string[];
  readonly nextLink?: string;
}

/** Collection of resource metric definitions. */
export interface ResourceMetricDefinitionCollection {
  readonly value?: readonly ArmResource[];
  readonly nextLink?: string;
}

/** Collection of resource metrics. */
export interface ResourceMetricCollection {
  readonly value?: readonly JsonObject[];
  readonly nextLink?: string;
}

/** Collection of CSM usage quotas. */
export interface CsmUsageQuotaCollection {
  readonly value?: readonly JsonObject[];
  readonly nextLink?: string;
}

/** Virtual Network information contract. */
export interface VnetInfo extends ArmResource {
  readonly properties?: JsonObject;
}

/** Virtual Network route contract. */
export interface VnetRoute extends ArmResource {
  readonly properties?: JsonObject;
}

/** Virtual Network gateway contract. */
export interface VnetGateway extends ArmResource {
  readonly properties?: JsonObject;
}

/** ARM resource for an App Service plan patch request. */
export interface AppServicePlanPatchResource extends ArmResource {
  readonly properties?: JsonObject;
  readonly sku?: SkuDescription;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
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

/** Any parameter object accepted by the generic request helpers. */
interface CallParams {
  readonly apiVersion?: string;
  readonly signal?: AbortSignal;
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-02-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PLACEHOLDER = /\{([^}]+)\}/g;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function pathParamNames(template: string): readonly string[] {
  return [...template.matchAll(PLACEHOLDER)].map((match) => match[1] ?? "");
}

function fillPath(template: string, params: object): string {
  const record = params as unknown as Record<string, unknown>;
  return template.replace(PLACEHOLDER, (_match: string, key: string) => {
    const value = record[key];
    if (typeof value !== "string" || value.length === 0) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function decode<T>(text: string): T {
  if (text.length === 0) {
    return undefined as T;
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ApiError("Malformed JSON response", 200, text);
  }
}

/**
 * Typed client for the Azure App Service Plans management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const plans = await client.listAppServicePlans({ subscriptionId: sub });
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

  /** List all App Service plans for a subscription. */
  async listAppServicePlans(
    params: CommonParams & { detailed?: boolean }
  ): Promise<AppServicePlanCollection> {
    return this.json<AppServicePlanCollection>(SF_SUB, params, { detailed: params.detailed });
  }

  /** List all App Service plans in a resource group. */
  async listAppServicePlansByResourceGroup(
    params: ResourceGroupParams
  ): Promise<AppServicePlanCollection> {
    return this.json<AppServicePlanCollection>(SF_RG, params, {});
  }

  /** Delete an App Service plan. */
  async deleteAppServicePlan(params: PlanParams): Promise<void> {
    await this.send("DELETE", SF_PLAN, params, {});
  }

  /** Get an App Service plan. */
  async getAppServicePlan(params: PlanParams): Promise<AppServicePlan> {
    return this.json<AppServicePlan>(SF_PLAN, params, {});
  }

  /** Create or update an App Service plan (PATCH). */
  async updateAppServicePlan(
    params: PlanParams & { body: AppServicePlanPatchResource }
  ): Promise<AppServicePlan> {
    return this.json<AppServicePlan>(SF_PLAN, params, {}, params.body, "PATCH");
  }

  /** Create or update an App Service plan (PUT). */
  async createOrUpdateAppServicePlan(
    params: PlanParams & { body: AppServicePlan }
  ): Promise<AppServicePlan> {
    return this.json<AppServicePlan>(SF_PLAN, params, {}, params.body, "PUT");
  }

  /** List all capabilities of an App Service plan. */
  async listCapabilities(params: PlanParams): Promise<readonly Capability[]> {
    return this.json<readonly Capability[]>(`${SF_PLAN}/capabilities`, params, {});
  }

  /** Delete a Hybrid Connection in use in an App Service plan. */
  async deleteHybridConnection(params: RelayParams): Promise<void> {
    await this.send("DELETE", SF_RELAY, params, {});
  }

  /** Retrieve a Hybrid Connection in use in an App Service plan. */
  async getHybridConnection(params: RelayParams): Promise<HybridConnection> {
    return this.json<HybridConnection>(SF_RELAY, params, {});
  }

  /** Get the send key name and value of a Hybrid Connection. */
  async listHybridConnectionKeys(params: RelayParams): Promise<HybridConnectionKey> {
    return this.json<HybridConnectionKey>(`${SF_RELAY}/listKeys`, params, {}, undefined, "POST");
  }

  /** Get all apps that use a Hybrid Connection in an App Service plan. */
  async listWebAppsByHybridConnection(params: RelayParams): Promise<ResourceCollection> {
    return this.json<ResourceCollection>(`${SF_RELAY}/sites`, params, {});
  }

  /** Get the maximum number of Hybrid Connections allowed in a plan. */
  async getHybridConnectionPlanLimit(params: PlanParams): Promise<HybridConnectionLimits> {
    return this.json<HybridConnectionLimits>(
      `${SF_PLAN}/hybridConnectionPlanLimits/limit`,
      params,
      {}
    );
  }

  /** Retrieve all Hybrid Connections in use in an App Service plan. */
  async listHybridConnections(params: PlanParams): Promise<HybridConnectionCollection> {
    return this.json<HybridConnectionCollection>(`${SF_PLAN}/hybridConnectionRelays`, params, {});
  }

  /** Get metrics that can be queried for a plan, and their definitions. */
  async listMetricDefinitions(params: PlanParams): Promise<ResourceMetricDefinitionCollection> {
    return this.json<ResourceMetricDefinitionCollection>(`${SF_PLAN}/metricdefinitions`, params, {});
  }

  /** Get metrics for an App Service plan. */
  async listMetrics(
    params: PlanParams & { details?: boolean; filter?: string }
  ): Promise<ResourceMetricCollection> {
    return this.json<ResourceMetricCollection>(`${SF_PLAN}/metrics`, params, {
      details: params.details,
      $filter: params.filter,
    });
  }

  /** Restart all apps in an App Service plan. */
  async restartWebApps(params: PlanParams & { softRestart?: boolean }): Promise<void> {
    await this.send("POST", `${SF_PLAN}/restartSites`, params, {
      softRestart: params.softRestart,
    });
  }

  /** Get all apps associated with an App Service plan. */
  async listWebApps(
    params: PlanParams & { skipToken?: string; filter?: string; top?: string }
  ): Promise<SiteCollection> {
    return this.json<SiteCollection>(`${SF_PLAN}/sites`, params, {
      $skipToken: params.skipToken,
      $filter: params.filter,
      $top: params.top,
    });
  }

  /** Gets all selectable SKUs for a given App Service plan. */
  async getServerFarmSkus(params: PlanParams): Promise<JsonObject> {
    return this.json<JsonObject>(`${SF_PLAN}/skus`, params, {});
  }

  /** Gets server farm usage information. */
  async listUsages(params: PlanParams & { filter?: string }): Promise<CsmUsageQuotaCollection> {
    return this.json<CsmUsageQuotaCollection>(`${SF_PLAN}/usages`, params, {
      $filter: params.filter,
    });
  }

  /** Get all Virtual Networks associated with an App Service plan. */
  async listVnets(params: PlanParams): Promise<readonly VnetInfo[]> {
    return this.json<readonly VnetInfo[]>(`${SF_PLAN}/virtualNetworkConnections`, params, {});
  }

  /** Get a Virtual Network associated with an App Service plan. */
  async getVnetFromServerFarm(params: VnetParams): Promise<VnetInfo> {
    return this.json<VnetInfo>(SF_VNET, params, {});
  }

  /** Get a Virtual Network gateway. */
  async getVnetGateway(params: GatewayParams): Promise<VnetGateway> {
    return this.json<VnetGateway>(SF_GATEWAY, params, {});
  }

  /** Update a Virtual Network gateway. */
  async updateVnetGateway(params: GatewayParams & { body: VnetGateway }): Promise<VnetGateway> {
    return this.json<VnetGateway>(SF_GATEWAY, params, {}, params.body, "PUT");
  }

  /** Get all routes associated with a Virtual Network in a plan. */
  async listRoutesForVnet(params: VnetParams): Promise<readonly VnetRoute[]> {
    return this.json<readonly VnetRoute[]>(`${SF_VNET}/routes`, params, {});
  }

  /** Delete a Virtual Network route in an App Service plan. */
  async deleteVnetRoute(params: RouteParams): Promise<void> {
    await this.send("DELETE", SF_ROUTE, params, {});
  }

  /** Get a Virtual Network route in an App Service plan. */
  async getRouteForVnet(params: RouteParams): Promise<readonly VnetRoute[]> {
    return this.json<readonly VnetRoute[]>(SF_ROUTE, params, {});
  }

  /** Create or update a Virtual Network route (PATCH). */
  async updateVnetRoute(params: RouteParams & { body: VnetRoute }): Promise<VnetRoute> {
    return this.json<VnetRoute>(SF_ROUTE, params, {}, params.body, "PATCH");
  }

  /** Create or update a Virtual Network route (PUT). */
  async createOrUpdateVnetRoute(params: RouteParams & { body: VnetRoute }): Promise<VnetRoute> {
    return this.json<VnetRoute>(SF_ROUTE, params, {}, params.body, "PUT");
  }

  /** Reboot a worker machine in an App Service plan. */
  async rebootWorker(params: WorkerParams): Promise<void> {
    await this.send("POST", `${SF_PLAN}/workers/{workerName}/reboot`, params, {});
  }

  private async json<T>(
    template: string,
    params: CallParams,
    query: Record<string, QueryValue>,
    body?: unknown,
    method = "GET"
  ): Promise<T> {
    const response = await this.send(method, template, params, query, body);
    return decode<T>(await response.text());
  }

  private async send(
    method: string,
    template: string,
    params: CallParams,
    query: Record<string, QueryValue>,
    body?: unknown
  ): Promise<Response> {
    const path = fillPath(template, params);
    const apiVersion = params.apiVersion ?? this.apiVersion;
    const url = this.buildUrl(path, { "api-version": apiVersion, ...query });
    const signal = params.signal;

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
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
        if (response.ok) {
          return response;
        }
        const text = await response.text();
        let parsed: unknown = text;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text) as unknown;
          } catch {
            parsed = text;
          }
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
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }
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
