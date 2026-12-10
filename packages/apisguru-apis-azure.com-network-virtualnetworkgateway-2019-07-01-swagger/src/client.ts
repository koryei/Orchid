/**
 * Zero-dependency TypeScript SDK for the Azure Virtual Network Gateway API
 * (`apisguru-apis-azure.com-network-virtualnetworkgateway-2019-07-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections", operationId: "VirtualNetworkGatewayConnections_List" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}", operationId: "VirtualNetworkGatewayConnections_Delete" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}", operationId: "VirtualNetworkGatewayConnections_Get" },
  { method: "PATCH", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}", operationId: "VirtualNetworkGatewayConnections_UpdateTags" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}", operationId: "VirtualNetworkGatewayConnections_CreateOrUpdate" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}/sharedkey", operationId: "VirtualNetworkGatewayConnections_GetSharedKey" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}/sharedkey", operationId: "VirtualNetworkGatewayConnections_SetSharedKey" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}/sharedkey/reset", operationId: "VirtualNetworkGatewayConnections_ResetSharedKey" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}/startPacketCapture", operationId: "VirtualNetworkGatewayConnections_StartPacketCapture" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}/stopPacketCapture", operationId: "VirtualNetworkGatewayConnections_StopPacketCapture" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}/vpndeviceconfigurationscript", operationId: "VirtualNetworkGateways_VpnDeviceConfigurationScript" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways", operationId: "LocalNetworkGateways_List" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways/{localNetworkGatewayName}", operationId: "LocalNetworkGateways_Delete" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways/{localNetworkGatewayName}", operationId: "LocalNetworkGateways_Get" },
  { method: "PATCH", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways/{localNetworkGatewayName}", operationId: "LocalNetworkGateways_UpdateTags" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways/{localNetworkGatewayName}", operationId: "LocalNetworkGateways_CreateOrUpdate" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways", operationId: "VirtualNetworkGateways_List" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}", operationId: "VirtualNetworkGateways_Delete" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}", operationId: "VirtualNetworkGateways_Get" },
  { method: "PATCH", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}", operationId: "VirtualNetworkGateways_UpdateTags" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}", operationId: "VirtualNetworkGateways_CreateOrUpdate" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/connections", operationId: "VirtualNetworkGateways_ListConnections" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/generatevpnclientpackage", operationId: "VirtualNetworkGateways_Generatevpnclientpackage" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/generatevpnprofile", operationId: "VirtualNetworkGateways_GenerateVpnProfile" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/getAdvertisedRoutes", operationId: "VirtualNetworkGateways_GetAdvertisedRoutes" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/getBgpPeerStatus", operationId: "VirtualNetworkGateways_GetBgpPeerStatus" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/getLearnedRoutes", operationId: "VirtualNetworkGateways_GetLearnedRoutes" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/getVpnClientConnectionHealth", operationId: "VirtualNetworkGateways_GetVpnclientConnectionHealth" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/getvpnclientipsecparameters", operationId: "VirtualNetworkGateways_GetVpnclientIpsecParameters" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/getvpnprofilepackageurl", operationId: "VirtualNetworkGateways_GetVpnProfilePackageUrl" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/reset", operationId: "VirtualNetworkGateways_Reset" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/resetvpnclientsharedkey", operationId: "VirtualNetworkGateways_ResetVpnClientSharedKey" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/setvpnclientipsecparameters", operationId: "VirtualNetworkGateways_SetVpnclientIpsecParameters" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/startPacketCapture", operationId: "VirtualNetworkGateways_StartPacketCapture" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/stopPacketCapture", operationId: "VirtualNetworkGateways_StopPacketCapture" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/supportedvpndevices", operationId: "VirtualNetworkGateways_SupportedVpnDevices" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Base shape of every Azure Resource Manager resource. */
export interface ArmResource {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  tags?: Record<string, string>;
  etag?: string;
}

/** Tags payload used by the PATCH tag operations. */
export interface TagsObject {
  tags?: Record<string, string>;
}

/** Address space of a virtual network or gateway. */
export interface AddressSpace {
  addressPrefixes?: string[];
}

/** BGP settings of a gateway. */
export interface BgpSettings {
  asn?: number;
  bgpPeeringAddress?: string;
  peerWeight?: number;
}

/** Reference to a virtual network or local network gateway. */
export interface VirtualNetworkConnectionGatewayReference {
  id: string;
}

