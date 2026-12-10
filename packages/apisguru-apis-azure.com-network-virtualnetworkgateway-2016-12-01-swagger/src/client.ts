/**
 * Zero-dependency TypeScript SDK for the Azure Network Virtual Network Gateway API
 * (`apisguru-apis-azure.com-network-virtualnetworkgateway-2016-12-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const CONNECTIONS = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections";
const CONNECTION = `${CONNECTIONS}/{virtualNetworkGatewayConnectionName}`;
const LOCAL_GATEWAYS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways";
const LOCAL_GATEWAY = `${LOCAL_GATEWAYS}/{localNetworkGatewayName}`;
const GATEWAYS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways";
const GATEWAY = `${GATEWAYS}/{virtualNetworkGatewayName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: CONNECTIONS, operationId: "VirtualNetworkGatewayConnections_List" },
  { method: "DELETE", path: CONNECTION, operationId: "VirtualNetworkGatewayConnections_Delete" },
  { method: "GET", path: CONNECTION, operationId: "VirtualNetworkGatewayConnections_Get" },
  { method: "PUT", path: CONNECTION, operationId: "VirtualNetworkGatewayConnections_CreateOrUpdate" },
  { method: "GET", path: `${CONNECTION}/sharedkey`, operationId: "VirtualNetworkGatewayConnections_GetSharedKey" },
  { method: "PUT", path: `${CONNECTION}/sharedkey`, operationId: "VirtualNetworkGatewayConnections_SetSharedKey" },
  {
    method: "POST",
    path: `${CONNECTION}/sharedkey/reset`,
    operationId: "VirtualNetworkGatewayConnections_ResetSharedKey",
  },
  { method: "GET", path: LOCAL_GATEWAYS, operationId: "LocalNetworkGateways_List" },
  { method: "DELETE", path: LOCAL_GATEWAY, operationId: "LocalNetworkGateways_Delete" },
  { method: "GET", path: LOCAL_GATEWAY, operationId: "LocalNetworkGateways_Get" },
  { method: "PUT", path: LOCAL_GATEWAY, operationId: "LocalNetworkGateways_CreateOrUpdate" },
  { method: "GET", path: GATEWAYS, operationId: "VirtualNetworkGateways_List" },
  { method: "DELETE", path: GATEWAY, operationId: "VirtualNetworkGateways_Delete" },
  { method: "GET", path: GATEWAY, operationId: "VirtualNetworkGateways_Get" },
  { method: "PUT", path: GATEWAY, operationId: "VirtualNetworkGateways_CreateOrUpdate" },
  {
    method: "POST",
    path: `${GATEWAY}/generatevpnclientpackage`,
    operationId: "VirtualNetworkGateways_Generatevpnclientpackage",
  },
  { method: "POST", path: `${GATEWAY}/getAdvertisedRoutes`, operationId: "VirtualNetworkGateways_GetAdvertisedRoutes" },
  { method: "POST", path: `${GATEWAY}/getBgpPeerStatus`, operationId: "VirtualNetworkGateways_GetBgpPeerStatus" },
  { method: "POST", path: `${GATEWAY}/getLearnedRoutes`, operationId: "VirtualNetworkGateways_GetLearnedRoutes" },
  { method: "POST", path: `${GATEWAY}/reset`, operationId: "VirtualNetworkGateways_Reset" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Base resource shape shared by every Azure Resource Manager resource. */
export interface SubResource {
  readonly id?: string;
}

