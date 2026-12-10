/**
 * Zero-dependency TypeScript SDK for the Azure ExpressRoute Circuit REST API
 * (Microsoft.Network management plane, api-version 2017-06-01).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Common Azure resource envelope. */
export interface Resource {
  id?: string;
  location?: string;
  name?: string;
  tags?: Record<string, string>;
  type?: string;
}

export interface SubResource {
  id?: string;
}

export type AuthorizationUseStatus = "Available" | "InUse";

export interface AuthorizationPropertiesFormat {
  authorizationKey?: string;
  authorizationUseStatus?: AuthorizationUseStatus;
  provisioningState?: string;
}

export interface ExpressRouteCircuitAuthorization extends SubResource {
  etag?: string;
  name?: string;
  properties?: AuthorizationPropertiesFormat;
}

export type ExpressRouteCircuitSkuFamily = "UnlimitedData" | "MeteredData";
export type ExpressRouteCircuitSkuTier = "Standard" | "Premium" | "Transport";

export interface ExpressRouteCircuitSku {
  family?: ExpressRouteCircuitSkuFamily;
  name?: string;
  tier?: ExpressRouteCircuitSkuTier;
}

export type ServiceProviderProvisioningState =
  | "NotProvisioned"
  | "Provisioning"
  | "Provisioned"
  | "Deprovisioning";

export interface ExpressRouteCircuitServiceProviderProperties {
  bandwidthInMbps?: number;
  peeringLocation?: string;
  serviceProviderName?: string;
}

export type ExpressRouteCircuitPeeringAdvertisedPublicPrefixState =
  | "NotConfigured"
  | "Configuring"
  | "Configured"
  | "ValidationNeeded";

export interface ExpressRouteCircuitPeeringConfig {
  advertisedCommunities?: string[];
  advertisedPublicPrefixes?: string[];
  advertisedPublicPrefixesState?: ExpressRouteCircuitPeeringAdvertisedPublicPrefixState;
  customerASN?: number;
  legacyMode?: number;
  routingRegistryName?: string;
}

export type ExpressRouteCircuitPeeringType = "AzurePublicPeering" | "AzurePrivatePeering" | "MicrosoftPeering";
export type ExpressRouteCircuitPeeringState = "Disabled" | "Enabled";

export interface ExpressRouteCircuitStats {
  primarybytesIn?: number;
  primarybytesOut?: number;
  secondarybytesIn?: number;
  secondarybytesOut?: number;
}

export interface Ipv6ExpressRouteCircuitPeeringConfig {
  microsoftPeeringConfig?: ExpressRouteCircuitPeeringConfig;
  primaryPeerAddressPrefix?: string;
  routeFilter?: SubResource;
  secondaryPeerAddressPrefix?: string;
  state?: ExpressRouteCircuitPeeringState;
}

export interface ExpressRouteCircuitPeeringPropertiesFormat {
  azureASN?: number;
  gatewayManagerEtag?: string;
  ipv6PeeringConfig?: Ipv6ExpressRouteCircuitPeeringConfig;
  lastModifiedBy?: string;
  microsoftPeeringConfig?: ExpressRouteCircuitPeeringConfig;
  peerASN?: number;
  peeringType?: ExpressRouteCircuitPeeringType;
  primaryAzurePort?: string;
  primaryPeerAddressPrefix?: string;
  provisioningState?: string;
  routeFilter?: SubResource;
  secondaryAzurePort?: string;
  secondaryPeerAddressPrefix?: string;
  sharedKey?: string;
  state?: ExpressRouteCircuitPeeringState;
  stats?: ExpressRouteCircuitStats;
  vlanId?: number;
}

export interface ExpressRouteCircuitPeering extends SubResource {
  etag?: string;
  name?: string;
  properties?: ExpressRouteCircuitPeeringPropertiesFormat;
}

export interface ExpressRouteCircuitPropertiesFormat {
  allowClassicOperations?: boolean;
  authorizations?: ExpressRouteCircuitAuthorization[];
  circuitProvisioningState?: string;
  gatewayManagerEtag?: string;
  peerings?: ExpressRouteCircuitPeering[];
  provisioningState?: string;
  serviceKey?: string;
  serviceProviderNotes?: string;
  serviceProviderProperties?: ExpressRouteCircuitServiceProviderProperties;
  serviceProviderProvisioningState?: ServiceProviderProvisioningState;
}

export interface ExpressRouteCircuit extends Resource {
  etag?: string;
  properties?: ExpressRouteCircuitPropertiesFormat;
  sku?: ExpressRouteCircuitSku;
}

export interface ExpressRouteCircuitListResult {
  nextLink?: string;
  value?: ExpressRouteCircuit[];
}

