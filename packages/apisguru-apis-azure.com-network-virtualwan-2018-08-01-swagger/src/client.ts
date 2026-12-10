/**
 * Zero-dependency TypeScript SDK for the Azure VirtualWAN management API
 * (`apisguru-apis-azure.com-network-virtualwan-2018-08-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Operation table: operation id -> HTTP method and path template. */
const ENDPOINTS = {
  P2sVpnGateways_List: {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/p2svpnGateways",
  },
  VirtualHubs_List: {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualHubs",
  },
  VirtualWans_List: {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualWans",
  },
  VpnGateways_List: {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/vpnGateways",
  },
  VpnSites_List: {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/vpnSites",
  },
  P2sVpnGateways_ListByResourceGroup: {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/p2svpnGateways",
  },
  P2sVpnGateways_Delete: {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/p2svpnGateways/{gatewayName}",
  },
  P2sVpnGateways_Get: {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/p2svpnGateways/{gatewayName}",
  },
  P2sVpnGateways_UpdateTags: {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/p2svpnGateways/{gatewayName}",
  },
  P2sVpnGateways_CreateOrUpdate: {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/p2svpnGateways/{gatewayName}",
  },
  P2sVpnGateways_GenerateVpnProfile: {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/p2svpnGateways/{gatewayName}/generatevpnprofile",
  },
  VirtualHubs_ListByResourceGroup: {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs",
  },
  VirtualHubs_Delete: {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}",
  },
  VirtualHubs_Get: {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}",
  },
  VirtualHubs_UpdateTags: {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}",
  },
  VirtualHubs_CreateOrUpdate: {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}",
  },
  HubVirtualNetworkConnections_List: {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}/hubVirtualNetworkConnections",
  },
  HubVirtualNetworkConnections_Get: {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}/hubVirtualNetworkConnections/{connectionName}",
  },
  VirtualWans_ListByResourceGroup: {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans",
  },
  VirtualWans_Delete: {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{VirtualWANName}",
  },
  VirtualWans_Get: {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{VirtualWANName}",
  },
  VirtualWans_UpdateTags: {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{VirtualWANName}",
  },
  VirtualWans_CreateOrUpdate: {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{VirtualWANName}",
  },
  SupportedSecurityProviders: {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{virtualWANName}/supportedSecurityProviders",
  },
  VpnSitesConfiguration_Download: {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{virtualWANName}/vpnConfiguration",
  },
  P2sVpnServerConfigurations_ListByVirtualWan: {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{virtualWanName}/p2sVpnServerConfigurations",
  },
  P2sVpnServerConfigurations_Delete: {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{virtualWanName}/p2sVpnServerConfigurations/{p2SVpnServerConfigurationName}",
  },
  P2sVpnServerConfigurations_Get: {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{virtualWanName}/p2sVpnServerConfigurations/{p2SVpnServerConfigurationName}",
  },
  P2sVpnServerConfigurations_CreateOrUpdate: {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{virtualWanName}/p2sVpnServerConfigurations/{p2SVpnServerConfigurationName}",
  },
  VpnGateways_ListByResourceGroup: {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways",
  },
  VpnGateways_Delete: {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}",
  },
  VpnGateways_Get: {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}",
  },
  VpnGateways_UpdateTags: {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}",
  },
  VpnGateways_CreateOrUpdate: {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}",
  },
  VpnConnections_ListByVpnGateway: {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}/vpnConnections",
  },
  VpnConnections_Delete: {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}/vpnConnections/{connectionName}",
  },
  VpnConnections_Get: {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}/vpnConnections/{connectionName}",
  },
  VpnConnections_CreateOrUpdate: {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}/vpnConnections/{connectionName}",
  },
  VpnSites_ListByResourceGroup: {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnSites",
  },
  VpnSites_Delete: {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnSites/{vpnSiteName}",
  },
  VpnSites_Get: {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnSites/{vpnSiteName}",
  },
  VpnSites_UpdateTags: {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnSites/{vpnSiteName}",
  },
  VpnSites_CreateOrUpdate: {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnSites/{vpnSiteName}",
  },
} as const;

