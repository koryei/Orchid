/**
 * Zero-dependency TypeScript SDK for the Azure VirtualWAN REST API
 * (`apisguru-apis-azure.com-network-virtualwan-2019-07-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUB = "/subscriptions/{subscriptionId}";
const RG = `${SUB}/resourceGroups/{resourceGroupName}`;
const NET = `${RG}/providers/Microsoft.Network`;
const SUB_NET = `${SUB}/providers/Microsoft.Network`;
const P2S = `${NET}/p2svpnGateways`;
const HUB = `${NET}/virtualHubs`;
const WAN = `${NET}/virtualWans`;
const GW = `${NET}/vpnGateways`;
const SITE = `${NET}/vpnSites`;
const WAN_NAME = `${WAN}/{virtualWANName}`;
const P2S_CFG = `${WAN}/{virtualWanName}/p2sVpnServerConfigurations/{p2SVpnServerConfigurationName}`;
const HUBS = `${HUB}/{virtualHubName}`;
const CONNS = `${GW}/{gatewayName}/vpnConnections/{connectionName}`;
const SITE_NAME = `${SITE}/{vpnSiteName}`;

type Route = readonly [method: string, path: string, operationId: string];

const SUB_ROUTES: readonly Route[] = [
  ["GET", "p2svpnGateways", "P2sVpnGateways_List"],
  ["GET", "virtualHubs", "VirtualHubs_List"],
  ["GET", "virtualWans", "VirtualWans_List"],
  ["GET", "vpnGateways", "VpnGateways_List"],
  ["GET", "vpnSites", "VpnSites_List"],
];

const RG_ROUTES: readonly Route[] = [
  ["GET", "p2svpnGateways", "P2sVpnGateways_ListByResourceGroup"],
  ["DELETE", "p2svpnGateways/{gatewayName}", "P2sVpnGateways_Delete"],
  ["GET", "p2svpnGateways/{gatewayName}", "P2sVpnGateways_Get"],
  ["PATCH", "p2svpnGateways/{gatewayName}", "P2sVpnGateways_UpdateTags"],
  ["PUT", "p2svpnGateways/{gatewayName}", "P2sVpnGateways_CreateOrUpdate"],
  ["POST", "p2svpnGateways/{gatewayName}/generatevpnprofile", "P2sVpnGateways_GenerateVpnProfile"],
  ["POST", "p2svpnGateways/{gatewayName}/getP2sVpnConnectionHealth", "P2sVpnGateways_GetP2sVpnConnectionHealth"],
  ["GET", "virtualHubs", "VirtualHubs_ListByResourceGroup"],
  ["DELETE", "virtualHubs/{virtualHubName}", "VirtualHubs_Delete"],
  ["GET", "virtualHubs/{virtualHubName}", "VirtualHubs_Get"],
  ["PATCH", "virtualHubs/{virtualHubName}", "VirtualHubs_UpdateTags"],
  ["PUT", "virtualHubs/{virtualHubName}", "VirtualHubs_CreateOrUpdate"],
  ["GET", "virtualHubs/{virtualHubName}/hubVirtualNetworkConnections", "HubVirtualNetworkConnections_List"],
  ["GET", "virtualHubs/{virtualHubName}/hubVirtualNetworkConnections/{connectionName}", "HubVirtualNetworkConnections_Get"],
  ["GET", "virtualWans", "VirtualWans_ListByResourceGroup"],
  ["DELETE", "virtualWans/{VirtualWANName}", "VirtualWans_Delete"],
  ["GET", "virtualWans/{VirtualWANName}", "VirtualWans_Get"],
  ["PATCH", "virtualWans/{VirtualWANName}", "VirtualWans_UpdateTags"],
  ["PUT", "virtualWans/{VirtualWANName}", "VirtualWans_CreateOrUpdate"],
  ["GET", "virtualWans/{virtualWANName}/supportedSecurityProviders", "SupportedSecurityProviders"],
  ["POST", "virtualWans/{virtualWANName}/vpnConfiguration", "VpnSitesConfiguration_Download"],
  ["GET", "virtualWans/{virtualWanName}/p2sVpnServerConfigurations", "P2sVpnServerConfigurations_ListByVirtualWan"],
  ["DELETE", "virtualWans/{virtualWanName}/p2sVpnServerConfigurations/{p2SVpnServerConfigurationName}", "P2sVpnServerConfigurations_Delete"],
  ["GET", "virtualWans/{virtualWanName}/p2sVpnServerConfigurations/{p2SVpnServerConfigurationName}", "P2sVpnServerConfigurations_Get"],
  ["PUT", "virtualWans/{virtualWanName}/p2sVpnServerConfigurations/{p2SVpnServerConfigurationName}", "P2sVpnServerConfigurations_CreateOrUpdate"],
  ["GET", "vpnGateways", "VpnGateways_ListByResourceGroup"],
  ["DELETE", "vpnGateways/{gatewayName}", "VpnGateways_Delete"],
  ["GET", "vpnGateways/{gatewayName}", "VpnGateways_Get"],
  ["PATCH", "vpnGateways/{gatewayName}", "VpnGateways_UpdateTags"],
  ["PUT", "vpnGateways/{gatewayName}", "VpnGateways_CreateOrUpdate"],
  ["POST", "vpnGateways/{gatewayName}/reset", "VpnGateways_Reset"],
  ["GET", "vpnGateways/{gatewayName}/vpnConnections", "VpnConnections_ListByVpnGateway"],
  ["DELETE", "vpnGateways/{gatewayName}/vpnConnections/{connectionName}", "VpnConnections_Delete"],
  ["GET", "vpnGateways/{gatewayName}/vpnConnections/{connectionName}", "VpnConnections_Get"],
  ["PUT", "vpnGateways/{gatewayName}/vpnConnections/{connectionName}", "VpnConnections_CreateOrUpdate"],
  ["GET", "vpnGateways/{gatewayName}/vpnConnections/{connectionName}/vpnLinkConnections", "VpnLinkConnections_ListByVpnConnection"],
  ["GET", "vpnGateways/{gatewayName}/vpnConnections/{connectionName}/vpnLinkConnections/{linkConnectionName}", "VpnSiteLinkConnections_Get"],
  ["GET", "vpnSites", "VpnSites_ListByResourceGroup"],
  ["DELETE", "vpnSites/{vpnSiteName}", "VpnSites_Delete"],
  ["GET", "vpnSites/{vpnSiteName}", "VpnSites_Get"],
  ["PATCH", "vpnSites/{vpnSiteName}", "VpnSites_UpdateTags"],
  ["PUT", "vpnSites/{vpnSiteName}", "VpnSites_CreateOrUpdate"],
  ["GET", "vpnSites/{vpnSiteName}/vpnSiteLinks", "VpnSiteLinks_ListByVpnSite"],
  ["GET", "vpnSites/{vpnSiteName}/vpnSiteLinks/{vpnSiteLinkName}", "VpnSiteLinks_Get"],
];

const expand = (prefix: string) => (r: Route): EndpointSpec => ({
  method: r[0],
  path: `${prefix}/${r[1]}`,
  operationId: r[2],
});

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  ...SUB_ROUTES.map(expand(SUB_NET)),
  ...RG_ROUTES.map(expand(NET)),
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Reference to another subresource. */
export interface SubResource {
  readonly id?: string;
}

