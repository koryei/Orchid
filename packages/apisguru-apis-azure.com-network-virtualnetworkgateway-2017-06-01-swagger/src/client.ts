/**
 * Zero-dependency TypeScript SDK for the Azure NetworkManagementClient
 * virtual network gateway API (2017-06-01).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const BASE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network";
const CONNECTIONS_PATH = `${BASE_PATH}/connections`;
const CONNECTION_PATH = `${CONNECTIONS_PATH}/{virtualNetworkGatewayConnectionName}`;
const SHARED_KEY_PATH = `${CONNECTION_PATH}/sharedkey`;
const SHARED_KEY_RESET_PATH = `${SHARED_KEY_PATH}/reset`;
const LOCAL_GATEWAYS_PATH = `${BASE_PATH}/localNetworkGateways`;
const LOCAL_GATEWAY_PATH = `${LOCAL_GATEWAYS_PATH}/{localNetworkGatewayName}`;
const GATEWAYS_PATH = `${BASE_PATH}/virtualNetworkGateways`;
const GATEWAY_PATH = `${GATEWAYS_PATH}/{virtualNetworkGatewayName}`;
const GATEWAY_CONNECTIONS_PATH = `${GATEWAY_PATH}/connections`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: CONNECTIONS_PATH, operationId: "VirtualNetworkGatewayConnections_List" },
  { method: "DELETE", path: CONNECTION_PATH, operationId: "VirtualNetworkGatewayConnections_Delete" },
  { method: "GET", path: CONNECTION_PATH, operationId: "VirtualNetworkGatewayConnections_Get" },
  { method: "PUT", path: CONNECTION_PATH, operationId: "VirtualNetworkGatewayConnections_CreateOrUpdate" },
  { method: "GET", path: SHARED_KEY_PATH, operationId: "VirtualNetworkGatewayConnections_GetSharedKey" },
  { method: "PUT", path: SHARED_KEY_PATH, operationId: "VirtualNetworkGatewayConnections_SetSharedKey" },
  { method: "POST", path: SHARED_KEY_RESET_PATH, operationId: "VirtualNetworkGatewayConnections_ResetSharedKey" },
  { method: "GET", path: LOCAL_GATEWAYS_PATH, operationId: "LocalNetworkGateways_List" },
  { method: "DELETE", path: LOCAL_GATEWAY_PATH, operationId: "LocalNetworkGateways_Delete" },
  { method: "GET", path: LOCAL_GATEWAY_PATH, operationId: "LocalNetworkGateways_Get" },
  { method: "PUT", path: LOCAL_GATEWAY_PATH, operationId: "LocalNetworkGateways_CreateOrUpdate" },
  { method: "GET", path: GATEWAYS_PATH, operationId: "VirtualNetworkGateways_List" },
  { method: "DELETE", path: GATEWAY_PATH, operationId: "VirtualNetworkGateways_Delete" },
  { method: "GET", path: GATEWAY_PATH, operationId: "VirtualNetworkGateways_Get" },
  { method: "PUT", path: GATEWAY_PATH, operationId: "VirtualNetworkGateways_CreateOrUpdate" },
  { method: "GET", path: GATEWAY_CONNECTIONS_PATH, operationId: "VirtualNetworkGateways_ListConnections" },
  {
    method: "POST",
    path: `${GATEWAY_PATH}/generatevpnclientpackage`,
    operationId: "VirtualNetworkGateways_Generatevpnclientpackage",
  },
  {
    method: "POST",
    path: `${GATEWAY_PATH}/generatevpnprofile`,
    operationId: "VirtualNetworkGateways_GenerateVpnProfile",
  },
  {
    method: "POST",
    path: `${GATEWAY_PATH}/getAdvertisedRoutes`,
    operationId: "VirtualNetworkGateways_GetAdvertisedRoutes",
  },
  {
    method: "POST",
    path: `${GATEWAY_PATH}/getBgpPeerStatus`,
    operationId: "VirtualNetworkGateways_GetBgpPeerStatus",
  },
  {
    method: "POST",
    path: `${GATEWAY_PATH}/getLearnedRoutes`,
    operationId: "VirtualNetworkGateways_GetLearnedRoutes",
  },
  { method: "POST", path: `${GATEWAY_PATH}/reset`, operationId: "VirtualNetworkGateways_Reset" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Common Azure resource envelope fields. */
