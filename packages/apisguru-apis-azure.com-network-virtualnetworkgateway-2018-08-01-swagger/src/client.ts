/**
 * Zero-dependency TypeScript SDK for the Azure Virtual Network Gateway API
 * (`apisguru-apis-azure.com-network-virtualnetworkgateway-2018-08-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const CONNECTIONS = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections";
const CONNECTION = `${CONNECTIONS}/{virtualNetworkGatewayConnectionName}`;
const LOCAL_GATEWAYS = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways";
const LOCAL_GATEWAY = `${LOCAL_GATEWAYS}/{localNetworkGatewayName}`;
const GATEWAYS = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways";
const GATEWAY = `${GATEWAYS}/{virtualNetworkGatewayName}`;

/** 100% of the operations defined in the virtualNetworkGateway OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: CONNECTIONS, operationId: "VirtualNetworkGatewayConnections_List" },
  { method: "DELETE", path: CONNECTION, operationId: "VirtualNetworkGatewayConnections_Delete" },
  { method: "GET", path: CONNECTION, operationId: "VirtualNetworkGatewayConnections_Get" },
  { method: "PATCH", path: CONNECTION, operationId: "VirtualNetworkGatewayConnections_UpdateTags" },
  { method: "PUT", path: CONNECTION, operationId: "VirtualNetworkGatewayConnections_CreateOrUpdate" },
  { method: "GET", path: `${CONNECTION}/sharedkey`, operationId: "VirtualNetworkGatewayConnections_GetSharedKey" },
  { method: "PUT", path: `${CONNECTION}/sharedkey`, operationId: "VirtualNetworkGatewayConnections_SetSharedKey" },
  { method: "POST", path: `${CONNECTION}/sharedkey/reset`, operationId: "VirtualNetworkGatewayConnections_ResetSharedKey" },
  { method: "POST", path: `${CONNECTION}/vpndeviceconfigurationscript`, operationId: "VirtualNetworkGateways_VpnDeviceConfigurationScript" },
  { method: "GET", path: LOCAL_GATEWAYS, operationId: "LocalNetworkGateways_List" },
  { method: "DELETE", path: LOCAL_GATEWAY, operationId: "LocalNetworkGateways_Delete" },
  { method: "GET", path: LOCAL_GATEWAY, operationId: "LocalNetworkGateways_Get" },
  { method: "PATCH", path: LOCAL_GATEWAY, operationId: "LocalNetworkGateways_UpdateTags" },
  { method: "PUT", path: LOCAL_GATEWAY, operationId: "LocalNetworkGateways_CreateOrUpdate" },
  { method: "GET", path: GATEWAYS, operationId: "VirtualNetworkGateways_List" },
  { method: "DELETE", path: GATEWAY, operationId: "VirtualNetworkGateways_Delete" },
  { method: "GET", path: GATEWAY, operationId: "VirtualNetworkGateways_Get" },
  { method: "PATCH", path: GATEWAY, operationId: "VirtualNetworkGateways_UpdateTags" },
  { method: "PUT", path: GATEWAY, operationId: "VirtualNetworkGateways_CreateOrUpdate" },
  { method: "GET", path: `${GATEWAY}/connections`, operationId: "VirtualNetworkGateways_ListConnections" },
  { method: "POST", path: `${GATEWAY}/generatevpnclientpackage`, operationId: "VirtualNetworkGateways_Generatevpnclientpackage" },
  { method: "POST", path: `${GATEWAY}/generatevpnprofile`, operationId: "VirtualNetworkGateways_GenerateVpnProfile" },
  { method: "POST", path: `${GATEWAY}/getAdvertisedRoutes`, operationId: "VirtualNetworkGateways_GetAdvertisedRoutes" },
  { method: "POST", path: `${GATEWAY}/getBgpPeerStatus`, operationId: "VirtualNetworkGateways_GetBgpPeerStatus" },
  { method: "POST", path: `${GATEWAY}/getLearnedRoutes`, operationId: "VirtualNetworkGateways_GetLearnedRoutes" },
  { method: "POST", path: `${GATEWAY}/getvpnclientipsecparameters`, operationId: "VirtualNetworkGateways_GetVpnclientIpsecParameters" },
  { method: "POST", path: `${GATEWAY}/getvpnprofilepackageurl`, operationId: "VirtualNetworkGateways_GetVpnProfilePackageUrl" },
  { method: "POST", path: `${GATEWAY}/reset`, operationId: "VirtualNetworkGateways_Reset" },
  { method: "POST", path: `${GATEWAY}/resetvpnclientsharedkey`, operationId: "VirtualNetworkGateways_ResetVpnClientSharedKey" },
  { method: "POST", path: `${GATEWAY}/setvpnclientipsecparameters`, operationId: "VirtualNetworkGateways_SetVpnclientIpsecParameters" },
  { method: "POST", path: `${GATEWAY}/supportedvpndevices`, operationId: "VirtualNetworkGateways_SupportedVpnDevices" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Common Azure resource envelope. */
