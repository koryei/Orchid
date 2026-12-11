/**
 * Zero-dependency TypeScript SDK for the Azure VirtualWAN As a Service
 * management API (`apisguru-apis-azure.com-network-virtualwan-2018-04-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { buildPath } from "./path";
import { redactSecrets, sanitizeHeaderValue, sanitizeJson } from "./security";

export { buildPath };

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualHubs", operationId: "VirtualHubs_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualWans", operationId: "VirtualWANs_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/vpnGateways", operationId: "VpnGateways_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/vpnSites", operationId: "VpnSites_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs", operationId: "VirtualHubs_ListByResourceGroup" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}", operationId: "VirtualHubs_Delete" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}", operationId: "VirtualHubs_Get" },
  { method: "PATCH", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}", operationId: "VirtualHubs_UpdateTags" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}", operationId: "VirtualHubs_CreateOrUpdate" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}/hubVirtualNetworkConnections", operationId: "HubVirtualNetworkConnections_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}/hubVirtualNetworkConnections/{connectionName}", operationId: "HubVirtualNetworkConnections_Get" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans", operationId: "VirtualWANs_ListByResourceGroup" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{VirtualWANName}", operationId: "VirtualWANs_Delete" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{VirtualWANName}", operationId: "VirtualWANs_Get" },
  { method: "PATCH", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{VirtualWANName}", operationId: "VirtualWANs_UpdateTags" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{VirtualWANName}", operationId: "VirtualWANs_CreateOrUpdate" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{virtualWANName}/vpnConfiguration", operationId: "VpnSitesConfiguration_Download" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways", operationId: "VpnGateways_ListByResourceGroup" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}", operationId: "VpnGateways_Delete" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}", operationId: "VpnGateways_Get" },
  { method: "PATCH", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}", operationId: "VpnGateways_UpdateTags" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}", operationId: "VpnGateways_CreateOrUpdate" },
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

/** JSON value tree used by resource payloads. */
export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

/** Loosely typed Azure resource returned by the management API. */
export interface Resource {
  readonly [key: string]: unknown;
}

/** Page of results with an optional continuation link (`x-ms-pageable`). */
export interface PagedResult<T = Resource> {
  readonly value?: readonly T[];
  readonly nextLink?: string;
}

/** Tags object accepted by every `PATCH ...` operation. */
export interface TagsObject {
  tags?: Record<string, string>;
}

/** Reference to another subresource. */
export interface SubResource {
  id?: string;
}

