/**
 * Zero-dependency TypeScript SDK for the Azure Network Management API
 * (`apisguru-apis-azure.com-network-virtualnetworkgateway-2018-01-01-swagger`).
 *
 * Only Web Standards are used at runtime: `fetch`, `URL`, `Headers` and
 * `AbortController`. No npm package is imported by this module.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Value accepted as a path or query parameter. */
export type ParamValue = string | number | boolean | undefined;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** A reference to another sub-resource. */
export interface SubResource {
  readonly id?: string;
}

/** Common Azure resource envelope. */
export interface Resource extends SubResource {
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly etag?: string;
  readonly tags?: Record<string, string>;
}

/** Tags payload accepted by the PATCH tag-update operations. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** BGP settings of a gateway. */
export interface BgpSettings {
  readonly asn?: number;
  readonly bgpPeeringAddress?: string;
  readonly peerWeight?: number;
}

/** One IPSec policy of a connection. */
export interface IpsecPolicy {
  readonly saLifeTimeSeconds: number;
  readonly saDataSizeKilobytes: number;
  readonly ipsecEncryption: string;
  readonly ipsecIntegrity: string;
  readonly ikeEncryption: string;
  readonly ikeIntegrity: string;
  readonly dhGroup: string;
  readonly pfsGroup: string;
}

/** Tunnel health of a connection. */
export interface TunnelConnectionHealth {
  readonly tunnel?: string;
  readonly connectionStatus?: string;
  readonly ingressBytesTransferred?: number;
  readonly egressBytesTransferred?: number;
  readonly lastConnectionEstablishedUtcTime?: string;
}

/** SKU of a virtual network gateway. */
export interface VirtualNetworkGatewaySku {
  readonly name?: string;
  readonly tier?: string;
  readonly capacity?: number;
}

/** IP configuration of a virtual network gateway. */
export interface VirtualNetworkGatewayIpConfiguration extends SubResource {
  readonly name?: string;
  readonly etag?: string;
  readonly properties?: {
    readonly privateIPAllocationMethod?: string;
    readonly provisioningState?: string;
    readonly publicIPAddress?: SubResource;
    readonly subnet?: SubResource;
  };
}

/** VPN client configuration of a gateway. */
export interface VpnClientConfiguration {
  readonly radiusServerAddress?: string;
  readonly radiusServerSecret?: string;
  readonly vpnClientAddressPool?: { readonly addressPrefixes?: readonly string[] };
  readonly vpnClientProtocols?: readonly string[];
  readonly vpnClientRevokedCertificates?: readonly SubResource[];
  readonly vpnClientRootCertificates?: readonly SubResource[];
}

/** Properties of a virtual network gateway. */
export interface VirtualNetworkGatewayPropertiesFormat {
  readonly ipConfigurations?: readonly VirtualNetworkGatewayIpConfiguration[];
  readonly gatewayType?: string;
  readonly vpnType?: string;
  readonly enableBgp?: boolean;
  readonly activeActive?: boolean;
  readonly gatewayDefaultSite?: SubResource;
  readonly sku?: VirtualNetworkGatewaySku;
  readonly vpnClientConfiguration?: VpnClientConfiguration;
  readonly bgpSettings?: BgpSettings;
  readonly resourceGuid?: string;
  readonly provisioningState?: string;
}

/** A virtual network gateway resource. */
export interface VirtualNetworkGateway extends Resource {
  readonly properties: VirtualNetworkGatewayPropertiesFormat;
}

/** Reference to a VirtualNetworkGateway or LocalNetworkGateway. */
export interface SubResourceReference extends SubResource {
  readonly id: string;
}

