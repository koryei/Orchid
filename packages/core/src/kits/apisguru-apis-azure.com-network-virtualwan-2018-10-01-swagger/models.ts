/**
 * Resource models of the Azure VirtualWAN management API: the shapes the
 * generated SDK methods return and accept.
 */

/** Reference to another Azure subresource. */
export interface SubResource {
  readonly id?: string;
}

/** Tags object used by PATCH operations. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** Common resource envelope shared by every Azure resource. */
export interface ResourceEnvelope extends SubResource {
  readonly etag?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Address space of a virtual network or gateway pool. */
export interface AddressSpace {
  readonly addressPrefixes?: readonly string[];
}

/** BGP settings of a gateway or site. */
export interface BgpSettings {
  readonly asn?: number;
  readonly bgpPeeringAddress?: string;
  readonly peerWeight?: number;
}

/** Device properties of a VpnSite. */
export interface DeviceProperties {
  readonly deviceModel?: string;
  readonly deviceVendor?: string;
  readonly linkSpeedInMbps?: number;
}

/** An IPSec policy configuration. */
export interface IpsecPolicy {
  readonly dhGroup: string;
  readonly ikeEncryption: string;
  readonly ikeIntegrity: string;
  readonly ipsecEncryption: string;
  readonly ipsecIntegrity: string;
  readonly pfsGroup: string;
  readonly saDataSizeKilobytes: number;
  readonly saLifeTimeSeconds: number;
}

/** Connection health of a P2S VPN gateway. */
export interface VpnClientConnectionHealth {
  readonly allocatedIpAddresses?: readonly string[];
  readonly totalEgressBytesTransferred?: number;
  readonly totalIngressBytesTransferred?: number;
  readonly vpnClientConnectionsCount?: number;
}

/** Properties of a P2SVpnGateway. */
export interface P2SVpnGatewayProperties {
  readonly p2SVpnServerConfiguration?: SubResource;
  readonly provisioningState?: string;
  readonly virtualHub?: SubResource;
  readonly vpnClientAddressPool?: AddressSpace;
  readonly vpnClientConnectionHealth?: VpnClientConnectionHealth;
  readonly vpnGatewayScaleUnit?: number;
}

/** A point-to-site VPN gateway resource. */
export interface P2SVpnGateway extends ResourceEnvelope {
  readonly properties?: P2SVpnGatewayProperties;
}

/** Result of listing P2SVpnGateways. */
export interface ListP2SVpnGatewaysResult {
  readonly nextLink?: string;
  readonly value?: readonly P2SVpnGateway[];
}

/** Parameters used to generate a P2S VPN profile. */
export interface P2SVpnProfileParameters {
  readonly authenticationMethod?: "EAPTLS" | "EAPMSCHAPv2";
}

/** VPN profile package response. */
export interface VpnProfileResponse {
  readonly profileUrl?: string;
}

/** Virtual hub route entry. */
export interface VirtualHubRoute {
  readonly addressPrefixes?: readonly string[];
  readonly nextHopIpAddress?: string;
}

/** Virtual hub route table. */
export interface VirtualHubRouteTable {
  readonly routes?: readonly VirtualHubRoute[];
}

/** Properties of a VirtualHub. */
export interface VirtualHubProperties {
  readonly addressPrefix?: string;
  readonly expressRouteGateway?: SubResource;
  readonly p2SVpnGateway?: SubResource;
  readonly provisioningState?: string;
  readonly routeTable?: VirtualHubRouteTable;
  readonly virtualNetworkConnections?: readonly HubVirtualNetworkConnection[];
  readonly virtualWan?: SubResource;
  readonly vpnGateway?: SubResource;
}

/** A VirtualHub resource. */
export interface VirtualHub extends ResourceEnvelope {
  readonly properties?: VirtualHubProperties;
}

/** Result of listing VirtualHubs. */
export interface ListVirtualHubsResult {
  readonly nextLink?: string;
  readonly value?: readonly VirtualHub[];
}

/** Properties of a HubVirtualNetworkConnection. */
export interface HubVirtualNetworkConnectionProperties {
  readonly allowHubToRemoteVnetTransit?: boolean;
  readonly allowRemoteVnetToUseHubVnetGateways?: boolean;
  readonly enableInternetSecurity?: boolean;
  readonly provisioningState?: string;
  readonly remoteVirtualNetwork?: SubResource;
}

/** A hub virtual network connection resource. */
export interface HubVirtualNetworkConnection extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: HubVirtualNetworkConnectionProperties;
}

/** Result of listing HubVirtualNetworkConnections. */
export interface ListHubVirtualNetworkConnectionsResult {
  readonly nextLink?: string;
  readonly value?: readonly HubVirtualNetworkConnection[];
}

/** Properties of a VirtualWAN. */
export interface VirtualWanProperties {
  readonly allowBranchToBranchTraffic?: boolean;
  readonly allowVnetToVnetTraffic?: boolean;
  readonly disableVpnEncryption?: boolean;
  readonly office365LocalBreakoutCategory?: string;
  readonly p2SVpnServerConfigurations?: readonly P2SVpnServerConfiguration[];
  readonly provisioningState?: string;
  readonly securityProviderName?: string;
  readonly virtualHubs?: readonly SubResource[];
  readonly vpnSites?: readonly SubResource[];
}

