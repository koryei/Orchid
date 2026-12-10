/**
 * Zero-dependency TypeScript SDK for Azure Network ExpressRouteCircuit (2017-11-01).
 * Pure Web Standards only: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface ListResult<T> {
  value?: T[];
  nextLink?: string;
}

export interface ExpressRouteCircuitSku {
  name?: string;
  tier?: string;
  family?: string;
}

export interface ExpressRouteCircuitServiceProviderProperties {
  serviceProviderName?: string;
  peeringLocation?: string;
  bandwidthInMbps?: number;
}

export interface ExpressRouteCircuitAuthorization {
  id?: string;
  name?: string;
  etag?: string;
  properties?: {
    authorizationKey?: string;
    authorizationUseStatus?: string;
    provisioningState?: string;
  };
}

export interface ExpressRouteCircuitPeering {
  id?: string;
  name?: string;
  etag?: string;
  properties?: {
    peeringType?: string;
    state?: string;
    azureASN?: number;
    peerASN?: number;
    primaryPeerAddressPrefix?: string;
    secondaryPeerAddressPrefix?: string;
    primaryAzurePort?: string;
    secondaryAzurePort?: string;
    sharedKey?: string;
    vlanId?: number;
    provisioningState?: string;
  };
}

export interface ExpressRouteCircuitProperties {
  allowClassicOperations?: boolean;
  circuitProvisioningState?: string;
  serviceProviderProvisioningState?: string;
  serviceProviderNotes?: string;
  serviceKey?: string;
  provisioningState?: string;
  gatewayManagerEtag?: string;
  authorizations?: ExpressRouteCircuitAuthorization[];
  peerings?: ExpressRouteCircuitPeering[];
  serviceProviderProperties?: ExpressRouteCircuitServiceProviderProperties;
}

export interface ExpressRouteCircuit {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  etag?: string;
  tags?: Record<string, string>;
  sku?: ExpressRouteCircuitSku;
  properties?: ExpressRouteCircuitProperties;
}

export interface ExpressRouteCircuitStats {
  primarybytesIn?: number;
  primarybytesOut?: number;
  secondarybytesIn?: number;
  secondarybytesOut?: number;
}

export interface ExpressRouteCircuitArpTable {
  age?: number;
  interface?: string;
  ipAddress?: string;
  macAddress?: string;
}

export interface ExpressRouteCircuitRoutesTable {
  network?: string;
  nextHop?: string;
  locPrf?: string;
  weight?: number;
  path?: string;
}

export interface ExpressRouteCircuitRoutesTableSummary {
  neighbor?: string;
  v?: number;
  as?: number;
  upDown?: string;
  statePfxRcd?: string;
}

export interface ExpressRouteServiceProvider {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  tags?: Record<string, string>;
  properties?: {
    peeringLocations?: string[];
    bandwidthsOffered?: { offerName?: string; valueInMbps?: number }[];
    provisioningState?: string;
  };
}

export interface TagsObject {
  tags?: Record<string, string>;
}

export interface SubscriptionParams {
  subscriptionId: string;
}

export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

export interface CircuitParams extends ResourceGroupParams {
  circuitName: string;
}

export interface AuthorizationParams extends CircuitParams {
  authorizationName: string;
}

export interface PeeringParams extends CircuitParams {
  peeringName: string;
}

export interface DevicePathParams extends PeeringParams {
  devicePath: string;
}

export interface ClientOptions {
  baseUrl?: string;
  apiVersion?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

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

const SUBSCRIPTION_BASE = "/subscriptions/{subscriptionId}";
const NETWORK_BASE = "/providers/Microsoft.Network";
const CIRCUIT_BASE = `${SUBSCRIPTION_BASE}/resourceGroups/{resourceGroupName}${NETWORK_BASE}/expressRouteCircuits/{circuitName}`;

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  {
    method: "GET",
    path: `${SUBSCRIPTION_BASE}${NETWORK_BASE}/expressRouteCircuits`,
    operationId: "ExpressRouteCircuits_ListAll",
  },
  {
    method: "GET",
    path: `${SUBSCRIPTION_BASE}${NETWORK_BASE}/expressRouteServiceProviders`,
    operationId: "ExpressRouteServiceProviders_List",
  },
  {
    method: "GET",
    path: `${SUBSCRIPTION_BASE}/resourceGroups/{resourceGroupName}${NETWORK_BASE}/expressRouteCircuits`,
    operationId: "ExpressRouteCircuits_List",
  },
  { method: "DELETE", path: CIRCUIT_BASE, operationId: "ExpressRouteCircuits_Delete" },
  { method: "GET", path: CIRCUIT_BASE, operationId: "ExpressRouteCircuits_Get" },
  { method: "PATCH", path: CIRCUIT_BASE, operationId: "ExpressRouteCircuits_UpdateTags" },
  { method: "PUT", path: CIRCUIT_BASE, operationId: "ExpressRouteCircuits_CreateOrUpdate" },
  {
    method: "GET",
    path: `${CIRCUIT_BASE}/authorizations`,
    operationId: "ExpressRouteCircuitAuthorizations_List",
  },
  {
    method: "DELETE",
    path: `${CIRCUIT_BASE}/authorizations/{authorizationName}`,
    operationId: "ExpressRouteCircuitAuthorizations_Delete",
  },
  {
    method: "GET",
    path: `${CIRCUIT_BASE}/authorizations/{authorizationName}`,
    operationId: "ExpressRouteCircuitAuthorizations_Get",
  },
  {
    method: "PUT",
    path: `${CIRCUIT_BASE}/authorizations/{authorizationName}`,
    operationId: "ExpressRouteCircuitAuthorizations_CreateOrUpdate",
  },
  { method: "GET", path: `${CIRCUIT_BASE}/peerings`, operationId: "ExpressRouteCircuitPeerings_List" },
  {
    method: "DELETE",
    path: `${CIRCUIT_BASE}/peerings/{peeringName}`,
    operationId: "ExpressRouteCircuitPeerings_Delete",
  },
  {
    method: "GET",
    path: `${CIRCUIT_BASE}/peerings/{peeringName}`,
    operationId: "ExpressRouteCircuitPeerings_Get",
  },
  {
    method: "PUT",
    path: `${CIRCUIT_BASE}/peerings/{peeringName}`,
    operationId: "ExpressRouteCircuitPeerings_CreateOrUpdate",
  },
  {
    method: "POST",
    path: `${CIRCUIT_BASE}/peerings/{peeringName}/arpTables/{devicePath}`,
    operationId: "ExpressRouteCircuits_ListArpTable",
  },
  {
    method: "POST",
    path: `${CIRCUIT_BASE}/peerings/{peeringName}/routeTables/{devicePath}`,
    operationId: "ExpressRouteCircuits_ListRoutesTable",
  },
  {
    method: "POST",
    path: `${CIRCUIT_BASE}/peerings/{peeringName}/routeTablesSummary/{devicePath}`,
    operationId: "ExpressRouteCircuits_ListRoutesTableSummary",
  },
  {
    method: "GET",
    path: `${CIRCUIT_BASE}/peerings/{peeringName}/stats`,
    operationId: "ExpressRouteCircuits_GetPeeringStats",
  },
  { method: "GET", path: `${CIRCUIT_BASE}/stats`, operationId: "ExpressRouteCircuits_GetStats" },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-11-01";

function buildPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

function buildUrl(baseUrl: string, path: string, apiVersion: string): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  const url = new URL(`${base.origin}${basePath}${path}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  if (url.pathname !== `${basePath}${path}`) {
    throw new Error("URL path escaped the requested resource (path traversal blocked)");
  }
  url.searchParams.set("api-version", apiVersion);
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface RequestOptions {
  method: string;
  pathTemplate: string;
  pathParams: Record<string, string>;
  body?: unknown;
}

export class ExpressRouteCircuitClient {
  private readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  private async request<T>(options: RequestOptions): Promise<T> {
    const path = buildPath(options.pathTemplate, options.pathParams);
    const url = buildUrl(this.baseUrl, path, this.apiVersion);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      if (options.body !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method: options.method,
          headers,
          signal: controller.signal,
          body: options.body === undefined ? undefined : JSON.stringify(options.body),
        });
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 500 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  private circuitPath(params: CircuitParams): Record<string, string> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      circuitName: params.circuitName,
    };
  }

  /** Lists all express route circuits in a subscription. GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits */
  async listAllCircuits(params: SubscriptionParams): Promise<ListResult<ExpressRouteCircuit>> {
    return this.request({
      method: "GET",
      pathTemplate: SDK_ENDPOINTS[0]?.path ?? "",
      pathParams: { subscriptionId: params.subscriptionId },
    });
  }

  /** Lists all available express route service providers. GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteServiceProviders */
  async listServiceProviders(params: SubscriptionParams): Promise<ListResult<ExpressRouteServiceProvider>> {
    return this.request({
      method: "GET",
      pathTemplate: SDK_ENDPOINTS[1]?.path ?? "",
      pathParams: { subscriptionId: params.subscriptionId },
    });
  }

  /** Lists all express route circuits in a resource group. */
  async listCircuits(params: ResourceGroupParams): Promise<ListResult<ExpressRouteCircuit>> {
    return this.request({
      method: "GET",
      pathTemplate: SDK_ENDPOINTS[2]?.path ?? "",
      pathParams: {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
      },
    });
  }

  /** Deletes the specified express route circuit. */
  async deleteCircuit(params: CircuitParams): Promise<void> {
    return this.request<void>({
      method: "DELETE",
      pathTemplate: CIRCUIT_BASE,
      pathParams: this.circuitPath(params),
    });
  }

  /** Gets information about the specified express route circuit. */
  async getCircuit(params: CircuitParams): Promise<ExpressRouteCircuit> {
    return this.request({
      method: "GET",
      pathTemplate: CIRCUIT_BASE,
      pathParams: this.circuitPath(params),
    });
  }

  /** Updates an express route circuit tags. */
  async updateCircuitTags(params: CircuitParams, body: TagsObject): Promise<ExpressRouteCircuit> {
    return this.request({
      method: "PATCH",
      pathTemplate: CIRCUIT_BASE,
      pathParams: this.circuitPath(params),
      body,
    });
  }

  /** Creates or updates an express route circuit. */
  async createOrUpdateCircuit(
    params: CircuitParams,
    body: ExpressRouteCircuit
  ): Promise<ExpressRouteCircuit> {
    return this.request({
      method: "PUT",
      pathTemplate: CIRCUIT_BASE,
      pathParams: this.circuitPath(params),
      body,
    });
  }

  /** Gets all authorizations in an express route circuit. */
  async listAuthorizations(
    params: CircuitParams
  ): Promise<ListResult<ExpressRouteCircuitAuthorization>> {
    return this.request({
      method: "GET",
      pathTemplate: `${CIRCUIT_BASE}/authorizations`,
      pathParams: this.circuitPath(params),
    });
  }

  /** Deletes the specified authorization from the specified express route circuit. */
  async deleteAuthorization(params: AuthorizationParams): Promise<void> {
    return this.request<void>({
      method: "DELETE",
      pathTemplate: `${CIRCUIT_BASE}/authorizations/{authorizationName}`,
      pathParams: { ...this.circuitPath(params), authorizationName: params.authorizationName },
    });
  }

  /** Gets the specified authorization from the specified express route circuit. */
  async getAuthorization(
    params: AuthorizationParams
  ): Promise<ExpressRouteCircuitAuthorization> {
    return this.request({
      method: "GET",
      pathTemplate: `${CIRCUIT_BASE}/authorizations/{authorizationName}`,
      pathParams: { ...this.circuitPath(params), authorizationName: params.authorizationName },
    });
  }

  /** Creates or updates an authorization in the specified express route circuit. */
  async createOrUpdateAuthorization(
    params: AuthorizationParams,
    body: ExpressRouteCircuitAuthorization
  ): Promise<ExpressRouteCircuitAuthorization> {
    return this.request({
      method: "PUT",
      pathTemplate: `${CIRCUIT_BASE}/authorizations/{authorizationName}`,
      pathParams: { ...this.circuitPath(params), authorizationName: params.authorizationName },
      body,
    });
  }

  /** Gets all peerings in a specified express route circuit. */
  async listPeerings(params: CircuitParams): Promise<ListResult<ExpressRouteCircuitPeering>> {
    return this.request({
      method: "GET",
      pathTemplate: `${CIRCUIT_BASE}/peerings`,
      pathParams: this.circuitPath(params),
    });
  }

  /** Deletes the specified peering from the specified express route circuit. */
  async deletePeering(params: PeeringParams): Promise<void> {
    return this.request<void>({
      method: "DELETE",
      pathTemplate: `${CIRCUIT_BASE}/peerings/{peeringName}`,
      pathParams: { ...this.circuitPath(params), peeringName: params.peeringName },
    });
  }

  /** Gets the specified peering from the specified express route circuit. */
  async getPeering(params: PeeringParams): Promise<ExpressRouteCircuitPeering> {
    return this.request({
      method: "GET",
      pathTemplate: `${CIRCUIT_BASE}/peerings/{peeringName}`,
      pathParams: { ...this.circuitPath(params), peeringName: params.peeringName },
    });
  }

  /** Creates or updates a peering in the specified express route circuit. */
  async createOrUpdatePeering(
    params: PeeringParams,
    body: ExpressRouteCircuitPeering
  ): Promise<ExpressRouteCircuitPeering> {
    return this.request({
      method: "PUT",
      pathTemplate: `${CIRCUIT_BASE}/peerings/{peeringName}`,
      pathParams: { ...this.circuitPath(params), peeringName: params.peeringName },
      body,
    });
  }

  /** Gets the currently advertised ARP table associated with the express route circuit. */
  async listArpTable(
    params: DevicePathParams
  ): Promise<ListResult<ExpressRouteCircuitArpTable>> {
    return this.request({
      method: "POST",
      pathTemplate: `${CIRCUIT_BASE}/peerings/{peeringName}/arpTables/{devicePath}`,
      pathParams: {
        ...this.circuitPath(params),
        peeringName: params.peeringName,
        devicePath: params.devicePath,
      },
    });
  }

  /** Gets the currently advertised routes table associated with the express route circuit. */
  async listRoutesTable(
    params: DevicePathParams
  ): Promise<ListResult<ExpressRouteCircuitRoutesTable>> {
    return this.request({
      method: "POST",
      pathTemplate: `${CIRCUIT_BASE}/peerings/{peeringName}/routeTables/{devicePath}`,
      pathParams: {
        ...this.circuitPath(params),
        peeringName: params.peeringName,
        devicePath: params.devicePath,
      },
    });
  }

  /** Gets the currently advertised routes table summary associated with the express route circuit. */
  async listRoutesTableSummary(
    params: DevicePathParams
  ): Promise<ListResult<ExpressRouteCircuitRoutesTableSummary>> {
    return this.request({
      method: "POST",
      pathTemplate: `${CIRCUIT_BASE}/peerings/{peeringName}/routeTablesSummary/{devicePath}`,
      pathParams: {
        ...this.circuitPath(params),
        peeringName: params.peeringName,
        devicePath: params.devicePath,
      },
    });
  }

  /** Gets all stats from an express route circuit peering in a resource group. */
  async getPeeringStats(params: PeeringParams): Promise<ExpressRouteCircuitStats> {
    return this.request({
      method: "GET",
      pathTemplate: `${CIRCUIT_BASE}/peerings/{peeringName}/stats`,
      pathParams: { ...this.circuitPath(params), peeringName: params.peeringName },
    });
  }

  /** Gets all the stats from an express route circuit in a resource group. */
  async getCircuitStats(params: CircuitParams): Promise<ExpressRouteCircuitStats> {
    return this.request({
      method: "GET",
      pathTemplate: `${CIRCUIT_BASE}/stats`,
      pathParams: this.circuitPath(params),
    });
  }
}

export function createClient(options: ClientOptions = {}): ExpressRouteCircuitClient {
  return new ExpressRouteCircuitClient(options);
}
