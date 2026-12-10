/**
 * Zero-dependency TypeScript SDK for the Azure VirtualWAN As a Service
 * management API (`apisguru-apis-azure.com-network-virtualwan-2018-07-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTION_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.Network";
const RESOURCE_GROUP_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network";

const VIRTUAL_HUBS_PATH = `${RESOURCE_GROUP_BASE}/virtualHubs`;
const VIRTUAL_HUB_PATH = `${VIRTUAL_HUBS_PATH}/{virtualHubName}`;
const HUB_CONNECTIONS_PATH = `${VIRTUAL_HUB_PATH}/hubVirtualNetworkConnections`;
const HUB_CONNECTION_PATH = `${HUB_CONNECTIONS_PATH}/{connectionName}`;
const VIRTUAL_WANS_PATH = `${RESOURCE_GROUP_BASE}/virtualWans`;
const VIRTUAL_WAN_PATH = `${VIRTUAL_WANS_PATH}/{VirtualWANName}`;
const VPN_CONFIGURATION_PATH = `${VIRTUAL_WANS_PATH}/{virtualWANName}/vpnConfiguration`;
const VPN_GATEWAYS_PATH = `${RESOURCE_GROUP_BASE}/vpnGateways`;
const VPN_GATEWAY_PATH = `${VPN_GATEWAYS_PATH}/{gatewayName}`;
const VPN_CONNECTIONS_PATH = `${VPN_GATEWAY_PATH}/vpnConnections`;
const VPN_CONNECTION_PATH = `${VPN_CONNECTIONS_PATH}/{connectionName}`;
const VPN_SITES_PATH = `${RESOURCE_GROUP_BASE}/vpnSites`;
const VPN_SITE_PATH = `${VPN_SITES_PATH}/{vpnSiteName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: `${SUBSCRIPTION_BASE}/virtualHubs`, operationId: "VirtualHubs_List" },
  { method: "GET", path: `${SUBSCRIPTION_BASE}/virtualWans`, operationId: "VirtualWANs_List" },
  { method: "GET", path: `${SUBSCRIPTION_BASE}/vpnGateways`, operationId: "VpnGateways_List" },
  { method: "GET", path: `${SUBSCRIPTION_BASE}/vpnSites`, operationId: "VpnSites_List" },
  { method: "GET", path: VIRTUAL_HUBS_PATH, operationId: "VirtualHubs_ListByResourceGroup" },
  { method: "DELETE", path: VIRTUAL_HUB_PATH, operationId: "VirtualHubs_Delete" },
  { method: "GET", path: VIRTUAL_HUB_PATH, operationId: "VirtualHubs_Get" },
  { method: "PATCH", path: VIRTUAL_HUB_PATH, operationId: "VirtualHubs_UpdateTags" },
  { method: "PUT", path: VIRTUAL_HUB_PATH, operationId: "VirtualHubs_CreateOrUpdate" },
  { method: "GET", path: HUB_CONNECTIONS_PATH, operationId: "HubVirtualNetworkConnections_List" },
  { method: "GET", path: HUB_CONNECTION_PATH, operationId: "HubVirtualNetworkConnections_Get" },
  { method: "GET", path: VIRTUAL_WANS_PATH, operationId: "VirtualWANs_ListByResourceGroup" },
  { method: "DELETE", path: VIRTUAL_WAN_PATH, operationId: "VirtualWANs_Delete" },
  { method: "GET", path: VIRTUAL_WAN_PATH, operationId: "VirtualWANs_Get" },
  { method: "PATCH", path: VIRTUAL_WAN_PATH, operationId: "VirtualWANs_UpdateTags" },
  { method: "PUT", path: VIRTUAL_WAN_PATH, operationId: "VirtualWANs_CreateOrUpdate" },
  { method: "POST", path: VPN_CONFIGURATION_PATH, operationId: "VpnSitesConfiguration_Download" },
  { method: "GET", path: VPN_GATEWAYS_PATH, operationId: "VpnGateways_ListByResourceGroup" },
  { method: "DELETE", path: VPN_GATEWAY_PATH, operationId: "VpnGateways_Delete" },
  { method: "GET", path: VPN_GATEWAY_PATH, operationId: "VpnGateways_Get" },
  { method: "PATCH", path: VPN_GATEWAY_PATH, operationId: "VpnGateways_UpdateTags" },
  { method: "PUT", path: VPN_GATEWAY_PATH, operationId: "VpnGateways_CreateOrUpdate" },
  { method: "GET", path: VPN_CONNECTIONS_PATH, operationId: "VpnConnections_ListByVpnGateway" },
  { method: "DELETE", path: VPN_CONNECTION_PATH, operationId: "VpnConnections_Delete" },
  { method: "GET", path: VPN_CONNECTION_PATH, operationId: "VpnConnections_Get" },
  { method: "PUT", path: VPN_CONNECTION_PATH, operationId: "VpnConnections_CreateOrUpdate" },
  { method: "GET", path: VPN_SITES_PATH, operationId: "VpnSites_ListByResourceGroup" },
  { method: "DELETE", path: VPN_SITE_PATH, operationId: "VpnSites_Delete" },
  { method: "GET", path: VPN_SITE_PATH, operationId: "VpnSites_Get" },
  { method: "PATCH", path: VPN_SITE_PATH, operationId: "VpnSites_UpdateTags" },
  { method: "PUT", path: VPN_SITE_PATH, operationId: "VpnSites_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated routes. */