/** Tags object used by PATCH tag-update operations. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** Address space of a virtual network. */
export interface AddressSpace {
  readonly addressPrefixes?: readonly string[];
}

/** Common error body returned by Azure Resource Manager. */
export interface ErrorDetails {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Common error representation. */
export interface CloudErrorBody {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
  readonly details?: readonly ErrorDetails[];
  readonly innerError?: string;
}

/** Paged list envelope reused by every list operation. */
export interface ListResult<T> {
  readonly value?: readonly T[];
  readonly nextLink?: string;
}

/** BGP settings details. */
export interface BgpSettings {
  readonly asn?: number;
  readonly bgpPeeringAddress?: string;
  readonly peerWeight?: number;
}

/** An IPSec Policy configuration. */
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

/** Vpn client connection health properties. */
export interface VpnClientConnectionHealth {
  readonly allocatedIpAddresses?: readonly string[];
  readonly totalEgressBytesTransferred?: number;
  readonly totalIngressBytesTransferred?: number;
  readonly vpnClientConnectionsCount?: number;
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

/** HubVirtualNetworkConnection resource. */
export interface HubVirtualNetworkConnection extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: HubVirtualNetworkConnectionProperties;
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

/** P2SVpnGateway resource. */
export interface P2SVpnGateway extends SubResource {
  readonly etag?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
  readonly properties?: P2SVpnGatewayProperties;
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

/** VirtualHub resource. */
export interface VirtualHub extends SubResource {
  readonly etag?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
  readonly properties?: VirtualHubProperties;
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

/** VirtualWAN resource. */
export interface VirtualWAN extends SubResource {
  readonly etag?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
  readonly properties?: VirtualWanProperties;
}

/** Collection of security providers. */
export interface VirtualWanSecurityProvider {
  readonly name?: string;
  readonly type?: string;
  readonly url?: string;
}

/** Collection of security providers. */
export interface VirtualWanSecurityProviders {
  readonly supportedProviders?: readonly VirtualWanSecurityProvider[];
}

/** List of Vpn-Sites used to download configuration. */
export interface GetVpnSitesConfigurationRequest {
  readonly outputBlobSasUrl: string;
  readonly vpnSites?: readonly string[];
}

/** Vpn Client Parameters for package generation. */
export interface P2SVpnProfileParameters {
  readonly authenticationMethod?: string;
}

/** Vpn Profile Response for package generation. */
export interface VpnProfileResponse {
  readonly profileUrl?: string;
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
  readonly vpnLinkConnections?: readonly VpnSiteLinkConnection[];
}

/** VpnConnection resource. */
export interface VpnConnection extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: VpnConnectionProperties;
}

/** Parameters for VpnSiteLinkConnection. */
export interface VpnSiteLinkConnectionProperties {
  readonly connectionBandwidth?: number;
  readonly connectionStatus?: string;
  readonly egressBytesTransferred?: number;
  readonly enableBgp?: boolean;
  readonly enableRateLimiting?: boolean;
  readonly ingressBytesTransferred?: number;
  readonly ipsecPolicies?: readonly IpsecPolicy[];
  readonly provisioningState?: string;
  readonly routingWeight?: number;
  readonly sharedKey?: string;
  readonly useLocalAzureIpAddress?: boolean;
  readonly usePolicyBasedTrafficSelectors?: boolean;
  readonly vpnConnectionProtocolType?: string;
  readonly vpnSiteLink?: SubResource;
}

/** VpnSiteLinkConnection resource. */
export interface VpnSiteLinkConnection extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: VpnSiteLinkConnectionProperties;
  readonly type?: string;
}

/** Parameters for VpnGateway. */
export interface VpnGatewayProperties {
  readonly bgpSettings?: BgpSettings;
  readonly connections?: readonly VpnConnection[];
  readonly provisioningState?: string;
  readonly virtualHub?: SubResource;
  readonly vpnGatewayScaleUnit?: number;
}

/** VpnGateway resource. */
export interface VpnGateway extends SubResource {
  readonly etag?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
  readonly properties?: VpnGatewayProperties;
}

/** BGP settings details for a link. */
export interface VpnLinkBgpSettings {
  readonly asn?: number;
  readonly bgpPeeringAddress?: string;
}

/** List of properties of a link provider. */
export interface VpnLinkProviderProperties {
  readonly linkProviderName?: string;
  readonly linkSpeedInMbps?: number;
}

/** Parameters for VpnSiteLink. */
export interface VpnSiteLinkProperties {
  readonly bgpProperties?: VpnLinkBgpSettings;
  readonly ipAddress?: string;
  readonly linkProperties?: VpnLinkProviderProperties;
  readonly provisioningState?: string;
}

/** VpnSiteLink resource. */
export interface VpnSiteLink extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: VpnSiteLinkProperties;
  readonly type?: string;
}

/** List of properties of the device. */
export interface DeviceProperties {
  readonly deviceModel?: string;
  readonly deviceVendor?: string;
  readonly linkSpeedInMbps?: number;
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
  readonly vpnSiteLinks?: readonly VpnSiteLink[];
}

/** VpnSite resource. */
export interface VpnSite extends SubResource {
  readonly etag?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
  readonly properties?: VpnSiteProperties;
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

/** Radius client root certificate of P2SVpnServerConfiguration. */
export interface P2SVpnServerConfigRadiusClientRootCertificate extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: { readonly provisioningState?: string; readonly thumbprint?: string };
}

/** Radius server root certificate of P2SVpnServerConfiguration. */
export interface P2SVpnServerConfigRadiusServerRootCertificate extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties: { readonly provisioningState?: string; readonly publicCertData: string };
}