/** Request body of `POST .../vpnConfiguration`. */
export interface GetVpnSitesConfigurationRequest {
  vpnSites?: SubResource[];
  outputBlobSasUrl?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Default `api-version` query parameter (default `2018-04-01`). */
  apiVersion?: string;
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
const DEFAULT_API_VERSION = "2018-04-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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
 * Requests are hardened against origin override, path traversal, prototype
 * pollution, CRLF/header injection and token leakage; bearer-token refresh is
 * single-flight so concurrent callers never race the OAuth endpoint.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const hubs = await client.virtualHubsList({ subscriptionId: "sub-1" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private accessToken: string | undefined;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private refreshHandler: (() => Promise<string>) | undefined;
  private pendingRefresh: Promise<string> | null = null;
  private refreshCount = 0;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Register the OAuth refresh callback used by {@link refreshAccessToken}. */
  setRefreshHandler(handler: (() => Promise<string>) | undefined): void {
    this.refreshHandler = handler;
  }

  /** Number of completed token refreshes (observability for race tests). */
  get refreshes(): number {
    return this.refreshCount;
  }

  /** Bearer token currently used for outgoing requests. */
  get token(): string | undefined {
    return this.accessToken;
  }

  /**
   * Refresh the bearer token at most once for concurrent callers: every caller
   * arriving while a refresh is in flight awaits the same promise, so a burst
   * of 401s cannot stampede the OAuth endpoint or interleave token writes.
   */
  refreshAccessToken(): Promise<string> {
    if (this.pendingRefresh) {
      return this.pendingRefresh;
    }
    const handler = this.refreshHandler;
    if (!handler) {
      return Promise.reject(new Error("No refresh handler configured"));
    }
    const pending = handler()
      .then((token) => {
        this.accessToken = token;
        this.refreshCount += 1;
        return token;
      })
      .finally(() => {
        this.pendingRefresh = null;
      });
    this.pendingRefresh = pending;
    return pending;
  }

  /** Scrub the bearer token from text that may reach a log or an error. */
  redact(text: string): string {
    return redactSecrets(text, [this.accessToken]);
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    if (base.username.length > 0 || base.password.length > 0) {
      throw new Error("Base URL must not contain credentials");
    }
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base.origin}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualHubs` */
  virtualHubsList(p: { subscriptionId: string; apiVersion?: string }, o: RequestOptions = {}): Promise<PagedResult> {
    return this.request("GET", buildPath(SDK_ENDPOINTS[0]!.path, p), { "api-version": p.apiVersion ?? this.apiVersion }, undefined, o);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualWans` */
  virtualWansList(p: { subscriptionId: string; apiVersion?: string }, o: RequestOptions = {}): Promise<PagedResult> {
    return this.request("GET", buildPath(SDK_ENDPOINTS[1]!.path, p), { "api-version": p.apiVersion ?? this.apiVersion }, undefined, o);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/vpnGateways` */
  vpnGatewaysList(p: { subscriptionId: string; apiVersion?: string }, o: RequestOptions = {}): Promise<PagedResult> {
    return this.request("GET", buildPath(SDK_ENDPOINTS[2]!.path, p), { "api-version": p.apiVersion ?? this.apiVersion }, undefined, o);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/vpnSites` */
  vpnSitesList(p: { subscriptionId: string; apiVersion?: string }, o: RequestOptions = {}): Promise<PagedResult> {
    return this.request("GET", buildPath(SDK_ENDPOINTS[3]!.path, p), { "api-version": p.apiVersion ?? this.apiVersion }, undefined, o);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs` */
  virtualHubsListByResourceGroup(p: { subscriptionId: string; resourceGroupName: string; apiVersion?: string }, o: RequestOptions = {}): Promise<PagedResult> {
    return this.request("GET", buildPath(SDK_ENDPOINTS[4]!.path, p), { "api-version": p.apiVersion ?? this.apiVersion }, undefined, o);
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}` */
  virtualHubsDelete(p: { subscriptionId: string; resourceGroupName: string; virtualHubName: string; apiVersion?: string }, o: RequestOptions = {}): Promise<Resource | undefined> {
    return this.request("DELETE", buildPath(SDK_ENDPOINTS[5]!.path, p), { "api-version": p.apiVersion ?? this.apiVersion }, undefined, o);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}` */
  virtualHubsGet(p: { subscriptionId: string; resourceGroupName: string; virtualHubName: string; apiVersion?: string }, o: RequestOptions = {}): Promise<Resource> {
    return this.request("GET", buildPath(SDK_ENDPOINTS[6]!.path, p), { "api-version": p.apiVersion ?? this.apiVersion }, undefined, o);
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}` */
  virtualHubsUpdateTags(p: { subscriptionId: string; resourceGroupName: string; virtualHubName: string; apiVersion?: string; body: TagsObject }, o: RequestOptions = {}): Promise<Resource> {
    return this.request("PATCH", buildPath(SDK_ENDPOINTS[7]!.path, p), { "api-version": p.apiVersion ?? this.apiVersion }, p.body, o);
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}` */
  virtualHubsCreateOrUpdate(p: { subscriptionId: string; resourceGroupName: string; virtualHubName: string; apiVersion?: string; body: Resource }, o: RequestOptions = {}): Promise<Resource> {
    return this.request("PUT", buildPath(SDK_ENDPOINTS[8]!.path, p), { "api-version": p.apiVersion ?? this.apiVersion }, p.body, o);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}/hubVirtualNetworkConnections` */
  hubVirtualNetworkConnectionsList(p: { subscriptionId: string; resourceGroupName: string; virtualHubName: string; apiVersion?: string }, o: RequestOptions = {}): Promise<PagedResult> {
    return this.request("GET", buildPath(SDK_ENDPOINTS[9]!.path, p), { "api-version": p.apiVersion ?? this.apiVersion }, undefined, o);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}/hubVirtualNetworkConnections/{connectionName}` */
  hubVirtualNetworkConnectionsGet(p: { subscriptionId: string; resourceGroupName: string; virtualHubName: string; connectionName: string; apiVersion?: string }, o: RequestOptions = {}): Promise<Resource> {
    return this.request("GET", buildPath(SDK_ENDPOINTS[10]!.path, p), { "api-version": p.apiVersion ?? this.apiVersion }, undefined, o);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans` */
  virtualWansListByResourceGroup(p: { subscriptionId: string; resourceGroupName: string; apiVersion?: string }, o: RequestOptions = {}): Promise<PagedResult> {
    return this.request("GET", buildPath(SDK_ENDPOINTS[11]!.path, p), { "api-version": p.apiVersion ?? this.apiVersion }, undefined, o);
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{VirtualWANName}` */
  virtualWansDelete(p: { subscriptionId: string; resourceGroupName: string; VirtualWANName: string; apiVersion?: string }, o: RequestOptions = {}): Promise<Resource | undefined> {
    return this.request("DELETE", buildPath(SDK_ENDPOINTS[12]!.path, p), { "api-version": p.apiVersion ?? this.apiVersion }, undefined, o);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{VirtualWANName}` */
  virtualWansGet(p: { subscriptionId: string; resourceGroupName: string; VirtualWANName: string; apiVersion?: string }, o: RequestOptions = {}): Promise<Resource> {
    return this.request("GET", buildPath(SDK_ENDPOINTS[13]!.path, p), { "api-version": p.apiVersion ?? this.apiVersion }, undefined, o);
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{VirtualWANName}` */
  virtualWansUpdateTags(p: { subscriptionId: string; resourceGroupName: string; VirtualWANName: string; apiVersion?: string; body: TagsObject }, o: RequestOptions = {}): Promise<Resource> {
    return this.request("PATCH", buildPath(SDK_ENDPOINTS[14]!.path, p), { "api-version": p.apiVersion ?? this.apiVersion }, p.body, o);
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{VirtualWANName}` */
  virtualWansCreateOrUpdate(p: { subscriptionId: string; resourceGroupName: string; VirtualWANName: string; apiVersion?: string; body: Resource }, o: RequestOptions = {}): Promise<Resource> {
    return this.request("PUT", buildPath(SDK_ENDPOINTS[15]!.path, p), { "api-version": p.apiVersion ?? this.apiVersion }, p.body, o);
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{virtualWANName}/vpnConfiguration` */
  vpnSitesConfigurationDownload(p: { subscriptionId: string; resourceGroupName: string; virtualWANName: string; apiVersion?: string; body: GetVpnSitesConfigurationRequest }, o: RequestOptions = {}): Promise<Resource | undefined> {
    return this.request("POST", buildPath(SDK_ENDPOINTS[16]!.path, p), { "api-version": p.apiVersion ?? this.apiVersion }, p.body, o);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways` */
  vpnGatewaysListByResourceGroup(p: { subscriptionId: string; resourceGroupName: string; apiVersion?: string }, o: RequestOptions = {}): Promise<PagedResult> {
    return this.request("GET", buildPath(SDK_ENDPOINTS[17]!.path, p), { "api-version": p.apiVersion ?? this.apiVersion }, undefined, o);
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}` */
  vpnGatewaysDelete(p: { subscriptionId: string; resourceGroupName: string; gatewayName: string; apiVersion?: string }, o: RequestOptions = {}): Promise<Resource | undefined> {
    return this.request("DELETE", buildPath(SDK_ENDPOINTS[18]!.path, p), { "api-version": p.apiVersion ?? this.apiVersion }, undefined, o);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}` */
  vpnGatewaysGet(p: { subscriptionId: string; resourceGroupName: string; gatewayName: string; apiVersion?: string }, o: RequestOptions = {}): Promise<Resource> {
    return this.request("GET", buildPath(SDK_ENDPOINTS[19]!.path, p), { "api-version": p.apiVersion ?? this.apiVersion }, undefined, o);
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}` */
  vpnGatewaysUpdateTags(p: { subscriptionId: string; resourceGroupName: string; gatewayName: string; apiVersion?: string; body: TagsObject }, o: RequestOptions = {}): Promise<Resource> {
    return this.request("PATCH", buildPath(SDK_ENDPOINTS[20]!.path, p), { "api-version": p.apiVersion ?? this.apiVersion }, p.body, o);
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}` */
  vpnGatewaysCreateOrUpdate(p: { subscriptionId: string; resourceGroupName: string; gatewayName: string; apiVersion?: string; body: Resource }, o: RequestOptions = {}): Promise<Resource> {
    return this.request("PUT", buildPath(SDK_ENDPOINTS[21]!.path, p), { "api-version": p.apiVersion ?? this.apiVersion }, p.body, o);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}/vpnConnections` */
  vpnConnectionsListByVpnGateway(p: { subscriptionId: string; resourceGroupName: string; gatewayName: string; apiVersion?: string }, o: RequestOptions = {}): Promise<PagedResult> {
    return this.request("GET", buildPath(SDK_ENDPOINTS[22]!.path, p), { "api-version": p.apiVersion ?? this.apiVersion }, undefined, o);
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}/vpnConnections/{connectionName}` */
  vpnConnectionsDelete(p: { subscriptionId: string; resourceGroupName: string; gatewayName: string; connectionName: string; apiVersion?: string }, o: RequestOptions = {}): Promise<Resource | undefined> {
    return this.request("DELETE", buildPath(SDK_ENDPOINTS[23]!.path, p), { "api-version": p.apiVersion ?? this.apiVersion }, undefined, o);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}/vpnConnections/{connectionName}` */
  vpnConnectionsGet(p: { subscriptionId: string; resourceGroupName: string; gatewayName: string; connectionName: string; apiVersion?: string }, o: RequestOptions = {}): Promise<Resource> {
    return this.request("GET", buildPath(SDK_ENDPOINTS[24]!.path, p), { "api-version": p.apiVersion ?? this.apiVersion }, undefined, o);
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}/vpnConnections/{connectionName}` */
  vpnConnectionsCreateOrUpdate(p: { subscriptionId: string; resourceGroupName: string; gatewayName: string; connectionName: string; apiVersion?: string; body: Resource }, o: RequestOptions = {}): Promise<Resource> {
    return this.request("PUT", buildPath(SDK_ENDPOINTS[25]!.path, p), { "api-version": p.apiVersion ?? this.apiVersion }, p.body, o);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnSites` */
  vpnSitesListByResourceGroup(p: { subscriptionId: string; resourceGroupName: string; apiVersion?: string }, o: RequestOptions = {}): Promise<PagedResult> {
    return this.request("GET", buildPath(SDK_ENDPOINTS[26]!.path, p), { "api-version": p.apiVersion ?? this.apiVersion }, undefined, o);
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnSites/{vpnSiteName}` */
  vpnSitesDelete(p: { subscriptionId: string; resourceGroupName: string; vpnSiteName: string; apiVersion?: string }, o: RequestOptions = {}): Promise<Resource | undefined> {
    return this.request("DELETE", buildPath(SDK_ENDPOINTS[27]!.path, p), { "api-version": p.apiVersion ?? this.apiVersion }, undefined, o);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnSites/{vpnSiteName}` */
  vpnSitesGet(p: { subscriptionId: string; resourceGroupName: string; vpnSiteName: string; apiVersion?: string }, o: RequestOptions = {}): Promise<Resource> {
    return this.request("GET", buildPath(SDK_ENDPOINTS[28]!.path, p), { "api-version": p.apiVersion ?? this.apiVersion }, undefined, o);
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnSites/{vpnSiteName}` */
  vpnSitesUpdateTags(p: { subscriptionId: string; resourceGroupName: string; vpnSiteName: string; apiVersion?: string; body: TagsObject }, o: RequestOptions = {}): Promise<Resource> {
    return this.request("PATCH", buildPath(SDK_ENDPOINTS[29]!.path, p), { "api-version": p.apiVersion ?? this.apiVersion }, p.body, o);
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnSites/{vpnSiteName}` */
  vpnSitesCreateOrUpdate(p: { subscriptionId: string; resourceGroupName: string; vpnSiteName: string; apiVersion?: string; body: Resource }, o: RequestOptions = {}): Promise<Resource> {
    return this.request("PUT", buildPath(SDK_ENDPOINTS[30]!.path, p), { "api-version": p.apiVersion ?? this.apiVersion }, p.body, o);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const safeBody = body === undefined ? undefined : sanitizeJson(body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderValue(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        let payload: string | undefined;
        if (safeBody !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(safeBody);
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          this.redact(`HTTP ${response.status} for ${method} ${path}`),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        if (error instanceof Error) {
          throw new Error(this.redact(error.message));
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
    throw new Error(this.redact(`Request failed: ${method} ${path}`));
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
