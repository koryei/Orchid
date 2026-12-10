/**
 * Zero-dependency TypeScript SDK for the Azure Network Virtual Network Gateway
 * REST API (2017-03-01).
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

export interface BgpSettings {
  asn?: number;
  bgpPeeringAddress?: string;
  peerWeight?: number;
}

export interface BgpPeerStatus {
  asn?: number;
  connectedDuration?: string;
  localAddress?: string;
  messagesReceived?: number;
  messagesSent?: number;
  neighbor?: string;
  routesReceived?: number;
  state?: "Unknown" | "Stopped" | "Idle" | "Connecting" | "Connected";
}

export interface BgpPeerStatusListResult {
  value?: BgpPeerStatus[];
}

export interface GatewayRoute {
  asPath?: string;
  localAddress?: string;
  network?: string;
  nextHop?: string;
  origin?: string;
  sourcePeer?: string;
  weight?: number;
}

export interface GatewayRouteListResult {
  value?: GatewayRoute[];
}

export interface ConnectionSharedKey {
  value: string;
}

export interface ConnectionResetSharedKey {
  keyLength: number;
}

export interface IpsecPolicy {
  dhGroup: string;
  ikeEncryption: string;
  ikeIntegrity: string;
  ipsecEncryption: string;
  ipsecIntegrity: string;
  pfsGroup: string;
  saDataSizeKilobytes: number;
  saLifeTimeSeconds: number;
}

export interface TunnelConnectionHealth {
  connectionStatus?: "Unknown" | "Connecting" | "Connected" | "NotConnected";
  egressBytesTransferred?: number;
  ingressBytesTransferred?: number;
  lastConnectionEstablishedUtcTime?: string;
  tunnel?: string;
}

export interface VirtualNetworkGatewayIPConfiguration {
  etag?: string;
  id?: string;
  name?: string;
  properties?: {
    privateIPAllocationMethod?: "Static" | "Dynamic";
    provisioningState?: string;
    publicIPAddress?: { id?: string };
    subnet?: { id?: string };
  };
}

export interface VirtualNetworkGatewaySku {
  capacity?: number;
  name?: string;
  tier?: string;
}

export interface VpnClientRevokedCertificate {
  etag?: string;
  id?: string;
  name?: string;
  properties?: { provisioningState?: string; thumbprint?: string };
}

export interface VpnClientRootCertificate {
  etag?: string;
  id?: string;
  name?: string;
  properties: { provisioningState?: string; publicCertData: string };
}

export interface VpnClientConfiguration {
  vpnClientAddressPool?: { addressPrefixes?: string[] };
  vpnClientRevokedCertificates?: VpnClientRevokedCertificate[];
  vpnClientRootCertificates?: VpnClientRootCertificate[];
}

export interface VirtualNetworkGateway extends Resource {
  etag?: string;
  properties?: {
    activeActive?: boolean;
    bgpSettings?: BgpSettings;
    enableBgp?: boolean;
    gatewayDefaultSite?: { id?: string };
    gatewayType?: "Vpn" | "ExpressRoute";
    ipConfigurations?: VirtualNetworkGatewayIPConfiguration[];
    provisioningState?: string;
    resourceGuid?: string;
    sku?: VirtualNetworkGatewaySku;
    vpnClientConfiguration?: VpnClientConfiguration;
    vpnType?: "PolicyBased" | "RouteBased";
  };
}

export interface VirtualNetworkGatewayListResult {
  nextLink?: string;
  value?: VirtualNetworkGateway[];
}

export interface LocalNetworkGateway extends Resource {
  etag?: string;
  properties?: {
    bgpSettings?: BgpSettings;
    gatewayIpAddress?: string;
    localNetworkAddressSpace?: { addressPrefixes?: string[] };
    provisioningState?: string;
    resourceGuid?: string;
  };
}

export interface LocalNetworkGatewayListResult {
  nextLink?: string;
  value?: LocalNetworkGateway[];
}

export interface VirtualNetworkGatewayConnection extends Resource {
  etag?: string;
  properties?: {
    authorizationKey?: string;
    connectionStatus?: "Unknown" | "Connecting" | "Connected" | "NotConnected";
    connectionType: "IPsec" | "Vnet2Vnet" | "ExpressRoute" | "VPNClient";
    egressBytesTransferred?: number;
    enableBgp?: boolean;
    ingressBytesTransferred?: number;
    ipsecPolicies?: IpsecPolicy[];
    localNetworkGateway2?: LocalNetworkGateway;
    peer?: { id?: string };
    provisioningState?: string;
    resourceGuid?: string;
    routingWeight?: number;
    sharedKey?: string;
    tunnelConnectionStatus?: TunnelConnectionHealth[];
    usePolicyBasedTrafficSelectors?: boolean;
    virtualNetworkGateway1: VirtualNetworkGateway;
    virtualNetworkGateway2?: VirtualNetworkGateway;
  };
}

export interface VirtualNetworkGatewayConnectionListResult {
  nextLink?: string;
  value?: VirtualNetworkGatewayConnection[];
}

export interface VpnClientParameters {
  processorArchitecture: "Amd64" | "X86";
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

export interface ResourceGroupScope {
  subscriptionId: string;
  resourceGroupName: string;
}

export interface ConnectionScope extends ResourceGroupScope {
  virtualNetworkGatewayConnectionName: string;
}

export interface LocalNetworkGatewayScope extends ResourceGroupScope {
  localNetworkGatewayName: string;
}

export interface VirtualNetworkGatewayScope extends ResourceGroupScope {
  virtualNetworkGatewayName: string;
}

export interface ConnectionBodyParams extends ConnectionScope {
  body: VirtualNetworkGatewayConnection;
}

export interface SharedKeyBodyParams extends ConnectionScope {
  body: ConnectionSharedKey;
}

export interface ResetSharedKeyParams extends ConnectionScope {
  body: ConnectionResetSharedKey;
}

export interface LocalNetworkGatewayBodyParams extends LocalNetworkGatewayScope {
  body: LocalNetworkGateway;
}

export interface VirtualNetworkGatewayBodyParams extends VirtualNetworkGatewayScope {
  body: VirtualNetworkGateway;
}

export interface VpnClientPackageParams extends VirtualNetworkGatewayScope {
  body: VpnClientParameters;
}

export interface AdvertisedRoutesParams extends VirtualNetworkGatewayScope {
  peer: string;
}

export interface BgpPeerStatusParams extends VirtualNetworkGatewayScope {
  peer?: string;
}

export interface ResetGatewayParams extends VirtualNetworkGatewayScope {
  gatewayVip?: string;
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

const CONNECTIONS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections";
const CONNECTION = `${CONNECTIONS}/{virtualNetworkGatewayConnectionName}`;
const LOCAL_GATEWAYS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways";
const LOCAL_GATEWAY = `${LOCAL_GATEWAYS}/{localNetworkGatewayName}`;
const GATEWAYS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways";
const GATEWAY = `${GATEWAYS}/{virtualNetworkGatewayName}`;

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: CONNECTIONS, operationId: "VirtualNetworkGatewayConnections_List" },
  { method: "DELETE", path: CONNECTION, operationId: "VirtualNetworkGatewayConnections_Delete" },
  { method: "GET", path: CONNECTION, operationId: "VirtualNetworkGatewayConnections_Get" },
  { method: "PUT", path: CONNECTION, operationId: "VirtualNetworkGatewayConnections_CreateOrUpdate" },
  { method: "GET", path: `${CONNECTION}/sharedkey`, operationId: "VirtualNetworkGatewayConnections_GetSharedKey" },
  { method: "PUT", path: `${CONNECTION}/sharedkey`, operationId: "VirtualNetworkGatewayConnections_SetSharedKey" },
  {
    method: "POST",
    path: `${CONNECTION}/sharedkey/reset`,
    operationId: "VirtualNetworkGatewayConnections_ResetSharedKey",
  },
  { method: "GET", path: LOCAL_GATEWAYS, operationId: "LocalNetworkGateways_List" },
  { method: "DELETE", path: LOCAL_GATEWAY, operationId: "LocalNetworkGateways_Delete" },
  { method: "GET", path: LOCAL_GATEWAY, operationId: "LocalNetworkGateways_Get" },
  { method: "PUT", path: LOCAL_GATEWAY, operationId: "LocalNetworkGateways_CreateOrUpdate" },
  { method: "GET", path: GATEWAYS, operationId: "VirtualNetworkGateways_List" },
  { method: "DELETE", path: GATEWAY, operationId: "VirtualNetworkGateways_Delete" },
  { method: "GET", path: GATEWAY, operationId: "VirtualNetworkGateways_Get" },
  { method: "PUT", path: GATEWAY, operationId: "VirtualNetworkGateways_CreateOrUpdate" },
  {
    method: "POST",
    path: `${GATEWAY}/generatevpnclientpackage`,
    operationId: "VirtualNetworkGateways_Generatevpnclientpackage",
  },
  {
    method: "POST",
    path: `${GATEWAY}/getAdvertisedRoutes`,
    operationId: "VirtualNetworkGateways_GetAdvertisedRoutes",
  },
  { method: "POST", path: `${GATEWAY}/getBgpPeerStatus`, operationId: "VirtualNetworkGateways_GetBgpPeerStatus" },
  { method: "POST", path: `${GATEWAY}/getLearnedRoutes`, operationId: "VirtualNetworkGateways_GetLearnedRoutes" },
  { method: "POST", path: `${GATEWAY}/reset`, operationId: "VirtualNetworkGateways_Reset" },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-03-01";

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

function resourceGroupPath(
  subscriptionId: string,
  resourceGroupName: string
): Record<string, string> {
  return {
    subscriptionId: requireValue("subscriptionId", subscriptionId),
    resourceGroupName: requireValue("resourceGroupName", resourceGroupName),
  };
}

function connectionPath(params: ConnectionScope): Record<string, string> {
  return {
    ...resourceGroupPath(params.subscriptionId, params.resourceGroupName),
    virtualNetworkGatewayConnectionName: requireValue(
      "virtualNetworkGatewayConnectionName",
      params.virtualNetworkGatewayConnectionName
    ),
  };
}

function localNetworkGatewayPath(params: LocalNetworkGatewayScope): Record<string, string> {
  return {
    ...resourceGroupPath(params.subscriptionId, params.resourceGroupName),
    localNetworkGatewayName: requireValue("localNetworkGatewayName", params.localNetworkGatewayName),
  };
}

function virtualNetworkGatewayPath(params: VirtualNetworkGatewayScope): Record<string, string> {
  return {
    ...resourceGroupPath(params.subscriptionId, params.resourceGroupName),
    virtualNetworkGatewayName: requireValue("virtualNetworkGatewayName", params.virtualNetworkGatewayName),
  };
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class VirtualNetworkGatewayClient {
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

  /** Retrieves all the virtual network gateway connections created. */
  async listConnections(
    params: ResourceGroupScope
  ): Promise<VirtualNetworkGatewayConnectionListResult | undefined> {
    return this.request<VirtualNetworkGatewayConnectionListResult | undefined>(
      "GET",
      buildPath(CONNECTIONS, resourceGroupPath(params.subscriptionId, params.resourceGroupName)),
      {}
    );
  }

  /** Deletes the specified virtual network Gateway connection. */
  async deleteConnection(params: ConnectionScope): Promise<void> {
    await this.request<undefined>("DELETE", buildPath(CONNECTION, connectionPath(params)), {});
  }

  /** Gets the specified virtual network gateway connection by resource group. */
  async getConnection(params: ConnectionScope): Promise<VirtualNetworkGatewayConnection | undefined> {
    return this.request<VirtualNetworkGatewayConnection | undefined>(
      "GET",
      buildPath(CONNECTION, connectionPath(params)),
      {}
    );
  }

  /** Creates or updates a virtual network gateway connection in the specified resource group. */
  async createOrUpdateConnection(
    params: ConnectionBodyParams
  ): Promise<VirtualNetworkGatewayConnection | undefined> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<VirtualNetworkGatewayConnection | undefined>(
      "PUT",
      buildPath(CONNECTION, connectionPath(params)),
      {},
      params.body
    );
  }

  /** Retrieves the shared key of a virtual network gateway connection. */
  async getConnectionSharedKey(params: ConnectionScope): Promise<ConnectionSharedKey | undefined> {
    return this.request<ConnectionSharedKey | undefined>(
      "GET",
      buildPath(`${CONNECTION}/sharedkey`, connectionPath(params)),
      {}
    );
  }

  /** Sets the shared key of a virtual network gateway connection. */
  async setConnectionSharedKey(params: SharedKeyBodyParams): Promise<ConnectionSharedKey | undefined> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<ConnectionSharedKey | undefined>(
      "PUT",
      buildPath(`${CONNECTION}/sharedkey`, connectionPath(params)),
      {},
      params.body
    );
  }

  /** Resets the shared key of a virtual network gateway connection. */
  async resetConnectionSharedKey(params: ResetSharedKeyParams): Promise<ConnectionResetSharedKey | undefined> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<ConnectionResetSharedKey | undefined>(
      "POST",
      buildPath(`${CONNECTION}/sharedkey/reset`, connectionPath(params)),
      {},
      params.body
    );
  }

  /** Gets all the local network gateways in a resource group. */
  async listLocalNetworkGateways(params: ResourceGroupScope): Promise<LocalNetworkGatewayListResult | undefined> {
    return this.request<LocalNetworkGatewayListResult | undefined>(
      "GET",
      buildPath(LOCAL_GATEWAYS, resourceGroupPath(params.subscriptionId, params.resourceGroupName)),
      {}
    );
  }

  /** Deletes the specified local network gateway. */
  async deleteLocalNetworkGateway(params: LocalNetworkGatewayScope): Promise<void> {
    await this.request<undefined>("DELETE", buildPath(LOCAL_GATEWAY, localNetworkGatewayPath(params)), {});
  }

  /** Gets the specified local network gateway in a resource group. */
  async getLocalNetworkGateway(params: LocalNetworkGatewayScope): Promise<LocalNetworkGateway | undefined> {
    return this.request<LocalNetworkGateway | undefined>(
      "GET",
      buildPath(LOCAL_GATEWAY, localNetworkGatewayPath(params)),
      {}
    );
  }

  /** Creates or updates a local network gateway in the specified resource group. */
  async createOrUpdateLocalNetworkGateway(
    params: LocalNetworkGatewayBodyParams
  ): Promise<LocalNetworkGateway | undefined> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<LocalNetworkGateway | undefined>(
      "PUT",
      buildPath(LOCAL_GATEWAY, localNetworkGatewayPath(params)),
      {},
      params.body
    );
  }

  /** Gets all virtual network gateways by resource group. */
  async listVirtualNetworkGateways(
    params: ResourceGroupScope
  ): Promise<VirtualNetworkGatewayListResult | undefined> {
    return this.request<VirtualNetworkGatewayListResult | undefined>(
      "GET",
      buildPath(GATEWAYS, resourceGroupPath(params.subscriptionId, params.resourceGroupName)),
      {}
    );
  }

  /** Deletes the specified virtual network gateway. */
  async deleteVirtualNetworkGateway(params: VirtualNetworkGatewayScope): Promise<void> {
    await this.request<undefined>("DELETE", buildPath(GATEWAY, virtualNetworkGatewayPath(params)), {});
  }

  /** Gets the specified virtual network gateway by resource group. */
  async getVirtualNetworkGateway(params: VirtualNetworkGatewayScope): Promise<VirtualNetworkGateway | undefined> {
    return this.request<VirtualNetworkGateway | undefined>(
      "GET",
      buildPath(GATEWAY, virtualNetworkGatewayPath(params)),
      {}
    );
  }

  /** Creates or updates a virtual network gateway in the specified resource group. */
  async createOrUpdateVirtualNetworkGateway(
    params: VirtualNetworkGatewayBodyParams
  ): Promise<VirtualNetworkGateway | undefined> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<VirtualNetworkGateway | undefined>(
      "PUT",
      buildPath(GATEWAY, virtualNetworkGatewayPath(params)),
      {},
      params.body
    );
  }

  /** Generates a VPN client package for a P2S client of the virtual network gateway. */
  async generateVpnClientPackage(params: VpnClientPackageParams): Promise<string | undefined> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<string | undefined>(
      "POST",
      buildPath(`${GATEWAY}/generatevpnclientpackage`, virtualNetworkGatewayPath(params)),
      {},
      params.body
    );
  }

  /** Retrieves the routes the virtual network gateway is advertising to the specified peer. */
  async getAdvertisedRoutes(params: AdvertisedRoutesParams): Promise<GatewayRouteListResult | undefined> {
    const peer = requireValue("peer", params.peer);
    return this.request<GatewayRouteListResult | undefined>(
      "POST",
      buildPath(`${GATEWAY}/getAdvertisedRoutes`, virtualNetworkGatewayPath(params)),
      { peer }
    );
  }

  /** Retrieves the status of all BGP peers of the virtual network gateway. */
  async getBgpPeerStatus(params: BgpPeerStatusParams): Promise<BgpPeerStatusListResult | undefined> {
    return this.request<BgpPeerStatusListResult | undefined>(
      "POST",
      buildPath(`${GATEWAY}/getBgpPeerStatus`, virtualNetworkGatewayPath(params)),
      { peer: params.peer }
    );
  }

  /** Retrieves the routes the virtual network gateway has learned, including BGP peers. */
  async getLearnedRoutes(params: VirtualNetworkGatewayScope): Promise<GatewayRouteListResult | undefined> {
    return this.request<GatewayRouteListResult | undefined>(
      "POST",
      buildPath(`${GATEWAY}/getLearnedRoutes`, virtualNetworkGatewayPath(params)),
      {}
    );
  }

  /** Resets the primary of the virtual network gateway in the specified resource group. */
  async resetVirtualNetworkGateway(params: ResetGatewayParams): Promise<VirtualNetworkGateway | undefined> {
    return this.request<VirtualNetworkGateway | undefined>(
      "POST",
      buildPath(`${GATEWAY}/reset`, virtualNetworkGatewayPath(params)),
      { gatewayVip: params.gatewayVip }
    );
  }
}

export function createClient(options: ClientOptions = {}): VirtualNetworkGatewayClient {
  return new VirtualNetworkGatewayClient(options);
}