/** VPN client revoked certificate of P2SVpnServerConfiguration. */
export interface P2SVpnServerConfigVpnClientRevokedCertificate extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: { readonly provisioningState?: string; readonly thumbprint?: string };
}

/** VPN client root certificate of P2SVpnServerConfiguration. */
export interface P2SVpnServerConfigVpnClientRootCertificate extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties: { readonly provisioningState?: string; readonly publicCertData: string };
}

/** P2SVpnServerConfiguration resource. */
export interface P2SVpnServerConfiguration extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: P2SVpnServerConfigurationProperties;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Azure API version, defaults to `2019-07-01`. */
  apiVersion?: string;
  /** Default subscription id used when a call does not pass one. */
  subscriptionId?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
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

/** Per-call options shared by every SDK method. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Per-call options that override client defaults. */
export interface CallOptions extends RequestOptions {
  readonly apiVersion?: string;
  readonly subscriptionId?: string;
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

const BASE_URL = "https://management.azure.com";
const API_VERSION = "2019-07-01";
const RETRYABLE = new Set([429, 502, 503, 504]);
const PLACEHOLDER = /\{([^}]+)\}/g;

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

const safe = (value: string): string => {
  if (/[\r\n]/.test(value)) throw new Error("Invalid CRLF sequence in header value");
  return value;
};