/** IP configuration of a virtual network gateway. */
export interface VirtualNetworkGatewayIPConfiguration extends ArmResource {
  properties?: {
    privateIPAllocationMethod?: string;
    provisioningState?: string;
    publicIPAddress?: { id?: string };
    subnet?: { id?: string };
  };
}

/** SKU of a virtual network gateway. */
export interface VirtualNetworkGatewaySku {
  name?: string;
  tier?: string;
  capacity?: number;
}

/** An IPSec policy for a gateway connection. */
export interface IpsecPolicy {
  saLifeTimeSeconds: number;
  saDataSizeKilobytes: number;
  ipsecEncryption: string;
  ipsecIntegrity: string;
  ikeEncryption: string;
  ikeIntegrity: string;
  dhGroup: string;
  pfsGroup: string;
}

/** Root certificate of a VPN client. */
export interface VpnClientRootCertificate extends ArmResource {
  properties?: { publicCertData: string; provisioningState?: string };
}

/** Revoked certificate of a VPN client. */
export interface VpnClientRevokedCertificate extends ArmResource {
  properties?: { thumbprint?: string; provisioningState?: string };
}

/** VPN client configuration of a virtual network gateway. */
export interface VpnClientConfiguration {
  vpnClientAddressPool?: AddressSpace;
  vpnClientRootCertificates?: VpnClientRootCertificate[];
  vpnClientRevokedCertificates?: VpnClientRevokedCertificate[];
  vpnClientProtocols?: string[];
  vpnClientIpsecPolicies?: IpsecPolicy[];
  radiusServerAddress?: string;
  radiusServerSecret?: string;
  aadAudience?: string;
  aadIssuer?: string;
  aadTenant?: string;
}

/** Properties of a virtual network gateway. */
export interface VirtualNetworkGatewayPropertiesFormat {
  ipConfigurations?: VirtualNetworkGatewayIPConfiguration[];
  gatewayType?: string;
  vpnType?: string;
  vpnGatewayGeneration?: string;
  enableBgp?: boolean;
  activeActive?: boolean;
  gatewayDefaultSite?: { id?: string };
  sku?: VirtualNetworkGatewaySku;
  vpnClientConfiguration?: VpnClientConfiguration;
  bgpSettings?: BgpSettings;
  customRoutes?: AddressSpace;
  resourceGuid?: string;
  provisioningState?: string;
}

/** A virtual network gateway resource. */
export interface VirtualNetworkGateway extends ArmResource {
  properties: VirtualNetworkGatewayPropertiesFormat;
}

/** A page of virtual network gateways. */
export interface VirtualNetworkGatewayListResult {
  value?: VirtualNetworkGateway[];
  nextLink?: string;
}

/** Tunnel health of a gateway connection. */
export interface TunnelConnectionHealth {
  tunnel?: string;
  connectionStatus?: string;
  ingressBytesTransferred?: number;
  egressBytesTransferred?: number;
  lastConnectionEstablishedUtcTime?: string;
}

/** Properties of a virtual network gateway connection. */
export interface VirtualNetworkGatewayConnectionPropertiesFormat {
  authorizationKey?: string;
  virtualNetworkGateway1: VirtualNetworkGateway;
  virtualNetworkGateway2?: VirtualNetworkGateway;
  localNetworkGateway2?: LocalNetworkGateway;
  connectionType: string;
  connectionProtocol?: string;
  routingWeight?: number;
  sharedKey?: string;
  connectionStatus?: string;
  ingressBytesTransferred?: number;
  egressBytesTransferred?: number;
  peer?: { id?: string };
  enableBgp?: boolean;
  usePolicyBasedTrafficSelectors?: boolean;
  ipsecPolicies?: IpsecPolicy[];
  trafficSelectorPolicies?: { localAddressRanges: string[]; remoteAddressRanges: string[] }[];
  expressRouteGatewayBypass?: boolean;
  tunnelConnectionStatus?: TunnelConnectionHealth[];
  resourceGuid?: string;
  provisioningState?: string;
}

/** A virtual network gateway connection resource. */
export interface VirtualNetworkGatewayConnection extends ArmResource {
  properties: VirtualNetworkGatewayConnectionPropertiesFormat;
}

/** A page of virtual network gateway connections. */
export interface VirtualNetworkGatewayConnectionListResult {
  value?: VirtualNetworkGatewayConnection[];
  nextLink?: string;
}

/** A connection entity returned by the gateway connections listing. */
export interface VirtualNetworkGatewayConnectionListEntity extends ArmResource {
  properties?: Omit<VirtualNetworkGatewayConnectionPropertiesFormat, "virtualNetworkGateway1" | "localNetworkGateway2"> & {
    virtualNetworkGateway1?: VirtualNetworkConnectionGatewayReference;
    localNetworkGateway2?: VirtualNetworkConnectionGatewayReference;
  };
}