/** Properties of a virtual network gateway connection. */
export interface VirtualNetworkGatewayConnectionPropertiesFormat {
  readonly authorizationKey?: string;
  readonly virtualNetworkGateway1: VirtualNetworkGateway | SubResourceReference;
  readonly virtualNetworkGateway2?: VirtualNetworkGateway | SubResourceReference;
  readonly localNetworkGateway2?: LocalNetworkGateway | SubResourceReference;
  readonly connectionType: string;
  readonly connectionStatus?: string;
  readonly routingWeight?: number;
  readonly sharedKey?: string;
  readonly peer?: SubResource;
  readonly enableBgp?: boolean;
  readonly usePolicyBasedTrafficSelectors?: boolean;
  readonly ipsecPolicies?: readonly IpsecPolicy[];
  readonly tunnelConnectionStatus?: readonly TunnelConnectionHealth[];
  readonly ingressBytesTransferred?: number;
  readonly egressBytesTransferred?: number;
  readonly resourceGuid?: string;
  readonly provisioningState?: string;
}

/** A virtual network gateway connection resource. */
export interface VirtualNetworkGatewayConnection extends Resource {
  readonly properties: VirtualNetworkGatewayConnectionPropertiesFormat;
}

/** Connection projection returned by the tag-update operation. */
export interface VirtualNetworkGatewayConnectionListEntity extends Resource {
  readonly properties: VirtualNetworkGatewayConnectionPropertiesFormat;
}

/** Properties of a local network gateway. */
export interface LocalNetworkGatewayPropertiesFormat {
  readonly localNetworkAddressSpace?: { readonly addressPrefixes?: readonly string[] };
  readonly gatewayIpAddress?: string;
  readonly bgpSettings?: BgpSettings;
  readonly resourceGuid?: string;
  readonly provisioningState?: string;
}

/** A local network gateway resource. */
export interface LocalNetworkGateway extends Resource {
  readonly properties: LocalNetworkGatewayPropertiesFormat;
}

/** Shared key of a connection. */
export interface ConnectionSharedKey {
  readonly value: string;
}

/** Reset payload for a connection shared key. */
export interface ConnectionResetSharedKey {
  readonly keyLength: number;
}

/** Parameters of the VPN client package generation operation. */
export interface VpnClientParameters {
  readonly processorArchitecture?: string;
  readonly authenticationMethod?: string;
  readonly radiusServerAuthCertificate?: string;
  readonly clientRootCertificates?: readonly string[];
}

/** Parameters of the VPN device script generation operation. */
export interface VpnDeviceScriptParameters {
  readonly vendor?: string;
  readonly deviceFamily?: string;
  readonly firmwareVersion?: string;
}

/** One gateway route. */
export interface GatewayRoute {
  readonly localAddress?: string;
  readonly network?: string;
  readonly nextHop?: string;
  readonly sourcePeer?: string;
  readonly origin?: string;
  readonly asPath?: string;
  readonly weight?: number;
}

/** List of gateway routes. */
export interface GatewayRouteListResult {
  readonly value?: readonly GatewayRoute[];
}

/** Status of one BGP peer. */
export interface BgpPeerStatus {
  readonly localAddress?: string;
  readonly neighbor?: string;
  readonly asn?: number;
  readonly state?: string;
  readonly connectedDuration?: string;
  readonly routesReceived?: number;
  readonly messagesSent?: number;
  readonly messagesReceived?: number;
}

/** List of BGP peer statuses. */
export interface BgpPeerStatusListResult {
  readonly value?: readonly BgpPeerStatus[];
}

/** Paged list of virtual network gateways. */
export interface VirtualNetworkGatewayListResult {
  readonly value?: readonly VirtualNetworkGateway[];
  readonly nextLink?: string;
}

/** Paged list of connections of a gateway. */
export interface VirtualNetworkGatewayListConnectionsResult {
  readonly value?: readonly VirtualNetworkGatewayConnectionListEntity[];
  readonly nextLink?: string;
}

/** Paged list of virtual network gateway connections. */
export interface VirtualNetworkGatewayConnectionListResult {
  readonly value?: readonly VirtualNetworkGatewayConnection[];
  readonly nextLink?: string;
}

