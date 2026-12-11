/**
 * Zero-dependency TypeScript SDK for the Azure VirtualWAN As a Service API
 * (`apisguru-apis-azure.com-network-virtualwan-2018-06-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every path parameter, query key, header and JSON body passes through the
 * guards in `./guard` before a request is issued.
 *
 * Every OpenAPI operation is one row of `ROWS`; the typed methods, the
 * `SDK_ENDPOINTS` manifest and the MCP catalogue all derive from that table.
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

const SUB = "/subscriptions/{subscriptionId}/providers/Microsoft.Network";
const RG = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network";
const HUB = `${RG}/virtualHubs/{virtualHubName}`;
const GATEWAY = `${RG}/vpnGateways/{gatewayName}`;
const CONNECTION = `${GATEWAY}/vpnConnections/{connectionName}`;
const SITE = `${RG}/vpnSites/{vpnSiteName}`;
const WAN = `${RG}/virtualWans/{VirtualWANName}`;
const CONFIGURATION = `${RG}/virtualWans/{virtualWANName}/vpnConfiguration`;

/** One OpenAPI operation: method, path template, operationId. */
type Row = readonly [method: string, path: string, operationId: string];

/** Every operation of the OpenAPI document, one compact row each. */
const ROWS: readonly Row[] = [
  ["GET", `${SUB}/virtualHubs`, "VirtualHubs_List"],
  ["GET", `${SUB}/virtualWans`, "VirtualWANs_List"],
  ["GET", `${SUB}/vpnGateways`, "VpnGateways_List"],
  ["GET", `${SUB}/vpnSites`, "VpnSites_List"],
  ["GET", `${RG}/virtualHubs`, "VirtualHubs_ListByResourceGroup"],
  ["DELETE", HUB, "VirtualHubs_Delete"],
  ["GET", HUB, "VirtualHubs_Get"],
  ["PATCH", HUB, "VirtualHubs_UpdateTags"],
  ["PUT", HUB, "VirtualHubs_CreateOrUpdate"],
  ["GET", `${HUB}/hubVirtualNetworkConnections`, "HubVirtualNetworkConnections_List"],
  ["GET", `${HUB}/hubVirtualNetworkConnections/{connectionName}`, "HubVirtualNetworkConnections_Get"],
  ["GET", `${RG}/virtualWans`, "VirtualWANs_ListByResourceGroup"],
  ["DELETE", WAN, "VirtualWANs_Delete"],
  ["GET", WAN, "VirtualWANs_Get"],
  ["PATCH", WAN, "VirtualWANs_UpdateTags"],
  ["PUT", WAN, "VirtualWANs_CreateOrUpdate"],
  ["POST", CONFIGURATION, "VpnSitesConfiguration_Download"],
  ["GET", `${RG}/vpnGateways`, "VpnGateways_ListByResourceGroup"],
  ["DELETE", GATEWAY, "VpnGateways_Delete"],
  ["GET", GATEWAY, "VpnGateways_Get"],
  ["PATCH", GATEWAY, "VpnGateways_UpdateTags"],
  ["PUT", GATEWAY, "VpnGateways_CreateOrUpdate"],
  ["GET", `${GATEWAY}/vpnConnections`, "VpnConnections_ListByVpnGateway"],
  ["DELETE", CONNECTION, "VpnConnections_Delete"],
  ["GET", CONNECTION, "VpnConnections_Get"],
  ["PUT", CONNECTION, "VpnConnections_CreateOrUpdate"],
  ["GET", `${RG}/vpnSites`, "VpnSites_ListByResourceGroup"],
  ["DELETE", SITE, "VpnSites_Delete"],
  ["GET", SITE, "VpnSites_Get"],
  ["PATCH", SITE, "VpnSites_UpdateTags"],
  ["PUT", SITE, "VpnSites_CreateOrUpdate"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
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
    const entries = Object.entries(pathParams);
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      let value = pathParams[key];
      if (value === undefined) {
        const lowered = key.toLowerCase();
        value = entries.find(([name]) => name.toLowerCase() === lowered)?.[1];
      }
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

  private call<T>(operationId: string, params: object, options: RequestOptions, body?: unknown): Promise<T> {
    const row = ROWS.find((entry) => entry[2] === operationId);
    if (!row) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return this.dispatch<T>(row[1], row[0], { ...params } as Record<string, PathValue>, options, body);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualHubs` — list all VirtualHubs. */
  virtualHubsList(params: SubscriptionParams, options: RequestOptions = {}): Promise<ListVirtualHubsResult> {
    return this.call("VirtualHubs_List", params, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualWans` — list all VirtualWANs. */
  virtualWansList(params: SubscriptionParams, options: RequestOptions = {}): Promise<ListVirtualWANsResult> {
    return this.call("VirtualWANs_List", params, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/vpnGateways` — list all VpnGateways. */
  vpnGatewaysList(params: SubscriptionParams, options: RequestOptions = {}): Promise<ListVpnGatewaysResult> {
    return this.call("VpnGateways_List", params, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/vpnSites` — list all VpnSites. */
  vpnSitesList(params: SubscriptionParams, options: RequestOptions = {}): Promise<ListVpnSitesResult> {
    return this.call("VpnSites_List", params, options);
  }

  /** Lists all the VirtualHubs in a resource group. */
  virtualHubsListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ListVirtualHubsResult> {
    return this.call("VirtualHubs_ListByResourceGroup", params, options);
  }

  /** Deletes a VirtualHub. */
  virtualHubsDelete(params: VirtualHubParams, options: RequestOptions = {}): Promise<void> {
    return this.call("VirtualHubs_Delete", params, options);
  }

  /** Retrieves the details of a VirtualHub. */
  virtualHubsGet(params: VirtualHubParams, options: RequestOptions = {}): Promise<VirtualHub> {
    return this.call("VirtualHubs_Get", params, options);
  }

  /** Updates VirtualHub tags. */
  virtualHubsUpdateTags(params: VirtualHubParams, body: TagsObject, options: RequestOptions = {}): Promise<VirtualHub> {
    return this.call("VirtualHubs_UpdateTags", params, options, body);
  }

  /** Creates or updates a VirtualHub. */
  virtualHubsCreateOrUpdate(
    params: VirtualHubParams,
    body: VirtualHub,
    options: RequestOptions = {}
  ): Promise<VirtualHub> {
    return this.call("VirtualHubs_CreateOrUpdate", params, options, body);
  }

  /** Retrieves all HubVirtualNetworkConnections of a VirtualHub. */
  hubVirtualNetworkConnectionsList(
    params: VirtualHubParams,
    options: RequestOptions = {}
  ): Promise<ListHubVirtualNetworkConnectionsResult> {
    return this.call("HubVirtualNetworkConnections_List", params, options);
  }

  /** Retrieves one HubVirtualNetworkConnection. */
  hubVirtualNetworkConnectionsGet(
    params: HubConnectionParams,
    options: RequestOptions = {}
  ): Promise<HubVirtualNetworkConnection> {
    return this.call("HubVirtualNetworkConnections_Get", params, options);
  }

  /** Lists all the VirtualWANs in a resource group. */
  virtualWansListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ListVirtualWANsResult> {
    return this.call("VirtualWANs_ListByResourceGroup", params, options);
  }

  /** Deletes a VirtualWAN. */
  virtualWansDelete(params: VirtualWanParams, options: RequestOptions = {}): Promise<void> {
    return this.call("VirtualWANs_Delete", params, options);
  }

  /** Retrieves the details of a VirtualWAN. */
  virtualWansGet(params: VirtualWanParams, options: RequestOptions = {}): Promise<VirtualWAN> {
    return this.call("VirtualWANs_Get", params, options);
  }

  /** Updates VirtualWAN tags. */
  virtualWansUpdateTags(params: VirtualWanParams, body: TagsObject, options: RequestOptions = {}): Promise<VirtualWAN> {
    return this.call("VirtualWANs_UpdateTags", params, options, body);
  }

  /** Creates or updates a VirtualWAN. */
  virtualWansCreateOrUpdate(
    params: VirtualWanParams,
    body: VirtualWAN,
    options: RequestOptions = {}
  ): Promise<VirtualWAN> {
    return this.call("VirtualWANs_CreateOrUpdate", params, options, body);
  }

  /** Gives the sas-url to download the configurations for vpn-sites in a resource group. */
  vpnSitesConfigurationDownload(
    params: VirtualWanParams,
    body: { outputBlobSasUrl?: string; vpnSites?: readonly { id?: string }[] },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call("VpnSitesConfiguration_Download", params, options, body);
  }

  /** Lists all the VpnGateways in a resource group. */
  vpnGatewaysListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ListVpnGatewaysResult> {
    return this.call("VpnGateways_ListByResourceGroup", params, options);
  }

  /** Deletes a virtual wan vpn gateway. */
  vpnGatewaysDelete(params: VpnGatewayParams, options: RequestOptions = {}): Promise<void> {
    return this.call("VpnGateways_Delete", params, options);
  }

  /** Retrieves the details of a virtual wan vpn gateway. */
  vpnGatewaysGet(params: VpnGatewayParams, options: RequestOptions = {}): Promise<VpnGateway> {
    return this.call("VpnGateways_Get", params, options);
  }

  /** Updates virtual wan vpn gateway tags. */
  vpnGatewaysUpdateTags(
    params: VpnGatewayParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<VpnGateway> {
    return this.call("VpnGateways_UpdateTags", params, options, body);
  }

  /** Creates a virtual wan vpn gateway if it does not exist, else updates it. */
  vpnGatewaysCreateOrUpdate(
    params: VpnGatewayParams,
    body: VpnGateway,
    options: RequestOptions = {}
  ): Promise<VpnGateway> {
    return this.call("VpnGateways_CreateOrUpdate", params, options, body);
  }

  /** Retrieves all vpn connections for a particular virtual wan vpn gateway. */
  vpnConnectionsListByVpnGateway(
    params: VpnGatewayParams,
    options: RequestOptions = {}
  ): Promise<ListVpnConnectionsResult> {
    return this.call("VpnConnections_ListByVpnGateway", params, options);
  }

  /** Deletes a vpn connection. */
  vpnConnectionsDelete(params: VpnConnectionParams, options: RequestOptions = {}): Promise<void> {
    return this.call("VpnConnections_Delete", params, options);
  }

  /** Retrieves the details of a vpn connection. */
  vpnConnectionsGet(params: VpnConnectionParams, options: RequestOptions = {}): Promise<VpnConnection> {
    return this.call("VpnConnections_Get", params, options);
  }

  /** Creates a vpn connection if it does not exist, else updates it. */
  vpnConnectionsCreateOrUpdate(
    params: VpnConnectionParams,
    body: VpnConnection,
    options: RequestOptions = {}
  ): Promise<VpnConnection> {
    return this.call("VpnConnections_CreateOrUpdate", params, options, body);
  }

  /** Lists all the vpnSites in a resource group. */
  vpnSitesListByResourceGroup(params: ResourceGroupParams, options: RequestOptions = {}): Promise<ListVpnSitesResult> {
    return this.call("VpnSites_ListByResourceGroup", params, options);
  }

  /** Deletes a VpnSite. */
  vpnSitesDelete(params: VpnSiteParams, options: RequestOptions = {}): Promise<void> {
    return this.call("VpnSites_Delete", params, options);
  }

  /** Retrieves the details of a VPN site. */
  vpnSitesGet(params: VpnSiteParams, options: RequestOptions = {}): Promise<VpnSite> {
    return this.call("VpnSites_Get", params, options);
  }

  /** Updates VpnSite tags. */
  vpnSitesUpdateTags(params: VpnSiteParams, body: TagsObject, options: RequestOptions = {}): Promise<VpnSite> {
    return this.call("VpnSites_UpdateTags", params, options, body);
  }

  /** Creates a VpnSite if it does not exist, else updates it. */
  vpnSitesCreateOrUpdate(params: VpnSiteParams, body: VpnSite, options: RequestOptions = {}): Promise<VpnSite> {
    return this.call("VpnSites_CreateOrUpdate", params, options, body);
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
    const payload = body === undefined ? undefined : JSON.stringify(assertPayloadSize(sanitizeJsonValue(body)));
    const extra = Object.entries(this.headers).map(
      ([key, value]) => [sanitizeHeaderName(key), sanitizeHeaderValue(value)] as const
    );

    for (let attempt = 0; ; attempt += 1) {
      if (options.signal?.aborted) {
        throw new Error("Request aborted");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      options.signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of extra) {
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
        const parsed = parseBody(await response.text(), response.ok, response.status);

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
        options.signal?.removeEventListener("abort", forward);
      }
    }
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