export interface ResourceIdentity {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly etag?: string;
  readonly tags?: Record<string, string>;
}

/** BGP settings of a virtual or local network gateway. */
export interface BgpSettings {
  readonly asn?: number;
  readonly bgpPeeringAddress?: string;
  readonly peerWeight?: number;
}

/** Address space of a gateway. */
export interface AddressSpace {
  readonly addressPrefixes?: string[];
}

/** Properties of a local network gateway. */
export interface LocalNetworkGatewayProperties {
  readonly bgpSettings?: BgpSettings;
  readonly gatewayIpAddress?: string;
  readonly localNetworkAddressSpace?: AddressSpace;
  readonly provisioningState?: string;
  readonly resourceGuid?: string;
}

/** A local network gateway resource. */
export interface LocalNetworkGateway extends ResourceIdentity {
  readonly properties?: LocalNetworkGatewayProperties;
}

/** Paged list of local network gateways. */
export interface LocalNetworkGatewayListResult {
  readonly value?: LocalNetworkGateway[];
  readonly nextLink?: string;
}

/** SKU of a virtual network gateway. */
export interface VirtualNetworkGatewaySku {
  readonly capacity?: number;
  readonly name?: string;
  readonly tier?: string;
}

/** IP configuration of a virtual network gateway. */
export interface VirtualNetworkGatewayIPConfiguration {
  readonly id?: string;
  readonly name?: string;
  readonly etag?: string;
  readonly properties?: {
    readonly privateIPAllocationMethod?: string;
    readonly provisioningState?: string;
    readonly publicIPAddress?: { readonly id?: string };
    readonly subnet?: { readonly id?: string };
  };
}

/** VPN client configuration for point-to-site connections. */
export interface VpnClientConfiguration {
  readonly radiusServerAddress?: string;
  readonly radiusServerSecret?: string;
  readonly vpnClientAddressPool?: AddressSpace;
  readonly vpnClientProtocols?: string[];
  readonly vpnClientRevokedCertificates?: VpnClientRevokedCertificate[];
  readonly vpnClientRootCertificates?: VpnClientRootCertificate[];
}

/** Revoked VPN client certificate. */
export interface VpnClientRevokedCertificate {
  readonly id?: string;
  readonly name?: string;
  readonly etag?: string;
  readonly properties?: { readonly provisioningState?: string; readonly thumbprint?: string };
}

/** Root VPN client certificate. */
export interface VpnClientRootCertificate {
  readonly id?: string;
  readonly name?: string;
  readonly etag?: string;
  readonly properties?: { readonly provisioningState?: string; readonly publicCertData?: string };
}

/** Properties of a virtual network gateway. */
export interface VirtualNetworkGatewayProperties {
  readonly activeActive?: boolean;
  readonly bgpSettings?: BgpSettings;
  readonly enableBgp?: boolean;
  readonly gatewayDefaultSite?: { readonly id?: string };
  readonly gatewayType?: string;
  readonly ipConfigurations?: VirtualNetworkGatewayIPConfiguration[];
  readonly provisioningState?: string;
  readonly resourceGuid?: string;
  readonly sku?: VirtualNetworkGatewaySku;
  readonly vpnClientConfiguration?: VpnClientConfiguration;
  readonly vpnType?: string;
}

/** A virtual network gateway resource. */
export interface VirtualNetworkGateway extends ResourceIdentity {
  readonly properties?: VirtualNetworkGatewayProperties;
}

/** Paged list of virtual network gateways. */
export interface VirtualNetworkGatewayListResult {
  readonly value?: VirtualNetworkGateway[];
  readonly nextLink?: string;
}

/** IPSec policy of a connection. */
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

/** Health of one tunnel of a connection. */
export interface TunnelConnectionHealth {
  readonly connectionStatus?: string;
  readonly egressBytesTransferred?: number;
  readonly ingressBytesTransferred?: number;
  readonly lastConnectionEstablishedUtcTime?: string;
  readonly tunnel?: string;
}