/** Paged list of local network gateways. */
export interface LocalNetworkGatewayListResult {
  readonly value?: readonly LocalNetworkGateway[];
  readonly nextLink?: string;
}

/** Parameters shared by every operation: subscription plus API version. */
export interface SubscriptionParams {
  readonly subscriptionId: string;
  readonly apiVersion?: string;
}

/** Parameters scoped to a resource group. */
export interface ResourceGroupParams extends SubscriptionParams {
  readonly resourceGroupName: string;
}

/** Parameters addressing one connection. */
export interface ConnectionParams extends ResourceGroupParams {
  readonly virtualNetworkGatewayConnectionName: string;
}

/** Parameters addressing one local network gateway. */
export interface LocalGatewayParams extends ResourceGroupParams {
  readonly localNetworkGatewayName: string;
}

/** Parameters addressing one virtual network gateway. */
export interface GatewayParams extends ResourceGroupParams {
  readonly virtualNetworkGatewayName: string;
}

/** Gateway parameters with a mandatory BGP peer address. */
export interface GatewayPeerParams extends GatewayParams {
  readonly peer: string;
}

/** Gateway parameters with an optional BGP peer address. */
export interface GatewayOptionalPeerParams extends GatewayParams {
  readonly peer?: string;
}

/** Gateway parameters with an optional virtual IP for active-active resets. */
export interface GatewayVipParams extends GatewayParams {
  readonly gatewayVip?: string;
}

