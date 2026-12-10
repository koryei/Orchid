/**
 * Zero-dependency TypeScript SDK for the Azure Network management API
 * (`apisguru-apis-azure.com-network-virtualnetworkgateway-2019-02-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import {
  CONNECTION,
  CONNECTIONS,
  GATEWAY,
  GATEWAYS,
  LOCAL_GATEWAY,
  LOCAL_GATEWAYS,
} from "./paths";
import { assertSafeStructure, redactSecrets, sanitizeHeaderName, sanitizeHeaderValue } from "./security";
import { buildRequestUrl, type QueryValue } from "./url";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: CONNECTIONS, operationId: "VirtualNetworkGatewayConnections_List" },
  { method: "DELETE", path: CONNECTION, operationId: "VirtualNetworkGatewayConnections_Delete" },
  { method: "GET", path: CONNECTION, operationId: "VirtualNetworkGatewayConnections_Get" },
  { method: "PATCH", path: CONNECTION, operationId: "VirtualNetworkGatewayConnections_UpdateTags" },
  { method: "PUT", path: CONNECTION, operationId: "VirtualNetworkGatewayConnections_CreateOrUpdate" },
  {
    method: "GET",
    path: `${CONNECTION}/sharedkey`,
    operationId: "VirtualNetworkGatewayConnections_GetSharedKey",
  },
  {
    method: "PUT",
    path: `${CONNECTION}/sharedkey`,
    operationId: "VirtualNetworkGatewayConnections_SetSharedKey",
  },
  {
    method: "POST",
    path: `${CONNECTION}/sharedkey/reset`,
    operationId: "VirtualNetworkGatewayConnections_ResetSharedKey",
  },
  {
    method: "POST",
    path: `${CONNECTION}/vpndeviceconfigurationscript`,
    operationId: "VirtualNetworkGateways_VpnDeviceConfigurationScript",
  },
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
  {
    method: "POST",
    path: `${GATEWAY}/generatevpnclientpackage`,
    operationId: "VirtualNetworkGateways_Generatevpnclientpackage",
  },
  {
    method: "POST",
    path: `${GATEWAY}/generatevpnprofile`,
    operationId: "VirtualNetworkGateways_GenerateVpnProfile",
  },
  {
    method: "POST",
    path: `${GATEWAY}/getAdvertisedRoutes`,
    operationId: "VirtualNetworkGateways_GetAdvertisedRoutes",
  },
  {
    method: "POST",
    path: `${GATEWAY}/getBgpPeerStatus`,
    operationId: "VirtualNetworkGateways_GetBgpPeerStatus",
  },
  {
    method: "POST",
    path: `${GATEWAY}/getLearnedRoutes`,
    operationId: "VirtualNetworkGateways_GetLearnedRoutes",
  },
  {
    method: "POST",
    path: `${GATEWAY}/getvpnclientipsecparameters`,
    operationId: "VirtualNetworkGateways_GetVpnclientIpsecParameters",
  },
  {
    method: "POST",
    path: `${GATEWAY}/getvpnprofilepackageurl`,
    operationId: "VirtualNetworkGateways_GetVpnProfilePackageUrl",
  },
  { method: "POST", path: `${GATEWAY}/reset`, operationId: "VirtualNetworkGateways_Reset" },
  {
    method: "POST",
    path: `${GATEWAY}/resetvpnclientsharedkey`,
    operationId: "VirtualNetworkGateways_ResetVpnClientSharedKey",
  },
  {
    method: "POST",
    path: `${GATEWAY}/setvpnclientipsecparameters`,
    operationId: "VirtualNetworkGateways_SetVpnclientIpsecParameters",
  },
  {
    method: "POST",
    path: `${GATEWAY}/supportedvpndevices`,
    operationId: "VirtualNetworkGateways_SupportedVpnDevices",
  },
];

export type { QueryValue };

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Supplies a bearer token, refreshed when the API answers 401. */
export type TokenProvider = () => Promise<string>;

/** Azure resource tags payload used by PATCH operations. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** Reference to another sub-resource. */
export interface SubResource {
  readonly id?: string;
}

/** BGP settings details. */
export interface BgpSettings {
  readonly asn?: number;
  readonly bgpPeeringAddress?: string;
  readonly peerWeight?: number;
}