export interface AzureResource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
  readonly [key: string]: unknown;
}

/** Tags object for PATCH operations. */
export interface TagsObject {
  readonly tags?: Readonly<Record<string, string>>;
}

/** BGP settings of a gateway. */
export interface BgpSettings {
  readonly asn?: number;
  readonly bgpPeeringAddress?: string;
  readonly peerWeight?: number;
}

/** Address space of a virtual network or gateway. */
export interface AddressSpace {
  readonly addressPrefixes?: readonly string[];
}

/** An IPSec policy for a gateway connection. */
export interface IpsecPolicy {
  readonly dhGroup?: string;
  readonly ikeEncryption?: string;
  readonly ikeIntegrity?: string;
  readonly ipsecEncryption?: string;
  readonly ipsecIntegrity?: string;
  readonly pfsGroup?: string;
  readonly saDataSizeKilobytes?: number;
  readonly saLifeTimeSeconds?: number;
}

/** Virtual network gateway connection properties. */
export interface VirtualNetworkGatewayConnectionProperties {
  readonly authorizationKey?: string;
  readonly connectionProtocol?: string;
  readonly connectionStatus?: string;
  readonly connectionType?: string;
  readonly egressBytesTransferred?: number;
  readonly enableBgp?: boolean;
  readonly expressRouteGatewayBypass?: boolean;
  readonly ingressBytesTransferred?: number;
  readonly ipsecPolicies?: readonly IpsecPolicy[];
  readonly localNetworkGateway2?: LocalNetworkGateway;
  readonly peer?: { readonly id?: string };
  readonly provisioningState?: string;
  readonly resourceGuid?: string;
  readonly routingWeight?: number;
  readonly sharedKey?: string;
  readonly tunnelConnectionStatus?: readonly TunnelConnectionHealth[];
  readonly usePolicyBasedTrafficSelectors?: boolean;
  readonly virtualNetworkGateway1?: VirtualNetworkGateway;
  readonly virtualNetworkGateway2?: VirtualNetworkGateway;
  readonly [key: string]: unknown;
}

/** Tunnel health of a connection. */
export interface TunnelConnectionHealth {
  readonly connectionStatus?: string;
  readonly egressBytesTransferred?: number;
  readonly ingressBytesTransferred?: number;
  readonly lastConnectionEstablishedUtcTime?: string;
  readonly tunnel?: string;
}

/** A virtual network gateway connection resource. */
export interface VirtualNetworkGatewayConnection extends AzureResource {
  readonly etag?: string;
  readonly properties?: VirtualNetworkGatewayConnectionProperties;
}

/** List of virtual network gateway connections. */
export interface VirtualNetworkGatewayConnectionListResult {
  readonly nextLink?: string;
  readonly value?: readonly VirtualNetworkGatewayConnection[];
}

/** A connection entity as returned by the gateway connections listing. */
export interface VirtualNetworkGatewayConnectionListEntity extends AzureResource {
  readonly etag?: string;
  readonly properties?: VirtualNetworkGatewayConnectionProperties;
}

/** List of connection entities attached to one gateway. */
export interface VirtualNetworkGatewayListConnectionsResult {
  readonly nextLink?: string;
  readonly value?: readonly VirtualNetworkGatewayConnectionListEntity[];
}

/** Local network gateway properties. */
export interface LocalNetworkGatewayProperties {
  readonly bgpSettings?: BgpSettings;
  readonly gatewayIpAddress?: string;
  readonly localNetworkAddressSpace?: AddressSpace;
  readonly provisioningState?: string;
  readonly resourceGuid?: string;
  readonly [key: string]: unknown;
}

/** A local network gateway resource. */
export interface LocalNetworkGateway extends AzureResource {
  readonly etag?: string;
  readonly properties?: LocalNetworkGatewayProperties;
}

/** List of local network gateways. */
export interface LocalNetworkGatewayListResult {
  readonly nextLink?: string;
  readonly value?: readonly LocalNetworkGateway[];
}

