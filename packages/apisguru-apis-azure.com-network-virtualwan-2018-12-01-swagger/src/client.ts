/**
 * Zero-dependency TypeScript SDK for the Azure VirtualWAN As a Service
 * management API (`apisguru-apis-azure.com-network-virtualwan-2018-12-01-swagger`).
 *
 * Only Web Standards are used at runtime: `fetch`, `URL`, `Headers`, `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUB_PATH = "/subscriptions/{subscriptionId}";
const NET_PATH = "/providers/Microsoft.Network";
const RG_PATH = "/resourceGroups/{resourceGroupName}";
const P2S_GATEWAYS = "p2svpnGateways";
const VIRTUAL_HUBS = "virtualHubs";
const VIRTUAL_WANS = "virtualWans";
const VPN_GATEWAYS = "vpnGateways";
const VPN_SITES = "vpnSites";

const SUB_P2S = `${SUB_PATH}${NET_PATH}/${P2S_GATEWAYS}`;
const SUB_HUBS = `${SUB_PATH}${NET_PATH}/${VIRTUAL_HUBS}`;
const SUB_WANS = `${SUB_PATH}${NET_PATH}/${VIRTUAL_WANS}`;
const SUB_VPN_GATEWAYS = `${SUB_PATH}${NET_PATH}/${VPN_GATEWAYS}`;
const SUB_VPN_SITES = `${SUB_PATH}${NET_PATH}/${VPN_SITES}`;
const RG_BASE = `${SUB_PATH}${RG_PATH}${NET_PATH}`;
const RG_P2S = `${RG_BASE}/${P2S_GATEWAYS}`;
const RG_P2S_GATEWAY = `${RG_P2S}/{gatewayName}`;
const RG_HUBS = `${RG_BASE}/${VIRTUAL_HUBS}`;
const RG_HUB = `${RG_HUBS}/{virtualHubName}`;
const RG_WANS = `${RG_BASE}/${VIRTUAL_WANS}`;
const RG_WAN = `${RG_WANS}/{VirtualWANName}`;
const RG_VPN_GATEWAYS = `${RG_BASE}/${VPN_GATEWAYS}`;
const RG_VPN_GATEWAY = `${RG_VPN_GATEWAYS}/{gatewayName}`;
const RG_VPN_CONNECTIONS = `${RG_VPN_GATEWAY}/vpnConnections`;
const RG_VPN_CONNECTION = `${RG_VPN_CONNECTIONS}/{connectionName}`;
const RG_VPN_SITES = `${RG_BASE}/${VPN_SITES}`;
const RG_VPN_SITE = `${RG_VPN_SITES}/{vpnSiteName}`;

/** 100% of the operations defined by the OpenAPI document (43 operations). */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SUB_P2S, operationId: "P2sVpnGateways_List" },
  { method: "GET", path: SUB_HUBS, operationId: "VirtualHubs_List" },
  { method: "GET", path: SUB_WANS, operationId: "VirtualWans_List" },
  { method: "GET", path: SUB_VPN_GATEWAYS, operationId: "VpnGateways_List" },
  { method: "GET", path: SUB_VPN_SITES, operationId: "VpnSites_List" },
  { method: "GET", path: RG_P2S, operationId: "P2sVpnGateways_ListByResourceGroup" },
  { method: "DELETE", path: RG_P2S_GATEWAY, operationId: "P2sVpnGateways_Delete" },
  { method: "GET", path: RG_P2S_GATEWAY, operationId: "P2sVpnGateways_Get" },
  { method: "PATCH", path: RG_P2S_GATEWAY, operationId: "P2sVpnGateways_UpdateTags" },
  { method: "PUT", path: RG_P2S_GATEWAY, operationId: "P2sVpnGateways_CreateOrUpdate" },
  {
    method: "POST",
    path: `${RG_P2S_GATEWAY}/generatevpnprofile`,
    operationId: "P2sVpnGateways_GenerateVpnProfile",
  },
  { method: "GET", path: RG_HUBS, operationId: "VirtualHubs_ListByResourceGroup" },
  { method: "DELETE", path: RG_HUB, operationId: "VirtualHubs_Delete" },
  { method: "GET", path: RG_HUB, operationId: "VirtualHubs_Get" },
  { method: "PATCH", path: RG_HUB, operationId: "VirtualHubs_UpdateTags" },
  { method: "PUT", path: RG_HUB, operationId: "VirtualHubs_CreateOrUpdate" },
  {
    method: "GET",
    path: `${RG_HUB}/hubVirtualNetworkConnections`,
    operationId: "HubVirtualNetworkConnections_List",
  },
  {
    method: "GET",
    path: `${RG_HUB}/hubVirtualNetworkConnections/{connectionName}`,
    operationId: "HubVirtualNetworkConnections_Get",
  },
  { method: "GET", path: RG_WANS, operationId: "VirtualWans_ListByResourceGroup" },
  { method: "DELETE", path: RG_WAN, operationId: "VirtualWans_Delete" },
  { method: "GET", path: RG_WAN, operationId: "VirtualWans_Get" },
  { method: "PATCH", path: RG_WAN, operationId: "VirtualWans_UpdateTags" },
  { method: "PUT", path: RG_WAN, operationId: "VirtualWans_CreateOrUpdate" },
  {
    method: "GET",
    path: `${RG_WANS}/{virtualWANName}/supportedSecurityProviders`,
    operationId: "SupportedSecurityProviders",
  },
  {
    method: "POST",
    path: `${RG_WANS}/{virtualWANName}/vpnConfiguration`,
    operationId: "VpnSitesConfiguration_Download",
  },
  {
    method: "GET",
    path: `${RG_WANS}/{virtualWanName}/p2sVpnServerConfigurations`,
    operationId: "P2sVpnServerConfigurations_ListByVirtualWan",
  },
  {
    method: "DELETE",
    path: `${RG_WANS}/{virtualWanName}/p2sVpnServerConfigurations/{p2SVpnServerConfigurationName}`,
    operationId: "P2sVpnServerConfigurations_Delete",
  },
  {
    method: "GET",
    path: `${RG_WANS}/{virtualWanName}/p2sVpnServerConfigurations/{p2SVpnServerConfigurationName}`,
    operationId: "P2sVpnServerConfigurations_Get",
  },
  {
    method: "PUT",
    path: `${RG_WANS}/{virtualWanName}/p2sVpnServerConfigurations/{p2SVpnServerConfigurationName}`,
    operationId: "P2sVpnServerConfigurations_CreateOrUpdate",
  },
  { method: "GET", path: RG_VPN_GATEWAYS, operationId: "VpnGateways_ListByResourceGroup" },
  { method: "DELETE", path: RG_VPN_GATEWAY, operationId: "VpnGateways_Delete" },
  { method: "GET", path: RG_VPN_GATEWAY, operationId: "VpnGateways_Get" },
  { method: "PATCH", path: RG_VPN_GATEWAY, operationId: "VpnGateways_UpdateTags" },
  { method: "PUT", path: RG_VPN_GATEWAY, operationId: "VpnGateways_CreateOrUpdate" },
  { method: "GET", path: RG_VPN_CONNECTIONS, operationId: "VpnConnections_ListByVpnGateway" },
  { method: "DELETE", path: RG_VPN_CONNECTION, operationId: "VpnConnections_Delete" },
  { method: "GET", path: RG_VPN_CONNECTION, operationId: "VpnConnections_Get" },
  { method: "PUT", path: RG_VPN_CONNECTION, operationId: "VpnConnections_CreateOrUpdate" },
  { method: "GET", path: RG_VPN_SITES, operationId: "VpnSites_ListByResourceGroup" },
  { method: "DELETE", path: RG_VPN_SITE, operationId: "VpnSites_Delete" },
  { method: "GET", path: RG_VPN_SITE, operationId: "VpnSites_Get" },
  { method: "PATCH", path: RG_VPN_SITE, operationId: "VpnSites_UpdateTags" },
  { method: "PUT", path: RG_VPN_SITE, operationId: "VpnSites_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Free-form JSON object accepted as a request body. */
export type JsonObject = Record<string, unknown>;

/** Properties bag of an ARM resource. */
export type ResourceProperties = Record<string, unknown>;

/** Generic Azure Resource Manager resource envelope. */
export interface AzureResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly etag?: string;
  readonly tags?: Record<string, string>;
  readonly properties?: ResourceProperties;
}

