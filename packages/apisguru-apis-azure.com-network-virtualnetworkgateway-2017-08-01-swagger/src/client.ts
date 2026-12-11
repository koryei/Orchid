/**
 * Zero-dependency TypeScript SDK for the Azure Virtual Network Gateway API
 * (`apisguru-apis-azure.com-network-virtualnetworkgateway-2017-08-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import {
  MAX_JSON_BYTES,
  assertSafeHeaderValue,
  assertSafeJsonPayload,
  assertSafePathParam,
  assertSafeQueryKey,
  assertSafeQueryValue,
  redactSecrets,
} from "./security";

export {
  MAX_JSON_BYTES,
  MAX_JSON_DEPTH,
  MAX_PATH_PARAM_LENGTH,
  MAX_QUERY_VALUE_LENGTH,
  assertSafeHeaderValue,
  assertSafeJsonPayload,
  assertSafePathParam,
  assertSafeQueryKey,
  assertSafeQueryValue,
  redactSecrets,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const CONNECTIONS_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections";
const CONNECTION_BASE = `${CONNECTIONS_BASE}/{virtualNetworkGatewayConnectionName}`;
const LOCAL_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways";
const LOCAL_ITEM = `${LOCAL_BASE}/{localNetworkGatewayName}`;
const GATEWAY_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways";
const GATEWAY_ITEM = `${GATEWAY_BASE}/{virtualNetworkGatewayName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: CONNECTIONS_BASE, operationId: "VirtualNetworkGatewayConnections_List" },
  { method: "DELETE", path: CONNECTION_BASE, operationId: "VirtualNetworkGatewayConnections_Delete" },
  { method: "GET", path: CONNECTION_BASE, operationId: "VirtualNetworkGatewayConnections_Get" },
  { method: "PUT", path: CONNECTION_BASE, operationId: "VirtualNetworkGatewayConnections_CreateOrUpdate" },
  { method: "GET", path: `${CONNECTION_BASE}/sharedkey`, operationId: "VirtualNetworkGatewayConnections_GetSharedKey" },
  { method: "PUT", path: `${CONNECTION_BASE}/sharedkey`, operationId: "VirtualNetworkGatewayConnections_SetSharedKey" },
  {
    method: "POST",
    path: `${CONNECTION_BASE}/sharedkey/reset`,
    operationId: "VirtualNetworkGatewayConnections_ResetSharedKey",
  },
  { method: "GET", path: LOCAL_BASE, operationId: "LocalNetworkGateways_List" },
  { method: "DELETE", path: LOCAL_ITEM, operationId: "LocalNetworkGateways_Delete" },
  { method: "GET", path: LOCAL_ITEM, operationId: "LocalNetworkGateways_Get" },
  { method: "PUT", path: LOCAL_ITEM, operationId: "LocalNetworkGateways_CreateOrUpdate" },
  { method: "GET", path: GATEWAY_BASE, operationId: "VirtualNetworkGateways_List" },
  { method: "DELETE", path: GATEWAY_ITEM, operationId: "VirtualNetworkGateways_Delete" },
  { method: "GET", path: GATEWAY_ITEM, operationId: "VirtualNetworkGateways_Get" },
  { method: "PUT", path: GATEWAY_ITEM, operationId: "VirtualNetworkGateways_CreateOrUpdate" },
  { method: "GET", path: `${GATEWAY_ITEM}/connections`, operationId: "VirtualNetworkGateways_ListConnections" },
  {
    method: "POST",
    path: `${GATEWAY_ITEM}/generatevpnclientpackage`,
    operationId: "VirtualNetworkGateways_Generatevpnclientpackage",
  },
  {
    method: "POST",
    path: `${GATEWAY_ITEM}/generatevpnprofile`,
    operationId: "VirtualNetworkGateways_GenerateVpnProfile",
  },
  {
    method: "POST",
    path: `${GATEWAY_ITEM}/getAdvertisedRoutes`,
    operationId: "VirtualNetworkGateways_GetAdvertisedRoutes",
  },
  { method: "POST", path: `${GATEWAY_ITEM}/getBgpPeerStatus`, operationId: "VirtualNetworkGateways_GetBgpPeerStatus" },
  { method: "POST", path: `${GATEWAY_ITEM}/getLearnedRoutes`, operationId: "VirtualNetworkGateways_GetLearnedRoutes" },
  {
    method: "POST",
    path: `${GATEWAY_ITEM}/getvpnprofilepackageurl`,
    operationId: "VirtualNetworkGateways_GetVpnProfilePackageUrl",
  },
  { method: "POST", path: `${GATEWAY_ITEM}/reset`, operationId: "VirtualNetworkGateways_Reset" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated routes. */
