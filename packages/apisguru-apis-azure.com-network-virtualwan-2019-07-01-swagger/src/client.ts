/**
 * Zero-dependency TypeScript SDK for the Azure VirtualWAN REST API
 * (`apisguru-apis-azure.com-network-virtualwan-2019-07-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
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
const VPN_GW = `${NET}/vpnGateways`;
const VPN_SITE = `${NET}/vpnSites`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: `${SUB_NET}/p2svpnGateways`, operationId: "P2sVpnGateways_List" },
  { method: "GET", path: `${SUB_NET}/virtualHubs`, operationId: "VirtualHubs_List" },
  { method: "GET", path: `${SUB_NET}/virtualWans`, operationId: "VirtualWans_List" },
  { method: "GET", path: `${SUB_NET}/vpnGateways`, operationId: "VpnGateways_List" },
  { method: "GET", path: `${SUB_NET}/vpnSites`, operationId: "VpnSites_List" },
  { method: "GET", path: P2S, operationId: "P2sVpnGateways_ListByResourceGroup" },
  { method: "DELETE", path: `${P2S}/{gatewayName}`, operationId: "P2sVpnGateways_Delete" },
  { method: "GET", path: `${P2S}/{gatewayName}`, operationId: "P2sVpnGateways_Get" },
  { method: "PATCH", path: `${P2S}/{gatewayName}`, operationId: "P2sVpnGateways_UpdateTags" },
  { method: "PUT", path: `${P2S}/{gatewayName}`, operationId: "P2sVpnGateways_CreateOrUpdate" },
  {
    method: "POST",
    path: `${P2S}/{gatewayName}/generatevpnprofile`,
    operationId: "P2sVpnGateways_GenerateVpnProfile",
  },
  {
    method: "POST",
    path: `${P2S}/{gatewayName}/getP2sVpnConnectionHealth`,
    operationId: "P2sVpnGateways_GetP2sVpnConnectionHealth",
  },
  { method: "GET", path: HUB, operationId: "VirtualHubs_ListByResourceGroup" },
  { method: "DELETE", path: `${HUB}/{virtualHubName}`, operationId: "VirtualHubs_Delete" },
  { method: "GET", path: `${HUB}/{virtualHubName}`, operationId: "VirtualHubs_Get" },
  { method: "PATCH", path: `${HUB}/{virtualHubName}`, operationId: "VirtualHubs_UpdateTags" },
  { method: "PUT", path: `${HUB}/{virtualHubName}`, operationId: "VirtualHubs_CreateOrUpdate" },
  {
    method: "GET",
    path: `${HUB}/{virtualHubName}/hubVirtualNetworkConnections`,
    operationId: "HubVirtualNetworkConnections_List",
  },
  {
    method: "GET",
    path: `${HUB}/{virtualHubName}/hubVirtualNetworkConnections/{connectionName}`,
    operationId: "HubVirtualNetworkConnections_Get",
  },
  { method: "GET", path: WAN, operationId: "VirtualWans_ListByResourceGroup" },
  { method: "DELETE", path: `${WAN}/{VirtualWANName}`, operationId: "VirtualWans_Delete" },
  { method: "GET", path: `${WAN}/{VirtualWANName}`, operationId: "VirtualWans_Get" },
  { method: "PATCH", path: `${WAN}/{VirtualWANName}`, operationId: "VirtualWans_UpdateTags" },
  { method: "PUT", path: `${WAN}/{VirtualWANName}`, operationId: "VirtualWans_CreateOrUpdate" },
  {
    method: "GET",
    path: `${WAN}/{virtualWANName}/supportedSecurityProviders`,
    operationId: "SupportedSecurityProviders",
  },
  {
    method: "POST",
    path: `${WAN}/{virtualWANName}/vpnConfiguration`,
    operationId: "VpnSitesConfiguration_Download",
  },
  {
    method: "GET",
    path: `${WAN}/{virtualWanName}/p2sVpnServerConfigurations`,
    operationId: "P2sVpnServerConfigurations_ListByVirtualWan",
  },
  {
    method: "DELETE",
    path: `${WAN}/{virtualWanName}/p2sVpnServerConfigurations/{p2SVpnServerConfigurationName}`,
    operationId: "P2sVpnServerConfigurations_Delete",
  },
  {
    method: "GET",
    path: `${WAN}/{virtualWanName}/p2sVpnServerConfigurations/{p2SVpnServerConfigurationName}`,
    operationId: "P2sVpnServerConfigurations_Get",
  },
  {
    method: "PUT",
    path: `${WAN}/{virtualWanName}/p2sVpnServerConfigurations/{p2SVpnServerConfigurationName}`,
    operationId: "P2sVpnServerConfigurations_CreateOrUpdate",
  },
  { method: "GET", path: VPN_GW, operationId: "VpnGateways_ListByResourceGroup" },
  { method: "DELETE", path: `${VPN_GW}/{gatewayName}`, operationId: "VpnGateways_Delete" },
  { method: "GET", path: `${VPN_GW}/{gatewayName}`, operationId: "VpnGateways_Get" },
  { method: "PATCH", path: `${VPN_GW}/{gatewayName}`, operationId: "VpnGateways_UpdateTags" },
  { method: "PUT", path: `${VPN_GW}/{gatewayName}`, operationId: "VpnGateways_CreateOrUpdate" },
  { method: "POST", path: `${VPN_GW}/{gatewayName}/reset`, operationId: "VpnGateways_Reset" },
  {
    method: "GET",
    path: `${VPN_GW}/{gatewayName}/vpnConnections`,
    operationId: "VpnConnections_ListByVpnGateway",
  },
  {
    method: "DELETE",
    path: `${VPN_GW}/{gatewayName}/vpnConnections/{connectionName}`,
    operationId: "VpnConnections_Delete",
  },
  {
    method: "GET",
    path: `${VPN_GW}/{gatewayName}/vpnConnections/{connectionName}`,
    operationId: "VpnConnections_Get",
  },
  {
    method: "PUT",
    path: `${VPN_GW}/{gatewayName}/vpnConnections/{connectionName}`,
    operationId: "VpnConnections_CreateOrUpdate",
  },
  {
    method: "GET",
    path: `${VPN_GW}/{gatewayName}/vpnConnections/{connectionName}/vpnLinkConnections`,
    operationId: "VpnLinkConnections_ListByVpnConnection",
  },
  {
    method: "GET",
    path: `${VPN_GW}/{gatewayName}/vpnConnections/{connectionName}/vpnLinkConnections/{linkConnectionName}`,
    operationId: "VpnSiteLinkConnections_Get",
  },
  { method: "GET", path: VPN_SITE, operationId: "VpnSites_ListByResourceGroup" },
  { method: "DELETE", path: `${VPN_SITE}/{vpnSiteName}`, operationId: "VpnSites_Delete" },
  { method: "GET", path: `${VPN_SITE}/{vpnSiteName}`, operationId: "VpnSites_Get" },
  { method: "PATCH", path: `${VPN_SITE}/{vpnSiteName}`, operationId: "VpnSites_UpdateTags" },
  { method: "PUT", path: `${VPN_SITE}/{vpnSiteName}`, operationId: "VpnSites_CreateOrUpdate" },
  {
    method: "GET",
    path: `${VPN_SITE}/{vpnSiteName}/vpnSiteLinks`,
    operationId: "VpnSiteLinks_ListByVpnSite",
  },
  {
    method: "GET",
    path: `${VPN_SITE}/{vpnSiteName}/vpnSiteLinks/{vpnSiteLinkName}`,
    operationId: "VpnSiteLinks_Get",
  },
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-07-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function pathParam(name: string, value: string): string {
  const unsafe = value.length === 0 || /[\\/\u0000-\u001f\u007f]/.test(value) || value.includes("..");
  if (unsafe) {
    throw new Error(`Invalid path parameter "${name}": ${JSON.stringify(value)}`);
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

interface CallInit {
  readonly pathParams?: Readonly<Record<string, string>>;
  readonly query?: Readonly<Record<string, QueryValue>>;
  readonly body?: unknown;
  readonly options?: CallOptions;
}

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
  private readonly subscriptionId: string | undefined;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Fill `{name}` placeholders of an OpenAPI path template. */
  static fillPath(template: string, params: Readonly<Record<string, string>>): string {
    return template.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
      const value = params[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter "${name}"`);
      }
      return pathParam(name, value);
    });
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/p2svpnGateways` */
  async p2sVpnGatewaysList(options: CallOptions = {}): Promise<ListResult<P2SVpnGateway>> {
    return this.call<ListResult<P2SVpnGateway>>("GET", `${SUB_NET}/p2svpnGateways`, {
      pathParams: { subscriptionId: this.sub(options) },
      options,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualHubs` */
  async virtualHubsList(options: CallOptions = {}): Promise<ListResult<VirtualHub>> {
    return this.call<ListResult<VirtualHub>>("GET", `${SUB_NET}/virtualHubs`, {
      pathParams: { subscriptionId: this.sub(options) },
      options,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualWans` */
  async virtualWansList(options: CallOptions = {}): Promise<ListResult<VirtualWAN>> {
    return this.call<ListResult<VirtualWAN>>("GET", `${SUB_NET}/virtualWans`, {
      pathParams: { subscriptionId: this.sub(options) },
      options,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/vpnGateways` */
  async vpnGatewaysList(options: CallOptions = {}): Promise<ListResult<VpnGateway>> {
    return this.call<ListResult<VpnGateway>>("GET", `${SUB_NET}/vpnGateways`, {
      pathParams: { subscriptionId: this.sub(options) },
      options,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/vpnSites` */
  async vpnSitesList(options: CallOptions = {}): Promise<ListResult<VpnSite>> {
    return this.call<ListResult<VpnSite>>("GET", `${SUB_NET}/vpnSites`, {
      pathParams: { subscriptionId: this.sub(options) },
      options,
    });
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/p2svpnGateways` */
  async p2sVpnGatewaysListByResourceGroup(
    resourceGroupName: string,
    options: CallOptions = {}
  ): Promise<ListResult<P2SVpnGateway>> {
    return this.call<ListResult<P2SVpnGateway>>("GET", P2S, {
      pathParams: { subscriptionId: this.sub(options), resourceGroupName },
      options,
    });
  }

  /** `DELETE .../p2svpnGateways/{gatewayName}` */
  async p2sVpnGatewaysDelete(
    resourceGroupName: string,
    gatewayName: string,
    options: CallOptions = {}
  ): Promise<void> {
    await this.call<void>("DELETE", `${P2S}/{gatewayName}`, {
      pathParams: { subscriptionId: this.sub(options), resourceGroupName, gatewayName },
      options,
    });
  }

  /** `GET .../p2svpnGateways/{gatewayName}` */
  async p2sVpnGatewaysGet(
    resourceGroupName: string,
    gatewayName: string,
    options: CallOptions = {}
  ): Promise<P2SVpnGateway> {
    return this.call<P2SVpnGateway>("GET", `${P2S}/{gatewayName}`, {
      pathParams: { subscriptionId: this.sub(options), resourceGroupName, gatewayName },
      options,
    });
  }

  /** `PATCH .../p2svpnGateways/{gatewayName}` */
  async p2sVpnGatewaysUpdateTags(
    resourceGroupName: string,
    gatewayName: string,
    body: TagsObject,
    options: CallOptions = {}
  ): Promise<P2SVpnGateway> {
    return this.call<P2SVpnGateway>("PATCH", `${P2S}/{gatewayName}`, {
      pathParams: { subscriptionId: this.sub(options), resourceGroupName, gatewayName },
      body,
      options,
    });
  }

  /** `PUT .../p2svpnGateways/{gatewayName}` */
  async p2sVpnGatewaysCreateOrUpdate(
    resourceGroupName: string,
    gatewayName: string,
    body: P2SVpnGateway,
    options: CallOptions = {}
  ): Promise<P2SVpnGateway> {
    return this.call<P2SVpnGateway>("PUT", `${P2S}/{gatewayName}`, {
      pathParams: { subscriptionId: this.sub(options), resourceGroupName, gatewayName },
      body,
      options,
    });
  }

  /** `POST .../p2svpnGateways/{gatewayName}/generatevpnprofile` */
  async p2sVpnGatewaysGenerateVpnProfile(
    resourceGroupName: string,
    gatewayName: string,
    body: P2SVpnProfileParameters,
    options: CallOptions = {}
  ): Promise<VpnProfileResponse> {
    return this.call<VpnProfileResponse>("POST", `${P2S}/{gatewayName}/generatevpnprofile`, {
      pathParams: { subscriptionId: this.sub(options), resourceGroupName, gatewayName },
      body,
      options,
    });
  }

  /** `POST .../p2svpnGateways/{gatewayName}/getP2sVpnConnectionHealth` */
  async p2sVpnGatewaysGetP2sVpnConnectionHealth(
    resourceGroupName: string,
    gatewayName: string,
    options: CallOptions = {}
  ): Promise<P2SVpnGateway> {
    return this.call<P2SVpnGateway>("POST", `${P2S}/{gatewayName}/getP2sVpnConnectionHealth`, {
      pathParams: { subscriptionId: this.sub(options), resourceGroupName, gatewayName },
      options,
    });
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs` */
  async virtualHubsListByResourceGroup(
    resourceGroupName: string,
    options: CallOptions = {}
  ): Promise<ListResult<VirtualHub>> {
    return this.call<ListResult<VirtualHub>>("GET", HUB, {
      pathParams: { subscriptionId: this.sub(options), resourceGroupName },
      options,
    });
  }

  /** `DELETE .../virtualHubs/{virtualHubName}` */
  async virtualHubsDelete(
    resourceGroupName: string,
    virtualHubName: string,
    options: CallOptions = {}
  ): Promise<void> {
    await this.call<void>("DELETE", `${HUB}/{virtualHubName}`, {
      pathParams: { subscriptionId: this.sub(options), resourceGroupName, virtualHubName },
      options,
    });
  }

  /** `GET .../virtualHubs/{virtualHubName}` */
  async virtualHubsGet(
    resourceGroupName: string,
    virtualHubName: string,
    options: CallOptions = {}
  ): Promise<VirtualHub> {
    return this.call<VirtualHub>("GET", `${HUB}/{virtualHubName}`, {
      pathParams: { subscriptionId: this.sub(options), resourceGroupName, virtualHubName },
      options,
    });
  }

  /** `PATCH .../virtualHubs/{virtualHubName}` */
  async virtualHubsUpdateTags(
    resourceGroupName: string,
    virtualHubName: string,
    body: TagsObject,
    options: CallOptions = {}
  ): Promise<VirtualHub> {
    return this.call<VirtualHub>("PATCH", `${HUB}/{virtualHubName}`, {
      pathParams: { subscriptionId: this.sub(options), resourceGroupName, virtualHubName },
      body,
      options,
    });
  }

  /** `PUT .../virtualHubs/{virtualHubName}` */
  async virtualHubsCreateOrUpdate(
    resourceGroupName: string,
    virtualHubName: string,
    body: VirtualHub,
    options: CallOptions = {}
  ): Promise<VirtualHub> {
    return this.call<VirtualHub>("PUT", `${HUB}/{virtualHubName}`, {
      pathParams: { subscriptionId: this.sub(options), resourceGroupName, virtualHubName },
      body,
      options,
    });
  }

  /** `GET .../virtualHubs/{virtualHubName}/hubVirtualNetworkConnections` */
  async hubVirtualNetworkConnectionsList(
    resourceGroupName: string,
    virtualHubName: string,
    options: CallOptions = {}
  ): Promise<ListResult<HubVirtualNetworkConnection>> {
    return this.call<ListResult<HubVirtualNetworkConnection>>(
      "GET",
      `${HUB}/{virtualHubName}/hubVirtualNetworkConnections`,
      {
        pathParams: { subscriptionId: this.sub(options), resourceGroupName, virtualHubName },
        options,
      }
    );
  }

  /** `GET .../hubVirtualNetworkConnections/{connectionName}` */
  async hubVirtualNetworkConnectionsGet(
    resourceGroupName: string,
    virtualHubName: string,
    connectionName: string,
    options: CallOptions = {}
  ): Promise<HubVirtualNetworkConnection> {
    return this.call<HubVirtualNetworkConnection>(
      "GET",
      `${HUB}/{virtualHubName}/hubVirtualNetworkConnections/{connectionName}`,
      {
        pathParams: {
          subscriptionId: this.sub(options),
          resourceGroupName,
          virtualHubName,
          connectionName,
        },
        options,
      }
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans` */
  async virtualWansListByResourceGroup(
    resourceGroupName: string,
    options: CallOptions = {}
  ): Promise<ListResult<VirtualWAN>> {
    return this.call<ListResult<VirtualWAN>>("GET", WAN, {
      pathParams: { subscriptionId: this.sub(options), resourceGroupName },
      options,
    });
  }

  /** `DELETE .../virtualWans/{VirtualWANName}` */
  async virtualWansDelete(
    resourceGroupName: string,
    virtualWANName: string,
    options: CallOptions = {}
  ): Promise<void> {
    await this.call<void>("DELETE", `${WAN}/{VirtualWANName}`, {
      pathParams: { subscriptionId: this.sub(options), resourceGroupName, VirtualWANName: virtualWANName },
      options,
    });
  }

  /** `GET .../virtualWans/{VirtualWANName}` */
  async virtualWansGet(
    resourceGroupName: string,
    virtualWANName: string,
    options: CallOptions = {}
  ): Promise<VirtualWAN> {
    return this.call<VirtualWAN>("GET", `${WAN}/{VirtualWANName}`, {
      pathParams: { subscriptionId: this.sub(options), resourceGroupName, VirtualWANName: virtualWANName },
      options,
    });
  }

  /** `PATCH .../virtualWans/{VirtualWANName}` */
  async virtualWansUpdateTags(
    resourceGroupName: string,
    virtualWANName: string,
    body: TagsObject,
    options: CallOptions = {}
  ): Promise<VirtualWAN> {
    return this.call<VirtualWAN>("PATCH", `${WAN}/{VirtualWANName}`, {
      pathParams: { subscriptionId: this.sub(options), resourceGroupName, VirtualWANName: virtualWANName },
      body,
      options,
    });
  }

  /** `PUT .../virtualWans/{VirtualWANName}` */
  async virtualWansCreateOrUpdate(
    resourceGroupName: string,
    virtualWANName: string,
    body: VirtualWAN,
    options: CallOptions = {}
  ): Promise<VirtualWAN> {
    return this.call<VirtualWAN>("PUT", `${WAN}/{VirtualWANName}`, {
      pathParams: { subscriptionId: this.sub(options), resourceGroupName, VirtualWANName: virtualWANName },
      body,
      options,
    });
  }

  /** `GET .../virtualWans/{virtualWANName}/supportedSecurityProviders` */
  async supportedSecurityProviders(
    resourceGroupName: string,
    virtualWANName: string,
    options: CallOptions = {}
  ): Promise<VirtualWanSecurityProviders> {
    return this.call<VirtualWanSecurityProviders>(
      "GET",
      `${WAN}/{virtualWANName}/supportedSecurityProviders`,
      {
        pathParams: { subscriptionId: this.sub(options), resourceGroupName, virtualWANName },
        options,
      }
    );
  }

  /** `POST .../virtualWans/{virtualWANName}/vpnConfiguration` */
  async vpnSitesConfigurationDownload(
    resourceGroupName: string,
    virtualWANName: string,
    body: GetVpnSitesConfigurationRequest,
    options: CallOptions = {}
  ): Promise<void> {
    await this.call<void>("POST", `${WAN}/{virtualWANName}/vpnConfiguration`, {
      pathParams: { subscriptionId: this.sub(options), resourceGroupName, virtualWANName },
      body,
      options,
    });
  }

  /** `GET .../virtualWans/{virtualWanName}/p2sVpnServerConfigurations` */
  async p2sVpnServerConfigurationsListByVirtualWan(
    resourceGroupName: string,
    virtualWanName: string,
    options: CallOptions = {}
  ): Promise<ListResult<P2SVpnServerConfiguration>> {
    return this.call<ListResult<P2SVpnServerConfiguration>>(
      "GET",
      `${WAN}/{virtualWanName}/p2sVpnServerConfigurations`,
      {
        pathParams: { subscriptionId: this.sub(options), resourceGroupName, virtualWanName },
        options,
      }
    );
  }

  /** `DELETE .../p2sVpnServerConfigurations/{p2SVpnServerConfigurationName}` */
  async p2sVpnServerConfigurationsDelete(
    resourceGroupName: string,
    virtualWanName: string,
    p2SVpnServerConfigurationName: string,
    options: CallOptions = {}
  ): Promise<void> {
    await this.call<void>(
      "DELETE",
      `${WAN}/{virtualWanName}/p2sVpnServerConfigurations/{p2SVpnServerConfigurationName}`,
      {
        pathParams: {
          subscriptionId: this.sub(options),
          resourceGroupName,
          virtualWanName,
          p2SVpnServerConfigurationName,
        },
        options,
      }
    );
  }

  /** `GET .../p2sVpnServerConfigurations/{p2SVpnServerConfigurationName}` */
  async p2sVpnServerConfigurationsGet(
    resourceGroupName: string,
    virtualWanName: string,
    p2SVpnServerConfigurationName: string,
    options: CallOptions = {}
  ): Promise<P2SVpnServerConfiguration> {
    return this.call<P2SVpnServerConfiguration>(
      "GET",
      `${WAN}/{virtualWanName}/p2sVpnServerConfigurations/{p2SVpnServerConfigurationName}`,
      {
        pathParams: {
          subscriptionId: this.sub(options),
          resourceGroupName,
          virtualWanName,
          p2SVpnServerConfigurationName,
        },
        options,
      }
    );
  }

  /** `PUT .../p2sVpnServerConfigurations/{p2SVpnServerConfigurationName}` */
  async p2sVpnServerConfigurationsCreateOrUpdate(
    resourceGroupName: string,
    virtualWanName: string,
    p2SVpnServerConfigurationName: string,
    body: P2SVpnServerConfiguration,
    options: CallOptions = {}
  ): Promise<P2SVpnServerConfiguration> {
    return this.call<P2SVpnServerConfiguration>(
      "PUT",
      `${WAN}/{virtualWanName}/p2sVpnServerConfigurations/{p2SVpnServerConfigurationName}`,
      {
        pathParams: {
          subscriptionId: this.sub(options),
          resourceGroupName,
          virtualWanName,
          p2SVpnServerConfigurationName,
        },
        body,
        options,
      }
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways` */
  async vpnGatewaysListByResourceGroup(
    resourceGroupName: string,
    options: CallOptions = {}
  ): Promise<ListResult<VpnGateway>> {
    return this.call<ListResult<VpnGateway>>("GET", VPN_GW, {
      pathParams: { subscriptionId: this.sub(options), resourceGroupName },
      options,
    });
  }

  /** `DELETE .../vpnGateways/{gatewayName}` */
  async vpnGatewaysDelete(
    resourceGroupName: string,
    gatewayName: string,
    options: CallOptions = {}
  ): Promise<void> {
    await this.call<void>("DELETE", `${VPN_GW}/{gatewayName}`, {
      pathParams: { subscriptionId: this.sub(options), resourceGroupName, gatewayName },
      options,
    });
  }

  /** `GET .../vpnGateways/{gatewayName}` */
  async vpnGatewaysGet(
    resourceGroupName: string,
    gatewayName: string,
    options: CallOptions = {}
  ): Promise<VpnGateway> {
    return this.call<VpnGateway>("GET", `${VPN_GW}/{gatewayName}`, {
      pathParams: { subscriptionId: this.sub(options), resourceGroupName, gatewayName },
      options,
    });
  }

  /** `PATCH .../vpnGateways/{gatewayName}` */
  async vpnGatewaysUpdateTags(
    resourceGroupName: string,
    gatewayName: string,
    body: TagsObject,
    options: CallOptions = {}
  ): Promise<VpnGateway> {
    return this.call<VpnGateway>("PATCH", `${VPN_GW}/{gatewayName}`, {
      pathParams: { subscriptionId: this.sub(options), resourceGroupName, gatewayName },
      body,
      options,
    });
  }

  /** `PUT .../vpnGateways/{gatewayName}` */
  async vpnGatewaysCreateOrUpdate(
    resourceGroupName: string,
    gatewayName: string,
    body: VpnGateway,
    options: CallOptions = {}
  ): Promise<VpnGateway> {
    return this.call<VpnGateway>("PUT", `${VPN_GW}/{gatewayName}`, {
      pathParams: { subscriptionId: this.sub(options), resourceGroupName, gatewayName },
      body,
      options,
    });
  }

  /** `POST .../vpnGateways/{gatewayName}/reset` */
  async vpnGatewaysReset(
    resourceGroupName: string,
    gatewayName: string,
    options: CallOptions = {}
  ): Promise<VpnGateway> {
    return this.call<VpnGateway>("POST", `${VPN_GW}/{gatewayName}/reset`, {
      pathParams: { subscriptionId: this.sub(options), resourceGroupName, gatewayName },
      options,
    });
  }

  /** `GET .../vpnGateways/{gatewayName}/vpnConnections` */
  async vpnConnectionsListByVpnGateway(
    resourceGroupName: string,
    gatewayName: string,
    options: CallOptions = {}
  ): Promise<ListResult<VpnConnection>> {
    return this.call<ListResult<VpnConnection>>("GET", `${VPN_GW}/{gatewayName}/vpnConnections`, {
      pathParams: { subscriptionId: this.sub(options), resourceGroupName, gatewayName },
      options,
    });
  }

  /** `DELETE .../vpnConnections/{connectionName}` */
  async vpnConnectionsDelete(
    resourceGroupName: string,
    gatewayName: string,
    connectionName: string,
    options: CallOptions = {}
  ): Promise<void> {
    await this.call<void>("DELETE", `${VPN_GW}/{gatewayName}/vpnConnections/{connectionName}`, {
      pathParams: { subscriptionId: this.sub(options), resourceGroupName, gatewayName, connectionName },
      options,
    });
  }

  /** `GET .../vpnConnections/{connectionName}` */
  async vpnConnectionsGet(
    resourceGroupName: string,
    gatewayName: string,
    connectionName: string,
    options: CallOptions = {}
  ): Promise<VpnConnection> {
    return this.call<VpnConnection>("GET", `${VPN_GW}/{gatewayName}/vpnConnections/{connectionName}`, {
      pathParams: { subscriptionId: this.sub(options), resourceGroupName, gatewayName, connectionName },
      options,
    });
  }

  /** `PUT .../vpnConnections/{connectionName}` */
  async vpnConnectionsCreateOrUpdate(
    resourceGroupName: string,
    gatewayName: string,
    connectionName: string,
    body: VpnConnection,
    options: CallOptions = {}
  ): Promise<VpnConnection> {
    return this.call<VpnConnection>("PUT", `${VPN_GW}/{gatewayName}/vpnConnections/{connectionName}`, {
      pathParams: { subscriptionId: this.sub(options), resourceGroupName, gatewayName, connectionName },
      body,
      options,
    });
  }

  /** `GET .../vpnConnections/{connectionName}/vpnLinkConnections` */
  async vpnLinkConnectionsListByVpnConnection(
    resourceGroupName: string,
    gatewayName: string,
    connectionName: string,
    options: CallOptions = {}
  ): Promise<ListResult<VpnSiteLinkConnection>> {
    return this.call<ListResult<VpnSiteLinkConnection>>(
      "GET",
      `${VPN_GW}/{gatewayName}/vpnConnections/{connectionName}/vpnLinkConnections`,
      {
        pathParams: { subscriptionId: this.sub(options), resourceGroupName, gatewayName, connectionName },
        options,
      }
    );
  }

  /** `GET .../vpnLinkConnections/{linkConnectionName}` */
  async vpnSiteLinkConnectionsGet(
    resourceGroupName: string,
    gatewayName: string,
    connectionName: string,
    linkConnectionName: string,
    options: CallOptions = {}
  ): Promise<VpnSiteLinkConnection> {
    return this.call<VpnSiteLinkConnection>(
      "GET",
      `${VPN_GW}/{gatewayName}/vpnConnections/{connectionName}/vpnLinkConnections/{linkConnectionName}`,
      {
        pathParams: {
          subscriptionId: this.sub(options),
          resourceGroupName,
          gatewayName,
          connectionName,
          linkConnectionName,
        },
        options,
      }
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnSites` */
  async vpnSitesListByResourceGroup(
    resourceGroupName: string,
    options: CallOptions = {}
  ): Promise<ListResult<VpnSite>> {
    return this.call<ListResult<VpnSite>>("GET", VPN_SITE, {
      pathParams: { subscriptionId: this.sub(options), resourceGroupName },
      options,
    });
  }

  /** `DELETE .../vpnSites/{vpnSiteName}` */
  async vpnSitesDelete(
    resourceGroupName: string,
    vpnSiteName: string,
    options: CallOptions = {}
  ): Promise<void> {
    await this.call<void>("DELETE", `${VPN_SITE}/{vpnSiteName}`, {
      pathParams: { subscriptionId: this.sub(options), resourceGroupName, vpnSiteName },
      options,
    });
  }

  /** `GET .../vpnSites/{vpnSiteName}` */
  async vpnSitesGet(
    resourceGroupName: string,
    vpnSiteName: string,
    options: CallOptions = {}
  ): Promise<VpnSite> {
    return this.call<VpnSite>("GET", `${VPN_SITE}/{vpnSiteName}`, {
      pathParams: { subscriptionId: this.sub(options), resourceGroupName, vpnSiteName },
      options,
    });
  }

  /** `PATCH .../vpnSites/{vpnSiteName}` */
  async vpnSitesUpdateTags(
    resourceGroupName: string,
    vpnSiteName: string,
    body: TagsObject,
    options: CallOptions = {}
  ): Promise<VpnSite> {
    return this.call<VpnSite>("PATCH", `${VPN_SITE}/{vpnSiteName}`, {
      pathParams: { subscriptionId: this.sub(options), resourceGroupName, vpnSiteName },
      body,
      options,
    });
  }

  /** `PUT .../vpnSites/{vpnSiteName}` */
  async vpnSitesCreateOrUpdate(
    resourceGroupName: string,
    vpnSiteName: string,
    body: VpnSite,
    options: CallOptions = {}
  ): Promise<VpnSite> {
    return this.call<VpnSite>("PUT", `${VPN_SITE}/{vpnSiteName}`, {
      pathParams: { subscriptionId: this.sub(options), resourceGroupName, vpnSiteName },
      body,
      options,
    });
  }

  /** `GET .../vpnSites/{vpnSiteName}/vpnSiteLinks` */
  async vpnSiteLinksListByVpnSite(
    resourceGroupName: string,
    vpnSiteName: string,
    options: CallOptions = {}
  ): Promise<ListResult<VpnSiteLink>> {
    return this.call<ListResult<VpnSiteLink>>("GET", `${VPN_SITE}/{vpnSiteName}/vpnSiteLinks`, {
      pathParams: { subscriptionId: this.sub(options), resourceGroupName, vpnSiteName },
      options,
    });
  }

  /** `GET .../vpnSites/{vpnSiteName}/vpnSiteLinks/{vpnSiteLinkName}` */
  async vpnSiteLinksGet(
    resourceGroupName: string,
    vpnSiteName: string,
    vpnSiteLinkName: string,
    options: CallOptions = {}
  ): Promise<VpnSiteLink> {
    return this.call<VpnSiteLink>("GET", `${VPN_SITE}/{vpnSiteName}/vpnSiteLinks/{vpnSiteLinkName}`, {
      pathParams: { subscriptionId: this.sub(options), resourceGroupName, vpnSiteName, vpnSiteLinkName },
      options,
    });
  }

  private sub(options: CallOptions): string {
    const subscriptionId = options.subscriptionId ?? this.subscriptionId;
    if (!subscriptionId) {
      throw new Error("Missing subscriptionId");
    }
    return subscriptionId;
  }

  private async call<T>(method: string, template: string, init: CallInit): Promise<T> {
    const options = init.options ?? {};
    const path = OrchidClient.fillPath(template, init.pathParams ?? {});
    const url = this.buildUrl(path, { ...init.query, "api-version": options.apiVersion ?? this.apiVersion });
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.token) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        let payload: string | undefined;
        if (init.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(init.body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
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
    throw new Error(`Request failed: ${method} ${path}`);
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