const NETWORK = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network";
const CONNECTIONS = `${NETWORK}/connections`;
const CONNECTION = `${CONNECTIONS}/{virtualNetworkGatewayConnectionName}`;
const LOCAL_GATEWAYS = `${NETWORK}/localNetworkGateways`;
const LOCAL_GATEWAY = `${LOCAL_GATEWAYS}/{localNetworkGatewayName}`;
const GATEWAYS = `${NETWORK}/virtualNetworkGateways`;
const GATEWAY = `${GATEWAYS}/{virtualNetworkGatewayName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: CONNECTIONS, operationId: "VirtualNetworkGatewayConnections_List" },
  { method: "DELETE", path: CONNECTION, operationId: "VirtualNetworkGatewayConnections_Delete" },
  { method: "GET", path: CONNECTION, operationId: "VirtualNetworkGatewayConnections_Get" },
  { method: "PATCH", path: CONNECTION, operationId: "VirtualNetworkGatewayConnections_UpdateTags" },
  { method: "PUT", path: CONNECTION, operationId: "VirtualNetworkGatewayConnections_CreateOrUpdate" },
  { method: "GET", path: `${CONNECTION}/sharedkey`, operationId: "VirtualNetworkGatewayConnections_GetSharedKey" },
  { method: "PUT", path: `${CONNECTION}/sharedkey`, operationId: "VirtualNetworkGatewayConnections_SetSharedKey" },
  {
    method: "POST",
    path: `${CONNECTION}/sharedkey/reset`,
    operationId: "VirtualNetworkGatewayConnections_ResetSharedKey",
  },
  {
    method: "POST",
    path: `${CONNECTION}/vpndeviceconfigurationscript`,
    operationId: "VirtualNetworkGateways_VpnDeviceConfigurationScript",
  },
  { method: "GET", path: LOCAL_GATEWAYS, operationId: "LocalNetworkGateways_List" },
  { method: "DELETE", path: LOCAL_GATEWAY, operationId: "LocalNetworkGateways_Delete" },
  { method: "GET", path: LOCAL_GATEWAY, operationId: "LocalNetworkGateways_Get" },
  { method: "PATCH", path: LOCAL_GATEWAY, operationId: "LocalNetworkGateways_UpdateTags" },
  { method: "PUT", path: LOCAL_GATEWAY, operationId: "LocalNetworkGateways_CreateOrUpdate" },
  { method: "GET", path: GATEWAYS, operationId: "VirtualNetworkGateways_List" },
  { method: "DELETE", path: GATEWAY, operationId: "VirtualNetworkGateways_Delete" },
  { method: "GET", path: GATEWAY, operationId: "VirtualNetworkGateways_Get" },
  { method: "PATCH", path: GATEWAY, operationId: "VirtualNetworkGateways_UpdateTags" },
  { method: "PUT", path: GATEWAY, operationId: "VirtualNetworkGateways_CreateOrUpdate" },
  { method: "GET", path: `${GATEWAY}/connections`, operationId: "VirtualNetworkGateways_ListConnections" },
  {
    method: "POST",
    path: `${GATEWAY}/generatevpnclientpackage`,
    operationId: "VirtualNetworkGateways_Generatevpnclientpackage",
  },
  {
    method: "POST",
    path: `${GATEWAY}/generatevpnprofile`,
    operationId: "VirtualNetworkGateways_GenerateVpnProfile",
  },
  {
    method: "POST",
    path: `${GATEWAY}/getAdvertisedRoutes`,
    operationId: "VirtualNetworkGateways_GetAdvertisedRoutes",
  },
  {
    method: "POST",
    path: `${GATEWAY}/getBgpPeerStatus`,
    operationId: "VirtualNetworkGateways_GetBgpPeerStatus",
  },
  {
    method: "POST",
    path: `${GATEWAY}/getLearnedRoutes`,
    operationId: "VirtualNetworkGateways_GetLearnedRoutes",
  },
  {
    method: "POST",
    path: `${GATEWAY}/getvpnprofilepackageurl`,
    operationId: "VirtualNetworkGateways_GetVpnProfilePackageUrl",
  },
  { method: "POST", path: `${GATEWAY}/reset`, operationId: "VirtualNetworkGateways_Reset" },
  {
    method: "POST",
    path: `${GATEWAY}/supportedvpndevices`,
    operationId: "VirtualNetworkGateways_SupportedVpnDevices",
  },
];

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the `servers[0].url` of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token forwarded as the `Authorization` header. */
  authToken?: string;
  /** `api-version` query value, defaults to `2018-01-01`. */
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
  readonly signal?: AbortSignal;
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
const DEFAULT_API_VERSION = "2018-01-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

function paramBag(params: object): Record<string, ParamValue> {
  return params as Record<string, ParamValue>;
}

/**
 * Typed client for the Azure Network Management API.
 *
 * @example
 * const client = new OrchidClient({ authToken: process.env.AZURE_TOKEN });
 * const gateways = await client.virtualNetworkGatewaysList({ subscriptionId, resourceGroupName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly authToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.authToken = options.authToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL, expanding `{placeholders}` from `params`. */
  buildUrl(template: string, params: object = {}): URL {
    const bag = paramBag(params);
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const used = new Set<string>();
    const path = template.replace(/\{(\w+)\}/g, (_match, key: string) => {
      used.add(key);
      const value = bag[key];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodeURIComponent(String(value));
    });
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const key of Object.keys(bag)) {
      const value = bag[key];
      if (used.has(key) || value === undefined || value === "") {
        continue;
      }
      url.searchParams.set(key, String(value));
    }
    if (!url.searchParams.has("api-version")) {
      url.searchParams.set("api-version", this.apiVersion);
    }
    return url;
  }

  /** `GET .../connections` — list every connection of a resource group. */
  async connectionsList(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayConnectionListResult> {
    return this.request("GET", CONNECTIONS, params, undefined, options);
  }

  /** `DELETE .../connections/{name}` — delete a connection. */
  async connectionsDelete(params: ConnectionParams, options: RequestOptions = {}): Promise<void> {
    return this.request("DELETE", CONNECTION, params, undefined, options);
  }

  /** `GET .../connections/{name}` — read one connection. */
  async connectionsGet(
    params: ConnectionParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayConnection> {
    return this.request("GET", CONNECTION, params, undefined, options);
  }

  /** `PATCH .../connections/{name}` — update connection tags. */
  async connectionsUpdateTags(
    params: ConnectionParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayConnectionListEntity> {
    return this.request("PATCH", CONNECTION, params, body, options);
  }

  /** `PUT .../connections/{name}` — create or update a connection. */
  async connectionsCreateOrUpdate(
    params: ConnectionParams,
    body: VirtualNetworkGatewayConnection,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayConnection> {
    return this.request("PUT", CONNECTION, params, body, options);
  }

  /** `GET .../connections/{name}/sharedkey` — read the connection shared key. */
  async connectionsGetSharedKey(
    params: ConnectionParams,
    options: RequestOptions = {}
  ): Promise<ConnectionSharedKey> {
    return this.request("GET", `${CONNECTION}/sharedkey`, params, undefined, options);
  }

  /** `PUT .../connections/{name}/sharedkey` — set the connection shared key. */
  async connectionsSetSharedKey(
    params: ConnectionParams,
    body: ConnectionSharedKey,
    options: RequestOptions = {}
  ): Promise<ConnectionSharedKey> {
    return this.request("PUT", `${CONNECTION}/sharedkey`, params, body, options);
  }

  /** `POST .../connections/{name}/sharedkey/reset` — reset the shared key. */
  async connectionsResetSharedKey(
    params: ConnectionParams,
    body: ConnectionResetSharedKey,
    options: RequestOptions = {}
  ): Promise<ConnectionResetSharedKey> {
    return this.request("POST", `${CONNECTION}/sharedkey/reset`, params, body, options);
  }

  /** `POST .../connections/{name}/vpndeviceconfigurationscript` — VPN device script. */
  async gatewaysVpnDeviceConfigurationScript(
    params: ConnectionParams,
    body: VpnDeviceScriptParameters,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request("POST", `${CONNECTION}/vpndeviceconfigurationscript`, params, body, options);
  }

  /** `GET .../localNetworkGateways` — list local network gateways. */
  async localNetworkGatewaysList(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<LocalNetworkGatewayListResult> {
    return this.request("GET", LOCAL_GATEWAYS, params, undefined, options);
  }

  /** `DELETE .../localNetworkGateways/{name}` — delete a local network gateway. */
  async localNetworkGatewaysDelete(params: LocalGatewayParams, options: RequestOptions = {}): Promise<void> {
    return this.request("DELETE", LOCAL_GATEWAY, params, undefined, options);
  }

  /** `GET .../localNetworkGateways/{name}` — read one local network gateway. */
  async localNetworkGatewaysGet(
    params: LocalGatewayParams,
    options: RequestOptions = {}
  ): Promise<LocalNetworkGateway> {
    return this.request("GET", LOCAL_GATEWAY, params, undefined, options);
  }

  /** `PATCH .../localNetworkGateways/{name}` — update local gateway tags. */
  async localNetworkGatewaysUpdateTags(
    params: LocalGatewayParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<LocalNetworkGateway> {
    return this.request("PATCH", LOCAL_GATEWAY, params, body, options);
  }

  /** `PUT .../localNetworkGateways/{name}` — create or update a local gateway. */
  async localNetworkGatewaysCreateOrUpdate(
    params: LocalGatewayParams,
    body: LocalNetworkGateway,
    options: RequestOptions = {}
  ): Promise<LocalNetworkGateway> {
    return this.request("PUT", LOCAL_GATEWAY, params, body, options);
  }

  /** `GET .../virtualNetworkGateways` — list virtual network gateways. */
  async virtualNetworkGatewaysList(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayListResult> {
    return this.request("GET", GATEWAYS, params, undefined, options);
  }

  /** `DELETE .../virtualNetworkGateways/{name}` — delete a gateway. */
  async virtualNetworkGatewaysDelete(params: GatewayParams, options: RequestOptions = {}): Promise<void> {
    return this.request("DELETE", GATEWAY, params, undefined, options);
  }

  /** `GET .../virtualNetworkGateways/{name}` — read one gateway. */
  async virtualNetworkGatewaysGet(
    params: GatewayParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGateway> {
    return this.request("GET", GATEWAY, params, undefined, options);
  }

  /** `PATCH .../virtualNetworkGateways/{name}` — update gateway tags. */
  async virtualNetworkGatewaysUpdateTags(
    params: GatewayParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGateway> {
    return this.request("PATCH", GATEWAY, params, body, options);
  }

  /** `PUT .../virtualNetworkGateways/{name}` — create or update a gateway. */
  async virtualNetworkGatewaysCreateOrUpdate(
    params: GatewayParams,
    body: VirtualNetworkGateway,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGateway> {
    return this.request("PUT", GATEWAY, params, body, options);
  }

  /** `GET .../virtualNetworkGateways/{name}/connections` — list gateway connections. */
  async virtualNetworkGatewaysListConnections(
    params: GatewayParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayListConnectionsResult> {
    return this.request("GET", `${GATEWAY}/connections`, params, undefined, options);
  }

  /** `POST .../virtualNetworkGateways/{name}/generatevpnclientpackage` — client package URL. */
  async virtualNetworkGatewaysGeneratevpnclientpackage(
    params: GatewayParams,
    body: VpnClientParameters,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request("POST", `${GATEWAY}/generatevpnclientpackage`, params, body, options);
  }

  /** `POST .../virtualNetworkGateways/{name}/generatevpnprofile` — VPN profile URL. */
  async virtualNetworkGatewaysGenerateVpnProfile(
    params: GatewayParams,
    body: VpnClientParameters,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request("POST", `${GATEWAY}/generatevpnprofile`, params, body, options);
  }

  /** `POST .../virtualNetworkGateways/{name}/getAdvertisedRoutes` — advertised BGP routes. */
  async virtualNetworkGatewaysGetAdvertisedRoutes(
    params: GatewayPeerParams,
    options: RequestOptions = {}
  ): Promise<GatewayRouteListResult> {
    return this.request("POST", `${GATEWAY}/getAdvertisedRoutes`, params, undefined, options);
  }

  /** `POST .../virtualNetworkGateways/{name}/getBgpPeerStatus` — BGP peer statuses. */
  async virtualNetworkGatewaysGetBgpPeerStatus(
    params: GatewayOptionalPeerParams,
    options: RequestOptions = {}
  ): Promise<BgpPeerStatusListResult> {
    return this.request("POST", `${GATEWAY}/getBgpPeerStatus`, params, undefined, options);
  }

  /** `POST .../virtualNetworkGateways/{name}/getLearnedRoutes` — learned BGP routes. */
  async virtualNetworkGatewaysGetLearnedRoutes(
    params: GatewayParams,
    options: RequestOptions = {}
  ): Promise<GatewayRouteListResult> {
    return this.request("POST", `${GATEWAY}/getLearnedRoutes`, params, undefined, options);
  }

  /** `POST .../virtualNetworkGateways/{name}/getvpnprofilepackageurl` — cached profile URL. */
  async virtualNetworkGatewaysGetVpnProfilePackageUrl(
    params: GatewayParams,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request("POST", `${GATEWAY}/getvpnprofilepackageurl`, params, undefined, options);
  }

  /** `POST .../virtualNetworkGateways/{name}/reset` — reset the primary gateway instance. */
  async virtualNetworkGatewaysReset(
    params: GatewayVipParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGateway> {
    return this.request("POST", `${GATEWAY}/reset`, params, undefined, options);
  }

  /** `POST .../virtualNetworkGateways/{name}/supportedvpndevices` — supported VPN devices XML. */
  async virtualNetworkGatewaysSupportedVpnDevices(
    params: GatewayParams,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request("POST", `${GATEWAY}/supportedvpndevices`, params, undefined, options);
  }

  private async request<T>(
    method: string,
    template: string,
    params: object,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(template, params);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers({ Accept: "application/json" });
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.authToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.authToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${template}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${template}`);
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
