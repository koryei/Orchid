/**
 * Data model of the Azure Virtual Network Gateway management API: the request
 * and response envelopes, the decoded payload type of every table-driven
 * operation and the client option bag.
 */
import type { QueryValue } from "./client-kit";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;
export type { QueryValue };

/** Reference to another sub-resource. */
export interface SubResource { readonly id?: string }
/** Tags payload used by the PATCH operations. */
export interface TagsObject { readonly tags?: Readonly<Record<string, string>> }
/** Common ARM resource envelope. */
export interface ResourceEnvelope {
  readonly etag?: string;
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}
/** BGP settings of a gateway or local network gateway. */
export interface BgpSettings { readonly asn?: number; readonly bgpPeeringAddress?: string; readonly peerWeight?: number }
/** Address space of a virtual or local network. */
export interface AddressSpace { readonly addressPrefixes?: readonly string[] }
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
/** P2S IPSec parameters of a virtual network gateway. */
export type VpnClientIPsecParameters = IpsecPolicy;
/** Tunnel health entry of a connection. */
export interface TunnelConnectionHealth {
  readonly connectionStatus?: string;
  readonly egressBytesTransferred?: number;
  readonly ingressBytesTransferred?: number;
  readonly lastConnectionEstablishedUtcTime?: string;
  readonly tunnel?: string;
}
/** Properties of a virtual network gateway connection. */
export interface VirtualNetworkGatewayConnectionProperties {
  readonly authorizationKey?: string;
  readonly connectionStatus?: string;
  readonly connectionType?: string;
  readonly egressBytesTransferred?: number;
  readonly enableBgp?: boolean;
  readonly ingressBytesTransferred?: number;
  readonly ipsecPolicies?: readonly IpsecPolicy[];
  readonly localNetworkGateway2?: SubResource;
  readonly peer?: SubResource;
  readonly provisioningState?: string;
  readonly resourceGuid?: string;
  readonly routingWeight?: number;
  readonly sharedKey?: string;
  readonly tunnelConnectionStatus?: readonly TunnelConnectionHealth[];
  readonly usePolicyBasedTrafficSelectors?: boolean;
  readonly virtualNetworkGateway1?: SubResource;
  readonly virtualNetworkGateway2?: SubResource;
}
/** A virtual network gateway connection. */
export interface VirtualNetworkGatewayConnection extends ResourceEnvelope {
  readonly properties?: VirtualNetworkGatewayConnectionProperties;
}
/** List of virtual network gateway connections. */
export interface VirtualNetworkGatewayConnectionListResult {
  readonly nextLink?: string;
  readonly value?: readonly VirtualNetworkGatewayConnection[];
}
/** Shared key of a connection. */
export interface ConnectionSharedKey { readonly value: string }
/** Reset payload for a connection shared key. */
export interface ConnectionResetSharedKey { readonly keyLength: number }
/** Parameters for the VPN device configuration script. */
export interface VpnDeviceScriptParameters {
  readonly deviceFamily?: string;
  readonly firmwareVersion?: string;
  readonly vendor?: string;
}
/** Properties of a local network gateway. */
export interface LocalNetworkGatewayProperties {
  readonly bgpSettings?: BgpSettings;
  readonly gatewayIpAddress?: string;
  readonly localNetworkAddressSpace?: AddressSpace;
  readonly provisioningState?: string;
  readonly resourceGuid?: string;
}
/** A local network gateway. */
export interface LocalNetworkGateway extends ResourceEnvelope {
  readonly properties?: LocalNetworkGatewayProperties;
}
/** List of local network gateways. */
export interface LocalNetworkGatewayListResult {
  readonly nextLink?: string;
  readonly value?: readonly LocalNetworkGateway[];
}
/** SKU of a virtual network gateway. */
export interface VirtualNetworkGatewaySku { readonly capacity?: number; readonly name?: string; readonly tier?: string }
/** VPN client configuration of a virtual network gateway. */
export interface VpnClientConfiguration {
  readonly radiusServerAddress?: string;
  readonly radiusServerSecret?: string;
  readonly vpnClientAddressPool?: AddressSpace;
  readonly vpnClientIpsecPolicies?: readonly IpsecPolicy[];
  readonly vpnClientProtocols?: readonly string[];
  readonly vpnClientRevokedCertificates?: readonly SubResource[];
  readonly vpnClientRootCertificates?: readonly SubResource[];
}
/** Properties of a virtual network gateway. */
export interface VirtualNetworkGatewayProperties {
  readonly activeActive?: boolean;
  readonly bgpSettings?: BgpSettings;
  readonly enableBgp?: boolean;
  readonly gatewayDefaultSite?: SubResource;
  readonly gatewayType?: string;
  readonly ipConfigurations?: readonly SubResource[];
  readonly provisioningState?: string;
  readonly resourceGuid?: string;
  readonly sku?: VirtualNetworkGatewaySku;
  readonly vpnClientConfiguration?: VpnClientConfiguration;
  readonly vpnType?: string;
}
/** A virtual network gateway. */
export interface VirtualNetworkGateway extends ResourceEnvelope {
  readonly properties?: VirtualNetworkGatewayProperties;
}
/** List of virtual network gateways. */
export interface VirtualNetworkGatewayListResult {
  readonly nextLink?: string;
  readonly value?: readonly VirtualNetworkGateway[];
}
/** List of connections attached to a gateway. */
export interface VirtualNetworkGatewayListConnectionsResult {
  readonly nextLink?: string;
  readonly value?: readonly VirtualNetworkGatewayConnection[];
}
/** Parameters used to generate a VPN client package or profile. */
export interface VpnClientParameters {
  readonly authenticationMethod?: string;
  readonly clientRootCertificates?: readonly string[];
  readonly processorArchitecture?: string;
  readonly radiusServerAuthCertificate?: string;
}
/** BGP peer status entry. */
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
export interface BgpPeerStatusListResult { readonly value?: readonly BgpPeerStatus[] }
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
export interface GatewayRouteListResult { readonly value?: readonly GatewayRoute[] }
/** Outcome of a long-running or body-optional operation. */
export interface OperationOutcome<T = unknown> {
  readonly status: number;
  readonly data?: T;
  readonly location?: string;
  readonly retryAfter?: string;
}
/** Supplies a bearer token, refreshed lazily with single-flight de-duplication. */
export type TokenProvider = () => Promise<string>;

