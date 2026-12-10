/**
 * Zero-dependency TypeScript SDK for the Azure VirtualWAN as a Service
 * management API (`apisguru-apis-azure.com-network-virtualwan-2018-10-01-swagger`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Compact route table: `METHOD|path template|operationId`. */
const ROUTES: readonly string[] = [
  "GET|/subscriptions/{subscriptionId}/providers/Microsoft.Network/p2svpnGateways|P2sVpnGateways_List",
  "GET|/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualHubs|VirtualHubs_List",
  "GET|/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualWans|VirtualWans_List",
  "GET|/subscriptions/{subscriptionId}/providers/Microsoft.Network/vpnGateways|VpnGateways_List",
  "GET|/subscriptions/{subscriptionId}/providers/Microsoft.Network/vpnSites|VpnSites_List",
  "GET|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/p2svpnGateways|P2sVpnGateways_ListByResourceGroup",
  "DELETE|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/p2svpnGateways/{gatewayName}|P2sVpnGateways_Delete",
  "GET|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/p2svpnGateways/{gatewayName}|P2sVpnGateways_Get",
  "PATCH|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/p2svpnGateways/{gatewayName}|P2sVpnGateways_UpdateTags",
  "PUT|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/p2svpnGateways/{gatewayName}|P2sVpnGateways_CreateOrUpdate",
  "POST|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/p2svpnGateways/{gatewayName}/generatevpnprofile|P2sVpnGateways_GenerateVpnProfile",
  "GET|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs|VirtualHubs_ListByResourceGroup",
  "DELETE|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}|VirtualHubs_Delete",
  "GET|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}|VirtualHubs_Get",
  "PATCH|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}|VirtualHubs_UpdateTags",
  "PUT|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}|VirtualHubs_CreateOrUpdate",
  "GET|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}/hubVirtualNetworkConnections|HubVirtualNetworkConnections_List",
  "GET|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}/hubVirtualNetworkConnections/{connectionName}|HubVirtualNetworkConnections_Get",
  "GET|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans|VirtualWans_ListByResourceGroup",
  "DELETE|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{VirtualWANName}|VirtualWans_Delete",
  "GET|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{VirtualWANName}|VirtualWans_Get",
  "PATCH|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{VirtualWANName}|VirtualWans_UpdateTags",
  "PUT|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{VirtualWANName}|VirtualWans_CreateOrUpdate",
  "GET|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{virtualWANName}/supportedSecurityProviders|SupportedSecurityProviders",
  "POST|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{virtualWANName}/vpnConfiguration|VpnSitesConfiguration_Download",
  "GET|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{virtualWanName}/p2sVpnServerConfigurations|P2sVpnServerConfigurations_ListByVirtualWan",
  "DELETE|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{virtualWanName}/p2sVpnServerConfigurations/{p2SVpnServerConfigurationName}|P2sVpnServerConfigurations_Delete",
  "GET|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{virtualWanName}/p2sVpnServerConfigurations/{p2SVpnServerConfigurationName}|P2sVpnServerConfigurations_Get",
  "PUT|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{virtualWanName}/p2sVpnServerConfigurations/{p2SVpnServerConfigurationName}|P2sVpnServerConfigurations_CreateOrUpdate",
  "GET|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways|VpnGateways_ListByResourceGroup",
  "DELETE|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}|VpnGateways_Delete",
  "GET|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}|VpnGateways_Get",
  "PATCH|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}|VpnGateways_UpdateTags",
  "PUT|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}|VpnGateways_CreateOrUpdate",
  "GET|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}/vpnConnections|VpnConnections_ListByVpnGateway",
  "DELETE|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}/vpnConnections/{connectionName}|VpnConnections_Delete",
  "GET|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}/vpnConnections/{connectionName}|VpnConnections_Get",
  "PUT|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}/vpnConnections/{connectionName}|VpnConnections_CreateOrUpdate",
  "GET|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnSites|VpnSites_ListByResourceGroup",
  "DELETE|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnSites/{vpnSiteName}|VpnSites_Delete",
  "GET|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnSites/{vpnSiteName}|VpnSites_Get",
  "PATCH|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnSites/{vpnSiteName}|VpnSites_UpdateTags",
  "PUT|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnSites/{vpnSiteName}|VpnSites_CreateOrUpdate",
];