/** Address space of a virtual network. */
export interface AddressSpace {
  readonly addressPrefixes?: readonly string[];
}

/** An IPSec policy configuration for a gateway connection. */
export interface IpsecPolicy {
  readonly saLifeTimeSeconds: number;
  readonly saDataSizeKilobytes: number;
  readonly ipsecEncryption: string;
  readonly ipsecIntegrity: string;
  readonly ikeEncryption: string;
  readonly ikeIntegrity: string;
  readonly dhGroup: string;
  readonly pfsGroup: string;
}

/** Response for the connection shared key operations. */
export interface ConnectionSharedKey extends SubResource {
  readonly value: string;
}

/** The virtual network connection reset shared key payload. */
export interface ConnectionResetSharedKey {
  readonly keyLength: number;
}

/** VPN client parameters for package generation. */
export interface VpnClientParameters {
  readonly authenticationMethod?: "EAPTLS" | "EAPMSCHAPv2";
  readonly clientRootCertificates?: readonly string[];
  readonly processorArchitecture?: "Amd64" | "X86";
  readonly radiusServerAuthCertificate?: string;
}

/** An IPSec parameters set for a virtual network gateway P2S connection. */
export interface VpnClientIPsecParameters {
  readonly saLifeTimeSeconds: number;
  readonly saDataSizeKilobytes: number;
  readonly ipsecEncryption: string;
  readonly ipsecIntegrity: string;
  readonly ikeEncryption: string;
  readonly ikeIntegrity: string;
  readonly dhGroup: string;
  readonly pfsGroup: string;
}

/** VPN device configuration script generation parameters. */
export interface VpnDeviceScriptParameters {
  readonly vendor?: string;
  readonly deviceFamily?: string;
  readonly firmwareVersion?: string;
}

/** Local network gateway properties. */
export interface LocalNetworkGatewayProperties {
  readonly bgpSettings?: BgpSettings;
  readonly gatewayIpAddress?: string;
  readonly localNetworkAddressSpace?: AddressSpace;
  readonly provisioningState?: string;
  readonly resourceGuid?: string;
}

/** A common class for general resource information. */
export interface LocalNetworkGateway {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly type?: string;
  readonly tags?: Record<string, string>;
  readonly etag?: string;
  readonly properties?: LocalNetworkGatewayProperties;
}

/** Response for the ListLocalNetworkGateways API service call. */
export interface LocalNetworkGatewayListResult {
  readonly value?: readonly LocalNetworkGateway[];
  readonly nextLink?: string;
}

/** Virtual network gateway IP configuration properties. */
export interface VirtualNetworkGatewayIPConfigurationProperties {
  readonly privateIPAllocationMethod?: string;
  readonly provisioningState?: string;
  readonly publicIPAddress?: SubResource;
  readonly subnet?: SubResource;
}

/** IP configuration for a virtual network gateway. */
export interface VirtualNetworkGatewayIPConfiguration extends SubResource {
  readonly name?: string;
  readonly etag?: string;
  readonly properties?: VirtualNetworkGatewayIPConfigurationProperties;
}

/** Virtual network gateway SKU details. */
export interface VirtualNetworkGatewaySku {
  readonly name?: string;
  readonly tier?: string;
  readonly capacity?: number;
}

/** VPN client root certificate properties. */
export interface VpnClientRootCertificateProperties {
  readonly publicCertData: string;
  readonly provisioningState?: string;
}

/** VPN client root certificate of a virtual network gateway. */
export interface VpnClientRootCertificate extends SubResource {
  readonly name?: string;
  readonly etag?: string;
  readonly properties?: VpnClientRootCertificateProperties;
}

/** VPN client revoked certificate properties. */
export interface VpnClientRevokedCertificateProperties {
  readonly thumbprint?: string;
  readonly provisioningState?: string;
}

/** VPN client revoked certificate of a virtual network gateway. */
export interface VpnClientRevokedCertificate extends SubResource {
  readonly name?: string;
  readonly etag?: string;
  readonly properties?: VpnClientRevokedCertificateProperties;
}