/** Common ARM resource metadata. */
export interface Resource extends SubResource {
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Address space of a virtual network. */
export interface AddressSpace {
  readonly addressPrefixes?: readonly string[];
}

/** BGP settings of a virtual network gateway. */
export interface BgpSettings {
  readonly asn?: number;
  readonly bgpPeeringAddress?: string;
  readonly peerWeight?: number;
}

/** Status of one BGP peer. */
export interface BgpPeerStatus {
  readonly asn?: number;
  readonly connectedDuration?: string;
  readonly localAddress?: string;
  readonly messagesReceived?: number;
  readonly messagesSent?: number;
  readonly neighbor?: string;
  readonly routesReceived?: number;
  readonly state?: "Unknown" | "Stopped" | "Idle" | "Connecting" | "Connected";
}

/** Response for list BGP peer status API service call. */
export interface BgpPeerStatusListResult {
  readonly value?: readonly BgpPeerStatus[];
}

/** One route advertised or learned by a gateway. */
export interface GatewayRoute {
  readonly asPath?: string;
  readonly localAddress?: string;
  readonly network?: string;
  readonly nextHop?: string;
  readonly origin?: string;
  readonly sourcePeer?: string;
  readonly weight?: number;
}

/** List of virtual network gateway routes. */
export interface GatewayRouteListResult {
  readonly value?: readonly GatewayRoute[];
}

/** Shared key of a virtual network gateway connection. */
export interface ConnectionSharedKey extends SubResource {
  readonly value: string;
}

/** Reset shared key request payload. */
export interface ConnectionResetSharedKey {
  readonly keyLength: number;
}

/** Properties of a local network gateway. */
export interface LocalNetworkGatewayPropertiesFormat {
  readonly bgpSettings?: BgpSettings;
  readonly gatewayIpAddress?: string;
  readonly localNetworkAddressSpace?: AddressSpace;
  readonly provisioningState?: string;
  readonly resourceGuid?: string;
}

/** A common class for general resource information. */
export interface LocalNetworkGateway extends Resource {
  readonly etag?: string;
  readonly properties: LocalNetworkGatewayPropertiesFormat;
}

/** Response for ListLocalNetworkGateways API service call. */
export interface LocalNetworkGatewayListResult {
  readonly nextLink?: string;
  readonly value?: readonly LocalNetworkGateway[];
}

/** Health of one tunnel of a connection. */
export interface TunnelConnectionHealth {
  readonly connectionStatus?: "Unknown" | "Connecting" | "Connected" | "NotConnected";
  readonly egressBytesTransferred?: number;
  readonly ingressBytesTransferred?: number;
  readonly lastConnectionEstablishedUtcTime?: string;
  readonly tunnel?: string;
}

/** IP configuration of a virtual network gateway. */
export interface VirtualNetworkGatewayIPConfigurationPropertiesFormat {
  readonly privateIPAllocationMethod?: "Static" | "Dynamic";
  readonly provisioningState?: string;
  readonly publicIPAddress?: SubResource;
  readonly subnet?: SubResource;
}

/** IP configuration for a virtual network gateway. */
export interface VirtualNetworkGatewayIPConfiguration extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: VirtualNetworkGatewayIPConfigurationPropertiesFormat;
}

/** SKU details of a virtual network gateway. */
export interface VirtualNetworkGatewaySku {
  readonly capacity?: number;
  readonly name?: "Basic" | "HighPerformance" | "Standard" | "UltraPerformance";
  readonly tier?: "Basic" | "HighPerformance" | "Standard" | "UltraPerformance";
}

/** Revoked VPN client certificate properties. */
export interface VpnClientRevokedCertificatePropertiesFormat {
  readonly provisioningState?: string;
  readonly thumbprint?: string;
}

/** VPN client revoked certificate of a virtual network gateway. */
export interface VpnClientRevokedCertificate extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: VpnClientRevokedCertificatePropertiesFormat;
}

/** Properties of a VPN client root certificate. */
export interface VpnClientRootCertificatePropertiesFormat {
  readonly provisioningState?: string;
  readonly publicCertData: string;
}

/** VPN client root certificate of a virtual network gateway. */
export interface VpnClientRootCertificate extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties: VpnClientRootCertificatePropertiesFormat;
}

/** VPN client configuration for a P2S client. */
export interface VpnClientConfiguration {
  readonly vpnClientAddressPool?: AddressSpace;
  readonly vpnClientRevokedCertificates?: readonly VpnClientRevokedCertificate[];
  readonly vpnClientRootCertificates?: readonly VpnClientRootCertificate[];
}

/** VPN client parameters for package generation. */
export interface VpnClientParameters {
  readonly ProcessorArchitecture: "Amd64" | "X86";
}

/** Properties of a virtual network gateway. */
export interface VirtualNetworkGatewayPropertiesFormat {
  readonly activeActive?: boolean;
  readonly bgpSettings?: BgpSettings;
  readonly enableBgp?: boolean;
  readonly gatewayDefaultSite?: SubResource;
  readonly gatewayType?: "Vpn" | "ExpressRoute";
  readonly ipConfigurations?: readonly VirtualNetworkGatewayIPConfiguration[];
  readonly provisioningState?: string;
  readonly resourceGuid?: string;
  readonly sku?: VirtualNetworkGatewaySku;
  readonly vpnClientConfiguration?: VpnClientConfiguration;
  readonly vpnType?: "PolicyBased" | "RouteBased";
}

/** A common class for general resource information. */
export interface VirtualNetworkGateway extends Resource {
  readonly etag?: string;
  readonly properties: VirtualNetworkGatewayPropertiesFormat;
}

/** Response for the ListVirtualNetworkGateways API service call. */
export interface VirtualNetworkGatewayListResult {
  readonly nextLink?: string;
  readonly value?: readonly VirtualNetworkGateway[];
}

