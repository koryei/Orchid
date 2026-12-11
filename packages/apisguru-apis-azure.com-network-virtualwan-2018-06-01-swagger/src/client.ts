/**
 * Zero-dependency TypeScript SDK for the Azure VirtualWAN As a Service API
 * (`apisguru-apis-azure.com-network-virtualwan-2018-06-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every path parameter, query key, header and JSON body passes through the
 * guards in `./guard` before a request is issued.
 */
import {
  assertPayloadSize,
  assertSafeBaseUrl,
  assertSameOrigin,
  isRetryableStatus,
  redactSecrets,
  retryDelayMs,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizeJsonValue,
  sanitizePathParam,
  sanitizeQueryKey,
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

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The current provisioning state. */
export type ProvisioningState = "Succeeded" | "Updating" | "Deleting" | "Failed";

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

/** Device properties of a vpn site. */
export interface DeviceProperties {
  readonly deviceModel?: string;
  readonly deviceVendor?: string;
  readonly linkSpeedInMbps?: number;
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

/** Resource tags patch payload. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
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

/** Subscription scoped parameters. */
export interface SubscriptionParams {
  readonly subscriptionId: string;
}

/** Subscription + resource group scoped parameters. */
export interface ResourceGroupParams extends SubscriptionParams {
  readonly resourceGroupName: string;
}

/** Subscription + resource group + virtual hub scoped parameters. */
export interface VirtualHubParams extends ResourceGroupParams {
  readonly virtualHubName: string;
}

/** Subscription + resource group + virtual hub + connection scoped parameters. */
export interface HubConnectionParams extends VirtualHubParams {
  readonly connectionName: string;
}

/** Subscription + resource group + virtual WAN scoped parameters. */
export interface VirtualWanParams extends ResourceGroupParams {
  readonly virtualWanName: string;
}

/** Subscription + resource group + vpn gateway scoped parameters. */
export interface VpnGatewayParams extends ResourceGroupParams {
  readonly gatewayName: string;
}

/** Subscription + resource group + vpn gateway + connection scoped parameters. */
export interface VpnConnectionParams extends VpnGatewayParams {
  readonly connectionName: string;
}

/** Subscription + resource group + vpn site scoped parameters. */
export interface VpnSiteParams extends ResourceGroupParams {
  readonly vpnSiteName: string;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(redactSecrets(message));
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

/** VirtualWAN scoping triple used by the mixed-casing WAN templates. */
interface WanScope {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly virtualWanName: string;
}

/** Path parameters, optionally carrying the VirtualWAN scoping triple. */
type RouteParams = Record<string, PathValue> & Partial<WanScope>;

function wanScope(params: RouteParams): WanScope {
  return {
    subscriptionId: String(params.subscriptionId),
    resourceGroupName: String(params.resourceGroupName),
    virtualWanName: String(params.virtualWanName),
  };
}

/** One OpenAPI operation and the SDK dispatch it performs. */
interface Route {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly invoke: (
    client: OrchidClient,
    params: RouteParams,
    options: RequestOptions,
    body?: unknown
  ) => Promise<unknown>;
}

function route(method: string, path: string, operationId: string, invoke: Route["invoke"]): Route {
  return { method, path, operationId, invoke };
}

const ROUTES: readonly Route[] = [
  route("GET", `${SUB_BASE}/virtualHubs`, "VirtualHubs_List", (c, p, o) =>
    c.dispatch(`${SUB_BASE}/virtualHubs`, "GET", p, o)
  ),
  route("GET", `${SUB_BASE}/virtualWans`, "VirtualWANs_List", (c, p, o) =>
    c.dispatch(`${SUB_BASE}/virtualWans`, "GET", p, o)
  ),
  route("GET", `${SUB_BASE}/vpnGateways`, "VpnGateways_List", (c, p, o) =>
    c.dispatch(`${SUB_BASE}/vpnGateways`, "GET", p, o)
  ),
  route("GET", `${SUB_BASE}/vpnSites`, "VpnSites_List", (c, p, o) => c.dispatch(`${SUB_BASE}/vpnSites`, "GET", p, o)),
  route("GET", `${RG_BASE}/virtualHubs`, "VirtualHubs_ListByResourceGroup", (c, p, o) =>
    c.dispatch(`${RG_BASE}/virtualHubs`, "GET", p, o)
  ),
  route("DELETE", HUB_BASE, "VirtualHubs_Delete", (c, p, o) => c.dispatch(HUB_BASE, "DELETE", p, o)),
  route("GET", HUB_BASE, "VirtualHubs_Get", (c, p, o) => c.dispatch(HUB_BASE, "GET", p, o)),
  route("PATCH", HUB_BASE, "VirtualHubs_UpdateTags", (c, p, o, b) => c.dispatch(HUB_BASE, "PATCH", p, o, b)),
  route("PUT", HUB_BASE, "VirtualHubs_CreateOrUpdate", (c, p, o, b) => c.dispatch(HUB_BASE, "PUT", p, o, b)),
  route("GET", `${HUB_BASE}/hubVirtualNetworkConnections`, "HubVirtualNetworkConnections_List", (c, p, o) =>
    c.dispatch(`${HUB_BASE}/hubVirtualNetworkConnections`, "GET", p, o)
  ),
  route("GET", `${HUB_BASE}/hubVirtualNetworkConnections/{connectionName}`, "HubVirtualNetworkConnections_Get", (c, p, o) =>
    c.dispatch(`${HUB_BASE}/hubVirtualNetworkConnections/{connectionName}`, "GET", p, o)
  ),
  route("GET", `${RG_BASE}/virtualWans`, "VirtualWANs_ListByResourceGroup", (c, p, o) =>
    c.dispatch(`${RG_BASE}/virtualWans`, "GET", p, o)
  ),
  route("DELETE", VIRTUAL_WAN_RESOURCE_PATH, "VirtualWANs_Delete", (c, p, o) =>
    c.dispatch(VIRTUAL_WAN_RESOURCE_PATH, "DELETE", virtualWanResourceParams(wanScope(p)), o)
  ),
  route("GET", VIRTUAL_WAN_RESOURCE_PATH, "VirtualWANs_Get", (c, p, o) =>
    c.dispatch(VIRTUAL_WAN_RESOURCE_PATH, "GET", virtualWanResourceParams(wanScope(p)), o)
  ),
  route("PATCH", VIRTUAL_WAN_RESOURCE_PATH, "VirtualWANs_UpdateTags", (c, p, o, b) =>
    c.dispatch(VIRTUAL_WAN_RESOURCE_PATH, "PATCH", virtualWanResourceParams(wanScope(p)), o, b)
  ),
  route("PUT", VIRTUAL_WAN_RESOURCE_PATH, "VirtualWANs_CreateOrUpdate", (c, p, o, b) =>
    c.dispatch(VIRTUAL_WAN_RESOURCE_PATH, "PUT", virtualWanResourceParams(wanScope(p)), o, b)
  ),
  route(
    VPN_CONFIGURATION_OPERATION.method,
    VPN_CONFIGURATION_OPERATION.path,
    VPN_CONFIGURATION_OPERATION.operationId,
    (c, p, o, b) =>
      c.dispatch(
        VPN_CONFIGURATION_OPERATION.path,
        VPN_CONFIGURATION_OPERATION.method,
        vpnConfigurationParams(wanScope(p)),
        o,
        b === undefined ? undefined : vpnConfigurationBody(b as VpnConfigurationBody)
      )
  ),
  route("GET", `${RG_BASE}/vpnGateways`, "VpnGateways_ListByResourceGroup", (c, p, o) =>
    c.dispatch(`${RG_BASE}/vpnGateways`, "GET", p, o)
  ),
  route("DELETE", GATEWAY_BASE, "VpnGateways_Delete", (c, p, o) => c.dispatch(GATEWAY_BASE, "DELETE", p, o)),
  route("GET", GATEWAY_BASE, "VpnGateways_Get", (c, p, o) => c.dispatch(GATEWAY_BASE, "GET", p, o)),
  route("PATCH", GATEWAY_BASE, "VpnGateways_UpdateTags", (c, p, o, b) => c.dispatch(GATEWAY_BASE, "PATCH", p, o, b)),
  route("PUT", GATEWAY_BASE, "VpnGateways_CreateOrUpdate", (c, p, o, b) => c.dispatch(GATEWAY_BASE, "PUT", p, o, b)),
  route("GET", `${GATEWAY_BASE}/vpnConnections`, "VpnConnections_ListByVpnGateway", (c, p, o) =>
    c.dispatch(`${GATEWAY_BASE}/vpnConnections`, "GET", p, o)
  ),
  route("DELETE", CONNECTION_BASE, "VpnConnections_Delete", (c, p, o) => c.dispatch(CONNECTION_BASE, "DELETE", p, o)),
  route("GET", CONNECTION_BASE, "VpnConnections_Get", (c, p, o) => c.dispatch(CONNECTION_BASE, "GET", p, o)),
  route("PUT", CONNECTION_BASE, "VpnConnections_CreateOrUpdate", (c, p, o, b) =>
    c.dispatch(CONNECTION_BASE, "PUT", p, o, b)
  ),
  route("GET", `${RG_BASE}/vpnSites`, "VpnSites_ListByResourceGroup", (c, p, o) =>
    c.dispatch(`${RG_BASE}/vpnSites`, "GET", p, o)
  ),
  route("DELETE", SITE_BASE, "VpnSites_Delete", (c, p, o) => c.dispatch(SITE_BASE, "DELETE", p, o)),
  route("GET", SITE_BASE, "VpnSites_Get", (c, p, o) => c.dispatch(SITE_BASE, "GET", p, o)),
  route("PATCH", SITE_BASE, "VpnSites_UpdateTags", (c, p, o, b) => c.dispatch(SITE_BASE, "PATCH", p, o, b)),
  route("PUT", SITE_BASE, "VpnSites_CreateOrUpdate", (c, p, o, b) => c.dispatch(SITE_BASE, "PUT", p, o, b)),
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map((entry) => ({
  method: entry.method,
  path: entry.path,
  operationId: entry.operationId,
}));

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
      throw new ApiError("Malformed JSON response", status, redactSecrets(text));
    }
    return redactSecrets(text);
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
  private pendingToken: Promise<string | undefined> | null = null;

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
    assertSafeBaseUrl(base);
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
        url.searchParams.set(sanitizeQueryKey(key), String(value));
      }
    }
    return url;
  }

  /** Executes one operation by path template, enforcing every input guard. */
  dispatch<T = unknown>(
    pathTemplate: string,
    method: string,
    pathParams: Record<string, PathValue>,
    options: RequestOptions = {},
    body?: unknown
  ): Promise<T> {
    return this.request<T>(method, pathTemplate, pathParams, {}, options, body);
  }

  private route(operationId: string): Route {
    const entry = ROUTES.find((candidate) => candidate.operationId === operationId);
    if (!entry) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return entry;
  }

  private call<T>(operationId: string, params: object, options: RequestOptions, body?: unknown): Promise<T> {
    const entry = this.route(operationId);
    return entry.invoke(this, { ...params } as RouteParams, options, body) as Promise<T>;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualHubs` — list all VirtualHubs. */
  virtualHubsList(params: SubscriptionParams, options: RequestOptions = {}): Promise<ListVirtualHubsResult> {
    return this.call<ListVirtualHubsResult>("VirtualHubs_List", params, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualWans` — list all VirtualWANs. */
  virtualWansList(params: SubscriptionParams, options: RequestOptions = {}): Promise<ListVirtualWANsResult> {
    return this.call<ListVirtualWANsResult>("VirtualWANs_List", params, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/vpnGateways` — list all VpnGateways. */
  vpnGatewaysList(params: SubscriptionParams, options: RequestOptions = {}): Promise<ListVpnGatewaysResult> {
    return this.call<ListVpnGatewaysResult>("VpnGateways_List", params, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/vpnSites` — list all VpnSites. */
  vpnSitesList(params: SubscriptionParams, options: RequestOptions = {}): Promise<ListVpnSitesResult> {
    return this.call<ListVpnSitesResult>("VpnSites_List", params, options);
  }

  /** Lists all the VirtualHubs in a resource group. */
  virtualHubsListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ListVirtualHubsResult> {
    return this.call<ListVirtualHubsResult>("VirtualHubs_ListByResourceGroup", params, options);
  }

  /** Deletes a VirtualHub. */
  virtualHubsDelete(params: VirtualHubParams, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("VirtualHubs_Delete", params, options);
  }

  /** Retrieves the details of a VirtualHub. */
  virtualHubsGet(params: VirtualHubParams, options: RequestOptions = {}): Promise<VirtualHub> {
    return this.call<VirtualHub>("VirtualHubs_Get", params, options);
  }

  /** Updates VirtualHub tags. */
  virtualHubsUpdateTags(params: VirtualHubParams, body: TagsObject, options: RequestOptions = {}): Promise<VirtualHub> {
    return this.call<VirtualHub>("VirtualHubs_UpdateTags", params, options, body);
  }

  /** Creates or updates a VirtualHub. */
  virtualHubsCreateOrUpdate(
    params: VirtualHubParams,
    body: VirtualHub,
    options: RequestOptions = {}
  ): Promise<VirtualHub> {
    return this.call<VirtualHub>("VirtualHubs_CreateOrUpdate", params, options, body);
  }

  /** Retrieves all HubVirtualNetworkConnections of a VirtualHub. */
  hubVirtualNetworkConnectionsList(
    params: VirtualHubParams,
    options: RequestOptions = {}
  ): Promise<ListHubVirtualNetworkConnectionsResult> {
    return this.call<ListHubVirtualNetworkConnectionsResult>("HubVirtualNetworkConnections_List", params, options);
  }

  /** Retrieves one HubVirtualNetworkConnection. */
  hubVirtualNetworkConnectionsGet(
    params: HubConnectionParams,
    options: RequestOptions = {}
  ): Promise<HubVirtualNetworkConnection> {
    return this.call<HubVirtualNetworkConnection>("HubVirtualNetworkConnections_Get", params, options);
  }

  /** Lists all the VirtualWANs in a resource group. */
  virtualWansListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ListVirtualWANsResult> {
    return this.call<ListVirtualWANsResult>("VirtualWANs_ListByResourceGroup", params, options);
  }

  /** Deletes a VirtualWAN. */
  virtualWansDelete(params: VirtualWanParams, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("VirtualWANs_Delete", params, options);
  }

  /** Retrieves the details of a VirtualWAN. */
  virtualWansGet(params: VirtualWanParams, options: RequestOptions = {}): Promise<VirtualWAN> {
    return this.call<VirtualWAN>("VirtualWANs_Get", params, options);
  }

  /** Updates VirtualWAN tags. */
  virtualWansUpdateTags(params: VirtualWanParams, body: TagsObject, options: RequestOptions = {}): Promise<VirtualWAN> {
    return this.call<VirtualWAN>("VirtualWANs_UpdateTags", params, options, body);
  }

  /** Creates or updates a VirtualWAN. */
  virtualWansCreateOrUpdate(
    params: VirtualWanParams,
    body: VirtualWAN,
    options: RequestOptions = {}
  ): Promise<VirtualWAN> {
    return this.call<VirtualWAN>("VirtualWANs_CreateOrUpdate", params, options, body);
  }

  /** Gives the sas-url to download the configurations for vpn-sites in a resource group. */
  vpnSitesConfigurationDownload(
    params: VirtualWanParams,
    body: VpnConfigurationBody,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call<void>(VPN_CONFIGURATION_OPERATION.operationId, params, options, body);
  }

  /** Lists all the VpnGateways in a resource group. */
  vpnGatewaysListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ListVpnGatewaysResult> {
    return this.call<ListVpnGatewaysResult>("VpnGateways_ListByResourceGroup", params, options);
  }

  /** Deletes a virtual wan vpn gateway. */
  vpnGatewaysDelete(params: VpnGatewayParams, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("VpnGateways_Delete", params, options);
  }

  /** Retrieves the details of a virtual wan vpn gateway. */
  vpnGatewaysGet(params: VpnGatewayParams, options: RequestOptions = {}): Promise<VpnGateway> {
    return this.call<VpnGateway>("VpnGateways_Get", params, options);
  }

  /** Updates virtual wan vpn gateway tags. */
  vpnGatewaysUpdateTags(
    params: VpnGatewayParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<VpnGateway> {
    return this.call<VpnGateway>("VpnGateways_UpdateTags", params, options, body);
  }

  /** Creates a virtual wan vpn gateway if it does not exist, else updates it. */
  vpnGatewaysCreateOrUpdate(
    params: VpnGatewayParams,
    body: VpnGateway,
    options: RequestOptions = {}
  ): Promise<VpnGateway> {
    return this.call<VpnGateway>("VpnGateways_CreateOrUpdate", params, options, body);
  }

  /** Retrieves all vpn connections for a particular virtual wan vpn gateway. */
  vpnConnectionsListByVpnGateway(
    params: VpnGatewayParams,
    options: RequestOptions = {}
  ): Promise<ListVpnConnectionsResult> {
    return this.call<ListVpnConnectionsResult>("VpnConnections_ListByVpnGateway", params, options);
  }

  /** Deletes a vpn connection. */
  vpnConnectionsDelete(params: VpnConnectionParams, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("VpnConnections_Delete", params, options);
  }

  /** Retrieves the details of a vpn connection. */
  vpnConnectionsGet(params: VpnConnectionParams, options: RequestOptions = {}): Promise<VpnConnection> {
    return this.call<VpnConnection>("VpnConnections_Get", params, options);
  }

  /** Creates a vpn connection if it does not exist, else updates it. */
  vpnConnectionsCreateOrUpdate(
    params: VpnConnectionParams,
    body: VpnConnection,
    options: RequestOptions = {}
  ): Promise<VpnConnection> {
    return this.call<VpnConnection>("VpnConnections_CreateOrUpdate", params, options, body);
  }

  /** Lists all the vpnSites in a resource group. */
  vpnSitesListByResourceGroup(params: ResourceGroupParams, options: RequestOptions = {}): Promise<ListVpnSitesResult> {
    return this.call<ListVpnSitesResult>("VpnSites_ListByResourceGroup", params, options);
  }

  /** Deletes a VpnSite. */
  vpnSitesDelete(params: VpnSiteParams, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("VpnSites_Delete", params, options);
  }

  /** Retrieves the details of a VPN site. */
  vpnSitesGet(params: VpnSiteParams, options: RequestOptions = {}): Promise<VpnSite> {
    return this.call<VpnSite>("VpnSites_Get", params, options);
  }

  /** Updates VpnSite tags. */
  vpnSitesUpdateTags(params: VpnSiteParams, body: TagsObject, options: RequestOptions = {}): Promise<VpnSite> {
    return this.call<VpnSite>("VpnSites_UpdateTags", params, options, body);
  }

  /** Creates a VpnSite if it does not exist, else updates it. */
  vpnSitesCreateOrUpdate(params: VpnSiteParams, body: VpnSite, options: RequestOptions = {}): Promise<VpnSite> {
    return this.call<VpnSite>("VpnSites_CreateOrUpdate", params, options, body);
  }

  /**
   * Resolves the bearer token at most once per in-flight refresh.
   *
   * Concurrent requests share one refresh promise, so a rotating token
   * provider is never raced between callers.
   */
  private resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken !== "function") {
      return Promise.resolve(this.accessToken);
    }
    if (this.pendingToken) {
      return this.pendingToken;
    }
    const provider = this.accessToken;
    const pending = Promise.resolve()
      .then(() => provider())
      .then((token) => sanitizeHeaderValue(token))
      .finally(() => {
        this.pendingToken = null;
      });
    this.pendingToken = pending;
    return pending;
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

    let payload: string | undefined;
    if (body !== undefined) {
      payload = JSON.stringify(assertPayloadSize(sanitizeJsonValue(body)));
    }

    const extraHeaders: [string, string][] = Object.entries(this.headers).map(([key, value]) => [
      sanitizeHeaderName(key),
      sanitizeHeaderValue(value),
    ]);

    for (let attempt = 0; ; attempt += 1) {
      if (options.signal?.aborted) {
        throw new Error("Request aborted");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of extraHeaders) {
          headers.set(key, value);
        }
        headers.set("Accept", "application/json");
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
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
        if (error instanceof ApiError || options.signal?.aborted || attempt >= this.maxRetries) {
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