export type PathValue = string | number | boolean;

/** The current provisioning state of a Virtual WAN resource. */
export type ProvisioningState = "Succeeded" | "Updating" | "Deleting" | "Failed";

/** The current state of the VirtualHub to vnet connection. */
export type HubVirtualNetworkConnectionStatus = "Unknown" | "Connecting" | "Connected" | "NotConnected";

/** The current state of the vpn connection. */
export type VpnConnectionStatus = "Unknown" | "Connecting" | "Connected" | "NotConnected";

/** The current state of the tunnel. */
export type TunnelConnectionStatus = "Unknown" | "Connecting" | "Connected" | "NotConnected";

/** Access to be allowed or denied. */
export type AccessMode = "Allow" | "Deny";

/** Reference to another subresource. */
export interface SubResource {
  readonly id?: string;
}

/** Common Azure resource representation. */
export interface ResourceBase extends SubResource {
  readonly etag?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** List of properties of the device. */
export interface DeviceProperties {
  readonly deviceModel?: string;
  readonly deviceVendor?: string;
  readonly linkSpeedInMbps?: number;
}

/** BGP settings details. */
export interface BgpSettings {
  readonly asn?: number;
  readonly bgpPeeringAddress?: string;
  readonly peerWeight?: number;
}

/** AddressSpace contains an array of IP address ranges used by subnets of the virtual network. */
export interface AddressSpace {
  readonly addressPrefixes?: readonly string[];
}

/** An IPSec Policy configuration for a virtual network gateway connection. */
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

/** Policies for vpn gateway. */
export interface Policies {
  readonly allowBranchToBranchTraffic?: boolean;
  readonly allowVnetToVnetTraffic?: boolean;
}

/** Parameters for HubVirtualNetworkConnection. */
export interface HubVirtualNetworkConnectionProperties {
  readonly allowHubToRemoteVnetTransit?: boolean;
  readonly allowRemoteVnetToUseHubVnetGateways?: boolean;
  readonly provisioningState?: ProvisioningState;
  readonly remoteVirtualNetwork?: SubResource;
}

/** HubVirtualNetworkConnection Resource. */
export interface HubVirtualNetworkConnection extends ResourceBase {
  readonly properties?: HubVirtualNetworkConnectionProperties;
}

/** Parameters for VirtualHub. */
export interface VirtualHubProperties {
  readonly addressPrefix?: string;
  readonly hubVirtualNetworkConnections?: readonly HubVirtualNetworkConnection[];
  readonly provisioningState?: ProvisioningState;
  readonly virtualWan?: SubResource;
}

/** VirtualHub Resource. */
export interface VirtualHub extends ResourceBase {
  readonly properties?: VirtualHubProperties;
}

/** Parameters for VirtualWAN. */
export interface VirtualWanProperties {
  readonly disableVpnEncryption?: boolean;
  readonly provisioningState?: ProvisioningState;
  readonly virtualHubs?: readonly SubResource[];
  readonly vpnSites?: readonly SubResource[];
}

/** VirtualWAN Resource. */
export interface VirtualWan extends ResourceBase {
  readonly properties?: VirtualWanProperties;
}

/** Parameters for VpnGateway. */
export interface VpnGatewayProperties {
  readonly bgpSettings?: BgpSettings;
  readonly connections?: readonly VpnConnection[];
  readonly policies?: Policies;
  readonly provisioningState?: ProvisioningState;
  readonly virtualHub?: SubResource;
}

/** VpnGateway Resource. */
export interface VpnGateway extends ResourceBase {
  readonly properties?: VpnGatewayProperties;
}

/** Parameters for VpnConnection. */
export interface VpnConnectionProperties {
  readonly connectionBandwidthInMbps?: number;
  readonly connectionStatus?: VpnConnectionStatus;
  readonly egressBytesTransferred?: number;
  readonly enableBgp?: boolean;
  readonly ingressBytesTransferred?: number;
  readonly ipsecPolicies?: readonly IpsecPolicy[];
  readonly provisioningState?: ProvisioningState;
  readonly remoteVpnSite?: SubResource;
  readonly routingWeight?: number;
  readonly sharedKey?: string;
}

/** VpnConnection Resource. */
export interface VpnConnection extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: VpnConnectionProperties;
}

