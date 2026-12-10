/**
 * Zero-dependency TypeScript SDK for the Azure Network Virtual Network Gateway
 * API (`apisguru-apis-azure.com-network-virtualnetworkgateway-2018-06-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const RG = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network";

/** Path templates for every operation of this API. */
export const API_PATHS = {
  connections: `${RG}/connections`,
  connection: `${RG}/connections/{virtualNetworkGatewayConnectionName}`,
  connectionSharedKey: `${RG}/connections/{virtualNetworkGatewayConnectionName}/sharedkey`,
  connectionSharedKeyReset: `${RG}/connections/{virtualNetworkGatewayConnectionName}/sharedkey/reset`,
  connectionVpnDeviceScript: `${RG}/connections/{virtualNetworkGatewayConnectionName}/vpndeviceconfigurationscript`,
  localNetworkGateways: `${RG}/localNetworkGateways`,
  localNetworkGateway: `${RG}/localNetworkGateways/{localNetworkGatewayName}`,
  virtualNetworkGateways: `${RG}/virtualNetworkGateways`,
  virtualNetworkGateway: `${RG}/virtualNetworkGateways/{virtualNetworkGatewayName}`,
  virtualNetworkGatewayConnections: `${RG}/virtualNetworkGateways/{virtualNetworkGatewayName}/connections`,
  generateVpnClientPackage: `${RG}/virtualNetworkGateways/{virtualNetworkGatewayName}/generatevpnclientpackage`,
  generateVpnProfile: `${RG}/virtualNetworkGateways/{virtualNetworkGatewayName}/generatevpnprofile`,
  advertisedRoutes: `${RG}/virtualNetworkGateways/{virtualNetworkGatewayName}/getAdvertisedRoutes`,
  bgpPeerStatus: `${RG}/virtualNetworkGateways/{virtualNetworkGatewayName}/getBgpPeerStatus`,
  learnedRoutes: `${RG}/virtualNetworkGateways/{virtualNetworkGatewayName}/getLearnedRoutes`,
  vpnClientIpsecParameters: `${RG}/virtualNetworkGateways/{virtualNetworkGatewayName}/getvpnclientipsecparameters`,
  vpnProfilePackageUrl: `${RG}/virtualNetworkGateways/{virtualNetworkGatewayName}/getvpnprofilepackageurl`,
  reset: `${RG}/virtualNetworkGateways/{virtualNetworkGatewayName}/reset`,
  resetVpnClientSharedKey: `${RG}/virtualNetworkGateways/{virtualNetworkGatewayName}/resetvpnclientsharedkey`,
  setVpnClientIpsecParameters: `${RG}/virtualNetworkGateways/{virtualNetworkGatewayName}/setvpnclientipsecparameters`,
  supportedVpnDevices: `${RG}/virtualNetworkGateways/{virtualNetworkGatewayName}/supportedvpndevices`,
} as const;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: API_PATHS.connections, operationId: "VirtualNetworkGatewayConnections_List" },
  { method: "DELETE", path: API_PATHS.connection, operationId: "VirtualNetworkGatewayConnections_Delete" },
  { method: "GET", path: API_PATHS.connection, operationId: "VirtualNetworkGatewayConnections_Get" },
  { method: "PATCH", path: API_PATHS.connection, operationId: "VirtualNetworkGatewayConnections_UpdateTags" },
  { method: "PUT", path: API_PATHS.connection, operationId: "VirtualNetworkGatewayConnections_CreateOrUpdate" },
  { method: "GET", path: API_PATHS.connectionSharedKey, operationId: "VirtualNetworkGatewayConnections_GetSharedKey" },
  { method: "PUT", path: API_PATHS.connectionSharedKey, operationId: "VirtualNetworkGatewayConnections_SetSharedKey" },
  { method: "POST", path: API_PATHS.connectionSharedKeyReset, operationId: "VirtualNetworkGatewayConnections_ResetSharedKey" },
  { method: "POST", path: API_PATHS.connectionVpnDeviceScript, operationId: "VirtualNetworkGateways_VpnDeviceConfigurationScript" },
  { method: "GET", path: API_PATHS.localNetworkGateways, operationId: "LocalNetworkGateways_List" },
  { method: "DELETE", path: API_PATHS.localNetworkGateway, operationId: "LocalNetworkGateways_Delete" },
  { method: "GET", path: API_PATHS.localNetworkGateway, operationId: "LocalNetworkGateways_Get" },
  { method: "PATCH", path: API_PATHS.localNetworkGateway, operationId: "LocalNetworkGateways_UpdateTags" },
  { method: "PUT", path: API_PATHS.localNetworkGateway, operationId: "LocalNetworkGateways_CreateOrUpdate" },
  { method: "GET", path: API_PATHS.virtualNetworkGateways, operationId: "VirtualNetworkGateways_List" },
  { method: "DELETE", path: API_PATHS.virtualNetworkGateway, operationId: "VirtualNetworkGateways_Delete" },
  { method: "GET", path: API_PATHS.virtualNetworkGateway, operationId: "VirtualNetworkGateways_Get" },
  { method: "PATCH", path: API_PATHS.virtualNetworkGateway, operationId: "VirtualNetworkGateways_UpdateTags" },
  { method: "PUT", path: API_PATHS.virtualNetworkGateway, operationId: "VirtualNetworkGateways_CreateOrUpdate" },
  { method: "GET", path: API_PATHS.virtualNetworkGatewayConnections, operationId: "VirtualNetworkGateways_ListConnections" },
  { method: "POST", path: API_PATHS.generateVpnClientPackage, operationId: "VirtualNetworkGateways_Generatevpnclientpackage" },
  { method: "POST", path: API_PATHS.generateVpnProfile, operationId: "VirtualNetworkGateways_GenerateVpnProfile" },
  { method: "POST", path: API_PATHS.advertisedRoutes, operationId: "VirtualNetworkGateways_GetAdvertisedRoutes" },
  { method: "POST", path: API_PATHS.bgpPeerStatus, operationId: "VirtualNetworkGateways_GetBgpPeerStatus" },
  { method: "POST", path: API_PATHS.learnedRoutes, operationId: "VirtualNetworkGateways_GetLearnedRoutes" },
  { method: "POST", path: API_PATHS.vpnClientIpsecParameters, operationId: "VirtualNetworkGateways_GetVpnclientIpsecParameters" },
  { method: "POST", path: API_PATHS.vpnProfilePackageUrl, operationId: "VirtualNetworkGateways_GetVpnProfilePackageUrl" },
  { method: "POST", path: API_PATHS.reset, operationId: "VirtualNetworkGateways_Reset" },
  { method: "POST", path: API_PATHS.resetVpnClientSharedKey, operationId: "VirtualNetworkGateways_ResetVpnClientSharedKey" },
  { method: "POST", path: API_PATHS.setVpnClientIpsecParameters, operationId: "VirtualNetworkGateways_SetVpnclientIpsecParameters" },
  { method: "POST", path: API_PATHS.supportedVpnDevices, operationId: "VirtualNetworkGateways_SupportedVpnDevices" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON-ish object returned by the Azure resource manager. */
export type JsonObject = Record<string, unknown>;

/** Tag-only request body used by the PATCH operations. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** A page of Azure resources with an optional continuation link. */
export interface ResourceListResult<T> {
  readonly value?: readonly T[];
  readonly nextLink?: string;
}

/** Reference to another subresource. */
export interface SubResource {
  readonly id?: string;
}

/** Shared key of a virtual network gateway connection. */
export interface ConnectionSharedKey extends SubResource {
  readonly value: string;
}

/** Reset payload for a connection shared key. */
export interface ConnectionResetSharedKey {
  readonly keyLength: number;
}

/** IPSec parameters of a P2S client connection. */
export interface VpnClientIPsecParameters {
  readonly saLifeTimeSeconds: number;
  readonly saDataSizeKilobytes: number;
  readonly ipsecEncryption: string;
  readonly ipsecIntegrity: string;
  readonly ikeEncryption: string;
  readonly ikeIntegrity: string;
  readonly dhGroup: string;
  readonly pfsGroup: string;
}

/** VPN client package generation parameters. */
export interface VpnClientParameters {
  readonly authenticationMethod?: "EAPTLS" | "EAPMSCHAPv2";
  readonly clientRootCertificates?: readonly string[];
  readonly processorArchitecture?: "Amd64" | "X86";
  readonly radiusServerAuthCertificate?: string;
}

/** VPN device configuration script generation parameters. */
export interface VpnDeviceScriptParameters {
  readonly deviceFamily?: string;
  readonly firmwareVersion?: string;
  readonly vendor?: string;
}

/** Gateway routing details. */
export interface GatewayRoute {
  readonly asPath?: string;
  readonly localAddress?: string;
  readonly network?: string;
  readonly nextHop?: string;
  readonly origin?: string;
  readonly sourcePeer?: string;
  readonly weight?: number;
}

/** BGP peer status details. */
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

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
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

/** Scope shared by every operation of this API. */
export interface ScopeParams {
  subscriptionId: string;
  resourceGroupName: string;
  apiVersion?: string;
}

/** Scope of the connection operations. */
export interface ConnectionParams extends ScopeParams {
  virtualNetworkGatewayConnectionName: string;
}

/** Scope of the local network gateway operations. */
export interface LocalNetworkGatewayParams extends ScopeParams {
  localNetworkGatewayName: string;
}

/** Scope of the virtual network gateway operations. */
export interface VirtualNetworkGatewayParams extends ScopeParams {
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
const DEFAULT_API_VERSION = "2018-06-01";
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
 * Typed client for the Azure Network Virtual Network Gateway API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const gateways = await client.virtualNetworkGatewaysList({ subscriptionId, resourceGroupName });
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

  /** Base path for a resource-group scoped collection. */
  private scopePath(params: ScopeParams, suffix: string): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      `/providers/Microsoft.Network${suffix}`
    );
  }

  private connectionPath(params: ConnectionParams, suffix = ""): string {
    return this.scopePath(
      params,
      `/connections/${encodeSegment(params.virtualNetworkGatewayConnectionName, "virtualNetworkGatewayConnectionName")}${suffix}`
    );
  }

  private localGatewayPath(params: LocalNetworkGatewayParams, suffix = ""): string {
    return this.scopePath(
      params,
      `/localNetworkGateways/${encodeSegment(params.localNetworkGatewayName, "localNetworkGatewayName")}${suffix}`
    );
  }

  private gatewayPath(params: VirtualNetworkGatewayParams, suffix = ""): string {
    return this.scopePath(
      params,
      `/virtualNetworkGateways/${encodeSegment(params.virtualNetworkGatewayName, "virtualNetworkGatewayName")}${suffix}`
    );
  }

  private version(params: ScopeParams): Record<string, QueryValue> {
    return { "api-version": params.apiVersion ?? this.apiVersion };
  }

  // ----- VirtualNetworkGatewayConnections -----

  /** `GET .../connections` — list all virtual network gateway connections in a resource group. */
  async virtualNetworkGatewayConnectionsList(
    params: ScopeParams,
    options: RequestOptions = {}
  ): Promise<ResourceListResult<JsonObject>> {
    return this.request("GET", this.scopePath(params, "/connections"), this.version(params), undefined, options);
  }

  /** `DELETE .../connections/{name}` — delete a virtual network gateway connection. */
  async virtualNetworkGatewayConnectionsDelete(
    params: ConnectionParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request("DELETE", this.connectionPath(params), this.version(params), undefined, options);
  }

  /** `GET .../connections/{name}` — get one virtual network gateway connection. */
  async virtualNetworkGatewayConnectionsGet(
    params: ConnectionParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("GET", this.connectionPath(params), this.version(params), undefined, options);
  }

  /** `PATCH .../connections/{name}` — update the tags of a connection. */
  async virtualNetworkGatewayConnectionsUpdateTags(
    params: ConnectionParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("PATCH", this.connectionPath(params), this.version(params), body, options);
  }

  /** `PUT .../connections/{name}` — create or update a connection. */
  async virtualNetworkGatewayConnectionsCreateOrUpdate(
    params: ConnectionParams,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("PUT", this.connectionPath(params), this.version(params), body, options);
  }

  /** `GET .../connections/{name}/sharedkey` — get the shared key of a connection. */
  async virtualNetworkGatewayConnectionsGetSharedKey(
    params: ConnectionParams,
    options: RequestOptions = {}
  ): Promise<ConnectionSharedKey> {
    return this.request("GET", this.connectionPath(params, "/sharedkey"), this.version(params), undefined, options);
  }

  /** `PUT .../connections/{name}/sharedkey` — set the shared key of a connection. */
  async virtualNetworkGatewayConnectionsSetSharedKey(
    params: ConnectionParams,
    body: ConnectionSharedKey,
    options: RequestOptions = {}
  ): Promise<ConnectionSharedKey> {
    return this.request("PUT", this.connectionPath(params, "/sharedkey"), this.version(params), body, options);
  }

  /** `POST .../connections/{name}/sharedkey/reset` — reset the shared key of a connection. */
  async virtualNetworkGatewayConnectionsResetSharedKey(
    params: ConnectionParams,
    body: ConnectionResetSharedKey,
    options: RequestOptions = {}
  ): Promise<ConnectionResetSharedKey> {
    return this.request(
      "POST",
      this.connectionPath(params, "/sharedkey/reset"),
      this.version(params),
      body,
      options
    );
  }

  /** `POST .../connections/{name}/vpndeviceconfigurationscript` — render a device script. */
  async virtualNetworkGatewaysVpnDeviceConfigurationScript(
    params: ConnectionParams,
    body: VpnDeviceScriptParameters,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request(
      "POST",
      this.connectionPath(params, "/vpndeviceconfigurationscript"),
      this.version(params),
      body,
      options
    );
  }

  // ----- LocalNetworkGateways -----

  /** `GET .../localNetworkGateways` — list local network gateways in a resource group. */
  async localNetworkGatewaysList(
    params: ScopeParams,
    options: RequestOptions = {}
  ): Promise<ResourceListResult<JsonObject>> {
    return this.request("GET", this.scopePath(params, "/localNetworkGateways"), this.version(params), undefined, options);
  }

  /** `DELETE .../localNetworkGateways/{name}` — delete a local network gateway. */
  async localNetworkGatewaysDelete(
    params: LocalNetworkGatewayParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request("DELETE", this.localGatewayPath(params), this.version(params), undefined, options);
  }

  /** `GET .../localNetworkGateways/{name}` — get a local network gateway. */
  async localNetworkGatewaysGet(
    params: LocalNetworkGatewayParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("GET", this.localGatewayPath(params), this.version(params), undefined, options);
  }

  /** `PATCH .../localNetworkGateways/{name}` — update the tags of a local network gateway. */
  async localNetworkGatewaysUpdateTags(
    params: LocalNetworkGatewayParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("PATCH", this.localGatewayPath(params), this.version(params), body, options);
  }

  /** `PUT .../localNetworkGateways/{name}` — create or update a local network gateway. */
  async localNetworkGatewaysCreateOrUpdate(
    params: LocalNetworkGatewayParams,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("PUT", this.localGatewayPath(params), this.version(params), body, options);
  }

  // ----- VirtualNetworkGateways -----

  /** `GET .../virtualNetworkGateways` — list virtual network gateways in a resource group. */
  async virtualNetworkGatewaysList(
    params: ScopeParams,
    options: RequestOptions = {}
  ): Promise<ResourceListResult<JsonObject>> {
    return this.request(
      "GET",
      this.scopePath(params, "/virtualNetworkGateways"),
      this.version(params),
      undefined,
      options
    );
  }

  /** `DELETE .../virtualNetworkGateways/{name}` — delete a virtual network gateway. */
  async virtualNetworkGatewaysDelete(
    params: VirtualNetworkGatewayParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request("DELETE", this.gatewayPath(params), this.version(params), undefined, options);
  }

  /** `GET .../virtualNetworkGateways/{name}` — get a virtual network gateway. */
  async virtualNetworkGatewaysGet(
    params: VirtualNetworkGatewayParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("GET", this.gatewayPath(params), this.version(params), undefined, options);
  }

  /** `PATCH .../virtualNetworkGateways/{name}` — update the tags of a gateway. */
  async virtualNetworkGatewaysUpdateTags(
    params: VirtualNetworkGatewayParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("PATCH", this.gatewayPath(params), this.version(params), body, options);
  }

  /** `PUT .../virtualNetworkGateways/{name}` — create or update a gateway. */
  async virtualNetworkGatewaysCreateOrUpdate(
    params: VirtualNetworkGatewayParams,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("PUT", this.gatewayPath(params), this.version(params), body, options);
  }

  /** `GET .../virtualNetworkGateways/{name}/connections` — list connections of a gateway. */
  async virtualNetworkGatewaysListConnections(
    params: VirtualNetworkGatewayParams,
    options: RequestOptions = {}
  ): Promise<ResourceListResult<JsonObject>> {
    return this.request(
      "GET",
      this.gatewayPath(params, "/connections"),
      this.version(params),
      undefined,
      options
    );
  }

  /** `POST .../virtualNetworkGateways/{name}/generatevpnclientpackage` — generate a VPN client package. */
  async virtualNetworkGatewaysGenerateVpnClientPackage(
    params: VirtualNetworkGatewayParams,
    body: VpnClientParameters,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request(
      "POST",
      this.gatewayPath(params, "/generatevpnclientpackage"),
      this.version(params),
      body,
      options
    );
  }

  /** `POST .../virtualNetworkGateways/{name}/generatevpnprofile` — generate a VPN profile. */
  async virtualNetworkGatewaysGenerateVpnProfile(
    params: VirtualNetworkGatewayParams,
    body: VpnClientParameters,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request(
      "POST",
      this.gatewayPath(params, "/generatevpnprofile"),
      this.version(params),
      body,
      options
    );
  }

  /** `POST .../virtualNetworkGateways/{name}/getAdvertisedRoutes` — routes advertised to a peer. */
  async virtualNetworkGatewaysGetAdvertisedRoutes(
    params: VirtualNetworkGatewayParams & { peer: string },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "POST",
      this.gatewayPath(params, "/getAdvertisedRoutes"),
      { ...this.version(params), peer: params.peer },
      undefined,
      options
    );
  }

  /** `POST .../virtualNetworkGateways/{name}/getBgpPeerStatus` — status of all BGP peers. */
  async virtualNetworkGatewaysGetBgpPeerStatus(
    params: VirtualNetworkGatewayParams & { peer?: string },
    options: RequestOptions = {}
  ): Promise<{ value?: readonly BgpPeerStatus[] }> {
    return this.request(
      "POST",
      this.gatewayPath(params, "/getBgpPeerStatus"),
      { ...this.version(params), peer: params.peer },
      undefined,
      options
    );
  }

  /** `POST .../virtualNetworkGateways/{name}/getLearnedRoutes` — routes learned by the gateway. */
  async virtualNetworkGatewaysGetLearnedRoutes(
    params: VirtualNetworkGatewayParams,
    options: RequestOptions = {}
  ): Promise<{ value?: readonly GatewayRoute[] }> {
    return this.request(
      "POST",
      this.gatewayPath(params, "/getLearnedRoutes"),
      this.version(params),
      undefined,
      options
    );
  }

  /** `POST .../virtualNetworkGateways/{name}/getvpnclientipsecparameters` — read P2S IPSec policy. */
  async virtualNetworkGatewaysGetVpnclientIpsecParameters(
    params: VirtualNetworkGatewayParams,
    options: RequestOptions = {}
  ): Promise<VpnClientIPsecParameters> {
    return this.request(
      "POST",
      this.gatewayPath(params, "/getvpnclientipsecparameters"),
      this.version(params),
      undefined,
      options
    );
  }

  /** `POST .../virtualNetworkGateways/{name}/getvpnprofilepackageurl` — pre-generated profile URL. */
  async virtualNetworkGatewaysGetVpnProfilePackageUrl(
    params: VirtualNetworkGatewayParams,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request(
      "POST",
      this.gatewayPath(params, "/getvpnprofilepackageurl"),
      this.version(params),
      undefined,
      options
    );
  }

  /** `POST .../virtualNetworkGateways/{name}/reset` — reset the primary gateway instance. */
  async virtualNetworkGatewaysReset(
    params: VirtualNetworkGatewayParams & { gatewayVip?: string },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "POST",
      this.gatewayPath(params, "/reset"),
      { ...this.version(params), gatewayVip: params.gatewayVip },
      undefined,
      options
    );
  }

  /** `POST .../virtualNetworkGateways/{name}/resetvpnclientsharedkey` — reset the P2S shared key. */
  async virtualNetworkGatewaysResetVpnClientSharedKey(
    params: VirtualNetworkGatewayParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request(
      "POST",
      this.gatewayPath(params, "/resetvpnclientsharedkey"),
      this.version(params),
      undefined,
      options
    );
  }

  /** `POST .../virtualNetworkGateways/{name}/setvpnclientipsecparameters` — write P2S IPSec policy. */
  async virtualNetworkGatewaysSetVpnclientIpsecParameters(
    params: VirtualNetworkGatewayParams,
    body: VpnClientIPsecParameters,
    options: RequestOptions = {}
  ): Promise<VpnClientIPsecParameters> {
    return this.request(
      "POST",
      this.gatewayPath(params, "/setvpnclientipsecparameters"),
      this.version(params),
      body,
      options
    );
  }

  /** `POST .../virtualNetworkGateways/{name}/supportedvpndevices` — supported VPN devices XML. */
  async virtualNetworkGatewaysSupportedVpnDevices(
    params: VirtualNetworkGatewayParams,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request(
      "POST",
      this.gatewayPath(params, "/supportedvpndevices"),
      this.version(params),
      undefined,
      options
    );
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