/** VPN client configuration for a P2S client. */
export interface VpnClientConfiguration {
  readonly vpnClientAddressPool?: AddressSpace;
  readonly vpnClientRootCertificates?: readonly VpnClientRootCertificate[];
  readonly vpnClientRevokedCertificates?: readonly VpnClientRevokedCertificate[];
  readonly vpnClientProtocols?: readonly string[];
  readonly vpnClientIpsecPolicies?: readonly IpsecPolicy[];
  readonly radiusServerAddress?: string;
  readonly radiusServerSecret?: string;
}

/** Virtual network gateway properties. */
export interface VirtualNetworkGatewayProperties {
  readonly ipConfigurations?: readonly VirtualNetworkGatewayIPConfiguration[];
  readonly gatewayType?: string;
  readonly vpnType?: string;
  readonly enableBgp?: boolean;
  readonly activeActive?: boolean;
  readonly gatewayDefaultSite?: SubResource;
  readonly sku?: VirtualNetworkGatewaySku;
  readonly vpnClientConfiguration?: VpnClientConfiguration;
  readonly bgpSettings?: BgpSettings;
  readonly resourceGuid?: string;
  readonly provisioningState?: string;
  readonly customRoutes?: AddressSpace;
}

/** A common class for general resource information. */
export interface VirtualNetworkGateway {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly type?: string;
  readonly tags?: Record<string, string>;
  readonly etag?: string;
  readonly properties?: VirtualNetworkGatewayProperties;
}

/** Response for the ListVirtualNetworkGateways API service call. */
export interface VirtualNetworkGatewayListResult {
  readonly value?: readonly VirtualNetworkGateway[];
  readonly nextLink?: string;
}

/** Virtual network connection gateway reference. */
export interface VirtualNetworkConnectionGatewayReference {
  readonly id: string;
}

/** Virtual network gateway connection properties. */
export interface VirtualNetworkGatewayConnectionProperties {
  readonly authorizationKey?: string;
  readonly virtualNetworkGateway1?: VirtualNetworkGateway;
  readonly virtualNetworkGateway2?: VirtualNetworkGateway;
  readonly localNetworkGateway2?: LocalNetworkGateway;
  readonly connectionType?: string;
  readonly connectionProtocol?: string;
  readonly routingWeight?: number;
  readonly sharedKey?: string;
  readonly connectionStatus?: string;
  readonly ingressBytesTransferred?: number;
  readonly egressBytesTransferred?: number;
  readonly peer?: SubResource;
  readonly enableBgp?: boolean;
  readonly usePolicyBasedTrafficSelectors?: boolean;
  readonly ipsecPolicies?: readonly IpsecPolicy[];
  readonly resourceGuid?: string;
  readonly provisioningState?: string;
  readonly expressRouteGatewayBypass?: boolean;
}

/** A common class for general resource information. */
export interface VirtualNetworkGatewayConnection {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly type?: string;
  readonly tags?: Record<string, string>;
  readonly etag?: string;
  readonly properties?: VirtualNetworkGatewayConnectionProperties;
}

/** Response for the ListVirtualNetworkGatewayConnections API service call. */
export interface VirtualNetworkGatewayConnectionListResult {
  readonly value?: readonly VirtualNetworkGatewayConnection[];
  readonly nextLink?: string;
}

/** Tunnel connection health status. */
export interface TunnelConnectionHealth {
  readonly tunnel?: string;
  readonly connectionStatus?: string;
  readonly ingressBytesTransferred?: number;
  readonly egressBytesTransferred?: number;
  readonly lastConnectionEstablishedUtcTime?: string;
}

/** Connection properties with gateway references. */
export interface VirtualNetworkGatewayConnectionListEntityProperties {
  readonly authorizationKey?: string;
  readonly virtualNetworkGateway1?: VirtualNetworkConnectionGatewayReference;
  readonly virtualNetworkGateway2?: VirtualNetworkConnectionGatewayReference;
  readonly localNetworkGateway2?: VirtualNetworkConnectionGatewayReference;
  readonly connectionType?: string;
  readonly connectionProtocol?: string;
  readonly routingWeight?: number;
  readonly sharedKey?: string;
  readonly connectionStatus?: string;
  readonly ingressBytesTransferred?: number;
  readonly egressBytesTransferred?: number;
  readonly peer?: SubResource;
  readonly enableBgp?: boolean;
  readonly usePolicyBasedTrafficSelectors?: boolean;
  readonly ipsecPolicies?: readonly IpsecPolicy[];
  readonly resourceGuid?: string;
  readonly provisioningState?: string;
  readonly expressRouteGatewayBypass?: boolean;
  readonly tunnelConnectionStatus?: readonly TunnelConnectionHealth[];
}

