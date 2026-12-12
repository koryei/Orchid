/**
 * Model and option types of the Azure Network Management API
 * (`apisguru-apis-azure.com-network-virtualnetworkgateway-2019-04-01-swagger`).
 */
import type { FetchLike } from "./client";

export type { FetchLike, PathValue, QueryValue } from "./client";

/** Reference to another subresource. */
export interface SubResource {
  readonly id?: string;
}

/** Common Azure resource envelope. */
export interface Resource extends SubResource {
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Address space expressed as a list of CIDR blocks. */
export interface AddressSpace {
  readonly addressPrefixes?: readonly string[];
}

/** BGP settings of a gateway. */
export interface BgpSettings {
  readonly asn?: number;
  readonly bgpPeeringAddress?: string;
  readonly peerWeight?: number;
}

/** An IPSec policy applied to a gateway connection. */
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

/** Shared key of a virtual network gateway connection. */
export interface ConnectionSharedKey extends SubResource {
  readonly value: string;
}

/** Reset request payload for a connection shared key. */
export interface ConnectionResetSharedKey {
  readonly keyLength: number;
}

/** Parameters used to generate VPN client packages and profiles. */
export interface VpnClientParameters {
  readonly authenticationMethod?: string;
  readonly clientRootCertificates?: readonly string[];
  readonly processorArchitecture?: string;
  readonly radiusServerAuthCertificate?: string;
}

/** IPSec parameters of the P2S client of a gateway. */
export type VpnClientIPsecParameters = IpsecPolicy;

/** Parameters for the VPN device configuration script operation. */
export interface VpnDeviceScriptParameters {
  readonly deviceFamily?: string;
  readonly firmwareVersion?: string;
  readonly vendor?: string;
}

/** Properties of a local network gateway. */
export interface LocalNetworkGatewayPropertiesFormat {
  readonly bgpSettings?: BgpSettings;
  readonly gatewayIpAddress?: string;
  readonly localNetworkAddressSpace?: AddressSpace;
  readonly provisioningState?: string;
  readonly resourceGuid?: string;
}

/** A local network gateway resource. */
export interface LocalNetworkGateway extends Resource {
  readonly etag?: string;
  readonly properties: LocalNetworkGatewayPropertiesFormat;
}

/** List of local network gateways. */
export interface LocalNetworkGatewayListResult {
  readonly value?: readonly LocalNetworkGateway[];
  readonly nextLink?: string;
}

/** IP configuration of a virtual network gateway. */
export interface VirtualNetworkGatewayIPConfiguration extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: {
    readonly privateIPAllocationMethod?: string;
    readonly provisioningState?: string;
    readonly publicIPAddress?: SubResource;
    readonly subnet?: SubResource;
  };
}

/** SKU of a virtual network gateway. */
export interface VirtualNetworkGatewaySku {
  readonly capacity?: number;
  readonly name?: string;
  readonly tier?: string;
}

/** VPN client configuration of a virtual network gateway. */
export interface VpnClientConfiguration {
  readonly aadAudience?: string;
  readonly aadIssuer?: string;
  readonly aadTenant?: string;
  readonly radiusServerAddress?: string;
  readonly radiusServerSecret?: string;
  readonly vpnClientAddressPool?: AddressSpace;
  readonly vpnClientIpsecPolicies?: readonly IpsecPolicy[];
  readonly vpnClientProtocols?: readonly string[];
  readonly vpnClientRevokedCertificates?: readonly SubResource[];
  readonly vpnClientRootCertificates?: readonly SubResource[];
}

/** Properties of a virtual network gateway. */
export interface VirtualNetworkGatewayPropertiesFormat {
  readonly activeActive?: boolean;
  readonly bgpSettings?: BgpSettings;
  readonly customRoutes?: AddressSpace;
  readonly enableBgp?: boolean;
  readonly gatewayDefaultSite?: SubResource;
  readonly gatewayType?: string;
  readonly ipConfigurations?: readonly VirtualNetworkGatewayIPConfiguration[];
  readonly provisioningState?: string;
  readonly resourceGuid?: string;
  readonly sku?: VirtualNetworkGatewaySku;
  readonly vpnClientConfiguration?: VpnClientConfiguration;
  readonly vpnType?: string;
}

/** A virtual network gateway resource. */
export interface VirtualNetworkGateway extends Resource {
  readonly etag?: string;
  readonly properties: VirtualNetworkGatewayPropertiesFormat;
}