/** Properties of a virtual network gateway connection. */
export interface VirtualNetworkGatewayConnectionProperties {
  readonly authorizationKey?: string;
  readonly connectionStatus?: string;
  readonly connectionType?: string;
  readonly egressBytesTransferred?: number;
  readonly enableBgp?: boolean;
  readonly ingressBytesTransferred?: number;
  readonly ipsecPolicies?: IpsecPolicy[];
  readonly localNetworkGateway2?: LocalNetworkGateway;
  readonly peer?: { readonly id?: string };
  readonly provisioningState?: string;
  readonly resourceGuid?: string;
  readonly routingWeight?: number;
  readonly sharedKey?: string;
  readonly tunnelConnectionStatus?: TunnelConnectionHealth[];
  readonly usePolicyBasedTrafficSelectors?: boolean;
  readonly virtualNetworkGateway1?: VirtualNetworkGateway;
  readonly virtualNetworkGateway2?: VirtualNetworkGateway;
}

/** A virtual network gateway connection resource. */
export interface VirtualNetworkGatewayConnection extends ResourceIdentity {
  readonly properties?: VirtualNetworkGatewayConnectionProperties;
}

/** Paged list of virtual network gateway connections. */
export interface VirtualNetworkGatewayConnectionListResult {
  readonly value?: VirtualNetworkGatewayConnection[];
  readonly nextLink?: string;
}

/** Connection entity returned by the gateway connections listing. */
export interface VirtualNetworkGatewayConnectionListEntity extends ResourceIdentity {
  readonly properties?: VirtualNetworkGatewayConnectionProperties;
}

/** Paged list of connections attached to one gateway. */
export interface VirtualNetworkGatewayListConnectionsResult {
  readonly value?: VirtualNetworkGatewayConnectionListEntity[];
  readonly nextLink?: string;
}

/** Shared key of a connection. */
export interface ConnectionSharedKey {
  readonly value: string;
}

/** Request payload to reset a connection shared key. */
export interface ConnectionResetSharedKey {
  readonly keyLength: number;
}

/** One route learned or advertised by a gateway. */
export interface GatewayRoute {
  readonly asPath?: string;
  readonly localAddress?: string;
  readonly network?: string;
  readonly nextHop?: string;
  readonly origin?: string;
  readonly sourcePeer?: string;
  readonly weight?: number;
}

/** List of gateway routes. */
export interface GatewayRouteListResult {
  readonly value?: GatewayRoute[];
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
  readonly state?: string;
}

/** List of BGP peer statuses. */
export interface BgpPeerStatusListResult {
  readonly value?: BgpPeerStatus[];
}