function routePart(route: string, index: number): string {
  return route.split("|")[index] ?? "";
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map((route) => ({
  method: routePart(route, 0),
  path: routePart(route, 1),
  operationId: routePart(route, 2),
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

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

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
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
  signal?: AbortSignal;
}

/** Path parameters addressing a subscription scope. */
export interface SubscriptionScope {
  subscriptionId: string;
}

/** Path parameters addressing a resource-group scope. */
export interface ResourceGroupScope extends SubscriptionScope {
  resourceGroupName: string;
}

/** Path parameters addressing a named gateway. */
export interface GatewayNameScope extends ResourceGroupScope {
  gatewayName: string;
}

/** Path parameters addressing a named virtual hub. */
export interface VirtualHubNameScope extends ResourceGroupScope {
  virtualHubName: string;
}

/** Path parameters addressing a hub virtual network connection. */
export interface HubConnectionScope extends VirtualHubNameScope {
  connectionName: string;
}

/** Path parameters addressing a VirtualWAN by its `VirtualWANName` segment. */
export interface VirtualWanNameScope extends ResourceGroupScope {
  VirtualWANName: string;
}

/** Path parameters addressing a VirtualWAN by its `virtualWanName` segment. */
export interface VirtualWanLowerScope extends ResourceGroupScope {
  virtualWanName: string;
}

/** Path parameters addressing a P2SVpnServerConfiguration. */
export interface P2SVpnServerConfigurationScope extends VirtualWanLowerScope {
  p2SVpnServerConfigurationName: string;
}

/** Path parameters addressing a VPN connection. */
export interface VpnConnectionScope extends GatewayNameScope {
  connectionName: string;
}

/** Path parameters addressing a VpnSite. */
export interface VpnSiteNameScope extends ResourceGroupScope {
  vpnSiteName: string;
}

/** Query parameters shared by every operation. */
export interface QueryParams {
  apiVersion?: string;
}

/** Options accepted by subscription-scoped operations. */
export interface ScopedParams extends QueryParams {
  subscriptionId: string;
}

/** Options accepted by resource-group scoped operations. */
export interface ResourceGroupParams extends QueryParams {
  subscriptionId: string;
  resourceGroupName: string;
}

/** Options accepted by gateway-scoped operations. */
export interface GatewayParams extends ResourceGroupParams {
  gatewayName: string;
}

/** Options accepted by virtual-hub-scoped operations. */
export interface VirtualHubParams extends ResourceGroupParams {
  virtualHubName: string;
}

/** Options accepted by hub-connection operations. */
export interface HubConnectionParams extends VirtualHubParams {
  connectionName: string;
}

/** Options accepted by VirtualWAN operations using `VirtualWANName`. */
export interface VirtualWanNameParams extends ResourceGroupParams {
  VirtualWANName: string;
}

/** Options accepted by VirtualWAN operations using `virtualWANName`. */
export interface VirtualWanUpperParams extends ResourceGroupParams {
  virtualWANName: string;
}

/** Options accepted by VirtualWAN operations using `virtualWanName`. */
export interface VirtualWanLowerParams extends ResourceGroupParams {
  virtualWanName: string;
}

/** Options accepted by P2SVpnServerConfiguration operations. */
export interface P2SVpnServerConfigurationParams extends VirtualWanLowerParams {
  p2SVpnServerConfigurationName: string;
}

/** Options accepted by VPN connection operations. */
export interface VpnConnectionParams extends GatewayParams {
  connectionName: string;
}

/** Options accepted by VpnSite operations. */
export interface VpnSiteParams extends ResourceGroupParams {
  vpnSiteName: string;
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
const DEFAULT_API_VERSION = "2018-10-01";
const RETRYABLE: readonly number[] = [429, 502, 503, 504];

function seg(value: string, label: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

function headerValue(value: string): string {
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

/** Interpolate and encode every `{param}` placeholder of a path template. */
function fill(template: string, params: object): string {
  const bag = params as Readonly<Record<string, unknown>>;
  return template.replace(/\{(\w+)\}/g, (_all, key: string) => {
    const value = bag[key];
    return seg(typeof value === "string" ? value : "", key);
  });
}

/**
 * Typed client for the Azure VirtualWAN management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const hubs = await client.virtualHubsList({ subscriptionId: "sub" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  static {
    for (const route of ROUTES) {
      const method = routePart(route, 0);
      const template = routePart(route, 1);
      const operationId = routePart(route, 2);
      const name = `${operationId.slice(0, 1).toLowerCase()}${operationId.slice(1).replace(/_/g, "")}`;
      const sendsBody = method === "PUT" || method === "PATCH" || method === "POST";
      (OrchidClient.prototype as unknown as Record<string, unknown>)[name] = function (
        this: OrchidClient,
        params: object,
        first?: unknown,
        second?: RequestOptions
      ): Promise<unknown> {
        const bag = params as Record<string, unknown>;
        const options = (sendsBody ? second : (first as RequestOptions | undefined)) ?? {};
        return this.send(method, fill(template, bag), bag, sendsBody ? first : undefined, options);
      };
    }
  }

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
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

  private async send<T>(
    method: string,
    path: string,
    params: Record<string, unknown>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const version = typeof params.apiVersion === "string" ? params.apiVersion : this.apiVersion;
    const url = this.buildUrl(path, { "api-version": version });
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, headerValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${headerValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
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

/** Typed surface of {@link OrchidClient}: one method per OpenAPI operation. */
export interface OrchidClient {
  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/p2svpnGateways`. */
  p2sVpnGatewaysList(params: ScopedParams, options?: RequestOptions): Promise<ListP2SVpnGatewaysResult>;
  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualHubs`. */
  virtualHubsList(params: ScopedParams, options?: RequestOptions): Promise<ListVirtualHubsResult>;
  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualWans`. */
  virtualWansList(params: ScopedParams, options?: RequestOptions): Promise<ListVirtualWANsResult>;
  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/vpnGateways`. */
  vpnGatewaysList(params: ScopedParams, options?: RequestOptions): Promise<ListVpnGatewaysResult>;
  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/vpnSites`. */
  vpnSitesList(params: ScopedParams, options?: RequestOptions): Promise<ListVpnSitesResult>;
  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/p2svpnGateways`. */
  p2sVpnGatewaysListByResourceGroup(
    params: ResourceGroupParams,
    options?: RequestOptions
  ): Promise<ListP2SVpnGatewaysResult>;
  /** `DELETE .../p2svpnGateways/{gatewayName}`. */
  p2sVpnGatewaysDelete(params: GatewayParams, options?: RequestOptions): Promise<void>;
  /** `GET .../p2svpnGateways/{gatewayName}`. */
  p2sVpnGatewaysGet(params: GatewayParams, options?: RequestOptions): Promise<P2SVpnGateway>;
  /** `PATCH .../p2svpnGateways/{gatewayName}`. */
  p2sVpnGatewaysUpdateTags(
    params: GatewayParams,
    body: TagsObject,
    options?: RequestOptions
  ): Promise<P2SVpnGateway>;
  /** `PUT .../p2svpnGateways/{gatewayName}`. */
  p2sVpnGatewaysCreateOrUpdate(
    params: GatewayParams,
    body: P2SVpnGateway,
    options?: RequestOptions
  ): Promise<P2SVpnGateway>;
  /** `POST .../p2svpnGateways/{gatewayName}/generatevpnprofile`. */
  p2sVpnGatewaysGenerateVpnProfile(
    params: GatewayParams,
    body: P2SVpnProfileParameters,
    options?: RequestOptions
  ): Promise<VpnProfileResponse>;
  /** `GET .../virtualHubs`. */
  virtualHubsListByResourceGroup(
    params: ResourceGroupParams,
    options?: RequestOptions
  ): Promise<ListVirtualHubsResult>;
  /** `DELETE .../virtualHubs/{virtualHubName}`. */
  virtualHubsDelete(params: VirtualHubParams, options?: RequestOptions): Promise<void>;
  /** `GET .../virtualHubs/{virtualHubName}`. */
  virtualHubsGet(params: VirtualHubParams, options?: RequestOptions): Promise<VirtualHub>;
  /** `PATCH .../virtualHubs/{virtualHubName}`. */
  virtualHubsUpdateTags(
    params: VirtualHubParams,
    body: TagsObject,
    options?: RequestOptions
  ): Promise<VirtualHub>;
  /** `PUT .../virtualHubs/{virtualHubName}`. */
  virtualHubsCreateOrUpdate(
    params: VirtualHubParams,
    body: VirtualHub,
    options?: RequestOptions
  ): Promise<VirtualHub>;
  /** `GET .../virtualHubs/{virtualHubName}/hubVirtualNetworkConnections`. */
  hubVirtualNetworkConnectionsList(
    params: VirtualHubParams,
    options?: RequestOptions
  ): Promise<ListHubVirtualNetworkConnectionsResult>;
  /** `GET .../hubVirtualNetworkConnections/{connectionName}`. */
  hubVirtualNetworkConnectionsGet(
    params: HubConnectionParams,
    options?: RequestOptions
  ): Promise<HubVirtualNetworkConnection>;
  /** `GET .../virtualWans`. */
  virtualWansListByResourceGroup(
    params: ResourceGroupParams,
    options?: RequestOptions
  ): Promise<ListVirtualWANsResult>;
  /** `DELETE .../virtualWans/{VirtualWANName}`. */
  virtualWansDelete(params: VirtualWanNameParams, options?: RequestOptions): Promise<void>;
  /** `GET .../virtualWans/{VirtualWANName}`. */
  virtualWansGet(params: VirtualWanNameParams, options?: RequestOptions): Promise<VirtualWAN>;
  /** `PATCH .../virtualWans/{VirtualWANName}`. */
  virtualWansUpdateTags(
    params: VirtualWanNameParams,
    body: TagsObject,
    options?: RequestOptions
  ): Promise<VirtualWAN>;
  /** `PUT .../virtualWans/{VirtualWANName}`. */
  virtualWansCreateOrUpdate(
    params: VirtualWanNameParams,
    body: VirtualWAN,
    options?: RequestOptions
  ): Promise<VirtualWAN>;
  /** `GET .../virtualWans/{virtualWANName}/supportedSecurityProviders`. */
  supportedSecurityProviders(
    params: VirtualWanUpperParams,
    options?: RequestOptions
  ): Promise<VirtualWanSecurityProviders>;
  /** `POST .../virtualWans/{virtualWANName}/vpnConfiguration`. */
  vpnSitesConfigurationDownload(
    params: VirtualWanUpperParams,
    body: GetVpnSitesConfigurationRequest,
    options?: RequestOptions
  ): Promise<void>;
  /** `GET .../virtualWans/{virtualWanName}/p2sVpnServerConfigurations`. */
  p2sVpnServerConfigurationsListByVirtualWan(
    params: VirtualWanLowerParams,
    options?: RequestOptions
  ): Promise<ListP2SVpnServerConfigurationsResult>;
  /** `DELETE .../p2sVpnServerConfigurations/{p2SVpnServerConfigurationName}`. */
  p2sVpnServerConfigurationsDelete(
    params: P2SVpnServerConfigurationParams,
    options?: RequestOptions
  ): Promise<void>;
  /** `GET .../p2sVpnServerConfigurations/{p2SVpnServerConfigurationName}`. */
  p2sVpnServerConfigurationsGet(
    params: P2SVpnServerConfigurationParams,
    options?: RequestOptions
  ): Promise<P2SVpnServerConfiguration>;
  /** `PUT .../p2sVpnServerConfigurations/{p2SVpnServerConfigurationName}`. */
  p2sVpnServerConfigurationsCreateOrUpdate(
    params: P2SVpnServerConfigurationParams,
    body: P2SVpnServerConfiguration,
    options?: RequestOptions
  ): Promise<P2SVpnServerConfiguration>;
  /** `GET .../vpnGateways`. */
  vpnGatewaysListByResourceGroup(
    params: ResourceGroupParams,
    options?: RequestOptions
  ): Promise<ListVpnGatewaysResult>;
  /** `DELETE .../vpnGateways/{gatewayName}`. */
  vpnGatewaysDelete(params: GatewayParams, options?: RequestOptions): Promise<void>;
  /** `GET .../vpnGateways/{gatewayName}`. */
  vpnGatewaysGet(params: GatewayParams, options?: RequestOptions): Promise<VpnGateway>;
  /** `PATCH .../vpnGateways/{gatewayName}`. */
  vpnGatewaysUpdateTags(
    params: GatewayParams,
    body: TagsObject,
    options?: RequestOptions
  ): Promise<VpnGateway>;
  /** `PUT .../vpnGateways/{gatewayName}`. */
  vpnGatewaysCreateOrUpdate(
    params: GatewayParams,
    body: VpnGateway,
    options?: RequestOptions
  ): Promise<VpnGateway>;
  /** `GET .../vpnGateways/{gatewayName}/vpnConnections`. */
  vpnConnectionsListByVpnGateway(
    params: GatewayParams,
    options?: RequestOptions
  ): Promise<ListVpnConnectionsResult>;
  /** `DELETE .../vpnConnections/{connectionName}`. */
  vpnConnectionsDelete(params: VpnConnectionParams, options?: RequestOptions): Promise<void>;
  /** `GET .../vpnConnections/{connectionName}`. */
  vpnConnectionsGet(params: VpnConnectionParams, options?: RequestOptions): Promise<VpnConnection>;
  /** `PUT .../vpnConnections/{connectionName}`. */
  vpnConnectionsCreateOrUpdate(
    params: VpnConnectionParams,
    body: VpnConnection,
    options?: RequestOptions
  ): Promise<VpnConnection>;
  /** `GET .../vpnSites`. */
  vpnSitesListByResourceGroup(
    params: ResourceGroupParams,
    options?: RequestOptions
  ): Promise<ListVpnSitesResult>;
  /** `DELETE .../vpnSites/{vpnSiteName}`. */
  vpnSitesDelete(params: VpnSiteParams, options?: RequestOptions): Promise<void>;
  /** `GET .../vpnSites/{vpnSiteName}`. */
  vpnSitesGet(params: VpnSiteParams, options?: RequestOptions): Promise<VpnSite>;
  /** `PATCH .../vpnSites/{vpnSiteName}`. */
  vpnSitesUpdateTags(params: VpnSiteParams, body: TagsObject, options?: RequestOptions): Promise<VpnSite>;
  /** `PUT .../vpnSites/{vpnSiteName}`. */
  vpnSitesCreateOrUpdate(params: VpnSiteParams, body: VpnSite, options?: RequestOptions): Promise<VpnSite>;
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
