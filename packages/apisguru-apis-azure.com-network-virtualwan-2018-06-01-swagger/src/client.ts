/**
 * Zero-dependency TypeScript SDK for the Azure VirtualWAN As a Service API
 * (`apisguru-apis-azure.com-network-virtualwan-2018-06-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import {
  assertSameOrigin,
  isRetryableStatus,
  retryDelayMs,
  sanitizeHeaderValue,
  sanitizePathParam,
  type PathValue,
} from "./guard";
import {
  VPN_CONFIGURATION_OPERATION,
  vpnConfigurationBody,
  vpnConfigurationParams,
  type VpnConfigurationBody,
} from "./patch-download";
import { VIRTUAL_WAN_RESOURCE_PATH, virtualWanResourceParams } from "./routes";

export type { PathValue } from "./guard";
export type { VpnConfigurationBody, VpnSiteReference } from "./patch-download";
export type { VirtualWanPathParams } from "./routes";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualHubs",
    operationId: "VirtualHubs_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualWans",
    operationId: "VirtualWANs_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/vpnGateways",
    operationId: "VpnGateways_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/vpnSites",
    operationId: "VpnSites_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs",
    operationId: "VirtualHubs_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}",
    operationId: "VirtualHubs_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}",
    operationId: "VirtualHubs_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}",
    operationId: "VirtualHubs_UpdateTags",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}",
    operationId: "VirtualHubs_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}/hubVirtualNetworkConnections",
    operationId: "HubVirtualNetworkConnections_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}/hubVirtualNetworkConnections/{connectionName}",
    operationId: "HubVirtualNetworkConnections_Get",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans",
    operationId: "VirtualWANs_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{VirtualWANName}",
    operationId: "VirtualWANs_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{VirtualWANName}",
    operationId: "VirtualWANs_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{VirtualWANName}",
    operationId: "VirtualWANs_UpdateTags",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{VirtualWANName}",
    operationId: "VirtualWANs_CreateOrUpdate",
  },
  {
    method: VPN_CONFIGURATION_OPERATION.method,
    path: VPN_CONFIGURATION_OPERATION.path,
    operationId: VPN_CONFIGURATION_OPERATION.operationId,
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways",
    operationId: "VpnGateways_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}",
    operationId: "VpnGateways_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}",
    operationId: "VpnGateways_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}",
    operationId: "VpnGateways_UpdateTags",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}",
    operationId: "VpnGateways_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}/vpnConnections",
    operationId: "VpnConnections_ListByVpnGateway",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}/vpnConnections/{connectionName}",
    operationId: "VpnConnections_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}/vpnConnections/{connectionName}",
    operationId: "VpnConnections_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}/vpnConnections/{connectionName}",
    operationId: "VpnConnections_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnSites",
    operationId: "VpnSites_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnSites/{vpnSiteName}",
    operationId: "VpnSites_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnSites/{vpnSiteName}",
    operationId: "VpnSites_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnSites/{vpnSiteName}",
    operationId: "VpnSites_UpdateTags",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnSites/{vpnSiteName}",
    operationId: "VpnSites_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Resource tags patch payload. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** Reference to another subresource. */
export interface SubResource {
  readonly id?: string;
}

/** Common Azure resource fields. */
export interface Resource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** The current provisioning state. */
export type ProvisioningState = "Succeeded" | "Updating" | "Deleting" | "Failed";

/** BGP settings details. */
export interface BgpSettings {
  readonly asn?: number;
  readonly bgpPeeringAddress?: string;
  readonly peerWeight?: number;
}