/** A VirtualWAN resource. */
export interface VirtualWAN extends ResourceEnvelope {
  readonly properties?: VirtualWanProperties;
}

/** Result of listing VirtualWANs. */
export interface ListVirtualWANsResult {
  readonly nextLink?: string;
  readonly value?: readonly VirtualWAN[];
}

/** One security provider supported by a VirtualWAN. */
export interface VirtualWanSecurityProvider {
  readonly name?: string;
  readonly type?: "External" | "Native";
  readonly url?: string;
}

/** Collection of security providers. */
export interface VirtualWanSecurityProviders {
  readonly supportedProviders?: readonly VirtualWanSecurityProvider[];
}

/** Request payload for downloading VpnSite configurations. */
export interface GetVpnSitesConfigurationRequest {
  readonly outputBlobSasUrl?: string;
  readonly vpnSites?: readonly string[];
}

/** A certificate attached to a P2SVpnServerConfiguration. */
export interface P2SVpnServerConfigCertificate extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: {
    readonly provisioningState?: string;
    readonly publicCertData?: string;
    readonly thumbprint?: string;
  };
}

/** Properties of a P2SVpnServerConfiguration. */
export interface P2SVpnServerConfigurationProperties {
  readonly etag?: string;
  readonly name?: string;
  readonly p2SVpnGateways?: readonly SubResource[];
  readonly p2SVpnServerConfigRadiusClientRootCertificates?: readonly P2SVpnServerConfigCertificate[];
  readonly p2SVpnServerConfigRadiusServerRootCertificates?: readonly P2SVpnServerConfigCertificate[];
  readonly p2SVpnServerConfigVpnClientRevokedCertificates?: readonly P2SVpnServerConfigCertificate[];
  readonly p2SVpnServerConfigVpnClientRootCertificates?: readonly P2SVpnServerConfigCertificate[];
  readonly provisioningState?: string;
  readonly radiusServerAddress?: string;
  readonly radiusServerSecret?: string;
  readonly vpnClientIpsecPolicies?: readonly IpsecPolicy[];
  readonly vpnProtocols?: readonly ("IkeV2" | "OpenVPN")[];
}

/** A P2SVpnServerConfiguration resource. */
export interface P2SVpnServerConfiguration extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: P2SVpnServerConfigurationProperties;
}

/** Result of listing P2SVpnServerConfigurations. */
export interface ListP2SVpnServerConfigurationsResult {
  readonly nextLink?: string;
  readonly value?: readonly P2SVpnServerConfiguration[];
}

/** Properties of a VpnConnection. */
export interface VpnConnectionProperties {
  readonly connectionBandwidth?: number;
  readonly connectionStatus?: string;
  readonly egressBytesTransferred?: number;
  readonly enableBgp?: boolean;
  readonly enableInternetSecurity?: boolean;
  readonly enableRateLimiting?: boolean;
  readonly ingressBytesTransferred?: number;
  readonly ipsecPolicies?: readonly IpsecPolicy[];
  readonly provisioningState?: string;
  readonly remoteVpnSite?: SubResource;
  readonly routingWeight?: number;
  readonly sharedKey?: string;
  readonly vpnConnectionProtocolType?: "IKEv2" | "IKEv1";
}

/** A VPN connection resource. */
export interface VpnConnection extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: VpnConnectionProperties;
}

/** Result of listing VpnConnections. */
export interface ListVpnConnectionsResult {
  readonly nextLink?: string;
  readonly value?: readonly VpnConnection[];
}

/** Properties of a VpnGateway. */
export interface VpnGatewayProperties {
  readonly bgpSettings?: BgpSettings;
  readonly connections?: readonly VpnConnection[];
  readonly provisioningState?: string;
  readonly virtualHub?: SubResource;
  readonly vpnGatewayScaleUnit?: number;
}

/** A VPN gateway resource. */
export interface VpnGateway extends ResourceEnvelope {
  readonly properties?: VpnGatewayProperties;
}

/** Result of listing VpnGateways. */
export interface ListVpnGatewaysResult {
  readonly nextLink?: string;
  readonly value?: readonly VpnGateway[];
}

/** Properties of a VpnSite. */
export interface VpnSiteProperties {
  readonly addressSpace?: AddressSpace;
  readonly bgpProperties?: BgpSettings;
  readonly deviceProperties?: DeviceProperties;
  readonly ipAddress?: string;
  readonly isSecuritySite?: boolean;
  readonly provisioningState?: string;
  readonly siteKey?: string;
  readonly virtualWan?: SubResource;
}

/** A VPN site resource. */
export interface VpnSite extends ResourceEnvelope {
  readonly properties?: VpnSiteProperties;
}

/** Result of listing VpnSites. */
export interface ListVpnSitesResult {
  readonly nextLink?: string;
  readonly value?: readonly VpnSite[];
}

/** Error payload returned by the ARM error envelope. */
export interface ErrorDefinition {
  readonly code?: string;
  readonly details?: readonly { code?: string; message?: string; target?: string }[];
  readonly innerError?: string;
  readonly message?: string;
  readonly target?: string;
}
