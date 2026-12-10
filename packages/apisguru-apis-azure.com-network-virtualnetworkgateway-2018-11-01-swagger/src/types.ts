/**
 * Typed data model for the Azure Network Management API (2018-11-01),
 * virtual network gateway surface. Shapes mirror `components.schemas` of the
 * published OpenAPI document.
 */

/** Common Azure resource envelope fields. */
export interface ResourceBase {
  id?: string;
  location?: string;
  name?: string;
  tags?: Record<string, string>;
  type?: string;
}

/** A reference to another Azure subresource. */
export interface SubResource {
  id?: string;
}

/** Tags-only body accepted by the PATCH operations. */
export interface TagsObject {
  tags?: Record<string, string>;
}

/** BGP settings details. */
export interface BgpSettings {
  asn?: number;
  bgpPeeringAddress?: string;
  peerWeight?: number;
}

/** Gateway connection protocol. */
export type ConnectionProtocol = "IKEv2" | "IKEv1";

/** The virtual network connection reset shared key payload. */
export interface ConnectionResetSharedKey {
  keyLength: number;
}

/** Response for GetConnectionSharedKey. */
export interface ConnectionSharedKey extends SubResource {
  value: string;
}

/** Gateway routing details. */
export interface GatewayRoute {
  asPath?: string;
  localAddress?: string;
  network?: string;
  nextHop?: string;
  origin?: string;
  sourcePeer?: string;
  weight?: number;
}

/** List of virtual network gateway routes. */
export interface GatewayRouteListResult {
  value?: GatewayRoute[];
}

/** An IPSec policy configuration for a connection. */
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

/** Address space of a virtual network. */
export interface AddressSpace {
  addressPrefixes?: string[];
}

/** Local network gateway properties. */
export interface LocalNetworkGatewayPropertiesFormat {
  bgpSettings?: BgpSettings;
  gatewayIpAddress?: string;
  localNetworkAddressSpace?: AddressSpace;
  provisioningState?: string;
  resourceGuid?: string;
}

/** A common class for general resource information. */
export interface LocalNetworkGateway extends ResourceBase {
  etag?: string;
  properties: LocalNetworkGatewayPropertiesFormat;
}

/** Response for ListLocalNetworkGateways. */
export interface LocalNetworkGatewayListResult {
  nextLink?: string;
  value?: LocalNetworkGateway[];
}

/** Tunnel connection health status. */
export interface TunnelConnectionHealth {
  connectionStatus?: "Unknown" | "Connecting" | "Connected" | "NotConnected";
  egressBytesTransferred?: number;
  ingressBytesTransferred?: number;
  lastConnectionEstablishedUtcTime?: string;
  tunnel?: string;
}

/** Virtual network gateway connection properties. */
export interface VirtualNetworkGatewayConnectionPropertiesFormat {
  authorizationKey?: string;
  connectionProtocol?: ConnectionProtocol;
  connectionStatus?: "Unknown" | "Connecting" | "Connected" | "NotConnected";
  connectionType: "IPsec" | "Vnet2Vnet" | "ExpressRoute" | "VPNClient";
  egressBytesTransferred?: number;
  enableBgp?: boolean;
  expressRouteGatewayBypass?: boolean;
  ingressBytesTransferred?: number;
  ipsecPolicies?: IpsecPolicy[];
  localNetworkGateway2?: LocalNetworkGateway;
  peer?: SubResource;
  provisioningState?: string;
  resourceGuid?: string;
  routingWeight?: number;
  sharedKey?: string;
  tunnelConnectionStatus?: TunnelConnectionHealth[];
  usePolicyBasedTrafficSelectors?: boolean;
  virtualNetworkGateway1: VirtualNetworkGateway;
  virtualNetworkGateway2?: VirtualNetworkGateway;
}

/** A common class for general resource information. */
export interface VirtualNetworkGatewayConnection extends ResourceBase {
  etag?: string;
  properties: VirtualNetworkGatewayConnectionPropertiesFormat;
}

/** Response for ListVirtualNetworkGatewayConnections. */
export interface VirtualNetworkGatewayConnectionListResult {
  nextLink?: string;
  value?: VirtualNetworkGatewayConnection[];
}

/** A reference to a VirtualNetworkGateway or LocalNetworkGateway resource. */
export interface VirtualNetworkConnectionGatewayReference {
  id: string;
}