/** A common class for general resource information. */
export interface VirtualNetworkGatewayConnectionListEntity {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly type?: string;
  readonly tags?: Record<string, string>;
  readonly etag?: string;
  readonly properties?: VirtualNetworkGatewayConnectionListEntityProperties;
}

/** Response for the VirtualNetworkGatewayListConnections API service call. */
export interface VirtualNetworkGatewayListConnectionsResult {
  readonly value?: readonly VirtualNetworkGatewayConnectionListEntity[];
  readonly nextLink?: string;
}

/** Gateway routing details. */
export interface GatewayRoute {
  readonly localAddress?: string;
  readonly network?: string;
  readonly nextHop?: string;
  readonly sourcePeer?: string;
  readonly origin?: string;
  readonly asPath?: string;
  readonly weight?: number;
}

/** List of virtual network gateway routes. */
export interface GatewayRouteListResult {
  readonly value?: readonly GatewayRoute[];
}

/** BGP peer status details. */
export interface BgpPeerStatus {
  readonly localAddress?: string;
  readonly neighbor?: string;
  readonly asn?: number;
  readonly state?: string;
  readonly connectedDuration?: string;
  readonly routesReceived?: number;
  readonly messagesSent?: number;
  readonly messagesReceived?: number;
}

/** Response for the list BGP peer status API service call. */
export interface BgpPeerStatusListResult {
  readonly value?: readonly BgpPeerStatus[];
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(redactSecrets(message));
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-02-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/** Parameters shared by every operation. */
export interface SubscriptionParams {
  /** The subscription credentials which uniquely identify the Microsoft Azure subscription. */
  subscriptionId: string;
  /** Client API version, defaults to the spec version. */
  apiVersion?: string;
  /** Aborts the in-flight request. */
  signal?: AbortSignal;
}

/** Parameters shared by resource-group scoped operations. */
export interface ResourceGroupParams extends SubscriptionParams {
  /** The name of the resource group. */
  resourceGroupName: string;
}

/** Parameters scoped to a virtual network gateway connection. */
export interface ConnectionParams extends ResourceGroupParams {
  /** The name of the virtual network gateway connection. */
  virtualNetworkGatewayConnectionName: string;
}

/** Parameters scoped to a virtual network gateway. */
export interface GatewayParams extends ResourceGroupParams {
  /** The name of the virtual network gateway. */
  virtualNetworkGatewayName: string;
}

/** Parameters scoped to a local network gateway. */
export interface LocalGatewayParams extends ResourceGroupParams {
  /** The name of the local network gateway. */
  localNetworkGatewayName: string;
}

/** Constructor options for {@link NetworkManagementClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
  /** Async bearer-token source; refreshed single-flight on a 401 response. */
  tokenProvider?: TokenProvider;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504, 401 refreshes and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Typed client for the Azure Network management API.
 *
 * @example
 * const client = new NetworkManagementClient({ accessToken: token });
 * const gateways = await client.listVirtualNetworkGateways({
 *   subscriptionId: "subid",
 *   resourceGroupName: "rg1",
 * });
 */
export class NetworkManagementClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly tokenProvider: TokenProvider | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private cachedToken: string | undefined;
  private refreshPromise: Promise<string> | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.tokenProvider = options.tokenProvider;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Substitute path parameters into an endpoint template and build a URL. */
  buildUrl(
    template: string,
    pathParams: Record<string, string> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    return buildRequestUrl(this.baseUrl, template, pathParams, query);
  }

  /**
   * Resolve the bearer token, coalescing concurrent refreshes into a single
   * provider call so a token race can never stampede the identity endpoint.
   */
  private async resolveToken(forceRefresh = false): Promise<string | undefined> {
    if (this.accessToken !== undefined) {
      return sanitizeHeaderValue(this.accessToken);
    }
    if (this.tokenProvider === undefined) {
      return undefined;
    }
    if (forceRefresh) {
      this.cachedToken = undefined;
    }
    const cached = this.cachedToken;
    if (cached !== undefined) {
      return cached;
    }
    const inFlight = this.refreshPromise;
    if (inFlight !== undefined) {
      return inFlight;
    }
    const refresh = this.tokenProvider().then((token) => {
      const safe = sanitizeHeaderValue(token);
      this.cachedToken = safe;
      return safe;
    });
    this.refreshPromise = refresh;
    try {
      return await refresh;
    } finally {
      this.refreshPromise = undefined;
    }
  }