export interface AuthorizationListResult {
  nextLink?: string;
  value?: ExpressRouteCircuitAuthorization[];
}

export interface ExpressRouteCircuitPeeringListResult {
  nextLink?: string;
  value?: ExpressRouteCircuitPeering[];
}

export interface ExpressRouteCircuitArpTable {
  age?: number;
  interface?: string;
  ipAddress?: string;
  macAddress?: string;
}

export interface ExpressRouteCircuitsArpTableListResult {
  nextLink?: string;
  value?: ExpressRouteCircuitArpTable[];
}

export interface ExpressRouteCircuitRoutesTable {
  locPrf?: string;
  network?: string;
  nextHop?: string;
  path?: string;
  weight?: number;
}

export interface ExpressRouteCircuitsRoutesTableListResult {
  nextLink?: string;
  value?: ExpressRouteCircuitRoutesTable[];
}

export interface ExpressRouteCircuitRoutesTableSummary {
  as?: number;
  neighbor?: string;
  statePfxRcd?: string;
  upDown?: string;
  v?: number;
}

export interface ExpressRouteCircuitsRoutesTableSummaryListResult {
  nextLink?: string;
  value?: ExpressRouteCircuitRoutesTableSummary[];
}

export interface ExpressRouteServiceProviderBandwidthsOffered {
  offerName?: string;
  valueInMbps?: number;
}

export interface ExpressRouteServiceProviderPropertiesFormat {
  bandwidthsOffered?: ExpressRouteServiceProviderBandwidthsOffered[];
  peeringLocations?: string[];
  provisioningState?: string;
}

export interface ExpressRouteServiceProvider extends Resource {
  properties?: ExpressRouteServiceProviderPropertiesFormat;
}

export interface ExpressRouteServiceProviderListResult {
  nextLink?: string;
  value?: ExpressRouteServiceProvider[];
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  apiVersion?: string;
}

export interface SubscriptionScope {
  subscriptionId: string;
}

export interface ResourceGroupScope extends SubscriptionScope {
  resourceGroupName: string;
}

export interface CircuitScope extends ResourceGroupScope {
  circuitName: string;
}

export interface AuthorizationScope extends CircuitScope {
  authorizationName: string;
}

export interface PeeringScope extends CircuitScope {
  peeringName: string;
}

export interface DevicePathScope extends PeeringScope {
  devicePath: string;
}

export interface CreateCircuitParams extends CircuitScope {
  body: ExpressRouteCircuit;
}

export interface CreateAuthorizationParams extends AuthorizationScope {
  body: ExpressRouteCircuitAuthorization;
}

export interface CreatePeeringParams extends PeeringScope {
  body: ExpressRouteCircuitPeering;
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

const SUBSCRIPTION_CIRCUITS = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits";
const SERVICE_PROVIDERS = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteServiceProviders";
const RESOURCE_GROUP_CIRCUITS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits";
const CIRCUIT = `${RESOURCE_GROUP_CIRCUITS}/{circuitName}`;
const AUTHORIZATION = `${CIRCUIT}/authorizations/{authorizationName}`;
const PEERING = `${CIRCUIT}/peerings/{peeringName}`;

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: SUBSCRIPTION_CIRCUITS, operationId: "ExpressRouteCircuits_ListAll" },
  { method: "GET", path: SERVICE_PROVIDERS, operationId: "ExpressRouteServiceProviders_List" },
  { method: "GET", path: RESOURCE_GROUP_CIRCUITS, operationId: "ExpressRouteCircuits_List" },
  { method: "DELETE", path: CIRCUIT, operationId: "ExpressRouteCircuits_Delete" },
  { method: "GET", path: CIRCUIT, operationId: "ExpressRouteCircuits_Get" },
  { method: "PUT", path: CIRCUIT, operationId: "ExpressRouteCircuits_CreateOrUpdate" },
  {
    method: "GET",
    path: `${CIRCUIT}/authorizations`,
    operationId: "ExpressRouteCircuitAuthorizations_List",
  },
  { method: "DELETE", path: AUTHORIZATION, operationId: "ExpressRouteCircuitAuthorizations_Delete" },
  { method: "GET", path: AUTHORIZATION, operationId: "ExpressRouteCircuitAuthorizations_Get" },
  { method: "PUT", path: AUTHORIZATION, operationId: "ExpressRouteCircuitAuthorizations_CreateOrUpdate" },
  { method: "GET", path: `${CIRCUIT}/peerings`, operationId: "ExpressRouteCircuitPeerings_List" },
  { method: "DELETE", path: PEERING, operationId: "ExpressRouteCircuitPeerings_Delete" },
  { method: "GET", path: PEERING, operationId: "ExpressRouteCircuitPeerings_Get" },
  { method: "PUT", path: PEERING, operationId: "ExpressRouteCircuitPeerings_CreateOrUpdate" },
  {
    method: "POST",
    path: `${PEERING}/arpTables/{devicePath}`,
    operationId: "ExpressRouteCircuits_ListArpTable",
  },
  {
    method: "POST",
    path: `${PEERING}/routeTables/{devicePath}`,
    operationId: "ExpressRouteCircuits_ListRoutesTable",
  },
  {
    method: "POST",
    path: `${PEERING}/routeTablesSummary/{devicePath}`,
    operationId: "ExpressRouteCircuits_ListRoutesTableSummary",
  },
  { method: "GET", path: `${PEERING}/stats`, operationId: "ExpressRouteCircuits_GetPeeringStats" },
  { method: "GET", path: `${CIRCUIT}/stats`, operationId: "ExpressRouteCircuits_GetStats" },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-06-01";