/** Parameters for VPN client package/profile generation. */
export interface VpnClientParameters {
  readonly authenticationMethod?: string;
  readonly clientRootCertificates?: string[];
  readonly processorArchitecture?: string;
  readonly radiusServerAuthCertificate?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server. */
  baseUrl?: string;
  /** Subscription id used when a call does not supply one. */
  subscriptionId?: string;
  /** `api-version` query value (default `2017-06-01`). */
  apiVersion?: string;
  /** OAuth bearer token sent as `Authorization`. */
  token?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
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

/** Resource-group scoped path parameters. */
export interface ResourceGroupScope {
  subscriptionId?: string;
  resourceGroupName: string;
}

/** Connection scoped path parameters. */
export interface ConnectionScope extends ResourceGroupScope {
  virtualNetworkGatewayConnectionName: string;
}

/** Local network gateway scoped path parameters. */
export interface LocalNetworkGatewayScope extends ResourceGroupScope {
  localNetworkGatewayName: string;
}

/** Virtual network gateway scoped path parameters. */
export interface VirtualNetworkGatewayScope extends ResourceGroupScope {
  virtualNetworkGatewayName: string;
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
const DEFAULT_API_VERSION = "2017-06-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

interface InternalRequest {
  readonly query?: Readonly<Record<string, QueryValue>>;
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

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  return template.replace(/\{([^{}]+)\}/g, (_match: string, key: string): string => {
    const value = params[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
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
 * Typed client for the Azure virtual network gateway API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, token });
 * const gateways = await client.listVirtualNetworkGateways({ resourceGroupName: "rg" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.token = options.token;
    this.headers = options.headers ?? {};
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

  /** `GET` connections in a resource group. */
  async listConnections(
    scope: ResourceGroupScope,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayConnectionListResult> {
    return this.request("GET", CONNECTIONS_PATH, { ...scope }, { signal: options.signal });
  }

  /** `DELETE` a connection. */
  async deleteConnection(scope: ConnectionScope, options: RequestOptions = {}): Promise<void> {
    return this.request("DELETE", CONNECTION_PATH, { ...scope }, { signal: options.signal });
  }

  /** `GET` a connection. */
  async getConnection(
    scope: ConnectionScope,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayConnection> {
    return this.request("GET", CONNECTION_PATH, { ...scope }, { signal: options.signal });
  }

  /** `PUT` a connection. */
  async createOrUpdateConnection(
    scope: ConnectionScope,
    body: VirtualNetworkGatewayConnection,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayConnection> {
    return this.request("PUT", CONNECTION_PATH, { ...scope }, { body, signal: options.signal });
  }

  /** `GET` the shared key of a connection. */
  async getConnectionSharedKey(scope: ConnectionScope, options: RequestOptions = {}): Promise<ConnectionSharedKey> {
    return this.request("GET", SHARED_KEY_PATH, { ...scope }, { signal: options.signal });
  }

  /** `PUT` the shared key of a connection. */
  async setConnectionSharedKey(
    scope: ConnectionScope,
    body: ConnectionSharedKey,
    options: RequestOptions = {}
  ): Promise<ConnectionSharedKey> {
    return this.request("PUT", SHARED_KEY_PATH, { ...scope }, { body, signal: options.signal });
  }

  /** `POST` to reset the shared key of a connection. */
  async resetConnectionSharedKey(
    scope: ConnectionScope,
    body: ConnectionResetSharedKey,
    options: RequestOptions = {}
  ): Promise<ConnectionResetSharedKey> {
    return this.request("POST", SHARED_KEY_RESET_PATH, { ...scope }, { body, signal: options.signal });
  }

  /** `GET` local network gateways in a resource group. */
  async listLocalNetworkGateways(
    scope: ResourceGroupScope,
    options: RequestOptions = {}
  ): Promise<LocalNetworkGatewayListResult> {
    return this.request("GET", LOCAL_GATEWAYS_PATH, { ...scope }, { signal: options.signal });
  }

  /** `DELETE` a local network gateway. */
  async deleteLocalNetworkGateway(scope: LocalNetworkGatewayScope, options: RequestOptions = {}): Promise<void> {
    return this.request("DELETE", LOCAL_GATEWAY_PATH, { ...scope }, { signal: options.signal });
  }

  /** `GET` a local network gateway. */
  async getLocalNetworkGateway(
    scope: LocalNetworkGatewayScope,
    options: RequestOptions = {}
  ): Promise<LocalNetworkGateway> {
    return this.request("GET", LOCAL_GATEWAY_PATH, { ...scope }, { signal: options.signal });
  }

  /** `PUT` a local network gateway. */
  async createOrUpdateLocalNetworkGateway(
    scope: LocalNetworkGatewayScope,
    body: LocalNetworkGateway,
    options: RequestOptions = {}
  ): Promise<LocalNetworkGateway> {
    return this.request("PUT", LOCAL_GATEWAY_PATH, { ...scope }, { body, signal: options.signal });
  }

  /** `GET` virtual network gateways in a resource group. */
  async listVirtualNetworkGateways(
    scope: ResourceGroupScope,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayListResult> {
    return this.request("GET", GATEWAYS_PATH, { ...scope }, { signal: options.signal });
  }

  /** `DELETE` a virtual network gateway. */
  async deleteVirtualNetworkGateway(scope: VirtualNetworkGatewayScope, options: RequestOptions = {}): Promise<void> {
    return this.request("DELETE", GATEWAY_PATH, { ...scope }, { signal: options.signal });
  }

  /** `GET` a virtual network gateway. */
  async getVirtualNetworkGateway(
    scope: VirtualNetworkGatewayScope,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGateway> {
    return this.request("GET", GATEWAY_PATH, { ...scope }, { signal: options.signal });
  }

  /** `PUT` a virtual network gateway. */
  async createOrUpdateVirtualNetworkGateway(
    scope: VirtualNetworkGatewayScope,
    body: VirtualNetworkGateway,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGateway> {
    return this.request("PUT", GATEWAY_PATH, { ...scope }, { body, signal: options.signal });
  }

  /** `GET` connections of a virtual network gateway. */
  async listVirtualNetworkGatewayConnections(
    scope: VirtualNetworkGatewayScope,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayListConnectionsResult> {
    return this.request("GET", GATEWAY_CONNECTIONS_PATH, { ...scope }, { signal: options.signal });
  }

  /** `POST` to generate a VPN client package. */
  async generateVpnClientPackage(
    scope: VirtualNetworkGatewayScope,
    body: VpnClientParameters,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request("POST", `${GATEWAY_PATH}/generatevpnclientpackage`, { ...scope }, { body, signal: options.signal });
  }

  /** `POST` to generate a VPN profile. */
  async generateVpnProfile(
    scope: VirtualNetworkGatewayScope,
    body: VpnClientParameters,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request("POST", `${GATEWAY_PATH}/generatevpnprofile`, { ...scope }, { body, signal: options.signal });
  }

  /** `POST` to list routes advertised to a peer. */
  async getAdvertisedRoutes(
    scope: VirtualNetworkGatewayScope,
    params: { peer: string },
    options: RequestOptions = {}
  ): Promise<GatewayRouteListResult> {
    return this.request(
      "POST",
      `${GATEWAY_PATH}/getAdvertisedRoutes`,
      { ...scope },
      { query: { peer: params.peer }, signal: options.signal }
    );
  }

  /** `POST` to list BGP peer statuses. */
  async getBgpPeerStatus(
    scope: VirtualNetworkGatewayScope,
    params: { peer?: string } = {},
    options: RequestOptions = {}
  ): Promise<BgpPeerStatusListResult> {
    return this.request(
      "POST",
      `${GATEWAY_PATH}/getBgpPeerStatus`,
      { ...scope },
      { query: { peer: params.peer }, signal: options.signal }
    );
  }

  /** `POST` to list learned routes. */
  async getLearnedRoutes(
    scope: VirtualNetworkGatewayScope,
    options: RequestOptions = {}
  ): Promise<GatewayRouteListResult> {
    return this.request("POST", `${GATEWAY_PATH}/getLearnedRoutes`, { ...scope }, { signal: options.signal });
  }

  /** `POST` to reset the primary of a virtual network gateway. */
  async resetVirtualNetworkGateway(
    scope: VirtualNetworkGatewayScope,
    params: { gatewayVip?: string } = {},
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGateway> {
    return this.request(
      "POST",
      `${GATEWAY_PATH}/reset`,
      { ...scope },
      { query: { gatewayVip: params.gatewayVip }, signal: options.signal }
    );
  }

  private async request<T>(
    method: string,
    template: string,
    params: Readonly<Record<string, string | undefined>>,
    init: InternalRequest = {}
  ): Promise<T> {
    const merged: Record<string, string | undefined> = { ...params };
    if (merged.subscriptionId === undefined) {
      merged.subscriptionId = this.subscriptionId;
    }
    const path = fillPath(template, merged);
    const query: Record<string, QueryValue> = { "api-version": this.apiVersion };
    for (const [key, value] of Object.entries(init.query ?? {})) {
      query[key] = value;
    }
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      init.signal?.addEventListener("abort", onAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        const requestInit: RequestInit = { method, headers, signal: controller.signal };
        if (init.body !== undefined) {
          headers.set("Content-Type", "application/json");
          requestInit.body = JSON.stringify(init.body);
        }

        const response = await this.fetchFn(url, requestInit);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);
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
        init.signal?.removeEventListener("abort", onAbort);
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