/** Connection properties as returned by the gateway connections listing. */
export interface VirtualNetworkGatewayConnectionListEntityPropertiesFormat {
  authorizationKey?: string;
  connectionProtocol?: ConnectionProtocol;
  connectionStatus?: "Unknown" | "Connecting" | "Connected" | "NotConnected";
  connectionType: "IPsec" | "Vnet2Vnet" | "ExpressRoute" | "VPNClient";
  egressBytesTransferred?: number;
  enableBgp?: boolean;
  expressRouteGatewayBypass?: boolean;
  ingressBytesTransferred?: number;
  ipsecPolicies?: IpsecPolicy[];
  localNetworkGateway2?: VirtualNetworkConnectionGatewayReference;
  peer?: SubResource;
  provisioningState?: string;
  resourceGuid?: string;
  routingWeight?: number;
  sharedKey?: string;
  tunnelConnectionStatus?: TunnelConnectionHealth[];
  usePolicyBasedTrafficSelectors?: boolean;
  virtualNetworkGateway1: VirtualNetworkConnectionGatewayReference;
  virtualNetworkGateway2?: VirtualNetworkConnectionGatewayReference;
}

/** A connection entity used by the gateway connections listing. */
export interface VirtualNetworkGatewayConnectionListEntity extends ResourceBase {
  etag?: string;
  properties: VirtualNetworkGatewayConnectionListEntityPropertiesFormat;
}

/** IP configuration for a virtual network gateway. */
export interface VirtualNetworkGatewayIPConfiguration extends SubResource {
  etag?: string;
  name?: string;
  properties?: {
    privateIPAllocationMethod?: "Static" | "Dynamic";
    provisioningState?: string;
    publicIPAddress?: SubResource;
    subnet?: SubResource;
  };
}

/** VirtualNetworkGatewaySku details. */
export interface VirtualNetworkGatewaySku {
  capacity?: number;
  name?: string;
  tier?: string;
}

/** VPN client configuration for P2S clients. */
export interface VpnClientConfiguration {
  radiusServerAddress?: string;
  radiusServerSecret?: string;
  vpnClientAddressPool?: AddressSpace;
  vpnClientIpsecPolicies?: IpsecPolicy[];
  vpnClientProtocols?: ("IkeV2" | "SSTP" | "OpenVPN")[];
  vpnClientRevokedCertificates?: VpnClientRevokedCertificate[];
  vpnClientRootCertificates?: VpnClientRootCertificate[];
}

/** VPN client revoked certificate. */
export interface VpnClientRevokedCertificate extends SubResource {
  etag?: string;
  name?: string;
  properties?: {
    provisioningState?: string;
    thumbprint?: string;
  };
}

/** VPN client root certificate. */
export interface VpnClientRootCertificate extends SubResource {
  etag?: string;
  name?: string;
  properties: {
    provisioningState?: string;
    publicCertData: string;
  };
}

/** Virtual network gateway properties. */
export interface VirtualNetworkGatewayPropertiesFormat {
  activeActive?: boolean;
  bgpSettings?: BgpSettings;
  enableBgp?: boolean;
  gatewayDefaultSite?: SubResource;
  gatewayType?: "Vpn" | "ExpressRoute";
  ipConfigurations?: VirtualNetworkGatewayIPConfiguration[];
  provisioningState?: string;
  resourceGuid?: string;
  sku?: VirtualNetworkGatewaySku;
  vpnClientConfiguration?: VpnClientConfiguration;
  vpnType?: "PolicyBased" | "RouteBased";
}

/** A common class for general resource information. */
export interface VirtualNetworkGateway extends ResourceBase {
  etag?: string;
  properties: VirtualNetworkGatewayPropertiesFormat;
}

/** Response for ListVirtualNetworkGateways. */
export interface VirtualNetworkGatewayListResult {
  nextLink?: string;
  value?: VirtualNetworkGateway[];
}

/** Response for VirtualNetworkGatewayListConnections. */
export interface VirtualNetworkGatewayListConnectionsResult {
  nextLink?: string;
  value?: VirtualNetworkGatewayConnectionListEntity[];
}

/** BGP peer status details. */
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

/** Response for the BGP peer status API call. */
export interface BgpPeerStatusListResult {
  value?: BgpPeerStatus[];
}

/** An IPSec parameters set for a P2S connection. */
export interface VpnClientIPsecParameters {
  dhGroup: string;
  ikeEncryption: string;
  ikeIntegrity: string;
  ipsecEncryption: string;
  ipsecIntegrity: string;
  pfsGroup: string;
  saDataSizeKilobytes: number;
  saLifeTimeSeconds: number;
}

/** Vpn client parameters for package generation. */
export interface VpnClientParameters {
  authenticationMethod?: "EAPTLS" | "EAPMSCHAPv2";
  clientRootCertificates?: string[];
  processorArchitecture?: "Amd64" | "X86";
  radiusServerAuthCertificate?: string;
}

/** Vpn device configuration script generation parameters. */
export interface VpnDeviceScriptParameters {
  deviceFamily?: string;
  firmwareVersion?: string;
  vendor?: string;
}

/** Azure error envelope returned for non-2xx responses. */
export interface AzureErrorBody {
  error?: {
    code?: string;
    message?: string;
  };
}