/** Rejects traversal, CRLF, NUL and encoded-dot segments, then percent-encodes each path segment. */
export function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (raw.length === 0 || raw.includes("..") || raw.includes("\\") || /[\r\n\u0000]/.test(raw) || /%2e/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

export function buildPath(template: string, params: Record<string, string>): string {
  const resolved = template.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(value);
  });
  const normalized = resolved.replace(/\/{2,}/g, "/");
  return normalized.startsWith("/") ? normalized : `/${normalized}`;
}

function requireValue(name: string, value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${name} is required`);
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class ExpressRouteCircuitClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly apiVersion: string;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
  }

  private buildUrl(path: string): string {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}${path}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    return url.toString();
  }

  private async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        if (/[\r\n]/.test(value)) {
          throw new Error("Invalid CRLF sequence in header value");
        }
        headers.set(key, value);
      }
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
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
          response.status === 429 || response.status === 502 || response.status === 503 || response.status === 504;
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

  private circuitParams(scope: CircuitScope): Record<string, string> {
    return {
      subscriptionId: requireValue("subscriptionId", scope.subscriptionId),
      resourceGroupName: requireValue("resourceGroupName", scope.resourceGroupName),
      circuitName: requireValue("circuitName", scope.circuitName),
    };
  }

  private peeringParams(scope: PeeringScope): Record<string, string> {
    return { ...this.circuitParams(scope), peeringName: requireValue("peeringName", scope.peeringName) };
  }

  private deviceParams(scope: DevicePathScope): Record<string, string> {
    return { ...this.peeringParams(scope), devicePath: requireValue("devicePath", scope.devicePath) };
  }

  /** Gets all the express route circuits in a subscription. */
  async listAllCircuits(params: SubscriptionScope): Promise<ExpressRouteCircuitListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    return this.request<ExpressRouteCircuitListResult | undefined>(
      "GET",
      buildPath(SUBSCRIPTION_CIRCUITS, { subscriptionId })
    );
  }

  /** Gets all the available express route service providers. */
  async listServiceProviders(
    params: SubscriptionScope
  ): Promise<ExpressRouteServiceProviderListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    return this.request<ExpressRouteServiceProviderListResult | undefined>(
      "GET",
      buildPath(SERVICE_PROVIDERS, { subscriptionId })
    );
  }

  /** Gets all the express route circuits in a resource group. */
  async listCircuits(params: ResourceGroupScope): Promise<ExpressRouteCircuitListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    return this.request<ExpressRouteCircuitListResult | undefined>(
      "GET",
      buildPath(RESOURCE_GROUP_CIRCUITS, { subscriptionId, resourceGroupName })
    );
  }

  /** Deletes the specified express route circuit. */
  async deleteCircuit(params: CircuitScope): Promise<void> {
    await this.request<undefined>("DELETE", buildPath(CIRCUIT, this.circuitParams(params)));
  }

  /** Gets information about the specified express route circuit. */
  async getCircuit(params: CircuitScope): Promise<ExpressRouteCircuit | undefined> {
    return this.request<ExpressRouteCircuit | undefined>("GET", buildPath(CIRCUIT, this.circuitParams(params)));
  }

  /** Creates or updates an express route circuit. */
  async createOrUpdateCircuit(params: CreateCircuitParams): Promise<ExpressRouteCircuit | undefined> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<ExpressRouteCircuit | undefined>(
      "PUT",
      buildPath(CIRCUIT, this.circuitParams(params)),
      params.body
    );
  }

  /** Gets all authorizations in an express route circuit. */
  async listAuthorizations(params: CircuitScope): Promise<AuthorizationListResult | undefined> {
    return this.request<AuthorizationListResult | undefined>(
      "GET",
      buildPath(`${CIRCUIT}/authorizations`, this.circuitParams(params))
    );
  }

  /** Deletes the specified authorization from the specified express route circuit. */
  async deleteAuthorization(params: AuthorizationScope): Promise<void> {
    await this.request<undefined>("DELETE", buildPath(AUTHORIZATION, this.authorizationParams(params)));
  }

  /** Gets the specified authorization from the specified express route circuit. */
  async getAuthorization(params: AuthorizationScope): Promise<ExpressRouteCircuitAuthorization | undefined> {
    return this.request<ExpressRouteCircuitAuthorization | undefined>(
      "GET",
      buildPath(AUTHORIZATION, this.authorizationParams(params))
    );
  }

  /** Creates or updates an authorization in the specified express route circuit. */
  async createOrUpdateAuthorization(
    params: CreateAuthorizationParams
  ): Promise<ExpressRouteCircuitAuthorization | undefined> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<ExpressRouteCircuitAuthorization | undefined>(
      "PUT",
      buildPath(AUTHORIZATION, this.authorizationParams(params)),
      params.body
    );
  }

  /** Gets all peerings in a specified express route circuit. */
  async listPeerings(params: CircuitScope): Promise<ExpressRouteCircuitPeeringListResult | undefined> {
    return this.request<ExpressRouteCircuitPeeringListResult | undefined>(
      "GET",
      buildPath(`${CIRCUIT}/peerings`, this.circuitParams(params))
    );
  }

  /** Deletes the specified peering from the specified express route circuit. */
  async deletePeering(params: PeeringScope): Promise<void> {
    await this.request<undefined>("DELETE", buildPath(PEERING, this.peeringParams(params)));
  }

  /** Gets the specified peering from the specified express route circuit. */
  async getPeering(params: PeeringScope): Promise<ExpressRouteCircuitPeering | undefined> {
    return this.request<ExpressRouteCircuitPeering | undefined>(
      "GET",
      buildPath(PEERING, this.peeringParams(params))
    );
  }

  /** Creates or updates a peering in the specified express route circuit. */
  async createOrUpdatePeering(params: CreatePeeringParams): Promise<ExpressRouteCircuitPeering | undefined> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<ExpressRouteCircuitPeering | undefined>(
      "PUT",
      buildPath(PEERING, this.peeringParams(params)),
      params.body
    );
  }

  /** Gets the currently advertised ARP table associated with the express route circuit. */
  async listArpTable(params: DevicePathScope): Promise<ExpressRouteCircuitsArpTableListResult | undefined> {
    return this.request<ExpressRouteCircuitsArpTableListResult | undefined>(
      "POST",
      buildPath(`${PEERING}/arpTables/{devicePath}`, this.deviceParams(params))
    );
  }

  /** Gets the currently advertised routes table associated with the express route circuit. */
  async listRoutesTable(params: DevicePathScope): Promise<ExpressRouteCircuitsRoutesTableListResult | undefined> {
    return this.request<ExpressRouteCircuitsRoutesTableListResult | undefined>(
      "POST",
      buildPath(`${PEERING}/routeTables/{devicePath}`, this.deviceParams(params))
    );
  }

  /** Gets the currently advertised routes table summary associated with the express route circuit. */
  async listRoutesTableSummary(
    params: DevicePathScope
  ): Promise<ExpressRouteCircuitsRoutesTableSummaryListResult | undefined> {
    return this.request<ExpressRouteCircuitsRoutesTableSummaryListResult | undefined>(
      "POST",
      buildPath(`${PEERING}/routeTablesSummary/{devicePath}`, this.deviceParams(params))
    );
  }

  /** Gets all stats from a peering of an express route circuit. */
  async getPeeringStats(params: PeeringScope): Promise<ExpressRouteCircuitStats | undefined> {
    return this.request<ExpressRouteCircuitStats | undefined>(
      "GET",
      buildPath(`${PEERING}/stats`, this.peeringParams(params))
    );
  }

  /** Gets all the stats from an express route circuit. */
  async getCircuitStats(params: CircuitScope): Promise<ExpressRouteCircuitStats | undefined> {
    return this.request<ExpressRouteCircuitStats | undefined>(
      "GET",
      buildPath(`${CIRCUIT}/stats`, this.circuitParams(params))
    );
  }

  private authorizationParams(scope: AuthorizationScope): Record<string, string> {
    return {
      ...this.circuitParams(scope),
      authorizationName: requireValue("authorizationName", scope.authorizationName),
    };
  }
}

export function createClient(options: ClientOptions = {}): ExpressRouteCircuitClient {
  return new ExpressRouteCircuitClient(options);
}
