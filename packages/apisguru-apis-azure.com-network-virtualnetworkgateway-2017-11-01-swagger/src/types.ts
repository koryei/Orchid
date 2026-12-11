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

/** Common ARM resource envelope fields shared by every resource in this API. */
export interface ResourceCommon {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
  readonly etag?: string;
}

/** Tags-only payload accepted by the PATCH operations. */
export interface TagsObject {
  tags?: Record<string, string>;
}

/** Reference to another ARM subresource. */
export interface SubResource {
  id?: string;
}

/** BGP settings details. */
export interface BgpSettings {
  asn?: number;
  bgpPeeringAddress?: string;
  peerWeight?: number;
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
  readonly provisioningState?: string;
  resourceGuid?: string;
}

/** A common class for general resource information. */
export interface LocalNetworkGateway extends ResourceCommon {
  properties: LocalNetworkGatewayPropertiesFormat;
}

/** Response for the ListLocalNetworkGateways API service call. */
export interface LocalNetworkGatewayListResult {
  readonly nextLink?: string;
  value?: LocalNetworkGateway[];
}

/** Gateway SKU details. */
export interface VirtualNetworkGatewaySku {
  capacity?: number;
  name?:
    | "Basic"
    | "HighPerformance"
    | "Standard"
    | "UltraPerformance"
    | "VpnGw1"
    | "VpnGw2"
    | "VpnGw3";
  tier?:
    | "Basic"
    | "HighPerformance"
    | "Standard"
    | "UltraPerformance"
    | "VpnGw1"
    | "VpnGw2"
    | "VpnGw3";
}

/** IP configuration of a virtual network gateway. */
export interface VirtualNetworkGatewayIPConfiguration extends SubResource {
  etag?: string;
  name?: string;
  properties?: {
    privateIPAllocationMethod?: "Static" | "Dynamic";
    readonly provisioningState?: string;
    publicIPAddress?: SubResource;
    subnet?: SubResource;
  };
}

/** VPN client configuration for a point-to-site client. */
export interface VpnClientConfiguration {
  radiusServerAddress?: string;
  radiusServerSecret?: string;
  vpnClientAddressPool?: AddressSpace;
  vpnClientProtocols?: ("IkeV2" | "SSTP")[];
  vpnClientRevokedCertificates?: VpnClientRevokedCertificate[];
  vpnClientRootCertificates?: VpnClientRootCertificate[];
}

/** VPN client revoked certificate of a virtual network gateway. */
export interface VpnClientRevokedCertificate extends SubResource {
  etag?: string;
  name?: string;
  properties?: {
    readonly provisioningState?: string;
    thumbprint?: string;
  };
}