/** Virtual network gateway SKU. */
export interface VirtualNetworkGatewaySku {
  readonly capacity?: number;
  readonly name?: string;
  readonly tier?: string;
}

/** An IP configuration of a virtual network gateway. */
export interface VirtualNetworkGatewayIPConfiguration extends AzureResource {
  readonly etag?: string;
  readonly properties?: {
    readonly privateIPAllocationMethod?: string;
    readonly provisioningState?: string;
    readonly publicIPAddress?: { readonly id?: string };
    readonly subnet?: { readonly id?: string };
    readonly [key: string]: unknown;
  };
}

/** VPN client root certificate. */
export interface VpnClientRootCertificate extends AzureResource {
  readonly etag?: string;
  readonly properties?: {
    readonly provisioningState?: string;
    readonly publicCertData?: string;
  };
}

/** VPN client revoked certificate. */
export interface VpnClientRevokedCertificate extends AzureResource {
  readonly etag?: string;
  readonly properties?: {
    readonly provisioningState?: string;
    readonly thumbprint?: string;
  };
}

/** VPN client configuration of a virtual network gateway. */
export interface VpnClientConfiguration {
  readonly radiusServerAddress?: string;
  readonly radiusServerSecret?: string;
  readonly vpnClientAddressPool?: AddressSpace;
  readonly vpnClientIpsecPolicies?: readonly IpsecPolicy[];
  readonly vpnClientProtocols?: readonly string[];
  readonly vpnClientRevokedCertificates?: readonly VpnClientRevokedCertificate[];
  readonly vpnClientRootCertificates?: readonly VpnClientRootCertificate[];
}

/** Virtual network gateway properties. */
export interface VirtualNetworkGatewayProperties {
  readonly activeActive?: boolean;
  readonly bgpSettings?: BgpSettings;
  readonly enableBgp?: boolean;
  readonly gatewayDefaultSite?: { readonly id?: string };
  readonly gatewayType?: string;
  readonly ipConfigurations?: readonly VirtualNetworkGatewayIPConfiguration[];
  readonly provisioningState?: string;
  readonly resourceGuid?: string;
  readonly sku?: VirtualNetworkGatewaySku;
  readonly vpnClientConfiguration?: VpnClientConfiguration;
  readonly vpnType?: string;
  readonly [key: string]: unknown;
}

/** A virtual network gateway resource. */
export interface VirtualNetworkGateway extends AzureResource {
  readonly etag?: string;
  readonly properties?: VirtualNetworkGatewayProperties;
}

/** List of virtual network gateways. */
export interface VirtualNetworkGatewayListResult {
  readonly nextLink?: string;
  readonly value?: readonly VirtualNetworkGateway[];
}

/** Shared key of a connection. */
export interface ConnectionSharedKey extends AzureResource {
  readonly value: string;
}

/** Reset payload for a connection shared key. */
export interface ConnectionResetSharedKey {
  readonly keyLength: number;
}

/** One gateway route. */
export interface GatewayRoute {
  readonly asPath?: string;
  readonly localAddress?: string;
  readonly network?: string;
  readonly nextHop?: string;
  readonly origin?: string;
  readonly sourcePeer?: string;
  readonly weight?: number;
}

/** List of gateway routes. */
export interface GatewayRouteListResult {
  readonly value?: readonly GatewayRoute[];
}

/** Status of one BGP peer. */
export interface BgpPeerStatus {
  readonly asn?: number;
  readonly connectedDuration?: string;
  readonly localAddress?: string;
  readonly messagesReceived?: number;
  readonly messagesSent?: number;
  readonly neighbor?: string;
  readonly routesReceived?: number;
  readonly state?: string;
}

/** List of BGP peer statuses. */
export interface BgpPeerStatusListResult {
  readonly value?: readonly BgpPeerStatus[];
}

/** Parameters for VPN client package generation. */
export interface VpnClientParameters {
  readonly authenticationMethod?: string;
  readonly clientRootCertificates?: readonly string[];
  readonly processorArchitecture?: string;
  readonly radiusServerAuthCertificate?: string;
}

/** IPSec parameters for a P2S client. */
export interface VpnClientIPsecParameters {
  readonly dhGroup?: string;
  readonly ikeEncryption?: string;
  readonly ikeIntegrity?: string;
  readonly ipsecEncryption?: string;
  readonly ipsecIntegrity?: string;
  readonly pfsGroup?: string;
  readonly saDataSizeKilobytes?: number;
  readonly saLifeTimeSeconds?: number;
}

