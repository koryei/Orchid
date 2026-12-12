/**
 * Domain types of the Azure VirtualWAN management API plus the typed method
 * surface of the SDK. Every declaration is a type, so this module is erased at
 * build time and never reaches the shipped bundle.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Reference to another subresource. */
export interface SubResource {
  readonly id?: string;
}

/** Common Azure resource tags envelope used by PATCH operations. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** AddressSpace contains an array of IP address ranges. */
export interface AddressSpace {
  readonly addressPrefixes?: readonly string[];
}

/** BGP settings details. */
export interface BgpSettings {
  readonly asn?: number;
  readonly bgpPeeringAddress?: string;
  readonly peerWeight?: number;
}

/** List of properties of the device. */
export interface DeviceProperties {
  readonly deviceModel?: string;
  readonly deviceVendor?: string;
  readonly linkSpeedInMbps?: number;
}

/** Parameters for VpnClientConnectionHealth. */
export interface VpnClientConnectionHealth {
  readonly allocatedIpAddresses?: readonly string[];
  readonly totalEgressBytesTransferred?: number;
  readonly totalIngressBytesTransferred?: number;
  readonly vpnClientConnectionsCount?: number;
}

/** One IPSec policy configuration. */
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

/** Parameters for P2SVpnGateway. */
export interface P2SVpnGatewayProperties {
  readonly customRoutes?: AddressSpace;
  readonly p2SVpnServerConfiguration?: SubResource;
  readonly provisioningState?: string;
  readonly virtualHub?: SubResource;
  readonly vpnClientAddressPool?: AddressSpace;
  readonly vpnClientConnectionHealth?: VpnClientConnectionHealth;
  readonly vpnGatewayScaleUnit?: number;
}