/** Policies for the vpn gateway. */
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
export interface HubVirtualNetworkConnection extends Resource {
  readonly etag?: string;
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
export interface VirtualHub extends Resource {
  readonly etag?: string;
  readonly location: string;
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
export interface VirtualWAN extends Resource {
  readonly etag?: string;
  readonly location: string;
  readonly properties?: VirtualWanProperties;
}

/** Parameters for VpnConnection. */
export interface VpnConnectionProperties {
  readonly connectionBandwidthInMbps?: number;
  readonly connectionStatus?: string;
  readonly egressBytesTransferred?: number;
  readonly enableBgp?: boolean;
  readonly ingressBytesTransferred?: number;
  readonly ipsecPolicies?: readonly Record<string, string | number>[];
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

/** Parameters for VpnGateway. */
export interface VpnGatewayProperties {
  readonly bgpSettings?: BgpSettings;
  readonly connections?: readonly VpnConnection[];
  readonly policies?: Policies;
  readonly provisioningState?: ProvisioningState;
  readonly virtualHub?: SubResource;
}

/** VpnGateway Resource. */
export interface VpnGateway extends Resource {
  readonly etag?: string;
  readonly location: string;
  readonly properties?: VpnGatewayProperties;
}

/** Device properties of a vpn site. */
export interface DeviceProperties {
  readonly deviceModel?: string;
  readonly deviceVendor?: string;
  readonly linkSpeedInMbps?: number;
}

/** Parameters for VpnSite. */
export interface VpnSiteProperties {
  readonly addressSpace?: { readonly addressPrefixes?: readonly string[] };
  readonly bgpProperties?: BgpSettings;
  readonly deviceProperties?: DeviceProperties;
  readonly ipAddress?: string;
  readonly provisioningState?: ProvisioningState;
  readonly siteKey?: string;
  readonly virtualWAN?: SubResource;
}

/** VpnSite Resource. */
export interface VpnSite extends Resource {
  readonly etag?: string;
  readonly location: string;
  readonly properties?: VpnSiteProperties;
}

/** List of VirtualHubs and a URL nextLink to get the next set of results. */
export interface ListVirtualHubsResult {
  readonly nextLink?: string;
  readonly value?: readonly VirtualHub[];
}

/** List of VirtualWANs and a URL nextLink to get the next set of results. */
export interface ListVirtualWANsResult {
  readonly nextLink?: string;
  readonly value?: readonly VirtualWAN[];
}

/** List of VpnGateways and a URL nextLink to get the next set of results. */
export interface ListVpnGatewaysResult {
  readonly nextLink?: string;
  readonly value?: readonly VpnGateway[];
}

/** List of VpnSites and a URL nextLink to get the next set of results. */
export interface ListVpnSitesResult {
  readonly nextLink?: string;
  readonly value?: readonly VpnSite[];
}

/** List of HubVirtualNetworkConnections and a URL nextLink to get the next set of results. */
export interface ListHubVirtualNetworkConnectionsResult {
  readonly nextLink?: string;
  readonly value?: readonly HubVirtualNetworkConnection[];
}

/** List of Vpn Connections and a URL nextLink to get the next set of results. */
export interface ListVpnConnectionsResult {
  readonly nextLink?: string;
  readonly value?: readonly VpnConnection[];
}

/** Describes the format of an error response. */
export interface ErrorResponse {
  readonly code?: string;
  readonly details?: readonly { readonly code?: string; readonly message?: string; readonly target?: string }[];
  readonly innerError?: string;
  readonly message?: string;
  readonly target?: string;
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
  signal?: AbortSignal;
  apiVersion?: string;
}

/** Subscription scoped parameters. */
export interface SubscriptionParams {
  subscriptionId: string;
}

/** Subscription + resource group scoped parameters. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Subscription + resource group + virtual hub scoped parameters. */
export interface VirtualHubParams extends ResourceGroupParams {
  virtualHubName: string;
}

/** Subscription + resource group + virtual hub + connection scoped parameters. */
export interface HubConnectionParams extends VirtualHubParams {
  connectionName: string;
}

/** Subscription + resource group + virtual WAN scoped parameters. */
export interface VirtualWanParams extends ResourceGroupParams {
  virtualWanName: string;
}

/** Subscription + resource group + vpn gateway scoped parameters. */
export interface VpnGatewayParams extends ResourceGroupParams {
  gatewayName: string;
}

/** Subscription + resource group + vpn gateway + connection scoped parameters. */
export interface VpnConnectionParams extends VpnGatewayParams {
  connectionName: string;
}

/** Subscription + resource group + vpn site scoped parameters. */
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
const DEFAULT_API_VERSION = "2018-06-01";

const SUB_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.Network";
const RG_BASE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network";
const HUB_BASE = `${RG_BASE}/virtualHubs/{virtualHubName}`;
const GATEWAY_BASE = `${RG_BASE}/vpnGateways/{gatewayName}`;
const CONNECTION_BASE = `${GATEWAY_BASE}/vpnConnections/{connectionName}`;
const SITE_BASE = `${RG_BASE}/vpnSites/{vpnSiteName}`;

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

/**
 * Typed client for the Azure VirtualWAN As a Service management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const hubs = await client.virtualHubsList({ subscriptionId });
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
    assertSameOrigin(url, base);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualHubs` — list all VirtualHubs. */
  async virtualHubsList(params: SubscriptionParams, options: RequestOptions = {}): Promise<ListVirtualHubsResult> {
    return this.request<ListVirtualHubsResult>("GET", `${SUB_BASE}/virtualHubs`, { ...params }, {}, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualWans` — list all VirtualWANs. */
  async virtualWansList(params: SubscriptionParams, options: RequestOptions = {}): Promise<ListVirtualWANsResult> {
    return this.request<ListVirtualWANsResult>("GET", `${SUB_BASE}/virtualWans`, { ...params }, {}, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/vpnGateways` — list all VpnGateways. */
  async vpnGatewaysList(params: SubscriptionParams, options: RequestOptions = {}): Promise<ListVpnGatewaysResult> {
    return this.request<ListVpnGatewaysResult>("GET", `${SUB_BASE}/vpnGateways`, { ...params }, {}, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/vpnSites` — list all VpnSites. */
  async vpnSitesList(params: SubscriptionParams, options: RequestOptions = {}): Promise<ListVpnSitesResult> {
    return this.request<ListVpnSitesResult>("GET", `${SUB_BASE}/vpnSites`, { ...params }, {}, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs`. */
  async virtualHubsListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ListVirtualHubsResult> {
    return this.request<ListVirtualHubsResult>("GET", `${RG_BASE}/virtualHubs`, { ...params }, {}, options);
  }

  /** `DELETE .../virtualHubs/{virtualHubName}` — deletes a VirtualHub. */
  async virtualHubsDelete(params: VirtualHubParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", HUB_BASE, { ...params }, {}, options);
  }

  /** `GET .../virtualHubs/{virtualHubName}` — retrieves a VirtualHub. */
  async virtualHubsGet(params: VirtualHubParams, options: RequestOptions = {}): Promise<VirtualHub> {
    return this.request<VirtualHub>("GET", HUB_BASE, { ...params }, {}, options);
  }

  /** `PATCH .../virtualHubs/{virtualHubName}` — updates VirtualHub tags. */
  async virtualHubsUpdateTags(
    params: VirtualHubParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<VirtualHub> {
    return this.request<VirtualHub>("PATCH", HUB_BASE, { ...params }, {}, options, body);
  }

  /** `PUT .../virtualHubs/{virtualHubName}` — creates or updates a VirtualHub. */
  async virtualHubsCreateOrUpdate(
    params: VirtualHubParams,
    body: VirtualHub,
    options: RequestOptions = {}
  ): Promise<VirtualHub> {
    return this.request<VirtualHub>("PUT", HUB_BASE, { ...params }, {}, options, body);
  }

  /** `GET .../virtualHubs/{virtualHubName}/hubVirtualNetworkConnections`. */
  async hubVirtualNetworkConnectionsList(
    params: VirtualHubParams,
    options: RequestOptions = {}
  ): Promise<ListHubVirtualNetworkConnectionsResult> {
    return this.request<ListHubVirtualNetworkConnectionsResult>(
      "GET",
      `${HUB_BASE}/hubVirtualNetworkConnections`,
      { ...params },
      {},
      options
    );
  }

  /** `GET .../hubVirtualNetworkConnections/{connectionName}`. */
  async hubVirtualNetworkConnectionsGet(
    params: HubConnectionParams,
    options: RequestOptions = {}
  ): Promise<HubVirtualNetworkConnection> {
    return this.request<HubVirtualNetworkConnection>(
      "GET",
      `${HUB_BASE}/hubVirtualNetworkConnections/{connectionName}`,
      { ...params },
      {},
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans`. */
  async virtualWansListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ListVirtualWANsResult> {
    return this.request<ListVirtualWANsResult>("GET", `${RG_BASE}/virtualWans`, { ...params }, {}, options);
  }

  /** `DELETE .../virtualWans/{VirtualWANName}` — deletes a VirtualWAN. */
  async virtualWansDelete(params: VirtualWanParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      VIRTUAL_WAN_RESOURCE_PATH,
      virtualWanResourceParams(params),
      {},
      options
    );
  }

  /** `GET .../virtualWans/{VirtualWANName}` — retrieves a VirtualWAN. */
  async virtualWansGet(params: VirtualWanParams, options: RequestOptions = {}): Promise<VirtualWAN> {
    return this.request<VirtualWAN>(
      "GET",
      VIRTUAL_WAN_RESOURCE_PATH,
      virtualWanResourceParams(params),
      {},
      options
    );
  }

  /** `PATCH .../virtualWans/{VirtualWANName}` — updates VirtualWAN tags. */
  async virtualWansUpdateTags(
    params: VirtualWanParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<VirtualWAN> {
    return this.request<VirtualWAN>(
      "PATCH",
      VIRTUAL_WAN_RESOURCE_PATH,
      virtualWanResourceParams(params),
      {},
      options,
      body
    );
  }

  /** `PUT .../virtualWans/{VirtualWANName}` — creates or updates a VirtualWAN. */
  async virtualWansCreateOrUpdate(
    params: VirtualWanParams,
    body: VirtualWAN,
    options: RequestOptions = {}
  ): Promise<VirtualWAN> {
    return this.request<VirtualWAN>(
      "PUT",
      VIRTUAL_WAN_RESOURCE_PATH,
      virtualWanResourceParams(params),
      {},
      options,
      body
    );
  }

  /** `POST .../virtualWans/{virtualWANName}/vpnConfiguration` — sas-url for vpn-site configs. */
  async vpnSitesConfigurationDownload(
    params: VirtualWanParams,
    body: VpnConfigurationBody,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      VPN_CONFIGURATION_OPERATION.method,
      VPN_CONFIGURATION_OPERATION.path,
      vpnConfigurationParams(params),
      {},
      options,
      vpnConfigurationBody(body)
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways`. */
  async vpnGatewaysListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ListVpnGatewaysResult> {
    return this.request<ListVpnGatewaysResult>("GET", `${RG_BASE}/vpnGateways`, { ...params }, {}, options);
  }

  /** `DELETE .../vpnGateways/{gatewayName}` — deletes a vpn gateway. */
  async vpnGatewaysDelete(params: VpnGatewayParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", GATEWAY_BASE, { ...params }, {}, options);
  }

  /** `GET .../vpnGateways/{gatewayName}` — retrieves a vpn gateway. */
  async vpnGatewaysGet(params: VpnGatewayParams, options: RequestOptions = {}): Promise<VpnGateway> {
    return this.request<VpnGateway>("GET", GATEWAY_BASE, { ...params }, {}, options);
  }

  /** `PATCH .../vpnGateways/{gatewayName}` — updates vpn gateway tags. */
  async vpnGatewaysUpdateTags(
    params: VpnGatewayParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<VpnGateway> {
    return this.request<VpnGateway>("PATCH", GATEWAY_BASE, { ...params }, {}, options, body);
  }

  /** `PUT .../vpnGateways/{gatewayName}` — creates or updates a vpn gateway. */
  async vpnGatewaysCreateOrUpdate(
    params: VpnGatewayParams,
    body: VpnGateway,
    options: RequestOptions = {}
  ): Promise<VpnGateway> {
    return this.request<VpnGateway>("PUT", GATEWAY_BASE, { ...params }, {}, options, body);
  }

  /** `GET .../vpnGateways/{gatewayName}/vpnConnections`. */
  async vpnConnectionsListByVpnGateway(
    params: VpnGatewayParams,
    options: RequestOptions = {}
  ): Promise<ListVpnConnectionsResult> {
    return this.request<ListVpnConnectionsResult>(
      "GET",
      `${GATEWAY_BASE}/vpnConnections`,
      { ...params },
      {},
      options
    );
  }

  /** `DELETE .../vpnGateways/{gatewayName}/vpnConnections/{connectionName}`. */
  async vpnConnectionsDelete(params: VpnConnectionParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", CONNECTION_BASE, { ...params }, {}, options);
  }

  /** `GET .../vpnGateways/{gatewayName}/vpnConnections/{connectionName}`. */
  async vpnConnectionsGet(params: VpnConnectionParams, options: RequestOptions = {}): Promise<VpnConnection> {
    return this.request<VpnConnection>("GET", CONNECTION_BASE, { ...params }, {}, options);
  }

  /** `PUT .../vpnGateways/{gatewayName}/vpnConnections/{connectionName}`. */
  async vpnConnectionsCreateOrUpdate(
    params: VpnConnectionParams,
    body: VpnConnection,
    options: RequestOptions = {}
  ): Promise<VpnConnection> {
    return this.request<VpnConnection>("PUT", CONNECTION_BASE, { ...params }, {}, options, body);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnSites`. */
  async vpnSitesListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ListVpnSitesResult> {
    return this.request<ListVpnSitesResult>("GET", `${RG_BASE}/vpnSites`, { ...params }, {}, options);
  }

  /** `DELETE .../vpnSites/{vpnSiteName}` — deletes a VpnSite. */
  async vpnSitesDelete(params: VpnSiteParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", SITE_BASE, { ...params }, {}, options);
  }

  /** `GET .../vpnSites/{vpnSiteName}` — retrieves a VPN site. */
  async vpnSitesGet(params: VpnSiteParams, options: RequestOptions = {}): Promise<VpnSite> {
    return this.request<VpnSite>("GET", SITE_BASE, { ...params }, {}, options);
  }

  /** `PATCH .../vpnSites/{vpnSiteName}` — updates VpnSite tags. */
  async vpnSitesUpdateTags(params: VpnSiteParams, body: TagsObject, options: RequestOptions = {}): Promise<VpnSite> {
    return this.request<VpnSite>("PATCH", SITE_BASE, { ...params }, {}, options, body);
  }

  /** `PUT .../vpnSites/{vpnSiteName}` — creates or updates a VpnSite. */
  async vpnSitesCreateOrUpdate(
    params: VpnSiteParams,
    body: VpnSite,
    options: RequestOptions = {}
  ): Promise<VpnSite> {
    return this.request<VpnSite>("PUT", SITE_BASE, { ...params }, {}, options, body);
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      ...query,
      "api-version": options.apiVersion ?? this.apiVersion,
    });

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
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (isRetryableStatus(response.status) && attempt < this.maxRetries) {
          await sleep(retryDelayMs(response.headers.get("Retry-After"), this.baseDelayMs, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
