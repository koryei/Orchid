/**
 * Resource models and option types for the Azure Network Management SDK
 * (`apisguru-apis-azure.com-network-virtualnetworkgateway-2018-10-01-swagger`).
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Reference to another sub-resource. */
export interface SubResource {
  readonly id?: string;
}

/** Address space used by subnets of a virtual network. */
export interface AddressSpace {
  readonly addressPrefixes?: readonly string[];
}

/** BGP settings of a virtual network or local network gateway. */
export interface BgpSettings {
  readonly asn?: number;
  readonly bgpPeeringAddress?: string;
  readonly peerWeight?: number;
}

/** Tags-only patch payload accepted by the `UpdateTags` operations. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** An IPSec policy for a virtual network gateway connection. */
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

/** Properties of a local network gateway. */
export interface LocalNetworkGatewayPropertiesFormat {
  readonly localNetworkAddressSpace?: AddressSpace;
  readonly gatewayIpAddress?: string;
  readonly bgpSettings?: BgpSettings;
  readonly resourceGuid?: string;
  readonly provisioningState?: string;
}

/** A common class for general resource information. */
export interface LocalNetworkGateway {
  readonly properties: LocalNetworkGatewayPropertiesFormat;
  readonly etag?: string;
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Response for the ListLocalNetworkGateways operation. */
export interface LocalNetworkGatewayListResult {
  readonly value?: readonly LocalNetworkGateway[];
  readonly nextLink?: string;
}

/** SKU of a virtual network gateway. */
export interface VirtualNetworkGatewaySku {
  readonly name?: string;
  readonly tier?: string;
  readonly capacity?: number;
}

/** IP configuration of a virtual network gateway. */
export interface VirtualNetworkGatewayIPConfiguration extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: {
    readonly privateIPAllocationMethod?: string;
    readonly publicIPAddress?: SubResource;
    readonly subnet?: SubResource;
    readonly provisioningState?: string;
  };
}

/** VPN client configuration of a virtual network gateway. */
export interface VpnClientConfiguration {
  readonly vpnClientAddressPool?: AddressSpace;
  readonly vpnClientRootCertificates?: readonly SubResource[];
  readonly vpnClientRevokedCertificates?: readonly SubResource[];
  readonly vpnClientProtocols?: readonly string[];
  readonly vpnClientIpsecPolicies?: readonly IpsecPolicy[];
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
  readonly bgpSettings?: BgpSettings;
  readonly resourceGuid?: string;
  readonly provisioningState?: string;
}

/** A common class for general resource information. */
export interface VirtualNetworkGateway {
  readonly properties: VirtualNetworkGatewayPropertiesFormat;
  readonly etag?: string;
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Response for the ListVirtualNetworkGateways operation. */
export interface VirtualNetworkGatewayListResult {
  readonly value?: readonly VirtualNetworkGateway[];
  readonly nextLink?: string;
}

/** Health of one tunnel of a connection. */
export interface TunnelConnectionHealth {
  readonly tunnel?: string;
  readonly connectionStatus?: string;
  readonly ingressBytesTransferred?: number;
  readonly egressBytesTransferred?: number;
  readonly lastConnectionEstablishedUtcTime?: string;
}

/** Properties of a virtual network gateway connection. */
export interface VirtualNetworkGatewayConnectionPropertiesFormat {
  readonly authorizationKey?: string;
  readonly virtualNetworkGateway1: VirtualNetworkGateway;
  readonly virtualNetworkGateway2?: VirtualNetworkGateway;
  readonly localNetworkGateway2?: LocalNetworkGateway;
  readonly connectionType: string;
  readonly connectionProtocol?: string;
  readonly routingWeight?: number;
  readonly sharedKey?: string;
  readonly connectionStatus?: string;
  readonly tunnelConnectionStatus?: readonly TunnelConnectionHealth[];
  readonly egressBytesTransferred?: number;
  readonly ingressBytesTransferred?: number;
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
  readonly properties: VirtualNetworkGatewayConnectionPropertiesFormat;
  readonly etag?: string;
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Response for the ListVirtualNetworkGatewayConnections operation. */
export interface VirtualNetworkGatewayConnectionListResult {
  readonly value?: readonly VirtualNetworkGatewayConnection[];
  readonly nextLink?: string;
}

/** A connection entity returned by the gateway connections listing. */
export interface VirtualNetworkGatewayConnectionListEntity {
  readonly properties: VirtualNetworkGatewayConnectionPropertiesFormat;
  readonly etag?: string;
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Response for the ListConnections operation of a gateway. */
export interface VirtualNetworkGatewayListConnectionsResult {
  readonly value?: readonly VirtualNetworkGatewayConnectionListEntity[];
  readonly nextLink?: string;
}

/** Response for the connection shared key operations. */
export interface ConnectionSharedKey extends SubResource {
  readonly value: string;
}

/** Reset payload for a connection shared key. */
export interface ConnectionResetSharedKey {
  readonly keyLength: number;
}

/** Parameters for generating a VPN client package or profile. */
export interface VpnClientParameters {
  readonly authenticationMethod?: string;
  readonly clientRootCertificates?: readonly string[];
  readonly processorArchitecture?: string;
  readonly radiusServerAuthCertificate?: string;
}

/** IPSec parameters of a P2S connection. */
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

/** Parameters for the VPN device configuration script operation. */
export interface VpnDeviceScriptParameters {
  readonly vendor?: string;
  readonly deviceFamily?: string;
  readonly firmwareVersion?: string;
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

/** Response for the BGP peer status operation. */
export interface BgpPeerStatusListResult {
  readonly value?: readonly BgpPeerStatus[];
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

/** Response for the learned/advertised routes operations. */
export interface GatewayRouteListResult {
  readonly value?: readonly GatewayRoute[];
}

/** Body of an Azure resource-manager error response. */
export interface CloudErrorBody {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
  readonly details?: readonly CloudErrorBody[];
}

/** Azure resource-manager error envelope. */
export interface CloudError {
  readonly error?: CloudErrorBody;
}

/** Constructor options for the Azure Network Management client. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure subscription id used when a path parameter is not supplied. */
  subscriptionId?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token, or a (possibly async) token provider. */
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

/** Scope of a resource-group level operation. */
export type ResourceGroupParams = {
  readonly resourceGroupName: string;
  readonly subscriptionId?: string;
};

/** Scope of a virtual network gateway connection operation. */
export type ConnectionParams = ResourceGroupParams & {
  readonly virtualNetworkGatewayConnectionName: string;
};

/** Scope of a virtual network gateway operation. */
export type GatewayParams = ResourceGroupParams & {
  readonly virtualNetworkGatewayName: string;
};

/** Scope of a local network gateway operation. */
export type LocalGatewayParams = ResourceGroupParams & {
  readonly localNetworkGatewayName: string;
};