/** List of virtual network gateways. */
export interface VirtualNetworkGatewayListResult {
  readonly value?: readonly VirtualNetworkGateway[];
  readonly nextLink?: string;
}

/** Health of one tunnel of a connection. */
export interface TunnelConnectionHealth {
  readonly connectionStatus?: string;
  readonly egressBytesTransferred?: number;
  readonly ingressBytesTransferred?: number;
  readonly lastConnectionEstablishedUtcTime?: string;
  readonly tunnel?: string;
}

/** Properties of a virtual network gateway connection. */
export interface VirtualNetworkGatewayConnectionPropertiesFormat {
  readonly authorizationKey?: string;
  readonly connectionProtocol?: string;
  readonly connectionStatus?: string;
  readonly connectionType: string;
  readonly egressBytesTransferred?: number;
  readonly enableBgp?: boolean;
  readonly expressRouteGatewayBypass?: boolean;
  readonly ingressBytesTransferred?: number;
  readonly ipsecPolicies?: readonly IpsecPolicy[];
  readonly localNetworkGateway2?: LocalNetworkGateway;
  readonly peer?: SubResource;
  readonly provisioningState?: string;
  readonly resourceGuid?: string;
  readonly routingWeight?: number;
  readonly sharedKey?: string;
  readonly tunnelConnectionStatus?: readonly TunnelConnectionHealth[];
  readonly usePolicyBasedTrafficSelectors?: boolean;
  readonly virtualNetworkGateway1: VirtualNetworkGateway;
  readonly virtualNetworkGateway2?: VirtualNetworkGateway;
}

/** A virtual network gateway connection resource. */
export interface VirtualNetworkGatewayConnection extends Resource {
  readonly etag?: string;
  readonly properties: VirtualNetworkGatewayConnectionPropertiesFormat;
}

/** List of virtual network gateway connections. */
export interface VirtualNetworkGatewayConnectionListResult {
  readonly value?: readonly VirtualNetworkGatewayConnection[];
  readonly nextLink?: string;
}

/** Connection entry with a gateway reference instead of an embedded resource. */
export interface VirtualNetworkGatewayConnectionListEntity extends Resource {
  readonly etag?: string;
  readonly properties: {
    readonly authorizationKey?: string;
    readonly connectionProtocol?: string;
    readonly connectionStatus?: string;
    readonly connectionType: string;
    readonly egressBytesTransferred?: number;
    readonly enableBgp?: boolean;
    readonly expressRouteGatewayBypass?: boolean;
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
    readonly virtualNetworkGateway1: SubResource;
    readonly virtualNetworkGateway2?: SubResource;
  };
}

/** List of connections of one virtual network gateway. */
export interface VirtualNetworkGatewayListConnectionsResult {
  readonly value?: readonly VirtualNetworkGatewayConnectionListEntity[];
  readonly nextLink?: string;
}

/** One route known to a gateway. */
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

/** Health detail of one connected VPN client. */
export interface VpnClientConnectionHealthDetail {
  readonly egressBytesTransferred?: number;
  readonly egressPacketsTransferred?: number;
  readonly ingressBytesTransferred?: number;
  readonly ingressPacketsTransferred?: number;
  readonly maxBandwidth?: number;
  readonly maxPacketsPerSecond?: number;
  readonly privateIpAddress?: string;
  readonly publicIpAddress?: string;
  readonly vpnConnectionDuration?: number;
  readonly vpnConnectionId?: string;
  readonly vpnConnectionTime?: string;
  readonly vpnUserName?: string;
}

/** List of VPN client connection health details. */
export interface VpnClientConnectionHealthDetailListResult {
  readonly value?: readonly VpnClientConnectionHealthDetail[];
}

/** Tags payload accepted by PATCH operations. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** Constructor options for the SDK client. */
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

/** Parameters identifying one gateway connection. */
export interface ConnectionParams {
  readonly resourceGroupName: string;
  readonly virtualNetworkGatewayConnectionName: string;
}

/** Parameters identifying one local network gateway. */
export interface LocalNetworkGatewayParams {
  readonly resourceGroupName: string;
  readonly localNetworkGatewayName: string;
}

/** Parameters identifying one virtual network gateway. */
export interface VirtualNetworkGatewayParams {
  readonly resourceGroupName: string;
  readonly virtualNetworkGatewayName: string;
}