/** VPN client root certificate of a virtual network gateway. */
export interface VpnClientRootCertificate extends SubResource {
  etag?: string;
  name?: string;
  properties: {
    readonly provisioningState?: string;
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
  readonly provisioningState?: string;
  resourceGuid?: string;
  sku?: VirtualNetworkGatewaySku;
  vpnClientConfiguration?: VpnClientConfiguration;
  vpnType?: "PolicyBased" | "RouteBased";
}

/** A common class for general resource information. */
export interface VirtualNetworkGateway extends ResourceCommon {
  properties: VirtualNetworkGatewayPropertiesFormat;
}

/** Response for the ListVirtualNetworkGateways API service call. */
export interface VirtualNetworkGatewayListResult {
  readonly nextLink?: string;
  value?: VirtualNetworkGateway[];
}

/** An IPSec Policy configuration for a virtual network gateway connection. */
export interface IpsecPolicy {
  dhGroup:
    | "None"
    | "DHGroup1"
    | "DHGroup2"
    | "DHGroup14"
    | "DHGroup2048"
    | "ECP256"
    | "ECP384"
    | "DHGroup24";
  ikeEncryption: "DES" | "DES3" | "AES128" | "AES192" | "AES256";
  ikeIntegrity: "MD5" | "SHA1" | "SHA256" | "SHA384";
  ipsecEncryption:
    | "None"
    | "DES"
    | "DES3"
    | "AES128"
    | "AES192"
    | "AES256"
    | "GCMAES128"
    | "GCMAES192"
    | "GCMAES256";
  ipsecIntegrity: "MD5" | "SHA1" | "SHA256" | "GCMAES128" | "GCMAES192" | "GCMAES256";
  pfsGroup: "None" | "PFS1" | "PFS2" | "PFS2048" | "ECP256" | "ECP384" | "PFS24";
  saDataSizeKilobytes: number;
  saLifeTimeSeconds: number;
}

/** A reference to a VirtualNetworkGateway or LocalNetworkGateway resource. */
export interface VirtualNetworkConnectionGatewayReference {
  id: string;
}

/** Tunnel connection health of one connection. */
export interface TunnelConnectionHealth {
  readonly connectionStatus?: "Unknown" | "Connecting" | "Connected" | "NotConnected";
  readonly egressBytesTransferred?: number;
  readonly ingressBytesTransferred?: number;
  readonly lastConnectionEstablishedUtcTime?: string;
  readonly tunnel?: string;
}

/** Virtual network gateway connection properties. */
export interface VirtualNetworkGatewayConnectionPropertiesFormat {
  authorizationKey?: string;
  readonly connectionStatus?: "Unknown" | "Connecting" | "Connected" | "NotConnected";
  connectionType: "IPsec" | "Vnet2Vnet" | "ExpressRoute" | "VPNClient";
  readonly egressBytesTransferred?: number;
  enableBgp?: boolean;
  readonly ingressBytesTransferred?: number;
  ipsecPolicies?: IpsecPolicy[];
  localNetworkGateway2?: LocalNetworkGateway;
  peer?: SubResource;
  readonly provisioningState?: string;
  resourceGuid?: string;
  routingWeight?: number;
  sharedKey?: string;
  readonly tunnelConnectionStatus?: TunnelConnectionHealth[];
  usePolicyBasedTrafficSelectors?: boolean;
  virtualNetworkGateway1: VirtualNetworkGateway;
  virtualNetworkGateway2?: VirtualNetworkGateway;
}

/** A common class for general resource information. */
export interface VirtualNetworkGatewayConnection extends ResourceCommon {
  properties: VirtualNetworkGatewayConnectionPropertiesFormat;
}

/** Response for the ListVirtualNetworkGatewayConnections API service call. */
export interface VirtualNetworkGatewayConnectionListResult {
  readonly nextLink?: string;
  value?: VirtualNetworkGatewayConnection[];
}

/** Virtual network gateway connection properties with gateway references. */
export interface VirtualNetworkGatewayConnectionListEntityPropertiesFormat {
  authorizationKey?: string;
  readonly connectionStatus?: "Unknown" | "Connecting" | "Connected" | "NotConnected";
  connectionType: "IPsec" | "Vnet2Vnet" | "ExpressRoute" | "VPNClient";
  readonly egressBytesTransferred?: number;
  enableBgp?: boolean;
  readonly ingressBytesTransferred?: number;
  ipsecPolicies?: IpsecPolicy[];
  localNetworkGateway2?: VirtualNetworkConnectionGatewayReference;
  peer?: SubResource;
  readonly provisioningState?: string;
  resourceGuid?: string;
  routingWeight?: number;
  sharedKey?: string;
  readonly tunnelConnectionStatus?: TunnelConnectionHealth[];
  usePolicyBasedTrafficSelectors?: boolean;
  virtualNetworkGateway1: VirtualNetworkConnectionGatewayReference;
  virtualNetworkGateway2?: VirtualNetworkConnectionGatewayReference;
}

/** A connection entity returned by the PATCH tags operation. */
export interface VirtualNetworkGatewayConnectionListEntity extends ResourceCommon {
  properties: VirtualNetworkGatewayConnectionListEntityPropertiesFormat;
}

/** Response for the VirtualNetworkGatewayListConnections API service call. */
export interface VirtualNetworkGatewayListConnectionsResult {
  readonly nextLink?: string;
  value?: VirtualNetworkGatewayConnectionListEntity[];
}

/** Response for GetConnectionSharedKey API service call. */
export interface ConnectionSharedKey {
  value: string;
}

/** The virtual network connection reset shared key. */
export interface ConnectionResetSharedKey {
  keyLength: number;
}

/** BGP peer status details. */
export interface BgpPeerStatus {
  readonly asn?: number;
  readonly connectedDuration?: string;
  readonly localAddress?: string;
  readonly messagesReceived?: number;
  readonly messagesSent?: number;
  readonly neighbor?: string;
  readonly routesReceived?: number;
  readonly state?: "Unknown" | "Stopped" | "Idle" | "Connecting" | "Connected";
}

/** Response for the ListBgpPeerStatus API service call. */
export interface BgpPeerStatusListResult {
  value?: BgpPeerStatus[];
}

/** Gateway routing details. */
export interface GatewayRoute {
  readonly asPath?: string;
  readonly localAddress?: string;
  readonly network?: string;
  readonly nextHop?: string;
  readonly origin?: string;
  readonly sourcePeer?: string;
  readonly weight?: number;
}

/** List of virtual network gateway routes. */
export interface GatewayRouteListResult {
  value?: GatewayRoute[];
}

/** VPN client parameters for package generation. */
export interface VpnClientParameters {
  authenticationMethod?: "EAPTLS" | "EAPMSCHAPv2";
  clientRootCertificates?: string[];
  processorArchitecture?: "Amd64" | "X86";
  radiusServerAuthCertificate?: string;
}

/** VPN device configuration script generation parameters. */
export interface VpnDeviceScriptParameters {
  deviceFamily?: string;
  firmwareVersion?: string;
  vendor?: string;
}

/** Constructor options for the SDK client. */
export interface ClientOptions {
  baseUrl?: string;
  apiVersion?: string;
  accessToken?: string;
  tokenProvider?: () => Promise<string>;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Path parameters shared by every operation of the resource-group scope. */
export interface ResourceGroupParams {
  subscriptionId: string;
  resourceGroupName: string;
  apiVersion?: string;
}

/** Path parameters identifying one virtual network gateway connection. */
export interface ConnectionParams extends ResourceGroupParams {
  virtualNetworkGatewayConnectionName: string;
}

/** Path parameters identifying one local network gateway. */
export interface LocalNetworkGatewayParams extends ResourceGroupParams {
  localNetworkGatewayName: string;
}

/** Path parameters identifying one virtual network gateway. */
export interface VirtualNetworkGatewayParams extends ResourceGroupParams {
  virtualNetworkGatewayName: string;
}

/** Query parameters accepted by `getAdvertisedRoutes`. */
export interface GetAdvertisedRoutesParams extends VirtualNetworkGatewayParams {
  peer: string;
}

/** Query parameters accepted by `getBgpPeerStatus`. */
export interface GetBgpPeerStatusParams extends VirtualNetworkGatewayParams {
  peer?: string;
}

/** Query parameters accepted by `reset`. */
export interface ResetParams extends VirtualNetworkGatewayParams {
  gatewayVip?: string;
}
