/**
 * Zero-dependency TypeScript SDK for the Azure VirtualWAN management API
 * (`apisguru-apis-azure.com-network-virtualwan-2019-04-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the VirtualWAN OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/p2svpnGateways", operationId: "P2sVpnGateways_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualHubs", operationId: "VirtualHubs_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualWans", operationId: "VirtualWans_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/vpnGateways", operationId: "VpnGateways_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/vpnSites", operationId: "VpnSites_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/p2svpnGateways", operationId: "P2sVpnGateways_ListByResourceGroup" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/p2svpnGateways/{gatewayName}", operationId: "P2sVpnGateways_Delete" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/p2svpnGateways/{gatewayName}", operationId: "P2sVpnGateways_Get" },
  { method: "PATCH", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/p2svpnGateways/{gatewayName}", operationId: "P2sVpnGateways_UpdateTags" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/p2svpnGateways/{gatewayName}", operationId: "P2sVpnGateways_CreateOrUpdate" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/p2svpnGateways/{gatewayName}/generatevpnprofile", operationId: "P2sVpnGateways_GenerateVpnProfile" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/p2svpnGateways/{gatewayName}/getP2sVpnConnectionHealth", operationId: "P2sVpnGateways_GetP2sVpnConnectionHealth" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs", operationId: "VirtualHubs_ListByResourceGroup" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}", operationId: "VirtualHubs_Delete" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}", operationId: "VirtualHubs_Get" },
  { method: "PATCH", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}", operationId: "VirtualHubs_UpdateTags" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}", operationId: "VirtualHubs_CreateOrUpdate" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}/hubVirtualNetworkConnections", operationId: "HubVirtualNetworkConnections_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}/hubVirtualNetworkConnections/{connectionName}", operationId: "HubVirtualNetworkConnections_Get" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans", operationId: "VirtualWans_ListByResourceGroup" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{VirtualWANName}", operationId: "VirtualWans_Delete" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{VirtualWANName}", operationId: "VirtualWans_Get" },
  { method: "PATCH", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{VirtualWANName}", operationId: "VirtualWans_UpdateTags" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{VirtualWANName}", operationId: "VirtualWans_CreateOrUpdate" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{virtualWANName}/supportedSecurityProviders", operationId: "SupportedSecurityProviders" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{virtualWANName}/vpnConfiguration", operationId: "VpnSitesConfiguration_Download" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{virtualWanName}/p2sVpnServerConfigurations", operationId: "P2sVpnServerConfigurations_ListByVirtualWan" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{virtualWanName}/p2sVpnServerConfigurations/{p2SVpnServerConfigurationName}", operationId: "P2sVpnServerConfigurations_Delete" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{virtualWanName}/p2sVpnServerConfigurations/{p2SVpnServerConfigurationName}", operationId: "P2sVpnServerConfigurations_Get" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{virtualWanName}/p2sVpnServerConfigurations/{p2SVpnServerConfigurationName}", operationId: "P2sVpnServerConfigurations_CreateOrUpdate" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways", operationId: "VpnGateways_ListByResourceGroup" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}", operationId: "VpnGateways_Delete" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}", operationId: "VpnGateways_Get" },
  { method: "PATCH", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}", operationId: "VpnGateways_UpdateTags" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}", operationId: "VpnGateways_CreateOrUpdate" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}/reset", operationId: "VpnGateways_Reset" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}/vpnConnections", operationId: "VpnConnections_ListByVpnGateway" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}/vpnConnections/{connectionName}", operationId: "VpnConnections_Delete" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}/vpnConnections/{connectionName}", operationId: "VpnConnections_Get" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}/vpnConnections/{connectionName}", operationId: "VpnConnections_CreateOrUpdate" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnSites", operationId: "VpnSites_ListByResourceGroup" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnSites/{vpnSiteName}", operationId: "VpnSites_Delete" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnSites/{vpnSiteName}", operationId: "VpnSites_Get" },
  { method: "PATCH", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnSites/{vpnSiteName}", operationId: "VpnSites_UpdateTags" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnSites/{vpnSiteName}", operationId: "VpnSites_CreateOrUpdate" },
];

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

/** Constructor options for {@link VirtualWanClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2019-04-01`. */
  apiVersion?: string;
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

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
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
const DEFAULT_API_VERSION = "2019-04-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function encodeSegment(key: string, value: string): string {
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  const filled = template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
  });
  return filled.replace(/\/{2,}/g, "/");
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