const parse = (text: string, ok: boolean): unknown => {
  if (!text) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    if (ok) throw new ApiError("Malformed JSON response", 200, text);
    return text;
  }
};

/**
 * Typed client for the Azure VirtualWAN REST API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: sub, token });
 * const hubs = await client.virtualHubsList();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subId: string | undefined;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE_URL;
    this.apiVersion = options.apiVersion ?? API_VERSION;
    this.subId = options.subscriptionId;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Fill `{name}` placeholders of an OpenAPI path template. */
  static fillPath(template: string, params: Readonly<Record<string, string>>): string {
    return template.replace(PLACEHOLDER, (_match: string, name: string): string => {
      const value = params[name];
      if (value === undefined) throw new Error(`Missing path parameter "${name}"`);
      if (!value || /[\\/\u0000-\u001f\u007f]/.test(value) || value.includes("..")) {
        throw new Error(`Invalid path parameter "${name}": ${JSON.stringify(value)}`);
      }
      return value;
    });
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): URL {
    const base = this.baseUrl.replace(/\/$/, "");
    const url = new URL(base + (path.startsWith("/") ? path : `/${path}`));
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) throw new Error("URL origin mismatch (SSRF blocked)");
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") url.searchParams.set(key, String(value));
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/p2svpnGateways` */
  p2sVpnGatewaysList(o: CallOptions = {}): Promise<ListResult<P2SVpnGateway>> {
    return this.go("GET", `${SUB_NET}/p2svpnGateways`, o);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualHubs` */
  virtualHubsList(o: CallOptions = {}): Promise<ListResult<VirtualHub>> {
    return this.go("GET", `${SUB_NET}/virtualHubs`, o);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualWans` */
  virtualWansList(o: CallOptions = {}): Promise<ListResult<VirtualWAN>> {
    return this.go("GET", `${SUB_NET}/virtualWans`, o);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/vpnGateways` */
  vpnGatewaysList(o: CallOptions = {}): Promise<ListResult<VpnGateway>> {
    return this.go("GET", `${SUB_NET}/vpnGateways`, o);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/vpnSites` */
  vpnSitesList(o: CallOptions = {}): Promise<ListResult<VpnSite>> {
    return this.go("GET", `${SUB_NET}/vpnSites`, o);
  }

  p2sVpnGatewaysListByResourceGroup(rg: string, o: CallOptions = {}): Promise<ListResult<P2SVpnGateway>> {
    return this.go("GET", P2S, o, [rg]);
  }

  p2sVpnGatewaysDelete(rg: string, gateway: string, o: CallOptions = {}): Promise<void> {
    return this.go("DELETE", `${P2S}/{gatewayName}`, o, [rg, gateway]);
  }

  p2sVpnGatewaysGet(rg: string, gateway: string, o: CallOptions = {}): Promise<P2SVpnGateway> {
    return this.go("GET", `${P2S}/{gatewayName}`, o, [rg, gateway]);
  }

  p2sVpnGatewaysUpdateTags(rg: string, gateway: string, body: TagsObject, o: CallOptions = {}): Promise<P2SVpnGateway> {
    return this.go("PATCH", `${P2S}/{gatewayName}`, o, [rg, gateway], body);
  }

  p2sVpnGatewaysCreateOrUpdate(
    rg: string,
    gateway: string,
    body: P2SVpnGateway,
    o: CallOptions = {}
  ): Promise<P2SVpnGateway> {
    return this.go("PUT", `${P2S}/{gatewayName}`, o, [rg, gateway], body);
  }

  p2sVpnGatewaysGenerateVpnProfile(
    rg: string,
    gateway: string,
    body: P2SVpnProfileParameters,
    o: CallOptions = {}
  ): Promise<VpnProfileResponse> {
    return this.go("POST", `${P2S}/{gatewayName}/generatevpnprofile`, o, [rg, gateway], body);
  }

  p2sVpnGatewaysGetP2sVpnConnectionHealth(rg: string, gateway: string, o: CallOptions = {}): Promise<P2SVpnGateway> {
    return this.go("POST", `${P2S}/{gatewayName}/getP2sVpnConnectionHealth`, o, [rg, gateway]);
  }

  virtualHubsListByResourceGroup(rg: string, o: CallOptions = {}): Promise<ListResult<VirtualHub>> {
    return this.go("GET", HUB, o, [rg]);
  }

  virtualHubsDelete(rg: string, hub: string, o: CallOptions = {}): Promise<void> {
    return this.go("DELETE", HUBS, o, [rg, hub]);
  }

  virtualHubsGet(rg: string, hub: string, o: CallOptions = {}): Promise<VirtualHub> {
    return this.go("GET", HUBS, o, [rg, hub]);
  }

  virtualHubsUpdateTags(rg: string, hub: string, body: TagsObject, o: CallOptions = {}): Promise<VirtualHub> {
    return this.go("PATCH", HUBS, o, [rg, hub], body);
  }

  virtualHubsCreateOrUpdate(rg: string, hub: string, body: VirtualHub, o: CallOptions = {}): Promise<VirtualHub> {
    return this.go("PUT", HUBS, o, [rg, hub], body);
  }

  hubVirtualNetworkConnectionsList(
    rg: string,
    hub: string,
    o: CallOptions = {}
  ): Promise<ListResult<HubVirtualNetworkConnection>> {
    return this.go("GET", `${HUBS}/hubVirtualNetworkConnections`, o, [rg, hub]);
  }

  hubVirtualNetworkConnectionsGet(
    rg: string,
    hub: string,
    connection: string,
    o: CallOptions = {}
  ): Promise<HubVirtualNetworkConnection> {
    return this.go("GET", `${HUBS}/hubVirtualNetworkConnections/{connectionName}`, o, [rg, hub, connection]);
  }

  virtualWansListByResourceGroup(rg: string, o: CallOptions = {}): Promise<ListResult<VirtualWAN>> {
    return this.go("GET", WAN, o, [rg]);
  }

  virtualWansDelete(rg: string, wan: string, o: CallOptions = {}): Promise<void> {
    return this.go("DELETE", WAN_NAME, o, [rg, wan]);
  }

  virtualWansGet(rg: string, wan: string, o: CallOptions = {}): Promise<VirtualWAN> {
    return this.go("GET", WAN_NAME, o, [rg, wan]);
  }

  virtualWansUpdateTags(rg: string, wan: string, body: TagsObject, o: CallOptions = {}): Promise<VirtualWAN> {
    return this.go("PATCH", WAN_NAME, o, [rg, wan], body);
  }

  virtualWansCreateOrUpdate(rg: string, wan: string, body: VirtualWAN, o: CallOptions = {}): Promise<VirtualWAN> {
    return this.go("PUT", WAN_NAME, o, [rg, wan], body);
  }

  supportedSecurityProviders(rg: string, wan: string, o: CallOptions = {}): Promise<VirtualWanSecurityProviders> {
    return this.go("GET", `${WAN}/{virtualWANName}/supportedSecurityProviders`, o, [rg, wan]);
  }

  vpnSitesConfigurationDownload(
    rg: string,
    wan: string,
    body: GetVpnSitesConfigurationRequest,
    o: CallOptions = {}
  ): Promise<void> {
    return this.go("POST", `${WAN}/{virtualWANName}/vpnConfiguration`, o, [rg, wan], body);
  }

  p2sVpnServerConfigurationsListByVirtualWan(
    rg: string,
    wan: string,
    o: CallOptions = {}
  ): Promise<ListResult<P2SVpnServerConfiguration>> {
    return this.go("GET", `${WAN}/{virtualWanName}/p2sVpnServerConfigurations`, o, [rg, wan]);
  }

  p2sVpnServerConfigurationsDelete(rg: string, wan: string, cfg: string, o: CallOptions = {}): Promise<void> {
    return this.go("DELETE", P2S_CFG, o, [rg, wan, cfg]);
  }

  p2sVpnServerConfigurationsGet(
    rg: string,
    wan: string,
    cfg: string,
    o: CallOptions = {}
  ): Promise<P2SVpnServerConfiguration> {
    return this.go("GET", P2S_CFG, o, [rg, wan, cfg]);
  }

  p2sVpnServerConfigurationsCreateOrUpdate(
    rg: string,
    wan: string,
    cfg: string,
    body: P2SVpnServerConfiguration,
    o: CallOptions = {}
  ): Promise<P2SVpnServerConfiguration> {
    return this.go("PUT", P2S_CFG, o, [rg, wan, cfg], body);
  }

  vpnGatewaysListByResourceGroup(rg: string, o: CallOptions = {}): Promise<ListResult<VpnGateway>> {
    return this.go("GET", GW, o, [rg]);
  }

  vpnGatewaysDelete(rg: string, gateway: string, o: CallOptions = {}): Promise<void> {
    return this.go("DELETE", `${GW}/{gatewayName}`, o, [rg, gateway]);
  }

  vpnGatewaysGet(rg: string, gateway: string, o: CallOptions = {}): Promise<VpnGateway> {
    return this.go("GET", `${GW}/{gatewayName}`, o, [rg, gateway]);
  }

  vpnGatewaysUpdateTags(rg: string, gateway: string, body: TagsObject, o: CallOptions = {}): Promise<VpnGateway> {
    return this.go("PATCH", `${GW}/{gatewayName}`, o, [rg, gateway], body);
  }

  vpnGatewaysCreateOrUpdate(rg: string, gateway: string, body: VpnGateway, o: CallOptions = {}): Promise<VpnGateway> {
    return this.go("PUT", `${GW}/{gatewayName}`, o, [rg, gateway], body);
  }

  vpnGatewaysReset(rg: string, gateway: string, o: CallOptions = {}): Promise<VpnGateway> {
    return this.go("POST", `${GW}/{gatewayName}/reset`, o, [rg, gateway]);
  }

  vpnConnectionsListByVpnGateway(rg: string, gateway: string, o: CallOptions = {}): Promise<ListResult<VpnConnection>> {
    return this.go("GET", `${GW}/{gatewayName}/vpnConnections`, o, [rg, gateway]);
  }

  vpnConnectionsDelete(rg: string, gateway: string, connection: string, o: CallOptions = {}): Promise<void> {
    return this.go("DELETE", CONNS, o, [rg, gateway, connection]);
  }

  vpnConnectionsGet(rg: string, gateway: string, connection: string, o: CallOptions = {}): Promise<VpnConnection> {
    return this.go("GET", CONNS, o, [rg, gateway, connection]);
  }

  vpnConnectionsCreateOrUpdate(
    rg: string,
    gateway: string,
    connection: string,
    body: VpnConnection,
    o: CallOptions = {}
  ): Promise<VpnConnection> {
    return this.go("PUT", CONNS, o, [rg, gateway, connection], body);
  }

  vpnLinkConnectionsListByVpnConnection(
    rg: string,
    gateway: string,
    connection: string,
    o: CallOptions = {}
  ): Promise<ListResult<VpnSiteLinkConnection>> {
    return this.go("GET", `${CONNS}/vpnLinkConnections`, o, [rg, gateway, connection]);
  }

  vpnSiteLinkConnectionsGet(
    rg: string,
    gateway: string,
    connection: string,
    link: string,
    o: CallOptions = {}
  ): Promise<VpnSiteLinkConnection> {
    return this.go("GET", `${CONNS}/vpnLinkConnections/{linkConnectionName}`, o, [rg, gateway, connection, link]);
  }

  vpnSitesListByResourceGroup(rg: string, o: CallOptions = {}): Promise<ListResult<VpnSite>> {
    return this.go("GET", SITE, o, [rg]);
  }

  vpnSitesDelete(rg: string, site: string, o: CallOptions = {}): Promise<void> {
    return this.go("DELETE", SITE_NAME, o, [rg, site]);
  }

  vpnSitesGet(rg: string, site: string, o: CallOptions = {}): Promise<VpnSite> {
    return this.go("GET", SITE_NAME, o, [rg, site]);
  }

  vpnSitesUpdateTags(rg: string, site: string, body: TagsObject, o: CallOptions = {}): Promise<VpnSite> {
    return this.go("PATCH", SITE_NAME, o, [rg, site], body);
  }

  vpnSitesCreateOrUpdate(rg: string, site: string, body: VpnSite, o: CallOptions = {}): Promise<VpnSite> {
    return this.go("PUT", SITE_NAME, o, [rg, site], body);
  }

  vpnSiteLinksListByVpnSite(rg: string, site: string, o: CallOptions = {}): Promise<ListResult<VpnSiteLink>> {
    return this.go("GET", `${SITE_NAME}/vpnSiteLinks`, o, [rg, site]);
  }

  vpnSiteLinksGet(rg: string, site: string, link: string, o: CallOptions = {}): Promise<VpnSiteLink> {
    return this.go("GET", `${SITE_NAME}/vpnSiteLinks/{vpnSiteLinkName}`, o, [rg, site, link]);
  }

  private async go<T>(
    method: string,
    template: string,
    options: CallOptions,
    vals: readonly string[] = [],
    body?: unknown
  ): Promise<T> {
    const params: Record<string, string> = {};
    let index = 0;
    for (const [, name] of template.matchAll(PLACEHOLDER)) {
      if (name === undefined) continue;
      const first = index++ === 0;
      const value = first ? options.subscriptionId ?? this.subId : vals[index - 2];
      if (first && !value) throw new Error("Missing subscriptionId");
      if (value !== undefined) params[name] = value;
    }
    const path = OrchidClient.fillPath(template, params);
    const url = this.buildUrl(path, { "api-version": options.apiVersion ?? this.apiVersion });

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers: Record<string, string> = { Accept: "application/json" };
        for (const [key, value] of Object.entries(this.headers)) headers[key] = safe(value);
        if (this.token) headers.Authorization = `Bearer ${safe(this.token)}`;
        let payload: string | undefined;
        if (body !== undefined) {
          headers["Content-Type"] = "application/json";
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const parsed = parse(await response.text(), response.ok);

        if (response.ok) return parsed as T;
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? 0);
          await sleep(retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) throw error;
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

    throw new Error(`Request failed: ${method} ${path}`);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
