/**
 * Zero-dependency TypeScript SDK for the Azure ExpressRouteCrossConnection REST API (2018-02-01).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface Resource {
  id?: string;
  location?: string;
  name?: string;
  tags?: Record<string, string>;
  type?: string;
}

export interface ExpressRouteCircuitReference {
  id?: string;
}

export interface MicrosoftPeeringConfig {
  advertisedCommunities?: string[];
  advertisedPublicPrefixes?: string[];
  advertisedPublicPrefixesState?: "NotConfigured" | "Configuring" | "Configured" | "ValidationNeeded";
  customerASN?: number;
  legacyMode?: number;
  routingRegistryName?: string;
}

export interface Ipv6PeeringConfig {
  microsoftPeeringConfig?: MicrosoftPeeringConfig;
  primaryPeerAddressPrefix?: string;
  secondaryPeerAddressPrefix?: string;
  state?: "Disabled" | "Enabled";
}

export interface ExpressRouteCrossConnectionPeeringProperties {
  azureASN?: number;
  gatewayManagerEtag?: string;
  ipv6PeeringConfig?: Ipv6PeeringConfig;
  lastModifiedBy?: string;
  microsoftPeeringConfig?: MicrosoftPeeringConfig;
  peerASN?: number;
  peeringType?: "AzurePublicPeering" | "AzurePrivatePeering" | "MicrosoftPeering";
  primaryAzurePort?: string;
  primaryPeerAddressPrefix?: string;
  provisioningState?: string;
  secondaryAzurePort?: string;
  secondaryPeerAddressPrefix?: string;
  sharedKey?: string;
  state?: "Disabled" | "Enabled";
  vlanId?: number;
}

export interface ExpressRouteCrossConnectionPeering {
  etag?: string;
  id?: string;
  name?: string;
  properties?: ExpressRouteCrossConnectionPeeringProperties;
}

export interface ExpressRouteCrossConnectionPeeringList {
  nextLink?: string;
  value?: ExpressRouteCrossConnectionPeering[];
}

export interface ExpressRouteCrossConnectionProperties {
  bandwidthInMbps?: number;
  expressRouteCircuit?: ExpressRouteCircuitReference;
  peeringLocation?: string;
  peerings?: ExpressRouteCrossConnectionPeering[];
  primaryAzurePort?: string;
  provisioningState?: string;
  sTag?: number;
  secondaryAzurePort?: string;
  serviceProviderNotes?: string;
  serviceProviderProvisioningState?: "NotProvisioned" | "Provisioning" | "Provisioned" | "Deprovisioning";
}

export interface ExpressRouteCrossConnection extends Resource {
  etag?: string;
  properties?: ExpressRouteCrossConnectionProperties;
}

export interface ExpressRouteCrossConnectionListResult {
  nextLink?: string;
  value?: ExpressRouteCrossConnection[];
}

export interface TagsObject {
  tags?: Record<string, string>;
}

export interface ArpEntry {
  age?: number;
  interface?: string;
  ipAddress?: string;
  macAddress?: string;
}

export interface ArpTableListResult {
  nextLink?: string;
  value?: ArpEntry[];
}

export interface RouteTableEntry {
  locPrf?: string;
  network?: string;
  nextHop?: string;
  path?: string;
  weight?: number;
}

export interface RouteTableListResult {
  nextLink?: string;
  value?: RouteTableEntry[];
}

export interface ExpressRouteCrossConnectionRoutesTableSummary {
  asn?: number;
  neighbor?: string;
  stateOrPrefixesReceived?: string;
  upDown?: string;
}

export interface ExpressRouteCrossConnectionsRoutesTableSummaryListResult {
  nextLink?: string;
  value?: ExpressRouteCrossConnectionRoutesTableSummary[];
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

export interface CrossConnectionScope extends ResourceGroupScope {
  crossConnectionName: string;
}

export interface PeeringScope extends CrossConnectionScope {
  peeringName: string;
}

export interface DevicePathScope extends PeeringScope {
  devicePath: string;
}

export interface UpdateTagsParams extends CrossConnectionScope {
  body: TagsObject;
}

export interface CreateOrUpdateParams extends CrossConnectionScope {
  body: ExpressRouteCrossConnection;
}

export interface CreateOrUpdatePeeringParams extends PeeringScope {
  body: ExpressRouteCrossConnectionPeering;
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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCrossConnections",
    operationId: "ExpressRouteCrossConnections_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections",
    operationId: "ExpressRouteCrossConnections_ListByResourceGroup",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}",
    operationId: "ExpressRouteCrossConnections_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}",
    operationId: "ExpressRouteCrossConnections_UpdateTags",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}",
    operationId: "ExpressRouteCrossConnections_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings",
    operationId: "ExpressRouteCrossConnectionPeerings_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings/{peeringName}",
    operationId: "ExpressRouteCrossConnectionPeerings_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings/{peeringName}",
    operationId: "ExpressRouteCrossConnectionPeerings_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings/{peeringName}",
    operationId: "ExpressRouteCrossConnectionPeerings_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings/{peeringName}/arpTables/{devicePath}",
    operationId: "ExpressRouteCrossConnections_ListArpTable",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings/{peeringName}/routeTables/{devicePath}",
    operationId: "ExpressRouteCrossConnections_ListRoutesTable",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings/{peeringName}/routeTablesSummary/{devicePath}",
    operationId: "ExpressRouteCrossConnections_ListRoutesTableSummary",
  },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-02-01";
const BASE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections";

export function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (
    raw.length === 0 ||
    raw.includes("..") ||
    raw.includes("\\") ||
    /[\r\n\u0000]/.test(raw) ||
    /%2e/i.test(raw)
  ) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

export function buildPath(template: string, params: Record<string, string>): string {
  const resolved = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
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

export class ExpressRouteCrossConnectionClient {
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

  private buildUrl(path: string, query: Record<string, string | number | undefined>): string {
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
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url.toString();
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, string | number | undefined>,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, query);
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
          response.status === 429 ||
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

  /** Retrieves all the ExpressRouteCrossConnections in a subscription. */
  async list(params: SubscriptionScope): Promise<ExpressRouteCrossConnectionListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    return this.request<ExpressRouteCrossConnectionListResult | undefined>(
      "GET",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCrossConnections", {
        subscriptionId,
      }),
      {}
    );
  }

  /** Retrieves all the ExpressRouteCrossConnections in a resource group. */
  async listByResourceGroup(
    params: ResourceGroupScope
  ): Promise<ExpressRouteCrossConnectionListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    return this.request<ExpressRouteCrossConnectionListResult | undefined>(
      "GET",
      buildPath(BASE_PATH, { subscriptionId, resourceGroupName }),
      {}
    );
  }

  /** Gets details about the specified ExpressRouteCrossConnection. */
  async get(params: CrossConnectionScope): Promise<ExpressRouteCrossConnection | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const crossConnectionName = requireValue("crossConnectionName", params.crossConnectionName);
    return this.request<ExpressRouteCrossConnection | undefined>(
      "GET",
      buildPath(`${BASE_PATH}/{crossConnectionName}`, { subscriptionId, resourceGroupName, crossConnectionName }),
      {}
    );
  }

  /** Updates an express route cross connection tags. */
  async updateTags(params: UpdateTagsParams): Promise<ExpressRouteCrossConnection | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const crossConnectionName = requireValue("crossConnectionName", params.crossConnectionName);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<ExpressRouteCrossConnection | undefined>(
      "PATCH",
      buildPath(`${BASE_PATH}/{crossConnectionName}`, { subscriptionId, resourceGroupName, crossConnectionName }),
      {},
      params.body
    );
  }

  /** Update the specified ExpressRouteCrossConnection. */
  async createOrUpdate(params: CreateOrUpdateParams): Promise<ExpressRouteCrossConnection | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const crossConnectionName = requireValue("crossConnectionName", params.crossConnectionName);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<ExpressRouteCrossConnection | undefined>(
      "PUT",
      buildPath(`${BASE_PATH}/{crossConnectionName}`, { subscriptionId, resourceGroupName, crossConnectionName }),
      {},
      params.body
    );
  }

  /** Gets all peerings in a specified ExpressRouteCrossConnection. */
  async listPeerings(params: CrossConnectionScope): Promise<ExpressRouteCrossConnectionPeeringList | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const crossConnectionName = requireValue("crossConnectionName", params.crossConnectionName);
    return this.request<ExpressRouteCrossConnectionPeeringList | undefined>(
      "GET",
      buildPath(`${BASE_PATH}/{crossConnectionName}/peerings`, {
        subscriptionId,
        resourceGroupName,
        crossConnectionName,
      }),
      {}
    );
  }

  /** Deletes the specified peering from the ExpressRouteCrossConnection. */
  async deletePeering(params: PeeringScope): Promise<void> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const crossConnectionName = requireValue("crossConnectionName", params.crossConnectionName);
    const peeringName = requireValue("peeringName", params.peeringName);
    await this.request<undefined>(
      "DELETE",
      buildPath(`${BASE_PATH}/{crossConnectionName}/peerings/{peeringName}`, {
        subscriptionId,
        resourceGroupName,
        crossConnectionName,
        peeringName,
      }),
      {}
    );
  }

  /** Gets the specified peering for the ExpressRouteCrossConnection. */
  async getPeering(params: PeeringScope): Promise<ExpressRouteCrossConnectionPeering | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const crossConnectionName = requireValue("crossConnectionName", params.crossConnectionName);
    const peeringName = requireValue("peeringName", params.peeringName);
    return this.request<ExpressRouteCrossConnectionPeering | undefined>(
      "GET",
      buildPath(`${BASE_PATH}/{crossConnectionName}/peerings/{peeringName}`, {
        subscriptionId,
        resourceGroupName,
        crossConnectionName,
        peeringName,
      }),
      {}
    );
  }

  /** Creates or updates a peering in the specified ExpressRouteCrossConnection. */
  async createOrUpdatePeering(
    params: CreateOrUpdatePeeringParams
  ): Promise<ExpressRouteCrossConnectionPeering | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const crossConnectionName = requireValue("crossConnectionName", params.crossConnectionName);
    const peeringName = requireValue("peeringName", params.peeringName);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<ExpressRouteCrossConnectionPeering | undefined>(
      "PUT",
      buildPath(`${BASE_PATH}/{crossConnectionName}/peerings/{peeringName}`, {
        subscriptionId,
        resourceGroupName,
        crossConnectionName,
        peeringName,
      }),
      {},
      params.body
    );
  }

  /** Gets the currently advertised ARP table associated with the express route cross connection. */
  async listArpTable(params: DevicePathScope): Promise<ArpTableListResult | undefined> {
    return this.postDevicePath<ArpTableListResult>("/arpTables/{devicePath}", params);
  }

  /** Gets the currently advertised routes table associated with the express route cross connection. */
  async listRoutesTable(params: DevicePathScope): Promise<RouteTableListResult | undefined> {
    return this.postDevicePath<RouteTableListResult>("/routeTables/{devicePath}", params);
  }

  /** Gets the route table summary associated with the express route cross connection. */
  async listRoutesTableSummary(
    params: DevicePathScope
  ): Promise<ExpressRouteCrossConnectionsRoutesTableSummaryListResult | undefined> {
    return this.postDevicePath<ExpressRouteCrossConnectionsRoutesTableSummaryListResult>(
      "/routeTablesSummary/{devicePath}",
      params
    );
  }

  private async postDevicePath<T>(suffix: string, params: DevicePathScope): Promise<T | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const crossConnectionName = requireValue("crossConnectionName", params.crossConnectionName);
    const peeringName = requireValue("peeringName", params.peeringName);
    const devicePath = requireValue("devicePath", params.devicePath);
    return this.request<T | undefined>(
      "POST",
      buildPath(`${BASE_PATH}/{crossConnectionName}/peerings/{peeringName}${suffix}`, {
        subscriptionId,
        resourceGroupName,
        crossConnectionName,
        peeringName,
        devicePath,
      }),
      {}
    );
  }
}

export function createClient(options: ClientOptions = {}): ExpressRouteCrossConnectionClient {
  return new ExpressRouteCrossConnectionClient(options);
}