  // --- VirtualNetworkGatewayConnections ---------------------------------

  /** `GET .../connections` — retrieves all virtual network gateway connections in a resource group. */
  async listConnections(params: ResourceGroupParams): Promise<VirtualNetworkGatewayConnectionListResult> {
    return this.request<VirtualNetworkGatewayConnectionListResult>(
      "GET",
      CONNECTIONS,
      this.paths(params),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `DELETE .../connections/{name}` — deletes the specified virtual network Gateway connection. */
  async deleteConnection(params: ConnectionParams): Promise<void> {
    return this.requestVoid(
      "DELETE",
      CONNECTION,
      this.paths(params, { virtualNetworkGatewayConnectionName: params.virtualNetworkGatewayConnectionName }),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `GET .../connections/{name}` — gets the specified virtual network gateway connection. */
  async getConnection(params: ConnectionParams): Promise<VirtualNetworkGatewayConnection> {
    return this.request<VirtualNetworkGatewayConnection>(
      "GET",
      CONNECTION,
      this.paths(params, { virtualNetworkGatewayConnectionName: params.virtualNetworkGatewayConnectionName }),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `PATCH .../connections/{name}` — updates a virtual network gateway connection tags. */
  async updateConnectionTags(
    params: ConnectionParams & { body: TagsObject }
  ): Promise<VirtualNetworkGatewayConnection> {
    return this.request<VirtualNetworkGatewayConnection>(
      "PATCH",
      CONNECTION,
      this.paths(params, { virtualNetworkGatewayConnectionName: params.virtualNetworkGatewayConnectionName }),
      this.query(params),
      params.body,
      params.signal
    );
  }

  /** `PUT .../connections/{name}` — creates or updates a virtual network gateway connection. */
  async createOrUpdateConnection(
    params: ConnectionParams & { body: VirtualNetworkGatewayConnection }
  ): Promise<VirtualNetworkGatewayConnection> {
    return this.request<VirtualNetworkGatewayConnection>(
      "PUT",
      CONNECTION,
      this.paths(params, { virtualNetworkGatewayConnectionName: params.virtualNetworkGatewayConnectionName }),
      this.query(params),
      params.body,
      params.signal
    );
  }

  /** `GET .../connections/{name}/sharedkey` — retrieves the connection shared key. */
  async getConnectionSharedKey(params: ConnectionParams): Promise<ConnectionSharedKey> {
    return this.request<ConnectionSharedKey>(
      "GET",
      `${CONNECTION}/sharedkey`,
      this.paths(params, { virtualNetworkGatewayConnectionName: params.virtualNetworkGatewayConnectionName }),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `PUT .../connections/{name}/sharedkey` — sets the connection shared key. */
  async setConnectionSharedKey(
    params: ConnectionParams & { body: ConnectionSharedKey }
  ): Promise<ConnectionSharedKey> {
    return this.request<ConnectionSharedKey>(
      "PUT",
      `${CONNECTION}/sharedkey`,
      this.paths(params, { virtualNetworkGatewayConnectionName: params.virtualNetworkGatewayConnectionName }),
      this.query(params),
      params.body,
      params.signal
    );
  }

  /** `POST .../connections/{name}/sharedkey/reset` — resets the connection shared key. */
  async resetConnectionSharedKey(
    params: ConnectionParams & { body: ConnectionResetSharedKey }
  ): Promise<ConnectionResetSharedKey | undefined> {
    return this.request<ConnectionResetSharedKey | undefined>(
      "POST",
      `${CONNECTION}/sharedkey/reset`,
      this.paths(params, { virtualNetworkGatewayConnectionName: params.virtualNetworkGatewayConnectionName }),
      this.query(params),
      params.body,
      params.signal
    );
  }

  /** `POST .../connections/{name}/vpndeviceconfigurationscript` — gets the vpn device configuration script. */
  async vpnDeviceConfigurationScript(
    params: ConnectionParams & { body: VpnDeviceScriptParameters }
  ): Promise<string> {
    return this.request<string>(
      "POST",
      `${CONNECTION}/vpndeviceconfigurationscript`,
      this.paths(params, { virtualNetworkGatewayConnectionName: params.virtualNetworkGatewayConnectionName }),
      this.query(params),
      params.body,
      params.signal
    );
  }

  // --- LocalNetworkGateways ---------------------------------------------

  /** `GET .../localNetworkGateways` — gets all the local network gateways in a resource group. */
  async listLocalNetworkGateways(params: ResourceGroupParams): Promise<LocalNetworkGatewayListResult> {
    return this.request<LocalNetworkGatewayListResult>(
      "GET",
      LOCAL_GATEWAYS,
      this.paths(params),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `DELETE .../localNetworkGateways/{name}` — deletes the specified local network gateway. */
  async deleteLocalNetworkGateway(params: LocalGatewayParams): Promise<void> {
    return this.requestVoid(
      "DELETE",
      LOCAL_GATEWAY,
      this.paths(params, { localNetworkGatewayName: params.localNetworkGatewayName }),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `GET .../localNetworkGateways/{name}` — gets the specified local network gateway. */
  async getLocalNetworkGateway(params: LocalGatewayParams): Promise<LocalNetworkGateway> {
    return this.request<LocalNetworkGateway>(
      "GET",
      LOCAL_GATEWAY,
      this.paths(params, { localNetworkGatewayName: params.localNetworkGatewayName }),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `PATCH .../localNetworkGateways/{name}` — updates a local network gateway tags. */
  async updateLocalNetworkGatewayTags(
    params: LocalGatewayParams & { body: TagsObject }
  ): Promise<LocalNetworkGateway> {
    return this.request<LocalNetworkGateway>(
      "PATCH",
      LOCAL_GATEWAY,
      this.paths(params, { localNetworkGatewayName: params.localNetworkGatewayName }),
      this.query(params),
      params.body,
      params.signal
    );
  }

  /** `PUT .../localNetworkGateways/{name}` — creates or updates a local network gateway. */
  async createOrUpdateLocalNetworkGateway(
    params: LocalGatewayParams & { body: LocalNetworkGateway }
  ): Promise<LocalNetworkGateway> {
    return this.request<LocalNetworkGateway>(
      "PUT",
      LOCAL_GATEWAY,
      this.paths(params, { localNetworkGatewayName: params.localNetworkGatewayName }),
      this.query(params),
      params.body,
      params.signal
    );
  }

  // --- VirtualNetworkGateways -------------------------------------------

  /** `GET .../virtualNetworkGateways` — gets all virtual network gateways by resource group. */
  async listVirtualNetworkGateways(params: ResourceGroupParams): Promise<VirtualNetworkGatewayListResult> {
    return this.request<VirtualNetworkGatewayListResult>(
      "GET",
      GATEWAYS,
      this.paths(params),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `DELETE .../virtualNetworkGateways/{name}` — deletes the specified virtual network gateway. */
  async deleteVirtualNetworkGateway(params: GatewayParams): Promise<void> {
    return this.requestVoid(
      "DELETE",
      GATEWAY,
      this.paths(params, { virtualNetworkGatewayName: params.virtualNetworkGatewayName }),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `GET .../virtualNetworkGateways/{name}` — gets the specified virtual network gateway. */
  async getVirtualNetworkGateway(params: GatewayParams): Promise<VirtualNetworkGateway> {
    return this.request<VirtualNetworkGateway>(
      "GET",
      GATEWAY,
      this.paths(params, { virtualNetworkGatewayName: params.virtualNetworkGatewayName }),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `PATCH .../virtualNetworkGateways/{name}` — updates a virtual network gateway tags. */
  async updateVirtualNetworkGatewayTags(
    params: GatewayParams & { body: TagsObject }
  ): Promise<VirtualNetworkGateway> {
    return this.request<VirtualNetworkGateway>(
      "PATCH",
      GATEWAY,
      this.paths(params, { virtualNetworkGatewayName: params.virtualNetworkGatewayName }),
      this.query(params),
      params.body,
      params.signal
    );
  }

  /** `PUT .../virtualNetworkGateways/{name}` — creates or updates a virtual network gateway. */
  async createOrUpdateVirtualNetworkGateway(
    params: GatewayParams & { body: VirtualNetworkGateway }
  ): Promise<VirtualNetworkGateway> {
    return this.request<VirtualNetworkGateway>(
      "PUT",
      GATEWAY,
      this.paths(params, { virtualNetworkGatewayName: params.virtualNetworkGatewayName }),
      this.query(params),
      params.body,
      params.signal
    );
  }

  /** `GET .../virtualNetworkGateways/{name}/connections` — gets all connections of a gateway. */
  async listVirtualNetworkGatewayConnections(
    params: GatewayParams
  ): Promise<VirtualNetworkGatewayListConnectionsResult> {
    return this.request<VirtualNetworkGatewayListConnectionsResult>(
      "GET",
      `${GATEWAY}/connections`,
      this.paths(params, { virtualNetworkGatewayName: params.virtualNetworkGatewayName }),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `POST .../virtualNetworkGateways/{name}/generatevpnclientpackage` — generates a VPN client package. */
  async generateVpnClientPackage(params: GatewayParams & { body: VpnClientParameters }): Promise<string> {
    return this.request<string>(
      "POST",
      `${GATEWAY}/generatevpnclientpackage`,
      this.paths(params, { virtualNetworkGatewayName: params.virtualNetworkGatewayName }),
      this.query(params),
      params.body,
      params.signal
    );
  }

  /** `POST .../virtualNetworkGateways/{name}/generatevpnprofile` — generates a VPN profile. */
  async generateVpnProfile(params: GatewayParams & { body: VpnClientParameters }): Promise<string> {
    return this.request<string>(
      "POST",
      `${GATEWAY}/generatevpnprofile`,
      this.paths(params, { virtualNetworkGatewayName: params.virtualNetworkGatewayName }),
      this.query(params),
      params.body,
      params.signal
    );
  }

  /** `POST .../virtualNetworkGateways/{name}/getAdvertisedRoutes` — retrieves advertised routes. */
  async getAdvertisedRoutes(params: GatewayParams & { peer: string }): Promise<GatewayRouteListResult> {
    return this.request<GatewayRouteListResult>(
      "POST",
      `${GATEWAY}/getAdvertisedRoutes`,
      this.paths(params, { virtualNetworkGatewayName: params.virtualNetworkGatewayName }),
      this.query(params, { peer: params.peer }),
      undefined,
      params.signal
    );
  }

  /** `POST .../virtualNetworkGateways/{name}/getBgpPeerStatus` — retrieves BGP peer status. */
  async getBgpPeerStatus(params: GatewayParams & { peer?: string }): Promise<BgpPeerStatusListResult> {
    return this.request<BgpPeerStatusListResult>(
      "POST",
      `${GATEWAY}/getBgpPeerStatus`,
      this.paths(params, { virtualNetworkGatewayName: params.virtualNetworkGatewayName }),
      this.query(params, { peer: params.peer }),
      undefined,
      params.signal
    );
  }

  /** `POST .../virtualNetworkGateways/{name}/getLearnedRoutes` — retrieves learned routes. */
  async getLearnedRoutes(params: GatewayParams): Promise<GatewayRouteListResult> {
    return this.request<GatewayRouteListResult>(
      "POST",
      `${GATEWAY}/getLearnedRoutes`,
      this.paths(params, { virtualNetworkGatewayName: params.virtualNetworkGatewayName }),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `POST .../virtualNetworkGateways/{name}/getvpnclientipsecparameters` — gets the P2S ipsec policy. */
  async getVpnclientIpsecParameters(params: GatewayParams): Promise<VpnClientIPsecParameters> {
    return this.request<VpnClientIPsecParameters>(
      "POST",
      `${GATEWAY}/getvpnclientipsecparameters`,
      this.paths(params, { virtualNetworkGatewayName: params.virtualNetworkGatewayName }),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `POST .../virtualNetworkGateways/{name}/getvpnprofilepackageurl` — gets a pre-generated VPN profile. */
  async getVpnProfilePackageUrl(params: GatewayParams): Promise<string> {
    return this.request<string>(
      "POST",
      `${GATEWAY}/getvpnprofilepackageurl`,
      this.paths(params, { virtualNetworkGatewayName: params.virtualNetworkGatewayName }),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `POST .../virtualNetworkGateways/{name}/reset` — resets the primary of the gateway. */
  async resetVirtualNetworkGateway(
    params: GatewayParams & { gatewayVip?: string }
  ): Promise<VirtualNetworkGateway> {
    return this.request<VirtualNetworkGateway>(
      "POST",
      `${GATEWAY}/reset`,
      this.paths(params, { virtualNetworkGatewayName: params.virtualNetworkGatewayName }),
      this.query(params, { gatewayVip: params.gatewayVip }),
      undefined,
      params.signal
    );
  }

  /** `POST .../virtualNetworkGateways/{name}/resetvpnclientsharedkey` — resets the VPN client shared key. */
  async resetVpnClientSharedKey(params: GatewayParams): Promise<void> {
    return this.requestVoid(
      "POST",
      `${GATEWAY}/resetvpnclientsharedkey`,
      this.paths(params, { virtualNetworkGatewayName: params.virtualNetworkGatewayName }),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `POST .../virtualNetworkGateways/{name}/setvpnclientipsecparameters` — sets the P2S ipsec policy. */
  async setVpnclientIpsecParameters(
    params: GatewayParams & { body: VpnClientIPsecParameters }
  ): Promise<VpnClientIPsecParameters> {
    return this.request<VpnClientIPsecParameters>(
      "POST",
      `${GATEWAY}/setvpnclientipsecparameters`,
      this.paths(params, { virtualNetworkGatewayName: params.virtualNetworkGatewayName }),
      this.query(params),
      params.body,
      params.signal
    );
  }

  /** `POST .../virtualNetworkGateways/{name}/supportedvpndevices` — gets supported vpn devices. */
  async supportedVpnDevices(params: GatewayParams): Promise<string> {
    return this.request<string>(
      "POST",
      `${GATEWAY}/supportedvpndevices`,
      this.paths(params, { virtualNetworkGatewayName: params.virtualNetworkGatewayName }),
      this.query(params),
      undefined,
      params.signal
    );
  }

  // --- internals ---------------------------------------------------------

  private paths(params: ResourceGroupParams, extra: Record<string, string> = {}): Record<string, string> {
    return { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName, ...extra };
  }

  private query(params: SubscriptionParams, extra: Record<string, QueryValue> = {}): Record<string, QueryValue> {
    return { "api-version": params.apiVersion ?? this.apiVersion, ...extra };
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    signal: AbortSignal | undefined
  ): Promise<T> {
    const response = await this.send(method, pathTemplate, pathParams, query, body, signal);
    const text = await response.text();
    if (text.trim().length === 0) {
      return undefined as T;
    }
    try {
      return JSON.parse(text) as T;
    } catch {
      throw new ApiError("Malformed JSON response", response.status, text);
    }
  }

  private async requestVoid(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    signal: AbortSignal | undefined
  ): Promise<void> {
    const response = await this.send(method, pathTemplate, pathParams, query, body, signal);
    await response.text();
  }

  private async send(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    signal: AbortSignal | undefined
  ): Promise<Response> {
    const url = this.buildUrl(pathTemplate, pathParams, query);
    const serializedBody = body === undefined ? undefined : JSON.stringify(body);
    if (serializedBody !== undefined) {
      assertSafeStructure(JSON.parse(serializedBody) as unknown);
    }

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        const token = await this.resolveToken(false);
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${token}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (serializedBody !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = serializedBody;
        }

        const response = await this.fetchFn(url, init);
        if (response.ok) {
          return response;
        }
        const text = await response.text();
        let parsed: unknown = redactSecrets(text);
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text) as unknown;
          } catch {
            parsed = redactSecrets(text);
          }
        }
        if (response.status === 401 && this.tokenProvider !== undefined && attempt < this.maxRetries) {
          await this.resolveToken(true);
          continue;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        if (error instanceof Error) {
          throw new Error(redactSecrets(error.message));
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

/** Convenience factory mirroring `new NetworkManagementClient(options)`. */
export function createClient(options: ClientOptions = {}): NetworkManagementClient {
  return new NetworkManagementClient(options);
}