/** P2SVpnGateway Resource. */
export interface P2SVpnGateway {
  readonly etag?: string;
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly properties?: P2SVpnGatewayProperties;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Result of the request to list P2SVpnGateways. */
export interface ListP2SVpnGatewaysResult {
  readonly nextLink?: string;
  readonly value?: readonly P2SVpnGateway[];
}

/** Vpn Client Parameters for package generation. */
export interface P2SVpnProfileParameters {
  readonly authenticationMethod?: string;
}

/** Vpn Profile Response for package generation. */
export interface VpnProfileResponse {
  readonly profileUrl?: string;
}

/** Parameters for VirtualHub. */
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

/** VirtualHub Resource. */
export interface VirtualHub {
  readonly etag?: string;
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly properties?: VirtualHubProperties;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Result of the request to list VirtualHubs. */
export interface ListVirtualHubsResult {
  readonly nextLink?: string;
  readonly value?: readonly VirtualHub[];
}

/** VirtualHub route. */
export interface VirtualHubRoute {
  readonly addressPrefixes?: readonly string[];
  readonly nextHopIpAddress?: string;
}

/** VirtualHub route table. */
export interface VirtualHubRouteTable {
  readonly routes?: readonly VirtualHubRoute[];
}

/** Parameters for HubVirtualNetworkConnection. */
export interface HubVirtualNetworkConnectionProperties {
  readonly allowHubToRemoteVnetTransit?: boolean;
  readonly allowRemoteVnetToUseHubVnetGateways?: boolean;
  readonly enableInternetSecurity?: boolean;
  readonly provisioningState?: string;
  readonly remoteVirtualNetwork?: SubResource;
}

/** HubVirtualNetworkConnection Resource. */
export interface HubVirtualNetworkConnection {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: HubVirtualNetworkConnectionProperties;
}

/** List of HubVirtualNetworkConnections and a URL nextLink. */
export interface ListHubVirtualNetworkConnectionsResult {
  readonly nextLink?: string;
  readonly value?: readonly HubVirtualNetworkConnection[];
}

/** Parameters for VirtualWAN. */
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

/** VirtualWAN Resource. */
export interface VirtualWAN {
  readonly etag?: string;
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly properties?: VirtualWanProperties;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Result of the request to list VirtualWANs. */
export interface ListVirtualWANsResult {
  readonly nextLink?: string;
  readonly value?: readonly VirtualWAN[];
}

/** Collection of SecurityProviders. */
export interface VirtualWanSecurityProvider {
  readonly name?: string;
  readonly type?: string;
  readonly url?: string;
}

/** Collection of SecurityProviders. */
export interface VirtualWanSecurityProviders {
  readonly supportedProviders?: readonly VirtualWanSecurityProvider[];
}

/** List of Vpn-Sites. */
export interface GetVpnSitesConfigurationRequest {
  readonly outputBlobSasUrl: string;
  readonly vpnSites?: readonly string[];
}

/** Parameters for P2SVpnServerConfiguration. */
export interface P2SVpnServerConfigurationProperties {
  readonly etag?: string;
  readonly name?: string;
  readonly p2SVpnGateways?: readonly SubResource[];
  readonly p2SVpnServerConfigRadiusClientRootCertificates?: readonly P2SVpnServerConfigRadiusClientRootCertificate[];
  readonly p2SVpnServerConfigRadiusServerRootCertificates?: readonly P2SVpnServerConfigRadiusServerRootCertificate[];
  readonly p2SVpnServerConfigVpnClientRevokedCertificates?: readonly P2SVpnServerConfigVpnClientRevokedCertificate[];
  readonly p2SVpnServerConfigVpnClientRootCertificates?: readonly P2SVpnServerConfigVpnClientRootCertificate[];
  readonly provisioningState?: string;
  readonly radiusServerAddress?: string;
  readonly radiusServerSecret?: string;
  readonly vpnClientIpsecPolicies?: readonly IpsecPolicy[];
  readonly vpnProtocols?: readonly string[];
}

/** P2SVpnServerConfiguration Resource. */
export interface P2SVpnServerConfiguration {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: P2SVpnServerConfigurationProperties;
}

/** Result of the request to list P2SVpnServerConfigurations. */
export interface ListP2SVpnServerConfigurationsResult {
  readonly nextLink?: string;
  readonly value?: readonly P2SVpnServerConfiguration[];
}

/** Radius client root certificate of P2SVpnServerConfiguration. */
export interface P2SVpnServerConfigRadiusClientRootCertificate {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: { readonly provisioningState?: string; readonly thumbprint?: string };
}

/** Radius server root certificate of P2SVpnServerConfiguration. */
export interface P2SVpnServerConfigRadiusServerRootCertificate {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties: { readonly provisioningState?: string; readonly publicCertData: string };
}

/** VPN client revoked certificate of P2SVpnServerConfiguration. */
export interface P2SVpnServerConfigVpnClientRevokedCertificate {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: { readonly provisioningState?: string; readonly thumbprint?: string };
}

/** VPN client root certificate of P2SVpnServerConfiguration. */
export interface P2SVpnServerConfigVpnClientRootCertificate {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties: { readonly provisioningState?: string; readonly publicCertData: string };
}

/** Parameters for VpnGateway. */
export interface VpnGatewayProperties {
  readonly bgpSettings?: BgpSettings;
  readonly connections?: readonly VpnConnection[];
  readonly provisioningState?: string;
  readonly virtualHub?: SubResource;
  readonly vpnGatewayScaleUnit?: number;
}

/** VpnGateway Resource. */
export interface VpnGateway {
  readonly etag?: string;
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly properties?: VpnGatewayProperties;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Result of the request to list VpnGateways. */
export interface ListVpnGatewaysResult {
  readonly nextLink?: string;
  readonly value?: readonly VpnGateway[];
}

/** Parameters for VpnConnection. */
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
  readonly useLocalAzureIpAddress?: boolean;
  readonly usePolicyBasedTrafficSelectors?: boolean;
  readonly vpnConnectionProtocolType?: string;
}

/** VpnConnection Resource. */
export interface VpnConnection {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: VpnConnectionProperties;
}

/** Result of the request to list VpnConnections. */
export interface ListVpnConnectionsResult {
  readonly nextLink?: string;
  readonly value?: readonly VpnConnection[];
}

/** Parameters for VpnSite. */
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

/** VpnSite Resource. */
export interface VpnSite {
  readonly etag?: string;
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly properties?: VpnSiteProperties;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Result of the request to list VpnSites. */
export interface ListVpnSitesResult {
  readonly nextLink?: string;
  readonly value?: readonly VpnSite[];
}

/** Constructor options for the VirtualWAN client. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2019-04-01`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** Single-flight OAuth refresh hook invoked once per 401 burst. */
  refreshToken?: (current: string) => Promise<string>;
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