/** Standard ARM list envelope with an optional `nextLink` continuation. */
export interface ListResult<TResource = AzureResource> {
  readonly value?: readonly TResource[];
  readonly nextLink?: string;
}

/** Tags-only body used by PATCH operations. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** Response of the P2S VPN profile generation operation. */
export interface VpnProfileResponse {
  readonly profileUrl?: string;
}

/** Parameters for generating a P2S VPN client profile. */
export interface P2sVpnProfileParameters {
  readonly authenticationMethod?: "EAPTLS" | "EAPMSCHAPv2";
}

/** One security provider supported by a VirtualWAN. */
export interface VirtualWanSecurityProvider {
  readonly name?: string;
  readonly type?: "External" | "Native";
  readonly url?: string;
}

/** Supported security providers of a VirtualWAN. */
export interface VirtualWanSecurityProviders {
  readonly supportedProviders?: readonly VirtualWanSecurityProvider[];
}

/** Body of the VPN sites configuration download request. */
export interface GetVpnSitesConfigurationRequest {
  readonly vpnSites?: readonly string[];
  readonly outputBlobSasUrl?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  baseUrl?: string;
  apiVersion?: string;
  accessToken?: string;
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

/** Scope of a subscription-wide operation. */
export interface SubscriptionScope {
  subscriptionId: string;
  apiVersion?: string;
}

/** Scope of a resource-group operation. */
export interface ResourceGroupScope extends SubscriptionScope {
  resourceGroupName: string;
}

/** Scope of a p2sVpnGateway or vpnGateway operation. */
export interface GatewayScope extends ResourceGroupScope {
  gatewayName: string;
}

/** Scope of a VirtualHub operation. */
export interface VirtualHubScope extends ResourceGroupScope {
  virtualHubName: string;
}

/** Scope of a VirtualWAN operation. */
export interface VirtualWanScope extends ResourceGroupScope {
  virtualWanName: string;
}

/** Scope of a P2SVpnServerConfiguration operation. */
export interface P2sVpnServerConfigurationScope extends VirtualWanScope {
  p2SVpnServerConfigurationName: string;
}

/** Scope of a VPN site operation. */
export interface VpnSiteScope extends ResourceGroupScope {
  vpnSiteName: string;
}

/** Scope of a VPN connection operation. */
export interface VpnConnectionScope extends GatewayScope {
  connectionName: string;
}

/** Scope of a hub virtual network connection operation. */
export interface HubConnectionScope extends VirtualHubScope {
  connectionName: string;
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
const DEFAULT_API_VERSION = "2018-12-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

function subscriptionPath(scope: SubscriptionScope): string {
  return `/subscriptions/${encodeSegment(scope.subscriptionId, "subscriptionId")}`;
}

function resourceGroupPath(scope: ResourceGroupScope): string {
  const group = encodeSegment(scope.resourceGroupName, "resourceGroupName");
  return `${subscriptionPath(scope)}/resourceGroups/${group}/providers/Microsoft.Network`;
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

  p2sVpnGatewaysList(p: SubscriptionScope, o: RequestOptions = {}): Promise<ListResult> {
    return this.request("GET", `${subscriptionPath(p)}/providers/Microsoft.Network/p2svpnGateways`, this.q(p), undefined, o);
  }

  virtualHubsList(p: SubscriptionScope, o: RequestOptions = {}): Promise<ListResult> {
    return this.request("GET", `${subscriptionPath(p)}/providers/Microsoft.Network/virtualHubs`, this.q(p), undefined, o);
  }

  virtualWansList(p: SubscriptionScope, o: RequestOptions = {}): Promise<ListResult> {
    return this.request("GET", `${subscriptionPath(p)}/providers/Microsoft.Network/virtualWans`, this.q(p), undefined, o);
  }

  vpnGatewaysList(p: SubscriptionScope, o: RequestOptions = {}): Promise<ListResult> {
    return this.request("GET", `${subscriptionPath(p)}/providers/Microsoft.Network/vpnGateways`, this.q(p), undefined, o);
  }

  vpnSitesList(p: SubscriptionScope, o: RequestOptions = {}): Promise<ListResult> {
    return this.request("GET", `${subscriptionPath(p)}/providers/Microsoft.Network/vpnSites`, this.q(p), undefined, o);
  }

  p2sVpnGatewaysListByResourceGroup(p: ResourceGroupScope, o: RequestOptions = {}): Promise<ListResult> {
    return this.request("GET", `${resourceGroupPath(p)}/p2svpnGateways`, this.q(p), undefined, o);
  }

  p2sVpnGatewaysGet(p: GatewayScope, o: RequestOptions = {}): Promise<AzureResource> {
    return this.request("GET", this.p2sGateway(p), this.q(p), undefined, o);
  }

  p2sVpnGatewaysCreateOrUpdate(p: GatewayScope, body: JsonObject, o: RequestOptions = {}): Promise<AzureResource> {
    return this.request("PUT", this.p2sGateway(p), this.q(p), body, o);
  }

  p2sVpnGatewaysUpdateTags(p: GatewayScope, body: TagsObject, o: RequestOptions = {}): Promise<AzureResource> {
    return this.request("PATCH", this.p2sGateway(p), this.q(p), body, o);
  }

  p2sVpnGatewaysDelete(p: GatewayScope, o: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", this.p2sGateway(p), this.q(p), undefined, o);
  }

  p2sVpnGatewaysGenerateVpnProfile(
    p: GatewayScope,
    body: P2sVpnProfileParameters,
    o: RequestOptions = {}
  ): Promise<VpnProfileResponse> {
    return this.request("POST", `${this.p2sGateway(p)}/generatevpnprofile`, this.q(p), body, o);
  }

  virtualHubsListByResourceGroup(p: ResourceGroupScope, o: RequestOptions = {}): Promise<ListResult> {
    return this.request("GET", `${resourceGroupPath(p)}/virtualHubs`, this.q(p), undefined, o);
  }

  virtualHubsGet(p: VirtualHubScope, o: RequestOptions = {}): Promise<AzureResource> {
    return this.request("GET", this.hubPath(p), this.q(p), undefined, o);
  }

  virtualHubsCreateOrUpdate(p: VirtualHubScope, body: JsonObject, o: RequestOptions = {}): Promise<AzureResource> {
    return this.request("PUT", this.hubPath(p), this.q(p), body, o);
  }

  virtualHubsUpdateTags(p: VirtualHubScope, body: TagsObject, o: RequestOptions = {}): Promise<AzureResource> {
    return this.request("PATCH", this.hubPath(p), this.q(p), body, o);
  }

  virtualHubsDelete(p: VirtualHubScope, o: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", this.hubPath(p), this.q(p), undefined, o);
  }

  hubVirtualNetworkConnectionsList(p: VirtualHubScope, o: RequestOptions = {}): Promise<ListResult> {
    return this.request("GET", `${this.hubPath(p)}/hubVirtualNetworkConnections`, this.q(p), undefined, o);
  }

  hubVirtualNetworkConnectionsGet(p: HubConnectionScope, o: RequestOptions = {}): Promise<AzureResource> {
    const name = encodeSegment(p.connectionName, "connectionName");
    return this.request("GET", `${this.hubPath(p)}/hubVirtualNetworkConnections/${name}`, this.q(p), undefined, o);
  }

  virtualWansListByResourceGroup(p: ResourceGroupScope, o: RequestOptions = {}): Promise<ListResult> {
    return this.request("GET", `${resourceGroupPath(p)}/virtualWans`, this.q(p), undefined, o);
  }

  virtualWansGet(p: VirtualWanScope, o: RequestOptions = {}): Promise<AzureResource> {
    return this.request("GET", this.wanPath(p), this.q(p), undefined, o);
  }

  virtualWansCreateOrUpdate(p: VirtualWanScope, body: JsonObject, o: RequestOptions = {}): Promise<AzureResource> {
    return this.request("PUT", this.wanPath(p), this.q(p), body, o);
  }

  virtualWansUpdateTags(p: VirtualWanScope, body: TagsObject, o: RequestOptions = {}): Promise<AzureResource> {
    return this.request("PATCH", this.wanPath(p), this.q(p), body, o);
  }

  virtualWansDelete(p: VirtualWanScope, o: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", this.wanPath(p), this.q(p), undefined, o);
  }

  supportedSecurityProviders(p: VirtualWanScope, o: RequestOptions = {}): Promise<VirtualWanSecurityProviders> {
    return this.request("GET", `${this.wanCollection(p)}/supportedSecurityProviders`, this.q(p), undefined, o);
  }

  vpnSitesConfigurationDownload(
    p: VirtualWanScope,
    body: GetVpnSitesConfigurationRequest,
    o: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("POST", `${this.wanCollection(p)}/vpnConfiguration`, this.q(p), body, o);
  }

  p2sVpnServerConfigurationsListByVirtualWan(p: VirtualWanScope, o: RequestOptions = {}): Promise<ListResult> {
    return this.request("GET", `${this.wanCollection(p)}/p2sVpnServerConfigurations`, this.q(p), undefined, o);
  }

  p2sVpnServerConfigurationsGet(p: P2sVpnServerConfigurationScope, o: RequestOptions = {}): Promise<AzureResource> {
    return this.request("GET", this.p2sServerConfiguration(p), this.q(p), undefined, o);
  }

  p2sVpnServerConfigurationsCreateOrUpdate(
    p: P2sVpnServerConfigurationScope,
    body: JsonObject,
    o: RequestOptions = {}
  ): Promise<AzureResource> {
    return this.request("PUT", this.p2sServerConfiguration(p), this.q(p), body, o);
  }

  p2sVpnServerConfigurationsDelete(p: P2sVpnServerConfigurationScope, o: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", this.p2sServerConfiguration(p), this.q(p), undefined, o);
  }

  vpnGatewaysListByResourceGroup(p: ResourceGroupScope, o: RequestOptions = {}): Promise<ListResult> {
    return this.request("GET", `${resourceGroupPath(p)}/vpnGateways`, this.q(p), undefined, o);
  }

  vpnGatewaysGet(p: GatewayScope, o: RequestOptions = {}): Promise<AzureResource> {
    return this.request("GET", this.vpnGateway(p), this.q(p), undefined, o);
  }

  vpnGatewaysCreateOrUpdate(p: GatewayScope, body: JsonObject, o: RequestOptions = {}): Promise<AzureResource> {
    return this.request("PUT", this.vpnGateway(p), this.q(p), body, o);
  }

  vpnGatewaysUpdateTags(p: GatewayScope, body: TagsObject, o: RequestOptions = {}): Promise<AzureResource> {
    return this.request("PATCH", this.vpnGateway(p), this.q(p), body, o);
  }

  vpnGatewaysDelete(p: GatewayScope, o: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", this.vpnGateway(p), this.q(p), undefined, o);
  }

  vpnConnectionsListByVpnGateway(p: GatewayScope, o: RequestOptions = {}): Promise<ListResult> {
    return this.request("GET", `${this.vpnGateway(p)}/vpnConnections`, this.q(p), undefined, o);
  }

  vpnConnectionsGet(p: VpnConnectionScope, o: RequestOptions = {}): Promise<AzureResource> {
    return this.request("GET", this.vpnConnection(p), this.q(p), undefined, o);
  }

  vpnConnectionsCreateOrUpdate(
    p: VpnConnectionScope,
    body: JsonObject,
    o: RequestOptions = {}
  ): Promise<AzureResource> {
    return this.request("PUT", this.vpnConnection(p), this.q(p), body, o);
  }

  vpnConnectionsDelete(p: VpnConnectionScope, o: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", this.vpnConnection(p), this.q(p), undefined, o);
  }

  vpnSitesListByResourceGroup(p: ResourceGroupScope, o: RequestOptions = {}): Promise<ListResult> {
    return this.request("GET", `${resourceGroupPath(p)}/vpnSites`, this.q(p), undefined, o);
  }

  vpnSitesGet(p: VpnSiteScope, o: RequestOptions = {}): Promise<AzureResource> {
    return this.request("GET", this.vpnSite(p), this.q(p), undefined, o);
  }

  vpnSitesCreateOrUpdate(p: VpnSiteScope, body: JsonObject, o: RequestOptions = {}): Promise<AzureResource> {
    return this.request("PUT", this.vpnSite(p), this.q(p), body, o);
  }

  vpnSitesUpdateTags(p: VpnSiteScope, body: TagsObject, o: RequestOptions = {}): Promise<AzureResource> {
    return this.request("PATCH", this.vpnSite(p), this.q(p), body, o);
  }

  vpnSitesDelete(p: VpnSiteScope, o: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", this.vpnSite(p), this.q(p), undefined, o);
  }

  private q(p: { apiVersion?: string }): Record<string, QueryValue> {
    return { "api-version": p.apiVersion ?? this.apiVersion };
  }

  private p2sGateway(p: GatewayScope): string {
    return `${resourceGroupPath(p)}/p2svpnGateways/${encodeSegment(p.gatewayName, "gatewayName")}`;
  }

  private hubPath(p: VirtualHubScope): string {
    return `${resourceGroupPath(p)}/virtualHubs/${encodeSegment(p.virtualHubName, "virtualHubName")}`;
  }

  private wanCollection(p: VirtualWanScope): string {
    return `${resourceGroupPath(p)}/virtualWans/${encodeSegment(p.virtualWanName, "virtualWanName")}`;
  }

  private wanPath(p: VirtualWanScope): string {
    return this.wanCollection(p);
  }

  private p2sServerConfiguration(p: P2sVpnServerConfigurationScope): string {
    const name = encodeSegment(p.p2SVpnServerConfigurationName, "p2SVpnServerConfigurationName");
    return `${this.wanCollection(p)}/p2sVpnServerConfigurations/${name}`;
  }

  private vpnGateway(p: GatewayScope): string {
    return `${resourceGroupPath(p)}/vpnGateways/${encodeSegment(p.gatewayName, "gatewayName")}`;
  }

  private vpnConnection(p: VpnConnectionScope): string {
    return `${this.vpnGateway(p)}/vpnConnections/${encodeSegment(p.connectionName, "connectionName")}`;
  }

  private vpnSite(p: VpnSiteScope): string {
    return `${resourceGroupPath(p)}/vpnSites/${encodeSegment(p.vpnSiteName, "vpnSiteName")}`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    for (let attempt = 0; ; attempt += 1) {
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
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
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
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