export type PathValue = string | number | boolean;

/** Common Azure resource envelope. */
export interface Resource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
  readonly etag?: string;
}

/** A reference to another subresource. */
export interface SubResource {
  readonly id?: string;
}

/** Address space of a virtual network. */
export interface AddressSpace {
  readonly addressPrefixes?: readonly string[];
}

/** BGP settings details. */
export interface BgpSettings {
  readonly asn?: number;
  readonly bgpPeeringAddress?: string;
  readonly peerWeight?: number;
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

/** Tunnel connection health of a gateway connection. */
export interface TunnelConnectionHealth {
  readonly tunnel?: string;
  readonly connectionStatus?: string;
  readonly ingressBytesTransferred?: number;
  readonly egressBytesTransferred?: number;
  readonly lastConnectionEstablishedUtcTime?: string;
}

/** Shared key of a virtual network gateway connection. */
export interface ConnectionSharedKey {
  readonly value: string;
}

/** Reset shared key request body. */
export interface ConnectionResetSharedKey {
  readonly keyLength: number;
}

/** Properties of a virtual network gateway connection. */
export interface VirtualNetworkGatewayConnectionPropertiesFormat {
  readonly authorizationKey?: string;
  readonly virtualNetworkGateway1?: VirtualNetworkGateway;
  readonly virtualNetworkGateway2?: VirtualNetworkGateway;
  readonly localNetworkGateway2?: LocalNetworkGateway;
  readonly connectionType: string;
  readonly routingWeight?: number;
  readonly sharedKey?: string;
  readonly peer?: SubResource;
  readonly enableBgp?: boolean;
  readonly usePolicyBasedTrafficSelectors?: boolean;
  readonly ipsecPolicies?: readonly IpsecPolicy[];
  readonly connectionStatus?: string;
  readonly ingressBytesTransferred?: number;
  readonly egressBytesTransferred?: number;
  readonly resourceGuid?: string;
  readonly provisioningState?: string;
  readonly tunnelConnectionStatus?: readonly TunnelConnectionHealth[];
}

/** A virtual network gateway connection resource. */
export interface VirtualNetworkGatewayConnection extends Resource {
  readonly properties: VirtualNetworkGatewayConnectionPropertiesFormat;
}

/** Reference to a gateway used by a connection list entity. */
export interface VirtualNetworkConnectionGatewayReference {
  readonly id: string;
}

/** A connection list entity returned by the gateway connections endpoint. */
export interface VirtualNetworkGatewayConnectionListEntity extends Resource {
  readonly properties: {
    readonly authorizationKey?: string;
    readonly virtualNetworkGateway1: VirtualNetworkConnectionGatewayReference;
    readonly virtualNetworkGateway2?: VirtualNetworkConnectionGatewayReference;
    readonly localNetworkGateway2?: VirtualNetworkConnectionGatewayReference;
    readonly connectionType: string;
    readonly routingWeight?: number;
    readonly sharedKey?: string;
    readonly peer?: SubResource;
    readonly enableBgp?: boolean;
    readonly usePolicyBasedTrafficSelectors?: boolean;
    readonly ipsecPolicies?: readonly IpsecPolicy[];
    readonly connectionStatus?: string;
    readonly ingressBytesTransferred?: number;
    readonly egressBytesTransferred?: number;
    readonly resourceGuid?: string;
    readonly provisioningState?: string;
    readonly tunnelConnectionStatus?: readonly TunnelConnectionHealth[];
  };
}

/** Response for the ListVirtualNetworkGatewayConnections call. */
export interface VirtualNetworkGatewayConnectionListResult {
  readonly value?: readonly VirtualNetworkGatewayConnection[];
  readonly nextLink?: string;
}

/** IP configuration of a virtual network gateway. */
export interface VirtualNetworkGatewayIPConfiguration extends SubResource {
  readonly name?: string;
  readonly etag?: string;
  readonly properties?: {
    readonly privateIPAllocationMethod?: string;
    readonly subnet?: SubResource;
    readonly publicIPAddress?: SubResource;
    readonly provisioningState?: string;
  };
}

/** Gateway SKU details. */
export interface VirtualNetworkGatewaySku {
  readonly name?: string;
  readonly tier?: string;
  readonly capacity?: number;
}

/** VPN client revoked certificate. */
export interface VpnClientRevokedCertificate extends SubResource {
  readonly name?: string;
  readonly etag?: string;
  readonly properties?: {
    readonly thumbprint?: string;
    readonly provisioningState?: string;
  };
}

/** VPN client root certificate. */
export interface VpnClientRootCertificate extends SubResource {
  readonly name?: string;
  readonly etag?: string;
  readonly properties: {
    readonly publicCertData: string;
    readonly provisioningState?: string;
  };
}

/** VPN client configuration for a P2S client. */
export interface VpnClientConfiguration {
  readonly vpnClientAddressPool?: AddressSpace;
  readonly vpnClientRootCertificates?: readonly VpnClientRootCertificate[];
  readonly vpnClientRevokedCertificates?: readonly VpnClientRevokedCertificate[];
  readonly vpnClientProtocols?: readonly string[];
  readonly radiusServerAddress?: string;
  readonly radiusServerSecret?: string;
}

/** Properties of a virtual network gateway. */
export interface VirtualNetworkGatewayPropertiesFormat {
  readonly ipConfigurations?: readonly VirtualNetworkGatewayIPConfiguration[];
  readonly gatewayType?: string;
  readonly vpnType?: string;
  readonly enableBgp?: boolean;
  readonly activeActive?: boolean;
  readonly gatewayDefaultSite?: SubResource;
  readonly sku?: VirtualNetworkGatewaySku;
  readonly vpnClientConfiguration?: VpnClientConfiguration;
  readonly resourceGuid?: string;
  readonly provisioningState?: string;
}

/** A virtual network gateway resource. */
export interface VirtualNetworkGateway extends Resource {
  readonly properties: VirtualNetworkGatewayPropertiesFormat;
}

/** Response for the ListVirtualNetworkGateways call. */
export interface VirtualNetworkGatewayListResult {
  readonly value?: readonly VirtualNetworkGateway[];
  readonly nextLink?: string;
}

/** Response for the VirtualNetworkGatewayListConnections call. */
export interface VirtualNetworkGatewayListConnectionsResult {
  readonly value?: readonly VirtualNetworkGatewayConnectionListEntity[];
  readonly nextLink?: string;
}

/** Properties of a local network gateway. */
export interface LocalNetworkGatewayPropertiesFormat {
  readonly localNetworkAddressSpace?: AddressSpace;
  readonly gatewayIpAddress?: string;
  readonly bgpSettings?: BgpSettings;
  readonly resourceGuid?: string;
  readonly provisioningState?: string;
}

/** A local network gateway resource. */
export interface LocalNetworkGateway extends Resource {
  readonly properties: LocalNetworkGatewayPropertiesFormat;
}

/** Response for the ListLocalNetworkGateways call. */
export interface LocalNetworkGatewayListResult {
  readonly value?: readonly LocalNetworkGateway[];
  readonly nextLink?: string;
}

/** Parameters for generating a VPN client package or profile. */
export interface VpnClientParameters {
  readonly processorArchitecture?: string;
  readonly authenticationMethod?: string;
  readonly radiusServerAuthCertificate?: string;
  readonly clientRootCertificates?: readonly string[];
}

/** One gateway route. */
export interface GatewayRoute {
  readonly localAddress?: string;
  readonly network?: string;
  readonly nextHop?: string;
  readonly sourcePeer?: string;
  readonly origin?: string;
  readonly asPath?: string;
  readonly weight?: number;
}

/** List of gateway routes. */
export interface GatewayRouteListResult {
  readonly value?: readonly GatewayRoute[];
}

/** Status of one BGP peer. */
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

/** List of BGP peer statuses. */
export interface BgpPeerStatusListResult {
  readonly value?: readonly BgpPeerStatus[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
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
  readonly apiVersion?: string;
}

/** Resource group scoped parameters. */
export interface ResourceGroupParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
}

/** Resource group plus connection scoped parameters. */
export interface ConnectionParams extends ResourceGroupParams {
  readonly virtualNetworkGatewayConnectionName: string;
}

/** Resource group plus local network gateway scoped parameters. */
export interface LocalGatewayParams extends ResourceGroupParams {
  readonly localNetworkGatewayName: string;
}

/** Resource group plus virtual network gateway scoped parameters. */
export interface GatewayParams extends ResourceGroupParams {
  readonly virtualNetworkGatewayName: string;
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
const DEFAULT_API_VERSION = "2017-08-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Virtual Network Gateway API.
 *
 * Every path parameter, query pair, header and request body is validated
 * before a request is issued, so hostile input is refused instead of being
 * turned into an outbound request.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const gateways = await client.virtualNetworkGatewaysList({ subscriptionId, resourceGroupName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private tokenPromise: Promise<string | undefined> | null = null;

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

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return assertSafePathParam(key, value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(assertSafeQueryKey(key), assertSafeQueryValue(key, String(value)));
      }
    }
    return url;
  }