/** Properties of a virtual network gateway connection. */
export interface VirtualNetworkGatewayConnectionPropertiesFormat {
  readonly authorizationKey?: string;
  readonly connectionStatus?: "Unknown" | "Connecting" | "Connected" | "NotConnected";
  readonly connectionType: "IPsec" | "Vnet2Vnet" | "ExpressRoute" | "VPNClient";
  readonly egressBytesTransferred?: number;
  readonly enableBgp?: boolean;
  readonly ingressBytesTransferred?: number;
  readonly localNetworkGateway2?: LocalNetworkGateway;
  readonly peer?: SubResource;
  readonly provisioningState?: string;
  readonly resourceGuid?: string;
  readonly routingWeight?: number;
  readonly sharedKey?: string;
  readonly tunnelConnectionStatus?: readonly TunnelConnectionHealth[];
  readonly virtualNetworkGateway1: VirtualNetworkGateway;
  readonly virtualNetworkGateway2?: VirtualNetworkGateway;
}

/** A common class for general resource information. */
export interface VirtualNetworkGatewayConnection extends Resource {
  readonly etag?: string;
  readonly properties: VirtualNetworkGatewayConnectionPropertiesFormat;
}

/** Response for the ListVirtualNetworkGatewayConnections API service call. */
export interface VirtualNetworkGatewayConnectionListResult {
  readonly nextLink?: string;
  readonly value?: readonly VirtualNetworkGatewayConnection[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Subscription id used when a call does not supply one. */
  subscriptionId?: string;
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

/** Parameters identifying one virtual network gateway connection. */
export interface ConnectionParams {
  readonly resourceGroupName: string;
  readonly virtualNetworkGatewayConnectionName: string;
}

/** Parameters identifying one local network gateway. */
export interface LocalGatewayParams {
  readonly resourceGroupName: string;
  readonly localNetworkGatewayName: string;
}

/** Parameters identifying one virtual network gateway. */
export interface GatewayParams {
  readonly resourceGroupName: string;
  readonly virtualNetworkGatewayName: string;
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
const DEFAULT_API_VERSION = "2016-12-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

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

/**
 * Typed client for the Azure Network Virtual Network Gateway API.
 *
 * @example
 * const client = new OrchidClient({ accessToken, subscriptionId });
 * const gateways = await client.listVirtualNetworkGateways("my-rg");
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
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
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
      const value = key === "subscriptionId" && pathParams[key] === undefined ? this.subscriptionId : pathParams[key];
      if (value === undefined || value === "") {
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

  /** `GET .../connections` — all virtual network gateway connections in a resource group. */
  async listConnections(
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayConnectionListResult> {
    return this.request<VirtualNetworkGatewayConnectionListResult>(
      "GET",
      CONNECTIONS,
      { resourceGroupName },
      undefined,
      options
    );
  }

  /** `GET .../connections/{name}` — one connection. */
  async getConnection(
    params: ConnectionParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayConnection> {
    return this.request<VirtualNetworkGatewayConnection>("GET", CONNECTION, { ...params }, undefined, options);
  }

  /** `PUT .../connections/{name}` — create or update a connection (long running). */
  async createOrUpdateConnection(
    params: ConnectionParams,
    body: VirtualNetworkGatewayConnection,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayConnection> {
    return this.request<VirtualNetworkGatewayConnection>("PUT", CONNECTION, { ...params }, body, options);
  }

  /** `DELETE .../connections/{name}` — delete a connection (long running). */
  async deleteConnection(params: ConnectionParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", CONNECTION, { ...params }, undefined, options);
  }

  /** `GET .../connections/{name}/sharedkey` — read the connection shared key. */
  async getSharedKey(params: ConnectionParams, options: RequestOptions = {}): Promise<ConnectionSharedKey> {
    return this.request<ConnectionSharedKey>("GET", `${CONNECTION}/sharedkey`, { ...params }, undefined, options);
  }

  /** `PUT .../connections/{name}/sharedkey` — set the connection shared key (long running). */
  async setSharedKey(
    params: ConnectionParams,
    body: ConnectionSharedKey,
    options: RequestOptions = {}
  ): Promise<ConnectionSharedKey> {
    return this.request<ConnectionSharedKey>("PUT", `${CONNECTION}/sharedkey`, { ...params }, body, options);
  }

  /** `POST .../connections/{name}/sharedkey/reset` — reset the shared key (long running). */
  async resetSharedKey(
    params: ConnectionParams,
    body: ConnectionResetSharedKey,
    options: RequestOptions = {}
  ): Promise<ConnectionResetSharedKey> {
    return this.request<ConnectionResetSharedKey>(
      "POST",
      `${CONNECTION}/sharedkey/reset`,
      { ...params },
      body,
      options
    );
  }

  /** `GET .../localNetworkGateways` — all local network gateways in a resource group. */
  async listLocalNetworkGateways(
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<LocalNetworkGatewayListResult> {
    return this.request<LocalNetworkGatewayListResult>(
      "GET",
      LOCAL_GATEWAYS,
      { resourceGroupName },
      undefined,
      options
    );
  }

  /** `GET .../localNetworkGateways/{name}` — one local network gateway. */
  async getLocalNetworkGateway(
    params: LocalGatewayParams,
    options: RequestOptions = {}
  ): Promise<LocalNetworkGateway> {
    return this.request<LocalNetworkGateway>("GET", LOCAL_GATEWAY, { ...params }, undefined, options);
  }

  /** `PUT .../localNetworkGateways/{name}` — create or update (long running). */
  async createOrUpdateLocalNetworkGateway(
    params: LocalGatewayParams,
    body: LocalNetworkGateway,
    options: RequestOptions = {}
  ): Promise<LocalNetworkGateway> {
    return this.request<LocalNetworkGateway>("PUT", LOCAL_GATEWAY, { ...params }, body, options);
  }

  /** `DELETE .../localNetworkGateways/{name}` — delete (long running). */
  async deleteLocalNetworkGateway(params: LocalGatewayParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", LOCAL_GATEWAY, { ...params }, undefined, options);
  }

  /** `GET .../virtualNetworkGateways` — all virtual network gateways in a resource group. */
  async listVirtualNetworkGateways(
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayListResult> {
    return this.request<VirtualNetworkGatewayListResult>("GET", GATEWAYS, { resourceGroupName }, undefined, options);
  }

  /** `GET .../virtualNetworkGateways/{name}` — one virtual network gateway. */
  async getVirtualNetworkGateway(params: GatewayParams, options: RequestOptions = {}): Promise<VirtualNetworkGateway> {
    return this.request<VirtualNetworkGateway>("GET", GATEWAY, { ...params }, undefined, options);
  }

  /** `PUT .../virtualNetworkGateways/{name}` — create or update (long running). */
  async createOrUpdateVirtualNetworkGateway(
    params: GatewayParams,
    body: VirtualNetworkGateway,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGateway> {
    return this.request<VirtualNetworkGateway>("PUT", GATEWAY, { ...params }, body, options);
  }

  /** `DELETE .../virtualNetworkGateways/{name}` — delete (long running). */
  async deleteVirtualNetworkGateway(params: GatewayParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", GATEWAY, { ...params }, undefined, options);
  }

  /** `POST .../virtualNetworkGateways/{name}/generatevpnclientpackage` — generate a VPN client package (long running). */
  async generateVpnClientPackage(
    params: GatewayParams,
    body: VpnClientParameters,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request<string>("POST", `${GATEWAY}/generatevpnclientpackage`, { ...params }, body, options);
  }

  /** `POST .../virtualNetworkGateways/{name}/getAdvertisedRoutes` — routes advertised to a peer (long running). */
  async getAdvertisedRoutes(
    params: GatewayParams,
    peer: string,
    options: RequestOptions = {}
  ): Promise<GatewayRouteListResult> {
    return this.request<GatewayRouteListResult>(
      "POST",
      `${GATEWAY}/getAdvertisedRoutes`,
      { ...params },
      undefined,
      options,
      { peer }
    );
  }

  /** `POST .../virtualNetworkGateways/{name}/getBgpPeerStatus` — status of all BGP peers (long running). */
  async getBgpPeerStatus(
    params: GatewayParams,
    peer?: string,
    options: RequestOptions = {}
  ): Promise<BgpPeerStatusListResult> {
    return this.request<BgpPeerStatusListResult>(
      "POST",
      `${GATEWAY}/getBgpPeerStatus`,
      { ...params },
      undefined,
      options,
      { peer }
    );
  }

  /** `POST .../virtualNetworkGateways/{name}/getLearnedRoutes` — routes learned by the gateway (long running). */
  async getLearnedRoutes(params: GatewayParams, options: RequestOptions = {}): Promise<GatewayRouteListResult> {
    return this.request<GatewayRouteListResult>(
      "POST",
      `${GATEWAY}/getLearnedRoutes`,
      { ...params },
      undefined,
      options
    );
  }

  /** `POST .../virtualNetworkGateways/{name}/reset` — reset the primary gateway instance (long running). */
  async resetVirtualNetworkGateway(
    params: GatewayParams,
    gatewayVip?: string,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGateway> {
    return this.request<VirtualNetworkGateway>(
      "POST",
      `${GATEWAY}/reset`,
      { ...params },
      undefined,
      options,
      { gatewayVip }
    );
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
    body: unknown,
    options: RequestOptions,
    extraQuery: Record<string, QueryValue> = {}
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      ...extraQuery,
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    const payload = body === undefined ? undefined : JSON.stringify(body);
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
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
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