/** A page of gateway connection entities. */
export interface VirtualNetworkGatewayListConnectionsResult {
  value?: VirtualNetworkGatewayConnectionListEntity[];
  nextLink?: string;
}

/** Properties of a local network gateway. */
export interface LocalNetworkGatewayPropertiesFormat {
  localNetworkAddressSpace?: AddressSpace;
  gatewayIpAddress?: string;
  bgpSettings?: BgpSettings;
  resourceGuid?: string;
  provisioningState?: string;
}

/** A local network gateway resource. */
export interface LocalNetworkGateway extends ArmResource {
  properties: LocalNetworkGatewayPropertiesFormat;
}

/** A page of local network gateways. */
export interface LocalNetworkGatewayListResult {
  value?: LocalNetworkGateway[];
  nextLink?: string;
}

/** The shared key of a connection. */
export interface ConnectionSharedKey extends ArmResource {
  value: string;
}

/** The reset shared key request. */
export interface ConnectionResetSharedKey {
  keyLength: number;
}

/** IPSec parameters for a P2S VPN client. */
export interface VpnClientIPsecParameters {
  saLifeTimeSeconds: number;
  saDataSizeKilobytes: number;
  ipsecEncryption: string;
  ipsecIntegrity: string;
  ikeEncryption: string;
  ikeIntegrity: string;
  dhGroup: string;
  pfsGroup: string;
}

/** VPN client package generation parameters. */
export interface VpnClientParameters {
  processorArchitecture?: string;
  authenticationMethod?: string;
  radiusServerAuthCertificate?: string;
  clientRootCertificates?: string[];
}

/** Start packet capture parameters. */
export interface VpnPacketCaptureStartParameters {
  filterData?: string;
}

/** Stop packet capture parameters. */
export interface VpnPacketCaptureStopParameters {
  sasUrl?: string;
}

/** VPN device script generation parameters. */
export interface VpnDeviceScriptParameters {
  vendor?: string;
  deviceFamily?: string;
  firmwareVersion?: string;
}

/** A learned or advertised gateway route. */
export interface GatewayRoute {
  localAddress?: string;
  network?: string;
  nextHop?: string;
  sourcePeer?: string;
  origin?: string;
  asPath?: string;
  weight?: number;
}

/** A list of gateway routes. */
export interface GatewayRouteListResult {
  value?: GatewayRoute[];
}

/** Status of one BGP peer. */
export interface BgpPeerStatus {
  localAddress?: string;
  neighbor?: string;
  asn?: number;
  state?: string;
  connectedDuration?: string;
  routesReceived?: number;
  messagesSent?: number;
  messagesReceived?: number;
}

/** A list of BGP peer statuses. */
export interface BgpPeerStatusListResult {
  value?: BgpPeerStatus[];
}

/** Health detail of one VPN client connection. */
export interface VpnClientConnectionHealthDetail {
  vpnConnectionId?: string;
  vpnConnectionDuration?: number;
  vpnConnectionTime?: string;
  publicIpAddress?: string;
  privateIpAddress?: string;
  vpnUserName?: string;
  maxBandwidth?: number;
  egressPacketsTransferred?: number;
  egressBytesTransferred?: number;
  ingressPacketsTransferred?: number;
  ingressBytesTransferred?: number;
  maxPacketsPerSecond?: number;
}