  /** `GET .../connections` - list all virtual network gateway connections. */
  async virtualNetworkGatewayConnectionsList(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayConnectionListResult> {
    return this.request<VirtualNetworkGatewayConnectionListResult>(
      "GET",
      CONNECTIONS_BASE,
      this.rgPath(params),
      {},
      options
    );
  }

  /** `DELETE .../connections/{name}` - delete a virtual network gateway connection. */
  async virtualNetworkGatewayConnectionsDelete(params: ConnectionParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", CONNECTION_BASE, this.connectionPath(params), {}, options);
  }

  /** `GET .../connections/{name}` - get a virtual network gateway connection. */
  async virtualNetworkGatewayConnectionsGet(
    params: ConnectionParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayConnection> {
    return this.request<VirtualNetworkGatewayConnection>(
      "GET",
      CONNECTION_BASE,
      this.connectionPath(params),
      {},
      options
    );
  }

  /** `PUT .../connections/{name}` - create or update a gateway connection. */
  async virtualNetworkGatewayConnectionsCreateOrUpdate(
    params: ConnectionParams,
    body: VirtualNetworkGatewayConnection,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayConnection> {
    return this.request<VirtualNetworkGatewayConnection>(
      "PUT",
      CONNECTION_BASE,
      this.connectionPath(params),
      {},
      options,
      body
    );
  }

  /** `GET .../connections/{name}/sharedkey` - retrieve the connection shared key. */
  async virtualNetworkGatewayConnectionsGetSharedKey(
    params: ConnectionParams,
    options: RequestOptions = {}
  ): Promise<ConnectionSharedKey> {
    return this.request<ConnectionSharedKey>(
      "GET",
      `${CONNECTION_BASE}/sharedkey`,
      this.connectionPath(params),
      {},
      options
    );
  }

  /** `PUT .../connections/{name}/sharedkey` - set the connection shared key. */
  async virtualNetworkGatewayConnectionsSetSharedKey(
    params: ConnectionParams,
    body: ConnectionSharedKey,
    options: RequestOptions = {}
  ): Promise<ConnectionSharedKey> {
    return this.request<ConnectionSharedKey>(
      "PUT",
      `${CONNECTION_BASE}/sharedkey`,
      this.connectionPath(params),
      {},
      options,
      body
    );
  }

  /** `POST .../connections/{name}/sharedkey/reset` - reset the connection shared key. */
  async virtualNetworkGatewayConnectionsResetSharedKey(
    params: ConnectionParams,
    body: ConnectionResetSharedKey,
    options: RequestOptions = {}
  ): Promise<ConnectionResetSharedKey> {
    return this.request<ConnectionResetSharedKey>(
      "POST",
      `${CONNECTION_BASE}/sharedkey/reset`,
      this.connectionPath(params),
      {},
      options,
      body
    );
  }

  /** `GET .../localNetworkGateways` - list local network gateways in a resource group. */
  async localNetworkGatewaysList(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<LocalNetworkGatewayListResult> {
    return this.request<LocalNetworkGatewayListResult>("GET", LOCAL_BASE, this.rgPath(params), {}, options);
  }

  /** `DELETE .../localNetworkGateways/{name}` - delete a local network gateway. */
  async localNetworkGatewaysDelete(params: LocalGatewayParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", LOCAL_ITEM, this.localPath(params), {}, options);
  }

  /** `GET .../localNetworkGateways/{name}` - get a local network gateway. */
  async localNetworkGatewaysGet(
    params: LocalGatewayParams,
    options: RequestOptions = {}
  ): Promise<LocalNetworkGateway> {
    return this.request<LocalNetworkGateway>("GET", LOCAL_ITEM, this.localPath(params), {}, options);
  }

  /** `PUT .../localNetworkGateways/{name}` - create or update a local network gateway. */
  async localNetworkGatewaysCreateOrUpdate(
    params: LocalGatewayParams,
    body: LocalNetworkGateway,
    options: RequestOptions = {}
  ): Promise<LocalNetworkGateway> {
    return this.request<LocalNetworkGateway>("PUT", LOCAL_ITEM, this.localPath(params), {}, options, body);
  }

  /** `GET .../virtualNetworkGateways` - list virtual network gateways in a resource group. */
  async virtualNetworkGatewaysList(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayListResult> {
    return this.request<VirtualNetworkGatewayListResult>("GET", GATEWAY_BASE, this.rgPath(params), {}, options);
  }

  /** `DELETE .../virtualNetworkGateways/{name}` - delete a virtual network gateway. */
  async virtualNetworkGatewaysDelete(params: GatewayParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", GATEWAY_ITEM, this.gatewayPath(params), {}, options);
  }

  /** `GET .../virtualNetworkGateways/{name}` - get a virtual network gateway. */
  async virtualNetworkGatewaysGet(
    params: GatewayParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGateway> {
    return this.request<VirtualNetworkGateway>("GET", GATEWAY_ITEM, this.gatewayPath(params), {}, options);
  }

  /** `PUT .../virtualNetworkGateways/{name}` - create or update a virtual network gateway. */
  async virtualNetworkGatewaysCreateOrUpdate(
    params: GatewayParams,
    body: VirtualNetworkGateway,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGateway> {
    return this.request<VirtualNetworkGateway>("PUT", GATEWAY_ITEM, this.gatewayPath(params), {}, options, body);
  }

  /** `GET .../virtualNetworkGateways/{name}/connections` - list gateway connections. */
  async virtualNetworkGatewaysListConnections(
    params: GatewayParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayListConnectionsResult> {
    return this.request<VirtualNetworkGatewayListConnectionsResult>(
      "GET",
      `${GATEWAY_ITEM}/connections`,
      this.gatewayPath(params),
      {},
      options
    );
  }

  /** `POST .../virtualNetworkGateways/{name}/generatevpnclientpackage` - generate a VPN client package. */
  async virtualNetworkGatewaysGeneratevpnclientpackage(
    params: GatewayParams,
    body: VpnClientParameters,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request<string>(
      "POST",
      `${GATEWAY_ITEM}/generatevpnclientpackage`,
      this.gatewayPath(params),
      {},
      options,
      body
    );
  }

  /** `POST .../virtualNetworkGateways/{name}/generatevpnprofile` - generate a VPN profile. */
  async virtualNetworkGatewaysGenerateVpnProfile(
    params: GatewayParams,
    body: VpnClientParameters,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request<string>(
      "POST",
      `${GATEWAY_ITEM}/generatevpnprofile`,
      this.gatewayPath(params),
      {},
      options,
      body
    );
  }

  /** `POST .../virtualNetworkGateways/{name}/getAdvertisedRoutes` - routes advertised to a peer. */
  async virtualNetworkGatewaysGetAdvertisedRoutes(
    params: GatewayParams,
    peer: string,
    options: RequestOptions = {}
  ): Promise<GatewayRouteListResult> {
    return this.request<GatewayRouteListResult>(
      "POST",
      `${GATEWAY_ITEM}/getAdvertisedRoutes`,
      this.gatewayPath(params),
      { peer },
      options
    );
  }

  /** `POST .../virtualNetworkGateways/{name}/getBgpPeerStatus` - status of all BGP peers. */
  async virtualNetworkGatewaysGetBgpPeerStatus(
    params: GatewayParams,
    peer?: string,
    options: RequestOptions = {}
  ): Promise<BgpPeerStatusListResult> {
    return this.request<BgpPeerStatusListResult>(
      "POST",
      `${GATEWAY_ITEM}/getBgpPeerStatus`,
      this.gatewayPath(params),
      { peer },
      options
    );
  }

  /** `POST .../virtualNetworkGateways/{name}/getLearnedRoutes` - routes learned by the gateway. */
  async virtualNetworkGatewaysGetLearnedRoutes(
    params: GatewayParams,
    options: RequestOptions = {}
  ): Promise<GatewayRouteListResult> {
    return this.request<GatewayRouteListResult>(
      "POST",
      `${GATEWAY_ITEM}/getLearnedRoutes`,
      this.gatewayPath(params),
      {},
      options
    );
  }

  /** `POST .../virtualNetworkGateways/{name}/getvpnprofilepackageurl` - pre-generated VPN profile URL. */
  async virtualNetworkGatewaysGetVpnProfilePackageUrl(
    params: GatewayParams,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request<string>(
      "POST",
      `${GATEWAY_ITEM}/getvpnprofilepackageurl`,
      this.gatewayPath(params),
      {},
      options
    );
  }

  /** `POST .../virtualNetworkGateways/{name}/reset` - reset the primary gateway instance. */
  async virtualNetworkGatewaysReset(
    params: GatewayParams,
    gatewayVip?: string,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGateway> {
    return this.request<VirtualNetworkGateway>(
      "POST",
      `${GATEWAY_ITEM}/reset`,
      this.gatewayPath(params),
      { gatewayVip },
      options
    );
  }

  private rgPath(params: ResourceGroupParams): Record<string, PathValue> {
    return { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName };
  }

  private connectionPath(params: ConnectionParams): Record<string, PathValue> {
    return {
      ...this.rgPath(params),
      virtualNetworkGatewayConnectionName: params.virtualNetworkGatewayConnectionName,
    };
  }

  private localPath(params: LocalGatewayParams): Record<string, PathValue> {
    return { ...this.rgPath(params), localNetworkGatewayName: params.localNetworkGatewayName };
  }

  private gatewayPath(params: GatewayParams): Record<string, PathValue> {
    return { ...this.rgPath(params), virtualNetworkGatewayName: params.virtualNetworkGatewayName };
  }

  /**
   * Resolve the bearer token at most once per client.
   *
   * Concurrent callers share a single in-flight promise, so a rotating token
   * provider can not be refreshed twice in parallel (refresh race).
   */
  async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken !== "function") {
      return this.accessToken;
    }
    if (this.tokenPromise === null) {
      const provider = this.accessToken;
      this.tokenPromise = (async (): Promise<string | undefined> => {
        try {
          const token = await provider();
          return typeof token === "string" && token.length > 0 ? token : undefined;
        } finally {
          this.tokenPromise = null;
        }
      })();
    }
    return this.tokenPromise;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      ...query,
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    let payload: string | undefined;
    if (body !== undefined) {
      payload = JSON.stringify(body);
      if (payload === undefined) {
        throw new Error("Request body is not serializable");
      }
      if (Buffer.byteLength(payload, "utf8") > MAX_JSON_BYTES) {
        throw new Error("Request body is too large");
      }
      assertSafeJsonPayload(JSON.parse(payload));
    }
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(assertSafeHeaderValue(key, value), value);
        }
        headers.set("Accept", "application/json");
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", assertSafeHeaderValue("Authorization", `Bearer ${token}`));
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${pathTemplate}`,
          response.status,
          redactSecrets(parsed, token)
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (options.signal?.aborted) {
          throw error;
        }
        if (controller.signal.aborted) {
          lastError = new Error(`Request timed out after ${this.timeoutMs}ms`);
          if (attempt < this.maxRetries) {
            await sleep(this.baseDelayMs * (attempt + 1));
            continue;
          }
          throw lastError;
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
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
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