/** Parameters for VpnSite. */
export interface VpnSiteProperties {
  readonly addressSpace?: AddressSpace;
  readonly bgpProperties?: BgpSettings;
  readonly deviceProperties?: DeviceProperties;
  readonly ipAddress?: string;
  readonly provisioningState?: ProvisioningState;
  readonly siteKey?: string;
  readonly virtualWAN?: SubResource;
}

/** VpnSite Resource. */
export interface VpnSite extends ResourceBase {
  readonly properties?: VpnSiteProperties;
}

/** List of VirtualHubs and a URL nextLink to get the next set of results. */
export interface VirtualHubListResult {
  readonly nextLink?: string;
  readonly value?: readonly VirtualHub[];
}

/** List of VirtualWANs and a URL nextLink to get the next set of results. */
export interface VirtualWanListResult {
  readonly nextLink?: string;
  readonly value?: readonly VirtualWan[];
}

/** List of VpnGateways and a URL nextLink to get the next set of results. */
export interface VpnGatewayListResult {
  readonly nextLink?: string;
  readonly value?: readonly VpnGateway[];
}

/** List of VpnSites and a URL nextLink to get the next set of results. */
export interface VpnSiteListResult {
  readonly nextLink?: string;
  readonly value?: readonly VpnSite[];
}

/** List of HubVirtualNetworkConnections and a URL nextLink to get the next set of results. */
export interface HubVirtualNetworkConnectionListResult {
  readonly nextLink?: string;
  readonly value?: readonly HubVirtualNetworkConnection[];
}

/** List of Vpn Connections and a URL nextLink to get the next set of results. */
export interface VpnConnectionListResult {
  readonly nextLink?: string;
  readonly value?: readonly VpnConnection[];
}