/** Identifier of one operation of the API. */
export type OperationId = keyof typeof ENDPOINTS;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = (
  Object.keys(ENDPOINTS) as OperationId[]
).map((operationId) => ({
  method: ENDPOINTS[operationId].method,
  path: ENDPOINTS[operationId].path,
  operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Azure resource envelope shared by every modelled entity. */
export interface AzureResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly etag?: string;
  readonly tags?: Record<string, string>;
  readonly properties?: Record<string, unknown>;
}

/** Reference to another subresource (an Azure resource id). */
export interface SubResource {
  readonly id?: string;
}

/** Tags payload accepted by the PATCH operations. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** Result of a paged list operation. */
export interface PagedResult<T> {
  readonly value?: readonly T[];
  readonly nextLink?: string;
}

/** P2SVpnGateway resource. */
export type P2SVpnGateway = AzureResource;

/** VirtualHub resource. */
export type VirtualHub = AzureResource;

/** VirtualWAN resource. */
export type VirtualWAN = AzureResource;

/** VpnGateway resource. */
export type VpnGateway = AzureResource;

/** VpnSite resource. */
export type VpnSite = AzureResource;

/** VpnConnection resource. */
export type VpnConnection = AzureResource;

/** HubVirtualNetworkConnection resource. */
export type HubVirtualNetworkConnection = AzureResource;

/** P2SVpnServerConfiguration resource. */
export type P2SVpnServerConfiguration = AzureResource;

/** Supported security provider of a VirtualWAN. */
export interface VirtualWanSecurityProvider {
  readonly name?: string;
  readonly type?: string;
  readonly url?: string;
}

/** Security providers supported by a VirtualWAN. */
export interface VirtualWanSecurityProviders {
  readonly supportedProviders?: readonly VirtualWanSecurityProvider[];
}

/** VPN profile generation parameters. */
export interface P2SVpnProfileParameters {
  readonly authenticationMethod?: "EAPTLS" | "EAPMSCHAPv2";
}

/** VPN profile generation response. */
export interface VpnProfileResponse {
  readonly profileUrl?: string;
}

/** Parameters for downloading VPN site configurations. */
export interface GetVpnSitesConfigurationRequest {
  readonly vpnSites?: readonly string[];
  readonly outputBlobSasUrl?: string;
}

/** Parameters accepted by every operation with a path template. */
export interface SubscriptionParams {
  subscriptionId: string;
  /** Overrides the client level `api-version` query value. */
  apiVersion?: string;
  signal?: AbortSignal;
}

/** Parameters for resource-group scoped operations. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Parameters for operations whose path template uses `{virtualWANName}`. */
export interface VirtualWanParams extends ResourceGroupParams {
  virtualWANName: string;
}

/** Parameters for operations whose path template uses `{virtualWanName}`. */
export interface VirtualWanNamedParams extends ResourceGroupParams {
  virtualWanName: string;
}

/** Parameters for operations addressing a P2SVpnGateway. */
export interface P2sVpnGatewayParams extends ResourceGroupParams {
  gatewayName: string;
}

/** Parameters for operations addressing a VirtualHub. */
export interface VirtualHubParams extends ResourceGroupParams {
  virtualHubName: string;
}

/** Parameters for operations addressing a hub virtual network connection. */
export interface HubConnectionParams extends VirtualHubParams {
  connectionName: string;
}

/** Parameters for operations addressing a P2SVpnServerConfiguration. */
export interface P2sVpnServerConfigurationParams extends VirtualWanNamedParams {
  p2SVpnServerConfigurationName: string;
}

/** Parameters for operations addressing a VpnGateway. */
export interface VpnGatewayParams extends ResourceGroupParams {
  gatewayName: string;
}

/** Parameters for operations addressing a VpnConnection. */
export interface VpnConnectionParams extends VpnGatewayParams {
  connectionName: string;
}

/** Parameters for operations addressing a VpnSite. */
export interface VpnSiteParams extends ResourceGroupParams {
  vpnSiteName: string;
}

/** Every parameter name that may appear in an operation path template. */
type PathParams = Partial<
  ResourceGroupParams &
    VirtualWanParams &
    VirtualWanNamedParams &
    P2sVpnGatewayParams &
    VirtualHubParams &
    HubConnectionParams &
    P2sVpnServerConfigurationParams &
    VpnGatewayParams &
    VpnConnectionParams &
    VpnSiteParams
>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** `api-version` query value (default `2018-08-01`). */
  apiVersion?: string;
  /** Per-attempt timeout in milliseconds (default 30000). */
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

/** Options accepted by {@link OrchidClient.invoke}. */
export interface InvokeOptions extends RequestOptions {
  /** Values for the `{placeholders}` of the operation path template. */
  path?: Record<string, string | number>;
  /** Extra query-string parameters (merged with `api-version`). */
  query?: Record<string, QueryValue>;
  /** JSON request body. */
  body?: unknown;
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
const DEFAULT_API_VERSION = "2018-08-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitize(value: string, label: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in ${label}`);
  }
  return value;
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

/** Copy the defined entries of `source` into a string record. */
function compact(source: Record<string, string | undefined>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(source)) {
    if (value !== undefined && value !== "") {
      out[key] = value;
    }
  }
  return out;
}

/**
 * Typed client for the Azure VirtualWAN management API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.AZURE_TOKEN });
 * const wans = await client.virtualWansList({ subscriptionId: "sub-1" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly token: string | undefined;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.token = options.token;
    this.timeoutMs = options.timeoutMs ?? 30_000;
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

  /** Expand a path template with the supplied parameter values. */
  expandPath(template: string, params: Record<string, string | number> = {}): string {
    const lower = new Map<string, string | number>(
      Object.entries(params).map(([key, value]) => [key.toLowerCase(), value])
    );
    return template.replace(/\{([^}]+)\}/g, (_match, rawName: string) => {
      const value = params[rawName] ?? lower.get(rawName.toLowerCase());
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${rawName}`);
      }
      return encodeURIComponent(sanitize(String(value), `path parameter ${rawName}`));
    });
  }

  /** Execute one operation by its OpenAPI operation id. */
  async invoke<T = unknown>(operationId: OperationId, options: InvokeOptions = {}): Promise<T> {
    const endpoint = ENDPOINTS[operationId];
    const path = this.expandPath(endpoint.path, options.path);
    const query: Record<string, QueryValue> = {
      "api-version": this.apiVersion,
      ...compactQuery(options.query),
    };
    return this.request<T>(endpoint.method, path, query, options.body, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/p2svpnGateways` */
  p2sVpnGatewaysList(p: SubscriptionParams): Promise<PagedResult<P2SVpnGateway>> {
    return this.invoke("P2sVpnGateways_List", this.options(p));
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualHubs` */
  virtualHubsList(p: SubscriptionParams): Promise<PagedResult<VirtualHub>> {
    return this.invoke("VirtualHubs_List", this.options(p));
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualWans` */
  virtualWansList(p: SubscriptionParams): Promise<PagedResult<VirtualWAN>> {
    return this.invoke("VirtualWans_List", this.options(p));
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/vpnGateways` */
  vpnGatewaysList(p: SubscriptionParams): Promise<PagedResult<VpnGateway>> {
    return this.invoke("VpnGateways_List", this.options(p));
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/vpnSites` */
  vpnSitesList(p: SubscriptionParams): Promise<PagedResult<VpnSite>> {
    return this.invoke("VpnSites_List", this.options(p));
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/p2svpnGateways` */
  p2sVpnGatewaysListByResourceGroup(p: ResourceGroupParams): Promise<PagedResult<P2SVpnGateway>> {
    return this.invoke("P2sVpnGateways_ListByResourceGroup", this.options(p));
  }

  /** `DELETE .../p2svpnGateways/{gatewayName}` */
  p2sVpnGatewaysDelete(p: P2sVpnGatewayParams): Promise<void> {
    return this.invoke("P2sVpnGateways_Delete", this.options(p));
  }

  /** `GET .../p2svpnGateways/{gatewayName}` */
  p2sVpnGatewaysGet(p: P2sVpnGatewayParams): Promise<P2SVpnGateway> {
    return this.invoke("P2sVpnGateways_Get", this.options(p));
  }

  /** `PATCH .../p2svpnGateways/{gatewayName}` */
  p2sVpnGatewaysUpdateTags(p: P2sVpnGatewayParams, body: TagsObject): Promise<P2SVpnGateway> {
    return this.invoke("P2sVpnGateways_UpdateTags", { ...this.options(p), body });
  }

  /** `PUT .../p2svpnGateways/{gatewayName}` */
  p2sVpnGatewaysCreateOrUpdate(
    p: P2sVpnGatewayParams,
    body: P2SVpnGateway
  ): Promise<P2SVpnGateway> {
    return this.invoke("P2sVpnGateways_CreateOrUpdate", { ...this.options(p), body });
  }

  /** `POST .../p2svpnGateways/{gatewayName}/generatevpnprofile` */
  p2sVpnGatewaysGenerateVpnProfile(
    p: P2sVpnGatewayParams,
    body: P2SVpnProfileParameters
  ): Promise<VpnProfileResponse> {
    return this.invoke("P2sVpnGateways_GenerateVpnProfile", { ...this.options(p), body });
  }

  /** `GET .../virtualHubs` */
  virtualHubsListByResourceGroup(p: ResourceGroupParams): Promise<PagedResult<VirtualHub>> {
    return this.invoke("VirtualHubs_ListByResourceGroup", this.options(p));
  }

  /** `DELETE .../virtualHubs/{virtualHubName}` */
  virtualHubsDelete(p: VirtualHubParams): Promise<void> {
    return this.invoke("VirtualHubs_Delete", this.options(p));
  }

  /** `GET .../virtualHubs/{virtualHubName}` */
  virtualHubsGet(p: VirtualHubParams): Promise<VirtualHub> {
    return this.invoke("VirtualHubs_Get", this.options(p));
  }

  /** `PATCH .../virtualHubs/{virtualHubName}` */
  virtualHubsUpdateTags(p: VirtualHubParams, body: TagsObject): Promise<VirtualHub> {
    return this.invoke("VirtualHubs_UpdateTags", { ...this.options(p), body });
  }

  /** `PUT .../virtualHubs/{virtualHubName}` */
  virtualHubsCreateOrUpdate(p: VirtualHubParams, body: VirtualHub): Promise<VirtualHub> {
    return this.invoke("VirtualHubs_CreateOrUpdate", { ...this.options(p), body });
  }

  /** `GET .../virtualHubs/{virtualHubName}/hubVirtualNetworkConnections` */
  hubVirtualNetworkConnectionsList(
    p: VirtualHubParams
  ): Promise<PagedResult<HubVirtualNetworkConnection>> {
    return this.invoke("HubVirtualNetworkConnections_List", this.options(p));
  }

  /** `GET .../hubVirtualNetworkConnections/{connectionName}` */
  hubVirtualNetworkConnectionsGet(
    p: HubConnectionParams
  ): Promise<HubVirtualNetworkConnection> {
    return this.invoke("HubVirtualNetworkConnections_Get", this.options(p));
  }

  /** `GET .../virtualWans` */
  virtualWansListByResourceGroup(p: ResourceGroupParams): Promise<PagedResult<VirtualWAN>> {
    return this.invoke("VirtualWans_ListByResourceGroup", this.options(p));
  }

  /** `DELETE .../virtualWans/{VirtualWANName}` */
  virtualWansDelete(p: VirtualWanParams): Promise<void> {
    return this.invoke("VirtualWans_Delete", this.options(p));
  }

  /** `GET .../virtualWans/{VirtualWANName}` */
  virtualWansGet(p: VirtualWanParams): Promise<VirtualWAN> {
    return this.invoke("VirtualWans_Get", this.options(p));
  }

  /** `PATCH .../virtualWans/{VirtualWANName}` */
  virtualWansUpdateTags(p: VirtualWanParams, body: TagsObject): Promise<VirtualWAN> {
    return this.invoke("VirtualWans_UpdateTags", { ...this.options(p), body });
  }

  /** `PUT .../virtualWans/{VirtualWANName}` */
  virtualWansCreateOrUpdate(p: VirtualWanParams, body: VirtualWAN): Promise<VirtualWAN> {
    return this.invoke("VirtualWans_CreateOrUpdate", { ...this.options(p), body });
  }

  /** `GET .../virtualWans/{virtualWANName}/supportedSecurityProviders` */
  supportedSecurityProviders(p: VirtualWanParams): Promise<VirtualWanSecurityProviders> {
    return this.invoke("SupportedSecurityProviders", this.options(p));
  }

  /** `POST .../virtualWans/{virtualWANName}/vpnConfiguration` */
  vpnSitesConfigurationDownload(
    p: VirtualWanParams,
    body: GetVpnSitesConfigurationRequest
  ): Promise<void> {
    return this.invoke("VpnSitesConfiguration_Download", { ...this.options(p), body });
  }

  /** `GET .../virtualWans/{virtualWanName}/p2sVpnServerConfigurations` */
  p2sVpnServerConfigurationsListByVirtualWan(
    p: VirtualWanNamedParams
  ): Promise<PagedResult<P2SVpnServerConfiguration>> {
    return this.invoke("P2sVpnServerConfigurations_ListByVirtualWan", this.options(p));
  }

  /** `DELETE .../p2sVpnServerConfigurations/{p2SVpnServerConfigurationName}` */
  p2sVpnServerConfigurationsDelete(p: P2sVpnServerConfigurationParams): Promise<void> {
    return this.invoke("P2sVpnServerConfigurations_Delete", this.options(p));
  }

  /** `GET .../p2sVpnServerConfigurations/{p2SVpnServerConfigurationName}` */
  p2sVpnServerConfigurationsGet(
    p: P2sVpnServerConfigurationParams
  ): Promise<P2SVpnServerConfiguration> {
    return this.invoke("P2sVpnServerConfigurations_Get", this.options(p));
  }

  /** `PUT .../p2sVpnServerConfigurations/{p2SVpnServerConfigurationName}` */
  p2sVpnServerConfigurationsCreateOrUpdate(
    p: P2sVpnServerConfigurationParams,
    body: P2SVpnServerConfiguration
  ): Promise<P2SVpnServerConfiguration> {
    return this.invoke("P2sVpnServerConfigurations_CreateOrUpdate", {
      ...this.options(p),
      body,
    });
  }

  /** `GET .../vpnGateways` */
  vpnGatewaysListByResourceGroup(p: ResourceGroupParams): Promise<PagedResult<VpnGateway>> {
    return this.invoke("VpnGateways_ListByResourceGroup", this.options(p));
  }

  /** `DELETE .../vpnGateways/{gatewayName}` */
  vpnGatewaysDelete(p: VpnGatewayParams): Promise<void> {
    return this.invoke("VpnGateways_Delete", this.options(p));
  }

  /** `GET .../vpnGateways/{gatewayName}` */
  vpnGatewaysGet(p: VpnGatewayParams): Promise<VpnGateway> {
    return this.invoke("VpnGateways_Get", this.options(p));
  }

  /** `PATCH .../vpnGateways/{gatewayName}` */
  vpnGatewaysUpdateTags(p: VpnGatewayParams, body: TagsObject): Promise<VpnGateway> {
    return this.invoke("VpnGateways_UpdateTags", { ...this.options(p), body });
  }

  /** `PUT .../vpnGateways/{gatewayName}` */
  vpnGatewaysCreateOrUpdate(p: VpnGatewayParams, body: VpnGateway): Promise<VpnGateway> {
    return this.invoke("VpnGateways_CreateOrUpdate", { ...this.options(p), body });
  }

  /** `GET .../vpnGateways/{gatewayName}/vpnConnections` */
  vpnConnectionsListByVpnGateway(p: VpnGatewayParams): Promise<PagedResult<VpnConnection>> {
    return this.invoke("VpnConnections_ListByVpnGateway", this.options(p));
  }

  /** `DELETE .../vpnConnections/{connectionName}` */
  vpnConnectionsDelete(p: VpnConnectionParams): Promise<void> {
    return this.invoke("VpnConnections_Delete", this.options(p));
  }

  /** `GET .../vpnConnections/{connectionName}` */
  vpnConnectionsGet(p: VpnConnectionParams): Promise<VpnConnection> {
    return this.invoke("VpnConnections_Get", this.options(p));
  }

  /** `PUT .../vpnConnections/{connectionName}` */
  vpnConnectionsCreateOrUpdate(
    p: VpnConnectionParams,
    body: VpnConnection
  ): Promise<VpnConnection> {
    return this.invoke("VpnConnections_CreateOrUpdate", { ...this.options(p), body });
  }

  /** `GET .../vpnSites` */
  vpnSitesListByResourceGroup(p: ResourceGroupParams): Promise<PagedResult<VpnSite>> {
    return this.invoke("VpnSites_ListByResourceGroup", this.options(p));
  }

  /** `DELETE .../vpnSites/{vpnSiteName}` */
  vpnSitesDelete(p: VpnSiteParams): Promise<void> {
    return this.invoke("VpnSites_Delete", this.options(p));
  }

  /** `GET .../vpnSites/{vpnSiteName}` */
  vpnSitesGet(p: VpnSiteParams): Promise<VpnSite> {
    return this.invoke("VpnSites_Get", this.options(p));
  }

  /** `PATCH .../vpnSites/{vpnSiteName}` */
  vpnSitesUpdateTags(p: VpnSiteParams, body: TagsObject): Promise<VpnSite> {
    return this.invoke("VpnSites_UpdateTags", { ...this.options(p), body });
  }

  /** `PUT .../vpnSites/{vpnSiteName}` */
  vpnSitesCreateOrUpdate(p: VpnSiteParams, body: VpnSite): Promise<VpnSite> {
    return this.invoke("VpnSites_CreateOrUpdate", { ...this.options(p), body });
  }

  /** Translate typed parameters into {@link InvokeOptions}. */
  private options(p: SubscriptionParams): InvokeOptions {
    const extra = p as PathParams;
    const path = compact({
      subscriptionId: p.subscriptionId,
      resourceGroupName: extra.resourceGroupName,
      gatewayName: extra.gatewayName,
      virtualHubName: extra.virtualHubName,
      virtualWANName: extra.virtualWANName,
      virtualWanName: extra.virtualWanName,
      connectionName: extra.connectionName,
      p2SVpnServerConfigurationName: extra.p2SVpnServerConfigurationName,
      vpnSiteName: extra.vpnSiteName,
    });
    return { path, query: { "api-version": p.apiVersion }, signal: p.signal };
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitize(value, "header value"));
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitize(this.token, "token")}`);
        }
        headers.set("Accept", "application/json");
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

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

/** Drop undefined query values so they never override defaults. */
function compactQuery(query: Record<string, QueryValue> | undefined): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined) {
      out[key] = value;
    }
  }
  return out;
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