/** Parameters for the VPN device configuration script call. */
export interface VpnDeviceScriptParameters {
  readonly deviceFamily?: string;
  readonly firmwareVersion?: string;
  readonly vendor?: string;
}

/** Constructor options for {@link VirtualNetworkGatewayClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-08-01`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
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
  readonly signal?: AbortSignal;
}

/** Envelope returned by every SDK operation. */
export interface ApiResult<T> {
  readonly status: number;
  readonly data: T | undefined;
  readonly location?: string;
  readonly retryAfter?: string;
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
const DEFAULT_API_VERSION = "2018-08-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    if (value === "." || value === "..") {
      throw new Error("Path traversal segment rejected");
    }
    return encodeURIComponent(value);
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
 * Typed client for the Azure Virtual Network Gateway management API.
 *
 * @example
 * const client = new VirtualNetworkGatewayClient({ token: process.env.AZURE_TOKEN });
 * const gateways = await client.listVirtualNetworkGateways(subscriptionId, "rg1");
 */
export class VirtualNetworkGatewayClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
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

  /** `GET` list of connections in a resource group. */
  async listConnections(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ApiResult<VirtualNetworkGatewayConnectionListResult>> {
    return this.call("GET", CONNECTIONS, { subscriptionId, resourceGroupName }, { signal: options.signal });
  }

  /** `DELETE` a virtual network gateway connection. */
  async deleteConnection(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayConnectionName: string,
    options: RequestOptions = {}
  ): Promise<ApiResult<void>> {
    return this.call(
      "DELETE",
      CONNECTION,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayConnectionName },
      { signal: options.signal }
    );
  }

  /** `GET` a virtual network gateway connection. */
  async getConnection(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayConnectionName: string,
    options: RequestOptions = {}
  ): Promise<ApiResult<VirtualNetworkGatewayConnection>> {
    return this.call(
      "GET",
      CONNECTION,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayConnectionName },
      { signal: options.signal }
    );
  }

  /** `PATCH` the tags of a virtual network gateway connection. */
  async updateConnectionTags(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayConnectionName: string,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<ApiResult<VirtualNetworkGatewayConnection>> {
    return this.call(
      "PATCH",
      CONNECTION,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayConnectionName },
      { body, signal: options.signal }
    );
  }

  /** `PUT` (create or update) a virtual network gateway connection. */
  async createOrUpdateConnection(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayConnectionName: string,
    body: VirtualNetworkGatewayConnection,
    options: RequestOptions = {}
  ): Promise<ApiResult<VirtualNetworkGatewayConnection>> {
    return this.call(
      "PUT",
      CONNECTION,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayConnectionName },
      { body, signal: options.signal }
    );
  }

  /** `GET` the shared key of a connection. */
  async getConnectionSharedKey(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayConnectionName: string,
    options: RequestOptions = {}
  ): Promise<ApiResult<ConnectionSharedKey>> {
    return this.call(
      "GET",
      `${CONNECTION}/sharedkey`,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayConnectionName },
      { signal: options.signal }
    );
  }

  /** `PUT` the shared key of a connection. */
  async setConnectionSharedKey(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayConnectionName: string,
    body: ConnectionSharedKey,
    options: RequestOptions = {}
  ): Promise<ApiResult<ConnectionSharedKey>> {
    return this.call(
      "PUT",
      `${CONNECTION}/sharedkey`,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayConnectionName },
      { body, signal: options.signal }
    );
  }

  /** `POST` reset the shared key of a connection. */
  async resetConnectionSharedKey(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayConnectionName: string,
    body: ConnectionResetSharedKey,
    options: RequestOptions = {}
  ): Promise<ApiResult<ConnectionResetSharedKey>> {
    return this.call(
      "POST",
      `${CONNECTION}/sharedkey/reset`,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayConnectionName },
      { body, signal: options.signal }
    );
  }

  /** `POST` the VPN device configuration script for a connection. */
  async vpnDeviceConfigurationScript(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayConnectionName: string,
    body: VpnDeviceScriptParameters,
    options: RequestOptions = {}
  ): Promise<ApiResult<string>> {
    return this.call(
      "POST",
      `${CONNECTION}/vpndeviceconfigurationscript`,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayConnectionName },
      { body, signal: options.signal }
    );
  }

  /** `GET` all local network gateways in a resource group. */
  async listLocalNetworkGateways(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ApiResult<LocalNetworkGatewayListResult>> {
    return this.call("GET", LOCAL_GATEWAYS, { subscriptionId, resourceGroupName }, { signal: options.signal });
  }

  /** `DELETE` a local network gateway. */
  async deleteLocalNetworkGateway(
    subscriptionId: string,
    resourceGroupName: string,
    localNetworkGatewayName: string,
    options: RequestOptions = {}
  ): Promise<ApiResult<void>> {
    return this.call(
      "DELETE",
      LOCAL_GATEWAY,
      { subscriptionId, resourceGroupName, localNetworkGatewayName },
      { signal: options.signal }
    );
  }

  /** `GET` a local network gateway. */
  async getLocalNetworkGateway(
    subscriptionId: string,
    resourceGroupName: string,
    localNetworkGatewayName: string,
    options: RequestOptions = {}
  ): Promise<ApiResult<LocalNetworkGateway>> {
    return this.call(
      "GET",
      LOCAL_GATEWAY,
      { subscriptionId, resourceGroupName, localNetworkGatewayName },
      { signal: options.signal }
    );
  }

  /** `PATCH` the tags of a local network gateway. */
  async updateLocalNetworkGatewayTags(
    subscriptionId: string,
    resourceGroupName: string,
    localNetworkGatewayName: string,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<ApiResult<LocalNetworkGateway>> {
    return this.call(
      "PATCH",
      LOCAL_GATEWAY,
      { subscriptionId, resourceGroupName, localNetworkGatewayName },
      { body, signal: options.signal }
    );
  }

  /** `PUT` (create or update) a local network gateway. */
  async createOrUpdateLocalNetworkGateway(
    subscriptionId: string,
    resourceGroupName: string,
    localNetworkGatewayName: string,
    body: LocalNetworkGateway,
    options: RequestOptions = {}
  ): Promise<ApiResult<LocalNetworkGateway>> {
    return this.call(
      "PUT",
      LOCAL_GATEWAY,
      { subscriptionId, resourceGroupName, localNetworkGatewayName },
      { body, signal: options.signal }
    );
  }

  /** `GET` all virtual network gateways in a resource group. */
  async listVirtualNetworkGateways(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ApiResult<VirtualNetworkGatewayListResult>> {
    return this.call("GET", GATEWAYS, { subscriptionId, resourceGroupName }, { signal: options.signal });
  }

  /** `DELETE` a virtual network gateway. */
  async deleteVirtualNetworkGateway(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayName: string,
    options: RequestOptions = {}
  ): Promise<ApiResult<void>> {
    return this.call(
      "DELETE",
      GATEWAY,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayName },
      { signal: options.signal }
    );
  }

  /** `GET` a virtual network gateway. */
  async getVirtualNetworkGateway(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayName: string,
    options: RequestOptions = {}
  ): Promise<ApiResult<VirtualNetworkGateway>> {
    return this.call(
      "GET",
      GATEWAY,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayName },
      { signal: options.signal }
    );
  }

  /** `PATCH` the tags of a virtual network gateway. */
  async updateVirtualNetworkGatewayTags(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayName: string,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<ApiResult<VirtualNetworkGateway>> {
    return this.call(
      "PATCH",
      GATEWAY,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayName },
      { body, signal: options.signal }
    );
  }

  /** `PUT` (create or update) a virtual network gateway. */
  async createOrUpdateVirtualNetworkGateway(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayName: string,
    body: VirtualNetworkGateway,
    options: RequestOptions = {}
  ): Promise<ApiResult<VirtualNetworkGateway>> {
    return this.call(
      "PUT",
      GATEWAY,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayName },
      { body, signal: options.signal }
    );
  }

  /** `GET` all connections of a virtual network gateway. */
  async listGatewayConnections(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayName: string,
    options: RequestOptions = {}
  ): Promise<ApiResult<VirtualNetworkGatewayListConnectionsResult>> {
    return this.call(
      "GET",
      `${GATEWAY}/connections`,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayName },
      { signal: options.signal }
    );
  }

  /** `POST` generate a VPN client package. */
  async generateVpnClientPackage(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayName: string,
    body: VpnClientParameters,
    options: RequestOptions = {}
  ): Promise<ApiResult<string>> {
    return this.call(
      "POST",
      `${GATEWAY}/generatevpnclientpackage`,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayName },
      { body, signal: options.signal }
    );
  }

  /** `POST` generate a VPN profile. */
  async generateVpnProfile(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayName: string,
    body: VpnClientParameters,
    options: RequestOptions = {}
  ): Promise<ApiResult<string>> {
    return this.call(
      "POST",
      `${GATEWAY}/generatevpnprofile`,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayName },
      { body, signal: options.signal }
    );
  }

  /** `POST` the routes the gateway advertises to a peer. */
  async getAdvertisedRoutes(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayName: string,
    peer: string,
    options: RequestOptions = {}
  ): Promise<ApiResult<GatewayRouteListResult>> {
    return this.call(
      "POST",
      `${GATEWAY}/getAdvertisedRoutes`,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayName },
      { query: { peer }, signal: options.signal }
    );
  }

  /** `POST` the status of all BGP peers. */
  async getBgpPeerStatus(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayName: string,
    peer?: string,
    options: RequestOptions = {}
  ): Promise<ApiResult<BgpPeerStatusListResult>> {
    return this.call(
      "POST",
      `${GATEWAY}/getBgpPeerStatus`,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayName },
      { query: { peer }, signal: options.signal }
    );
  }

  /** `POST` the routes the gateway has learned. */
  async getLearnedRoutes(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayName: string,
    options: RequestOptions = {}
  ): Promise<ApiResult<GatewayRouteListResult>> {
    return this.call(
      "POST",
      `${GATEWAY}/getLearnedRoutes`,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayName },
      { signal: options.signal }
    );
  }

  /** `POST` the VPN client IPSec parameters currently set on a gateway. */
  async getVpnClientIpsecParameters(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayName: string,
    options: RequestOptions = {}
  ): Promise<ApiResult<VpnClientIPsecParameters>> {
    return this.call(
      "POST",
      `${GATEWAY}/getvpnclientipsecparameters`,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayName },
      { signal: options.signal }
    );
  }

  /** `POST` the URL of a pre-generated VPN profile package. */
  async getVpnProfilePackageUrl(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayName: string,
    options: RequestOptions = {}
  ): Promise<ApiResult<string>> {
    return this.call(
      "POST",
      `${GATEWAY}/getvpnprofilepackageurl`,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayName },
      { signal: options.signal }
    );
  }

  /** `POST` reset the primary instance of a virtual network gateway. */
  async resetVirtualNetworkGateway(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayName: string,
    gatewayVip?: string,
    options: RequestOptions = {}
  ): Promise<ApiResult<VirtualNetworkGateway>> {
    return this.call(
      "POST",
      `${GATEWAY}/reset`,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayName },
      { query: { gatewayVip }, signal: options.signal }
    );
  }

  /** `POST` reset the VPN client shared key of a gateway. */
  async resetVpnClientSharedKey(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayName: string,
    options: RequestOptions = {}
  ): Promise<ApiResult<void>> {
    return this.call(
      "POST",
      `${GATEWAY}/resetvpnclientsharedkey`,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayName },
      { signal: options.signal }
    );
  }

  /** `POST` set the VPN client IPSec parameters of a gateway. */
  async setVpnClientIpsecParameters(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayName: string,
    body: VpnClientIPsecParameters,
    options: RequestOptions = {}
  ): Promise<ApiResult<VpnClientIPsecParameters>> {
    return this.call(
      "POST",
      `${GATEWAY}/setvpnclientipsecparameters`,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayName },
      { body, signal: options.signal }
    );
  }

  /** `POST` the XML representation of the supported VPN devices. */
  async listSupportedVpnDevices(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayName: string,
    options: RequestOptions = {}
  ): Promise<ApiResult<string>> {
    return this.call(
      "POST",
      `${GATEWAY}/supportedvpndevices`,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayName },
      { signal: options.signal }
    );
  }

  private async call<T>(
    method: string,
    template: string,
    params: Readonly<Record<string, string | undefined>>,
    options: SendOptions = {}
  ): Promise<ApiResult<T>> {
    const path = fillPath(template, params);
    const raw = await this.sendRaw(method, path, options);
    const location = raw.headers.get("Location");
    const retryAfter = raw.headers.get("Retry-After");
    return {
      status: raw.status,
      data: raw.data as T | undefined,
      ...(location === null ? {} : { location }),
      ...(retryAfter === null ? {} : { retryAfter }),
    };
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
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
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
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

/** Convenience factory mirroring `new VirtualNetworkGatewayClient(options)`. */
export function createClient(options: ClientOptions = {}): VirtualNetworkGatewayClient {
  return new VirtualNetworkGatewayClient(options);
}