/** A list of VPN client connection health details. */
export interface VpnClientConnectionHealthDetailListResult {
  value?: VpnClientConnectionHealthDetail[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** ARM API version, defaults to `2019-07-01`. */
  apiVersion?: string;
  /** Default subscription id used by subscription-scoped operations. */
  subscriptionId?: string;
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

/** Subscription-scoped selector. */
export interface SubscriptionParams {
  subscriptionId?: string;
}

/** Resource-group-scoped selector. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Selector for a virtual network gateway connection. */
export interface ConnectionParams extends ResourceGroupParams {
  virtualNetworkGatewayConnectionName: string;
}

/** Selector for a virtual network gateway. */
export interface VirtualNetworkGatewayParams extends ResourceGroupParams {
  virtualNetworkGatewayName: string;
}

/** Selector for a local network gateway. */
export interface LocalNetworkGatewayParams extends ResourceGroupParams {
  localNetworkGatewayName: string;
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
const DEFAULT_API_VERSION = "2019-07-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string | number | boolean): string {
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

function parseBody(text: string, ok: boolean, responseType: "json" | "text"): unknown {
  if (text.length === 0) {
    return undefined;
  }
  if (responseType === "text") {
    return text;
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
 * Typed client for the Azure Virtual Network Gateway API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: process.env.AZURE_SUBSCRIPTION_ID });
 * const gateways = await client.listVirtualNetworkGateways({ resourceGroupName: "rg1" });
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
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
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

  private subscriptionOf(subscriptionId: string | undefined): string {
    const resolved = subscriptionId ?? this.subscriptionId;
    if (!resolved) {
      throw new Error("Missing required path parameter: subscriptionId");
    }
    return encodeSegment(resolved);
  }

  private scope(params: ResourceGroupParams): string {
    const sub = this.subscriptionOf(params.subscriptionId);
    const rg = encodeSegment(params.resourceGroupName);
    return `/subscriptions/${sub}/resourceGroups/${rg}/providers/Microsoft.Network`;
  }

  private connectionPath(params: ConnectionParams): string {
    return `${this.scope(params)}/connections/${encodeSegment(params.virtualNetworkGatewayConnectionName)}`;
  }

  private localGatewayPath(params: LocalNetworkGatewayParams): string {
    return `${this.scope(params)}/localNetworkGateways/${encodeSegment(params.localNetworkGatewayName)}`;
  }

  private gatewayPath(params: VirtualNetworkGatewayParams): string {
    return `${this.scope(params)}/virtualNetworkGateways/${encodeSegment(params.virtualNetworkGatewayName)}`;
  }

  /** `GET /connections` — list every connection in a resource group. */
  async listConnections(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayConnectionListResult> {
    return this.request("GET", `${this.scope(params)}/connections`, {}, undefined, options);
  }

  /** `DELETE /connections/{name}` — delete a connection. */
  async deleteConnection(params: ConnectionParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", this.connectionPath(params), {}, undefined, options);
  }

  /** `GET /connections/{name}` — get a connection. */
  async getConnection(
    params: ConnectionParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayConnection> {
    return this.request("GET", this.connectionPath(params), {}, undefined, options);
  }

  /** `PATCH /connections/{name}` — update connection tags. */
  async updateConnectionTags(
    params: ConnectionParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayConnection> {
    return this.request("PATCH", this.connectionPath(params), {}, body, options);
  }

  /** `PUT /connections/{name}` — create or update a connection. */
  async createOrUpdateConnection(
    params: ConnectionParams,
    body: VirtualNetworkGatewayConnection,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayConnection> {
    return this.request("PUT", this.connectionPath(params), {}, body, options);
  }

  /** `GET /connections/{name}/sharedkey` — read the connection shared key. */
  async getConnectionSharedKey(params: ConnectionParams, options: RequestOptions = {}): Promise<ConnectionSharedKey> {
    return this.request("GET", `${this.connectionPath(params)}/sharedkey`, {}, undefined, options);
  }

  /** `PUT /connections/{name}/sharedkey` — set the connection shared key. */
  async setConnectionSharedKey(
    params: ConnectionParams,
    body: ConnectionSharedKey,
    options: RequestOptions = {}
  ): Promise<ConnectionSharedKey> {
    return this.request("PUT", `${this.connectionPath(params)}/sharedkey`, {}, body, options);
  }

  /** `POST /connections/{name}/sharedkey/reset` — reset the connection shared key. */
  async resetConnectionSharedKey(
    params: ConnectionParams,
    body: ConnectionResetSharedKey,
    options: RequestOptions = {}
  ): Promise<ConnectionResetSharedKey> {
    return this.request("POST", `${this.connectionPath(params)}/sharedkey/reset`, {}, body, options);
  }

  /** `POST /connections/{name}/startPacketCapture` — start packet capture on a connection. */
  async startConnectionPacketCapture(
    params: ConnectionParams,
    body?: VpnPacketCaptureStartParameters,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request("POST", `${this.connectionPath(params)}/startPacketCapture`, {}, body, options, "text");
  }

  /** `POST /connections/{name}/stopPacketCapture` — stop packet capture on a connection. */
  async stopConnectionPacketCapture(
    params: ConnectionParams,
    body: VpnPacketCaptureStopParameters,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request("POST", `${this.connectionPath(params)}/stopPacketCapture`, {}, body, options, "text");
  }

  /** `POST /connections/{name}/vpndeviceconfigurationscript` — generate a VPN device configuration script. */
  async vpnDeviceConfigurationScript(
    params: ConnectionParams,
    body: VpnDeviceScriptParameters,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request("POST", `${this.connectionPath(params)}/vpndeviceconfigurationscript`, {}, body, options, "text");
  }

  /** `GET /localNetworkGateways` — list local network gateways in a resource group. */
  async listLocalNetworkGateways(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<LocalNetworkGatewayListResult> {
    return this.request("GET", `${this.scope(params)}/localNetworkGateways`, {}, undefined, options);
  }

  /** `DELETE /localNetworkGateways/{name}` — delete a local network gateway. */
  async deleteLocalNetworkGateway(params: LocalNetworkGatewayParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", this.localGatewayPath(params), {}, undefined, options);
  }

  /** `GET /localNetworkGateways/{name}` — get a local network gateway. */
  async getLocalNetworkGateway(
    params: LocalNetworkGatewayParams,
    options: RequestOptions = {}
  ): Promise<LocalNetworkGateway> {
    return this.request("GET", this.localGatewayPath(params), {}, undefined, options);
  }

  /** `PATCH /localNetworkGateways/{name}` — update local network gateway tags. */
  async updateLocalNetworkGatewayTags(
    params: LocalNetworkGatewayParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<LocalNetworkGateway> {
    return this.request("PATCH", this.localGatewayPath(params), {}, body, options);
  }

  /** `PUT /localNetworkGateways/{name}` — create or update a local network gateway. */
  async createOrUpdateLocalNetworkGateway(
    params: LocalNetworkGatewayParams,
    body: LocalNetworkGateway,
    options: RequestOptions = {}
  ): Promise<LocalNetworkGateway> {
    return this.request("PUT", this.localGatewayPath(params), {}, body, options);
  }

  /** `GET /virtualNetworkGateways` — list virtual network gateways in a resource group. */
  async listVirtualNetworkGateways(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayListResult> {
    return this.request("GET", `${this.scope(params)}/virtualNetworkGateways`, {}, undefined, options);
  }

  /** `DELETE /virtualNetworkGateways/{name}` — delete a virtual network gateway. */
  async deleteVirtualNetworkGateway(params: VirtualNetworkGatewayParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", this.gatewayPath(params), {}, undefined, options);
  }

  /** `GET /virtualNetworkGateways/{name}` — get a virtual network gateway. */
  async getVirtualNetworkGateway(
    params: VirtualNetworkGatewayParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGateway> {
    return this.request("GET", this.gatewayPath(params), {}, undefined, options);
  }

  /** `PATCH /virtualNetworkGateways/{name}` — update virtual network gateway tags. */
  async updateVirtualNetworkGatewayTags(
    params: VirtualNetworkGatewayParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGateway> {
    return this.request("PATCH", this.gatewayPath(params), {}, body, options);
  }

  /** `PUT /virtualNetworkGateways/{name}` — create or update a virtual network gateway. */
  async createOrUpdateVirtualNetworkGateway(
    params: VirtualNetworkGatewayParams,
    body: VirtualNetworkGateway,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGateway> {
    return this.request("PUT", this.gatewayPath(params), {}, body, options);
  }

  /** `GET /virtualNetworkGateways/{name}/connections` — list connections of a gateway. */
  async listVirtualNetworkGatewayConnections(
    params: VirtualNetworkGatewayParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayListConnectionsResult> {
    return this.request("GET", `${this.gatewayPath(params)}/connections`, {}, undefined, options);
  }

  /** `POST /virtualNetworkGateways/{name}/generatevpnclientpackage` — generate a VPN client package. */
  async generateVpnClientPackage(
    params: VirtualNetworkGatewayParams,
    body: VpnClientParameters,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request("POST", `${this.gatewayPath(params)}/generatevpnclientpackage`, {}, body, options, "text");
  }

  /** `POST /virtualNetworkGateways/{name}/generatevpnprofile` — generate a VPN profile. */
  async generateVpnProfile(
    params: VirtualNetworkGatewayParams,
    body: VpnClientParameters,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request("POST", `${this.gatewayPath(params)}/generatevpnprofile`, {}, body, options, "text");
  }

  /** `POST /virtualNetworkGateways/{name}/getAdvertisedRoutes` — routes advertised to a peer. */
  async getAdvertisedRoutes(
    params: VirtualNetworkGatewayParams,
    peer: string,
    options: RequestOptions = {}
  ): Promise<GatewayRouteListResult> {
    return this.request("POST", `${this.gatewayPath(params)}/getAdvertisedRoutes`, { peer }, undefined, options);
  }

  /** `POST /virtualNetworkGateways/{name}/getBgpPeerStatus` — status of all BGP peers. */
  async getBgpPeerStatus(
    params: VirtualNetworkGatewayParams,
    peer?: string,
    options: RequestOptions = {}
  ): Promise<BgpPeerStatusListResult> {
    return this.request("POST", `${this.gatewayPath(params)}/getBgpPeerStatus`, { peer }, undefined, options);
  }

  /** `POST /virtualNetworkGateways/{name}/getLearnedRoutes` — routes learned by the gateway. */
  async getLearnedRoutes(
    params: VirtualNetworkGatewayParams,
    options: RequestOptions = {}
  ): Promise<GatewayRouteListResult> {
    return this.request("POST", `${this.gatewayPath(params)}/getLearnedRoutes`, {}, undefined, options);
  }

  /** `POST /virtualNetworkGateways/{name}/getVpnClientConnectionHealth` — P2S connection health. */
  async getVpnClientConnectionHealth(
    params: VirtualNetworkGatewayParams,
    options: RequestOptions = {}
  ): Promise<VpnClientConnectionHealthDetailListResult> {
    return this.request("POST", `${this.gatewayPath(params)}/getVpnClientConnectionHealth`, {}, undefined, options);
  }

  /** `POST /virtualNetworkGateways/{name}/getvpnclientipsecparameters` — read the P2S IPSec parameters. */
  async getVpnClientIpsecParameters(
    params: VirtualNetworkGatewayParams,
    options: RequestOptions = {}
  ): Promise<VpnClientIPsecParameters> {
    return this.request("POST", `${this.gatewayPath(params)}/getvpnclientipsecparameters`, {}, undefined, options);
  }

  /** `POST /virtualNetworkGateways/{name}/getvpnprofilepackageurl` — pre-generated VPN profile package URL. */
  async getVpnProfilePackageUrl(
    params: VirtualNetworkGatewayParams,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request("POST", `${this.gatewayPath(params)}/getvpnprofilepackageurl`, {}, undefined, options, "text");
  }

  /** `POST /virtualNetworkGateways/{name}/reset` — reset the primary gateway instance. */
  async resetVirtualNetworkGateway(
    params: VirtualNetworkGatewayParams,
    gatewayVip?: string,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGateway> {
    return this.request("POST", `${this.gatewayPath(params)}/reset`, { gatewayVip }, undefined, options);
  }

  /** `POST /virtualNetworkGateways/{name}/resetvpnclientsharedkey` — reset the VPN client shared key. */
  async resetVpnClientSharedKey(params: VirtualNetworkGatewayParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("POST", `${this.gatewayPath(params)}/resetvpnclientsharedkey`, {}, undefined, options);
  }

  /** `POST /virtualNetworkGateways/{name}/setvpnclientipsecparameters` — set the P2S IPSec parameters. */
  async setVpnClientIpsecParameters(
    params: VirtualNetworkGatewayParams,
    body: VpnClientIPsecParameters,
    options: RequestOptions = {}
  ): Promise<VpnClientIPsecParameters> {
    return this.request("POST", `${this.gatewayPath(params)}/setvpnclientipsecparameters`, {}, body, options);
  }

  /** `POST /virtualNetworkGateways/{name}/startPacketCapture` — start packet capture on a gateway. */
  async startVirtualNetworkGatewayPacketCapture(
    params: VirtualNetworkGatewayParams,
    body?: VpnPacketCaptureStartParameters,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request("POST", `${this.gatewayPath(params)}/startPacketCapture`, {}, body, options, "text");
  }

  /** `POST /virtualNetworkGateways/{name}/stopPacketCapture` — stop packet capture on a gateway. */
  async stopVirtualNetworkGatewayPacketCapture(
    params: VirtualNetworkGatewayParams,
    body: VpnPacketCaptureStopParameters,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request("POST", `${this.gatewayPath(params)}/stopPacketCapture`, {}, body, options, "text");
  }

  /** `POST /virtualNetworkGateways/{name}/supportedvpndevices` — supported VPN devices XML. */
  async supportedVpnDevices(params: VirtualNetworkGatewayParams, options: RequestOptions = {}): Promise<string> {
    return this.request("POST", `${this.gatewayPath(params)}/supportedvpndevices`, {}, undefined, options, "text");
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions,
    responseType: "json" | "text" = "json"
  ): Promise<T> {
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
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
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, responseType);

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