/** Tags object for patch operations. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** List of Vpn-Sites. */
export interface GetVpnSitesConfigurationRequest {
  readonly outputBlobSasUrl?: string;
  readonly vpnSites?: readonly SubResource[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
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
  readonly apiVersion?: string;
}

/** Parameters shared by every subscription-scoped route. */
export interface SubscriptionParams {
  readonly subscriptionId: string;
}

/** Parameters for the resource-group scoped routes. */
export interface ResourceGroupParams extends SubscriptionParams {
  readonly resourceGroupName: string;
}

/** Parameters for the VirtualHub routes. */
export interface VirtualHubParams extends ResourceGroupParams {
  readonly virtualHubName: string;
}

/** Parameters for the HubVirtualNetworkConnection routes. */
export interface HubConnectionParams extends VirtualHubParams {
  readonly connectionName: string;
}

/** Parameters for the VirtualWAN routes. */
export interface VirtualWanParams extends ResourceGroupParams {
  readonly virtualWANName: string;
}

/** Parameters for the VpnGateway routes. */
export interface VpnGatewayParams extends ResourceGroupParams {
  readonly gatewayName: string;
}

/** Parameters for the VpnConnection routes. */
export interface VpnConnectionParams extends VpnGatewayParams {
  readonly connectionName: string;
}

/** Parameters for the VpnSite routes. */
export interface VpnSiteParams extends ResourceGroupParams {
  readonly vpnSiteName: string;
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
const DEFAULT_API_VERSION = "2018-07-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const JSON_CONTENT_TYPE = "application/json";

interface RequestConfig {
  readonly pathParams?: Record<string, PathValue>;
  readonly query?: Record<string, QueryValue>;
  readonly headers?: Record<string, string>;
  readonly body?: unknown;
  readonly options: RequestOptions;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

function subscriptionPathParams(params: SubscriptionParams): Record<string, PathValue> {
  return { subscriptionId: params.subscriptionId };
}

function groupPathParams(params: ResourceGroupParams): Record<string, PathValue> {
  return { ...subscriptionPathParams(params), resourceGroupName: params.resourceGroupName };
}

/**
 * Typed client for the Azure VirtualWAN management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const hubs = await client.virtualHubsList({ subscriptionId: "sub" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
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

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualHubs` */
  async virtualHubsList(params: SubscriptionParams, options: RequestOptions = {}): Promise<VirtualHubListResult> {
    return this.request<VirtualHubListResult>("GET", `${SUBSCRIPTION_BASE}/virtualHubs`, {
      pathParams: subscriptionPathParams(params),
      options,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualWans` */
  async virtualWansList(params: SubscriptionParams, options: RequestOptions = {}): Promise<VirtualWanListResult> {
    return this.request<VirtualWanListResult>("GET", `${SUBSCRIPTION_BASE}/virtualWans`, {
      pathParams: subscriptionPathParams(params),
      options,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/vpnGateways` */
  async vpnGatewaysList(params: SubscriptionParams, options: RequestOptions = {}): Promise<VpnGatewayListResult> {
    return this.request<VpnGatewayListResult>("GET", `${SUBSCRIPTION_BASE}/vpnGateways`, {
      pathParams: subscriptionPathParams(params),
      options,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/vpnSites` */
  async vpnSitesList(params: SubscriptionParams, options: RequestOptions = {}): Promise<VpnSiteListResult> {
    return this.request<VpnSiteListResult>("GET", `${SUBSCRIPTION_BASE}/vpnSites`, {
      pathParams: subscriptionPathParams(params),
      options,
    });
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs` */
  async virtualHubsListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<VirtualHubListResult> {
    return this.request<VirtualHubListResult>("GET", VIRTUAL_HUBS_PATH, {
      pathParams: groupPathParams(params),
      options,
    });
  }

  /** `DELETE .../virtualHubs/{virtualHubName}` */
  async virtualHubsDelete(params: VirtualHubParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", VIRTUAL_HUB_PATH, {
      pathParams: { ...groupPathParams(params), virtualHubName: params.virtualHubName },
      options,
    });
  }

  /** `GET .../virtualHubs/{virtualHubName}` */
  async virtualHubsGet(params: VirtualHubParams, options: RequestOptions = {}): Promise<VirtualHub> {
    return this.request<VirtualHub>("GET", VIRTUAL_HUB_PATH, {
      pathParams: { ...groupPathParams(params), virtualHubName: params.virtualHubName },
      options,
    });
  }

  /** `PATCH .../virtualHubs/{virtualHubName}` */
  async virtualHubsUpdateTags(
    params: VirtualHubParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<VirtualHub> {
    return this.request<VirtualHub>("PATCH", VIRTUAL_HUB_PATH, {
      pathParams: { ...groupPathParams(params), virtualHubName: params.virtualHubName },
      body,
      options,
    });
  }

  /** `PUT .../virtualHubs/{virtualHubName}` */
  async virtualHubsCreateOrUpdate(
    params: VirtualHubParams,
    body: VirtualHub,
    options: RequestOptions = {}
  ): Promise<VirtualHub> {
    return this.request<VirtualHub>("PUT", VIRTUAL_HUB_PATH, {
      pathParams: { ...groupPathParams(params), virtualHubName: params.virtualHubName },
      body,
      options,
    });
  }

  /** `GET .../virtualHubs/{virtualHubName}/hubVirtualNetworkConnections` */
  async hubVirtualNetworkConnectionsList(
    params: VirtualHubParams,
    options: RequestOptions = {}
  ): Promise<HubVirtualNetworkConnectionListResult> {
    return this.request<HubVirtualNetworkConnectionListResult>("GET", HUB_CONNECTIONS_PATH, {
      pathParams: { ...groupPathParams(params), virtualHubName: params.virtualHubName },
      options,
    });
  }

  /** `GET .../hubVirtualNetworkConnections/{connectionName}` */
  async hubVirtualNetworkConnectionsGet(
    params: HubConnectionParams,
    options: RequestOptions = {}
  ): Promise<HubVirtualNetworkConnection> {
    return this.request<HubVirtualNetworkConnection>("GET", HUB_CONNECTION_PATH, {
      pathParams: {
        ...groupPathParams(params),
        virtualHubName: params.virtualHubName,
        connectionName: params.connectionName,
      },
      options,
    });
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans` */
  async virtualWansListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<VirtualWanListResult> {
    return this.request<VirtualWanListResult>("GET", VIRTUAL_WANS_PATH, {
      pathParams: groupPathParams(params),
      options,
    });
  }

  /** `DELETE .../virtualWans/{VirtualWANName}` */
  async virtualWansDelete(params: VirtualWanParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", VIRTUAL_WAN_PATH, {
      pathParams: { ...groupPathParams(params), VirtualWANName: params.virtualWANName },
      options,
    });
  }

  /** `GET .../virtualWans/{VirtualWANName}` */
  async virtualWansGet(params: VirtualWanParams, options: RequestOptions = {}): Promise<VirtualWan> {
    return this.request<VirtualWan>("GET", VIRTUAL_WAN_PATH, {
      pathParams: { ...groupPathParams(params), VirtualWANName: params.virtualWANName },
      options,
    });
  }

  /** `PATCH .../virtualWans/{VirtualWANName}` */
  async virtualWansUpdateTags(
    params: VirtualWanParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<VirtualWan> {
    return this.request<VirtualWan>("PATCH", VIRTUAL_WAN_PATH, {
      pathParams: { ...groupPathParams(params), VirtualWANName: params.virtualWANName },
      body,
      options,
    });
  }

  /** `PUT .../virtualWans/{VirtualWANName}` */
  async virtualWansCreateOrUpdate(
    params: VirtualWanParams,
    body: VirtualWan,
    options: RequestOptions = {}
  ): Promise<VirtualWan> {
    return this.request<VirtualWan>("PUT", VIRTUAL_WAN_PATH, {
      pathParams: { ...groupPathParams(params), VirtualWANName: params.virtualWANName },
      body,
      options,
    });
  }

  /** `POST .../virtualWans/{virtualWANName}/vpnConfiguration` */
  async vpnSitesConfigurationDownload(
    params: VirtualWanParams,
    body: GetVpnSitesConfigurationRequest,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("POST", VPN_CONFIGURATION_PATH, {
      pathParams: { ...groupPathParams(params), virtualWANName: params.virtualWANName },
      body,
      options,
    });
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways` */
  async vpnGatewaysListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<VpnGatewayListResult> {
    return this.request<VpnGatewayListResult>("GET", VPN_GATEWAYS_PATH, {
      pathParams: groupPathParams(params),
      options,
    });
  }

  /** `DELETE .../vpnGateways/{gatewayName}` */
  async vpnGatewaysDelete(params: VpnGatewayParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", VPN_GATEWAY_PATH, {
      pathParams: { ...groupPathParams(params), gatewayName: params.gatewayName },
      options,
    });
  }

  /** `GET .../vpnGateways/{gatewayName}` */
  async vpnGatewaysGet(params: VpnGatewayParams, options: RequestOptions = {}): Promise<VpnGateway> {
    return this.request<VpnGateway>("GET", VPN_GATEWAY_PATH, {
      pathParams: { ...groupPathParams(params), gatewayName: params.gatewayName },
      options,
    });
  }

  /** `PATCH .../vpnGateways/{gatewayName}` */
  async vpnGatewaysUpdateTags(
    params: VpnGatewayParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<VpnGateway> {
    return this.request<VpnGateway>("PATCH", VPN_GATEWAY_PATH, {
      pathParams: { ...groupPathParams(params), gatewayName: params.gatewayName },
      body,
      options,
    });
  }

  /** `PUT .../vpnGateways/{gatewayName}` */
  async vpnGatewaysCreateOrUpdate(
    params: VpnGatewayParams,
    body: VpnGateway,
    options: RequestOptions = {}
  ): Promise<VpnGateway> {
    return this.request<VpnGateway>("PUT", VPN_GATEWAY_PATH, {
      pathParams: { ...groupPathParams(params), gatewayName: params.gatewayName },
      body,
      options,
    });
  }

  /** `GET .../vpnGateways/{gatewayName}/vpnConnections` */
  async vpnConnectionsListByVpnGateway(
    params: VpnGatewayParams,
    options: RequestOptions = {}
  ): Promise<VpnConnectionListResult> {
    return this.request<VpnConnectionListResult>("GET", VPN_CONNECTIONS_PATH, {
      pathParams: { ...groupPathParams(params), gatewayName: params.gatewayName },
      options,
    });
  }

  /** `DELETE .../vpnConnections/{connectionName}` */
  async vpnConnectionsDelete(params: VpnConnectionParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", VPN_CONNECTION_PATH, {
      pathParams: {
        ...groupPathParams(params),
        gatewayName: params.gatewayName,
        connectionName: params.connectionName,
      },
      options,
    });
  }

  /** `GET .../vpnConnections/{connectionName}` */
  async vpnConnectionsGet(params: VpnConnectionParams, options: RequestOptions = {}): Promise<VpnConnection> {
    return this.request<VpnConnection>("GET", VPN_CONNECTION_PATH, {
      pathParams: {
        ...groupPathParams(params),
        gatewayName: params.gatewayName,
        connectionName: params.connectionName,
      },
      options,
    });
  }

  /** `PUT .../vpnConnections/{connectionName}` */
  async vpnConnectionsCreateOrUpdate(
    params: VpnConnectionParams,
    body: VpnConnection,
    options: RequestOptions = {}
  ): Promise<VpnConnection> {
    return this.request<VpnConnection>("PUT", VPN_CONNECTION_PATH, {
      pathParams: {
        ...groupPathParams(params),
        gatewayName: params.gatewayName,
        connectionName: params.connectionName,
      },
      body,
      options,
    });
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnSites` */
  async vpnSitesListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<VpnSiteListResult> {
    return this.request<VpnSiteListResult>("GET", VPN_SITES_PATH, {
      pathParams: groupPathParams(params),
      options,
    });
  }

  /** `DELETE .../vpnSites/{vpnSiteName}` */
  async vpnSitesDelete(params: VpnSiteParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", VPN_SITE_PATH, {
      pathParams: { ...groupPathParams(params), vpnSiteName: params.vpnSiteName },
      options,
    });
  }

  /** `GET .../vpnSites/{vpnSiteName}` */
  async vpnSitesGet(params: VpnSiteParams, options: RequestOptions = {}): Promise<VpnSite> {
    return this.request<VpnSite>("GET", VPN_SITE_PATH, {
      pathParams: { ...groupPathParams(params), vpnSiteName: params.vpnSiteName },
      options,
    });
  }

  /** `PATCH .../vpnSites/{vpnSiteName}` */
  async vpnSitesUpdateTags(params: VpnSiteParams, body: TagsObject, options: RequestOptions = {}): Promise<VpnSite> {
    return this.request<VpnSite>("PATCH", VPN_SITE_PATH, {
      pathParams: { ...groupPathParams(params), vpnSiteName: params.vpnSiteName },
      body,
      options,
    });
  }

  /** `PUT .../vpnSites/{vpnSiteName}` */
  async vpnSitesCreateOrUpdate(
    params: VpnSiteParams,
    body: VpnSite,
    options: RequestOptions = {}
  ): Promise<VpnSite> {
    return this.request<VpnSite>("PUT", VPN_SITE_PATH, {
      pathParams: { ...groupPathParams(params), vpnSiteName: params.vpnSiteName },
      body,
      options,
    });
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(method: string, pathTemplate: string, config: RequestConfig): Promise<T> {
    const options = config.options;
    const url = this.buildUrl(pathTemplate, config.pathParams ?? {}, {
      ...(config.query ?? {}),
      "api-version": options.apiVersion ?? this.apiVersion,
    });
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
        headers.set("Accept", JSON_CONTENT_TYPE);
        for (const [key, value] of Object.entries(config.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        let body: string | undefined;
        if (config.body !== undefined) {
          headers.set("Content-Type", JSON_CONTENT_TYPE);
          body = JSON.stringify(config.body);
        }

        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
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