/** Constructor options for the generated client. */
export interface ClientOptions {
  readonly baseUrl?: string;
  readonly apiVersion?: string;
  readonly token?: string;
  readonly tokenProvider?: TokenProvider;
  readonly headers?: Record<string, string>;
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
  readonly maxResponseBytes?: number;
  readonly fetch?: FetchLike;
}
/** Per-call options. */
export interface RequestOptions { readonly signal?: AbortSignal }
/** Options accepted by the internal transport. */
export interface CallOptions extends RequestOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
}

/** Decoded payload type of every table-driven operation. */
export interface OpResults {
  listConnections: VirtualNetworkGatewayConnectionListResult;
  deleteConnection: OperationOutcome;
  getConnection: VirtualNetworkGatewayConnection;
  updateConnectionTags: VirtualNetworkGatewayConnection;
  createOrUpdateConnection: VirtualNetworkGatewayConnection;
  getSharedKey: ConnectionSharedKey;
  setSharedKey: ConnectionSharedKey;
  resetSharedKey: OperationOutcome<ConnectionResetSharedKey>;
  vpnDeviceConfigurationScript: string;
  listLocalNetworkGateways: LocalNetworkGatewayListResult;
  deleteLocalNetworkGateway: OperationOutcome;
  getLocalNetworkGateway: LocalNetworkGateway;
  updateLocalNetworkGatewayTags: LocalNetworkGateway;
  createOrUpdateLocalNetworkGateway: LocalNetworkGateway;
  listGateways: VirtualNetworkGatewayListResult;
  deleteGateway: OperationOutcome;
  getGateway: VirtualNetworkGateway;
  updateGatewayTags: VirtualNetworkGateway;
  createOrUpdateGateway: VirtualNetworkGateway;
  listGatewayConnections: VirtualNetworkGatewayListConnectionsResult;
  generateVpnClientPackage: OperationOutcome<string>;
  generateVpnProfile: OperationOutcome<string>;
  getAdvertisedRoutes: OperationOutcome<GatewayRouteListResult>;
  getBgpPeerStatus: OperationOutcome<BgpPeerStatusListResult>;
  getLearnedRoutes: OperationOutcome<GatewayRouteListResult>;
  getVpnclientIpsecParameters: VpnClientIPsecParameters;
  getVpnProfilePackageUrl: OperationOutcome<string>;
  resetGateway: OperationOutcome<VirtualNetworkGateway>;
  setVpnclientIpsecParameters: OperationOutcome<VpnClientIPsecParameters>;
  supportedVpnDevices: string;
}

/** Every generated method name of {@link OpResults}. */
export type OpName = keyof OpResults;

/** One generated client method per table row: scope, then parameters, then request options. */
export type OpMethods = {
  [K in OpName]: (subscriptionId: string, resourceGroupName: string, ...rest: unknown[]) => Promise<OpResults[K]>;
};

/** Untyped dispatch signature the table loop writes into the instance. */
export type Dispatch = (subscriptionId: string, resourceGroupName: string, ...rest: unknown[]) => Promise<unknown>;
