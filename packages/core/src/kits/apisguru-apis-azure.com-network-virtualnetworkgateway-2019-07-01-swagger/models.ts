/**
 * ARM resource models of the Azure Virtual Network Gateway API.
 *
 * These are the TypeScript mirrors of the OpenAPI schemas; they are erased at
 * runtime and only shape the typed SDK surface.
 */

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