/**
 * Typed client for the Azure VirtualWAN management API.
 *
 * @example
 * const client = new VirtualWanClient({ token: process.env.AZURE_TOKEN });
 * const hubs = await client.virtualHubsList(subscriptionId);
 */
export class VirtualWanClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/p2svpnGateways`. */
  async p2sVpnGatewaysList(subscriptionId: string, options: RequestOptions = {}): Promise<ListP2SVpnGatewaysResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Network/p2svpnGateways", { subscriptionId });
    return this.send<ListP2SVpnGatewaysResult>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualHubs`. */
  async virtualHubsList(subscriptionId: string, options: RequestOptions = {}): Promise<ListVirtualHubsResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualHubs", { subscriptionId });
    return this.send<ListVirtualHubsResult>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualWans`. */
  async virtualWansList(subscriptionId: string, options: RequestOptions = {}): Promise<ListVirtualWANsResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualWans", { subscriptionId });
    return this.send<ListVirtualWANsResult>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/vpnGateways`. */
  async vpnGatewaysList(subscriptionId: string, options: RequestOptions = {}): Promise<ListVpnGatewaysResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Network/vpnGateways", { subscriptionId });
    return this.send<ListVpnGatewaysResult>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/vpnSites`. */
  async vpnSitesList(subscriptionId: string, options: RequestOptions = {}): Promise<ListVpnSitesResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Network/vpnSites", { subscriptionId });
    return this.send<ListVpnSitesResult>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/p2svpnGateways`. */
  async p2sVpnGatewaysListByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ListP2SVpnGatewaysResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/p2svpnGateways", { subscriptionId, resourceGroupName });
    return this.send<ListP2SVpnGatewaysResult>("GET", path, { signal: options.signal });
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/p2svpnGateways/{gatewayName}`. */
  async p2sVpnGatewaysDelete(
    subscriptionId: string,
    resourceGroupName: string,
    gatewayName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/p2svpnGateways/{gatewayName}", { subscriptionId, resourceGroupName, gatewayName });
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/p2svpnGateways/{gatewayName}`. */
  async p2sVpnGatewaysGet(
    subscriptionId: string,
    resourceGroupName: string,
    gatewayName: string,
    options: RequestOptions = {}
  ): Promise<P2SVpnGateway> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/p2svpnGateways/{gatewayName}", { subscriptionId, resourceGroupName, gatewayName });
    return this.send<P2SVpnGateway>("GET", path, { signal: options.signal });
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/p2svpnGateways/{gatewayName}`. */
  async p2sVpnGatewaysUpdateTags(
    subscriptionId: string,
    resourceGroupName: string,
    gatewayName: string,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<P2SVpnGateway> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/p2svpnGateways/{gatewayName}", { subscriptionId, resourceGroupName, gatewayName });
    return this.send<P2SVpnGateway>("PATCH", path, { body, signal: options.signal });
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/p2svpnGateways/{gatewayName}`. */
  async p2sVpnGatewaysCreateOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    gatewayName: string,
    body: P2SVpnGateway,
    options: RequestOptions = {}
  ): Promise<P2SVpnGateway> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/p2svpnGateways/{gatewayName}", { subscriptionId, resourceGroupName, gatewayName });
    return this.send<P2SVpnGateway>("PUT", path, { body, signal: options.signal });
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/p2svpnGateways/{gatewayName}/generatevpnprofile`. */
  async p2sVpnGatewaysGenerateVpnProfile(
    subscriptionId: string,
    resourceGroupName: string,
    gatewayName: string,
    body: P2SVpnProfileParameters,
    options: RequestOptions = {}
  ): Promise<VpnProfileResponse> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/p2svpnGateways/{gatewayName}/generatevpnprofile", { subscriptionId, resourceGroupName, gatewayName });
    return this.send<VpnProfileResponse>("POST", path, { body, signal: options.signal });
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/p2svpnGateways/{gatewayName}/getP2sVpnConnectionHealth`. */
  async p2sVpnGatewaysGetConnectionHealth(
    subscriptionId: string,
    resourceGroupName: string,
    gatewayName: string,
    options: RequestOptions = {}
  ): Promise<P2SVpnGateway> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/p2svpnGateways/{gatewayName}/getP2sVpnConnectionHealth", { subscriptionId, resourceGroupName, gatewayName });
    return this.send<P2SVpnGateway>("POST", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs`. */
  async virtualHubsListByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ListVirtualHubsResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs", { subscriptionId, resourceGroupName });
    return this.send<ListVirtualHubsResult>("GET", path, { signal: options.signal });
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}`. */
  async virtualHubsDelete(
    subscriptionId: string,
    resourceGroupName: string,
    virtualHubName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}", { subscriptionId, resourceGroupName, virtualHubName });
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}`. */
  async virtualHubsGet(
    subscriptionId: string,
    resourceGroupName: string,
    virtualHubName: string,
    options: RequestOptions = {}
  ): Promise<VirtualHub> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}", { subscriptionId, resourceGroupName, virtualHubName });
    return this.send<VirtualHub>("GET", path, { signal: options.signal });
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}`. */
  async virtualHubsUpdateTags(
    subscriptionId: string,
    resourceGroupName: string,
    virtualHubName: string,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<VirtualHub> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}", { subscriptionId, resourceGroupName, virtualHubName });
    return this.send<VirtualHub>("PATCH", path, { body, signal: options.signal });
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}`. */
  async virtualHubsCreateOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    virtualHubName: string,
    body: VirtualHub,
    options: RequestOptions = {}
  ): Promise<VirtualHub> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}", { subscriptionId, resourceGroupName, virtualHubName });
    return this.send<VirtualHub>("PUT", path, { body, signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}/hubVirtualNetworkConnections`. */
  async hubVirtualNetworkConnectionsList(
    subscriptionId: string,
    resourceGroupName: string,
    virtualHubName: string,
    options: RequestOptions = {}
  ): Promise<ListHubVirtualNetworkConnectionsResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}/hubVirtualNetworkConnections", { subscriptionId, resourceGroupName, virtualHubName });
    return this.send<ListHubVirtualNetworkConnectionsResult>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}/hubVirtualNetworkConnections/{connectionName}`. */
  async hubVirtualNetworkConnectionsGet(
    subscriptionId: string,
    resourceGroupName: string,
    virtualHubName: string,
    connectionName: string,
    options: RequestOptions = {}
  ): Promise<HubVirtualNetworkConnection> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}/hubVirtualNetworkConnections/{connectionName}", { subscriptionId, resourceGroupName, virtualHubName, connectionName });
    return this.send<HubVirtualNetworkConnection>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans`. */
  async virtualWansListByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ListVirtualWANsResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans", { subscriptionId, resourceGroupName });
    return this.send<ListVirtualWANsResult>("GET", path, { signal: options.signal });
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{VirtualWANName}`. */
  async virtualWansDelete(
    subscriptionId: string,
    resourceGroupName: string,
    virtualWanName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{VirtualWANName}", { subscriptionId, resourceGroupName, VirtualWANName: virtualWanName });
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{VirtualWANName}`. */
  async virtualWansGet(
    subscriptionId: string,
    resourceGroupName: string,
    virtualWanName: string,
    options: RequestOptions = {}
  ): Promise<VirtualWAN> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{VirtualWANName}", { subscriptionId, resourceGroupName, VirtualWANName: virtualWanName });
    return this.send<VirtualWAN>("GET", path, { signal: options.signal });
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{VirtualWANName}`. */
  async virtualWansUpdateTags(
    subscriptionId: string,
    resourceGroupName: string,
    virtualWanName: string,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<VirtualWAN> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{VirtualWANName}", { subscriptionId, resourceGroupName, VirtualWANName: virtualWanName });
    return this.send<VirtualWAN>("PATCH", path, { body, signal: options.signal });
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{VirtualWANName}`. */
  async virtualWansCreateOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    virtualWanName: string,
    body: VirtualWAN,
    options: RequestOptions = {}
  ): Promise<VirtualWAN> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{VirtualWANName}", { subscriptionId, resourceGroupName, VirtualWANName: virtualWanName });
    return this.send<VirtualWAN>("PUT", path, { body, signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{virtualWANName}/supportedSecurityProviders`. */
  async supportedSecurityProviders(
    subscriptionId: string,
    resourceGroupName: string,
    virtualWanName: string,
    options: RequestOptions = {}
  ): Promise<VirtualWanSecurityProviders> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{virtualWANName}/supportedSecurityProviders", { subscriptionId, resourceGroupName, virtualWANName: virtualWanName });
    return this.send<VirtualWanSecurityProviders>("GET", path, { signal: options.signal });
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{virtualWANName}/vpnConfiguration`. */
  async vpnSitesConfigurationDownload(
    subscriptionId: string,
    resourceGroupName: string,
    virtualWanName: string,
    body: GetVpnSitesConfigurationRequest,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{virtualWANName}/vpnConfiguration", { subscriptionId, resourceGroupName, virtualWANName: virtualWanName });
    await this.sendRaw("POST", path, { body, signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{virtualWanName}/p2sVpnServerConfigurations`. */
  async p2sVpnServerConfigurationsListByVirtualWan(
    subscriptionId: string,
    resourceGroupName: string,
    virtualWanName: string,
    options: RequestOptions = {}
  ): Promise<ListP2SVpnServerConfigurationsResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{virtualWanName}/p2sVpnServerConfigurations", { subscriptionId, resourceGroupName, virtualWanName });
    return this.send<ListP2SVpnServerConfigurationsResult>("GET", path, { signal: options.signal });
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{virtualWanName}/p2sVpnServerConfigurations/{p2SVpnServerConfigurationName}`. */
  async p2sVpnServerConfigurationsDelete(
    subscriptionId: string,
    resourceGroupName: string,
    virtualWanName: string,
    p2sVpnServerConfigurationName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{virtualWanName}/p2sVpnServerConfigurations/{p2SVpnServerConfigurationName}", { subscriptionId, resourceGroupName, virtualWanName, p2SVpnServerConfigurationName: p2sVpnServerConfigurationName });
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{virtualWanName}/p2sVpnServerConfigurations/{p2SVpnServerConfigurationName}`. */
  async p2sVpnServerConfigurationsGet(
    subscriptionId: string,
    resourceGroupName: string,
    virtualWanName: string,
    p2sVpnServerConfigurationName: string,
    options: RequestOptions = {}
  ): Promise<P2SVpnServerConfiguration> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{virtualWanName}/p2sVpnServerConfigurations/{p2SVpnServerConfigurationName}", { subscriptionId, resourceGroupName, virtualWanName, p2SVpnServerConfigurationName: p2sVpnServerConfigurationName });
    return this.send<P2SVpnServerConfiguration>("GET", path, { signal: options.signal });
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{virtualWanName}/p2sVpnServerConfigurations/{p2SVpnServerConfigurationName}`. */
  async p2sVpnServerConfigurationsCreateOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    virtualWanName: string,
    p2sVpnServerConfigurationName: string,
    body: P2SVpnServerConfiguration,
    options: RequestOptions = {}
  ): Promise<P2SVpnServerConfiguration> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{virtualWanName}/p2sVpnServerConfigurations/{p2SVpnServerConfigurationName}", { subscriptionId, resourceGroupName, virtualWanName, p2SVpnServerConfigurationName: p2sVpnServerConfigurationName });
    return this.send<P2SVpnServerConfiguration>("PUT", path, { body, signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways`. */
  async vpnGatewaysListByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ListVpnGatewaysResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways", { subscriptionId, resourceGroupName });
    return this.send<ListVpnGatewaysResult>("GET", path, { signal: options.signal });
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}`. */
  async vpnGatewaysDelete(
    subscriptionId: string,
    resourceGroupName: string,
    gatewayName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}", { subscriptionId, resourceGroupName, gatewayName });
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}`. */
  async vpnGatewaysGet(
    subscriptionId: string,
    resourceGroupName: string,
    gatewayName: string,
    options: RequestOptions = {}
  ): Promise<VpnGateway> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}", { subscriptionId, resourceGroupName, gatewayName });
    return this.send<VpnGateway>("GET", path, { signal: options.signal });
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}`. */
  async vpnGatewaysUpdateTags(
    subscriptionId: string,
    resourceGroupName: string,
    gatewayName: string,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<VpnGateway> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}", { subscriptionId, resourceGroupName, gatewayName });
    return this.send<VpnGateway>("PATCH", path, { body, signal: options.signal });
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}`. */
  async vpnGatewaysCreateOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    gatewayName: string,
    body: VpnGateway,
    options: RequestOptions = {}
  ): Promise<VpnGateway> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}", { subscriptionId, resourceGroupName, gatewayName });
    return this.send<VpnGateway>("PUT", path, { body, signal: options.signal });
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}/reset`. */
  async vpnGatewaysReset(
    subscriptionId: string,
    resourceGroupName: string,
    gatewayName: string,
    options: RequestOptions = {}
  ): Promise<VpnGateway> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}/reset", { subscriptionId, resourceGroupName, gatewayName });
    return this.send<VpnGateway>("POST", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}/vpnConnections`. */
  async vpnConnectionsListByVpnGateway(
    subscriptionId: string,
    resourceGroupName: string,
    gatewayName: string,
    options: RequestOptions = {}
  ): Promise<ListVpnConnectionsResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}/vpnConnections", { subscriptionId, resourceGroupName, gatewayName });
    return this.send<ListVpnConnectionsResult>("GET", path, { signal: options.signal });
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}/vpnConnections/{connectionName}`. */
  async vpnConnectionsDelete(
    subscriptionId: string,
    resourceGroupName: string,
    gatewayName: string,
    connectionName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}/vpnConnections/{connectionName}", { subscriptionId, resourceGroupName, gatewayName, connectionName });
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}/vpnConnections/{connectionName}`. */
  async vpnConnectionsGet(
    subscriptionId: string,
    resourceGroupName: string,
    gatewayName: string,
    connectionName: string,
    options: RequestOptions = {}
  ): Promise<VpnConnection> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}/vpnConnections/{connectionName}", { subscriptionId, resourceGroupName, gatewayName, connectionName });
    return this.send<VpnConnection>("GET", path, { signal: options.signal });
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}/vpnConnections/{connectionName}`. */
  async vpnConnectionsCreateOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    gatewayName: string,
    connectionName: string,
    body: VpnConnection,
    options: RequestOptions = {}
  ): Promise<VpnConnection> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}/vpnConnections/{connectionName}", { subscriptionId, resourceGroupName, gatewayName, connectionName });
    return this.send<VpnConnection>("PUT", path, { body, signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnSites`. */
  async vpnSitesListByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ListVpnSitesResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnSites", { subscriptionId, resourceGroupName });
    return this.send<ListVpnSitesResult>("GET", path, { signal: options.signal });
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnSites/{vpnSiteName}`. */
  async vpnSitesDelete(
    subscriptionId: string,
    resourceGroupName: string,
    vpnSiteName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnSites/{vpnSiteName}", { subscriptionId, resourceGroupName, vpnSiteName });
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnSites/{vpnSiteName}`. */
  async vpnSitesGet(
    subscriptionId: string,
    resourceGroupName: string,
    vpnSiteName: string,
    options: RequestOptions = {}
  ): Promise<VpnSite> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnSites/{vpnSiteName}", { subscriptionId, resourceGroupName, vpnSiteName });
    return this.send<VpnSite>("GET", path, { signal: options.signal });
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnSites/{vpnSiteName}`. */
  async vpnSitesUpdateTags(
    subscriptionId: string,
    resourceGroupName: string,
    vpnSiteName: string,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<VpnSite> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnSites/{vpnSiteName}", { subscriptionId, resourceGroupName, vpnSiteName });
    return this.send<VpnSite>("PATCH", path, { body, signal: options.signal });
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnSites/{vpnSiteName}`. */
  async vpnSitesCreateOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    vpnSiteName: string,
    body: VpnSite,
    options: RequestOptions = {}
  ): Promise<VpnSite> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnSites/{vpnSiteName}", { subscriptionId, resourceGroupName, vpnSiteName });
    return this.send<VpnSite>("PUT", path, { body, signal: options.signal });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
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
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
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

/** Convenience factory mirroring `new VirtualWanClient(options)`. */
export function createClient(options: ClientOptions = {}): VirtualWanClient {
  return new VirtualWanClient(options);
}
