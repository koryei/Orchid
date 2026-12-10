/**
 * Zero-dependency TypeScript SDK for the Azure Network Management API
 * (Virtual Network Gateway, api-version 2019-06-01).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** Azure Resource Manager root from the OpenAPI document `servers` entry. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** Default value of the required `api-version` query parameter. */
export const DEFAULT_API_VERSION = "2019-06-01";

const CONNECTIONS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections";
const CONNECTION_PATH = `${CONNECTIONS_PATH}/{virtualNetworkGatewayConnectionName}`;
const SHARED_KEY_PATH = `${CONNECTION_PATH}/sharedkey`;
const SHARED_KEY_RESET_PATH = `${SHARED_KEY_PATH}/reset`;
const VPN_DEVICE_SCRIPT_PATH = `${CONNECTION_PATH}/vpndeviceconfigurationscript`;
const LOCAL_GATEWAYS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways";
const LOCAL_GATEWAY_PATH = `${LOCAL_GATEWAYS_PATH}/{localNetworkGatewayName}`;
const GATEWAYS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways";
const GATEWAY_PATH = `${GATEWAYS_PATH}/{virtualNetworkGatewayName}`;
const GATEWAY_CONNECTIONS_PATH = `${GATEWAY_PATH}/connections`;
const GATEWAY_GENERATE_CLIENT_PACKAGE_PATH = `${GATEWAY_PATH}/generatevpnclientpackage`;
const GATEWAY_GENERATE_PROFILE_PATH = `${GATEWAY_PATH}/generatevpnprofile`;
const GATEWAY_ADVERTISED_ROUTES_PATH = `${GATEWAY_PATH}/getAdvertisedRoutes`;
const GATEWAY_BGP_PEER_STATUS_PATH = `${GATEWAY_PATH}/getBgpPeerStatus`;
const GATEWAY_LEARNED_ROUTES_PATH = `${GATEWAY_PATH}/getLearnedRoutes`;
const GATEWAY_VPN_CLIENT_HEALTH_PATH = `${GATEWAY_PATH}/getVpnClientConnectionHealth`;
const GATEWAY_IPSEC_PARAMS_PATH = `${GATEWAY_PATH}/getvpnclientipsecparameters`;
const GATEWAY_PROFILE_PACKAGE_URL_PATH = `${GATEWAY_PATH}/getvpnprofilepackageurl`;
const GATEWAY_RESET_PATH = `${GATEWAY_PATH}/reset`;
const GATEWAY_RESET_VPN_CLIENT_KEY_PATH = `${GATEWAY_PATH}/resetvpnclientsharedkey`;
const GATEWAY_SET_IPSEC_PARAMS_PATH = `${GATEWAY_PATH}/setvpnclientipsecparameters`;
const GATEWAY_SUPPORTED_DEVICES_PATH = `${GATEWAY_PATH}/supportedvpndevices`;

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: CONNECTIONS_PATH, operationId: "VirtualNetworkGatewayConnections_List" },
  { method: "DELETE", path: CONNECTION_PATH, operationId: "VirtualNetworkGatewayConnections_Delete" },
  { method: "GET", path: CONNECTION_PATH, operationId: "VirtualNetworkGatewayConnections_Get" },
  { method: "PATCH", path: CONNECTION_PATH, operationId: "VirtualNetworkGatewayConnections_UpdateTags" },
  { method: "PUT", path: CONNECTION_PATH, operationId: "VirtualNetworkGatewayConnections_CreateOrUpdate" },
  { method: "GET", path: SHARED_KEY_PATH, operationId: "VirtualNetworkGatewayConnections_GetSharedKey" },
  { method: "PUT", path: SHARED_KEY_PATH, operationId: "VirtualNetworkGatewayConnections_SetSharedKey" },
  { method: "POST", path: SHARED_KEY_RESET_PATH, operationId: "VirtualNetworkGatewayConnections_ResetSharedKey" },
  { method: "POST", path: VPN_DEVICE_SCRIPT_PATH, operationId: "VirtualNetworkGateways_VpnDeviceConfigurationScript" },
  { method: "GET", path: LOCAL_GATEWAYS_PATH, operationId: "LocalNetworkGateways_List" },
  { method: "DELETE", path: LOCAL_GATEWAY_PATH, operationId: "LocalNetworkGateways_Delete" },
  { method: "GET", path: LOCAL_GATEWAY_PATH, operationId: "LocalNetworkGateways_Get" },
  { method: "PATCH", path: LOCAL_GATEWAY_PATH, operationId: "LocalNetworkGateways_UpdateTags" },
  { method: "PUT", path: LOCAL_GATEWAY_PATH, operationId: "LocalNetworkGateways_CreateOrUpdate" },
  { method: "GET", path: GATEWAYS_PATH, operationId: "VirtualNetworkGateways_List" },
  { method: "DELETE", path: GATEWAY_PATH, operationId: "VirtualNetworkGateways_Delete" },
  { method: "GET", path: GATEWAY_PATH, operationId: "VirtualNetworkGateways_Get" },
  { method: "PATCH", path: GATEWAY_PATH, operationId: "VirtualNetworkGateways_UpdateTags" },
  { method: "PUT", path: GATEWAY_PATH, operationId: "VirtualNetworkGateways_CreateOrUpdate" },
  { method: "GET", path: GATEWAY_CONNECTIONS_PATH, operationId: "VirtualNetworkGateways_ListConnections" },
  {
    method: "POST",
    path: GATEWAY_GENERATE_CLIENT_PACKAGE_PATH,
    operationId: "VirtualNetworkGateways_Generatevpnclientpackage",
  },
  { method: "POST", path: GATEWAY_GENERATE_PROFILE_PATH, operationId: "VirtualNetworkGateways_GenerateVpnProfile" },
  { method: "POST", path: GATEWAY_ADVERTISED_ROUTES_PATH, operationId: "VirtualNetworkGateways_GetAdvertisedRoutes" },
  { method: "POST", path: GATEWAY_BGP_PEER_STATUS_PATH, operationId: "VirtualNetworkGateways_GetBgpPeerStatus" },
  { method: "POST", path: GATEWAY_LEARNED_ROUTES_PATH, operationId: "VirtualNetworkGateways_GetLearnedRoutes" },
  { method: "POST", path: GATEWAY_VPN_CLIENT_HEALTH_PATH, operationId: "VirtualNetworkGateways_GetVpnclientConnectionHealth" },
  { method: "POST", path: GATEWAY_IPSEC_PARAMS_PATH, operationId: "VirtualNetworkGateways_GetVpnclientIpsecParameters" },
  { method: "POST", path: GATEWAY_PROFILE_PACKAGE_URL_PATH, operationId: "VirtualNetworkGateways_GetVpnProfilePackageUrl" },
  { method: "POST", path: GATEWAY_RESET_PATH, operationId: "VirtualNetworkGateways_Reset" },
  { method: "POST", path: GATEWAY_RESET_VPN_CLIENT_KEY_PATH, operationId: "VirtualNetworkGateways_ResetVpnClientSharedKey" },
  { method: "POST", path: GATEWAY_SET_IPSEC_PARAMS_PATH, operationId: "VirtualNetworkGateways_SetVpnclientIpsecParameters" },
  { method: "POST", path: GATEWAY_SUPPORTED_DEVICES_PATH, operationId: "VirtualNetworkGateways_SupportedVpnDevices" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path variables substituted into an endpoint template. */
export type PathArgs = Record<string, string | undefined>;

/** Common Azure resource envelope returned by most operations. */
export interface AzureResource {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  etag?: string;
  tags?: Record<string, string>;
  properties?: Record<string, unknown>;
}

/** Azure paged list envelope. */
export interface ListResult<T> {
  value?: T[];
  nextLink?: string;
}

/** Result of the connection and local gateway list operations. */
export type VirtualNetworkGatewayConnectionListResult = ListResult<AzureResource>;
/** `VirtualNetworkGateways_List` result. */
export type VirtualNetworkGatewayListResult = ListResult<AzureResource>;
/** `LocalNetworkGateways_List` result. */
export type LocalNetworkGatewayListResult = ListResult<AzureResource>;
/** `VirtualNetworkGateways_ListConnections` result. */
export type VirtualNetworkGatewayListConnectionsResult = ListResult<AzureResource>;

/** A single learned or advertised gateway route. */
export interface GatewayRoute {
  asPath?: string;
  localAddress?: string;
  network?: string;
  nextHop?: string;
  origin?: string;
  sourcePeer?: string;
  weight?: number;
}

/** `getAdvertisedRoutes` / `getLearnedRoutes` result. */
export type GatewayRouteListResult = ListResult<GatewayRoute>;

/** BGP peer status entry. */
export interface BgpPeerStatus {
  asn?: number;
  connectedDuration?: string;
  localAddress?: string;
  messagesReceived?: number;
  messagesSent?: number;
  neighbor?: string;
  routesReceived?: number;
  state?: string;
}

/** `getBgpPeerStatus` result. */
export type BgpPeerStatusListResult = ListResult<BgpPeerStatus>;

/** VPN client connection health entry. */
export interface VpnClientConnectionHealthDetail {
  egressBytesTransferred?: number;
  egressPacketsTransferred?: number;
  ingressBytesTransferred?: number;
  ingressPacketsTransferred?: number;
  maxBandwidth?: number;
  maxPacketsPerSecond?: number;
  privateIpAddress?: string;
  publicIpAddress?: string;
  vpnConnectionDuration?: number;
  vpnConnectionId?: string;
  vpnConnectionTime?: string;
  vpnUserName?: string;
}

/** `getVpnClientConnectionHealth` result. */
export type VpnClientConnectionHealthDetailListResult = ListResult<VpnClientConnectionHealthDetail>;

/** Shared key payload for the `sharedkey` GET and PUT operations. */
export interface ConnectionSharedKey {
  id?: string;
  value: string;
}

/** Reset payload for `sharedkey/reset`. */
export interface ConnectionResetSharedKey {
  keyLength: number;
}

/** IPSec parameters for P2S clients. */
export interface VpnClientIPsecParameters {
  saLifeTimeSeconds?: number;
  saDataSizeKilobytes?: number;
  ipsecEncryption?: string;
  ipsecIntegrity?: string;
  ikeEncryption?: string;
  ikeIntegrity?: string;
  dhGroup?: string;
  pfsGroup?: string;
}

/** VPN client package/profile generation parameters. */
export interface VpnClientParameters {
  processorArchitecture?: "Amd64" | "X86";
  authenticationMethod?: "EAPTLS" | "EAPMSCHAPv2";
  radiusServerAuthCertificate?: string;
  clientRootCertificates?: string[];
}

/** VPN device script generation parameters. */
export interface VpnDeviceScriptParameters {
  vendor?: string;
  deviceFamily?: string;
  firmwareVersion?: string;
}

/** Tags-only patch payload. */
export interface TagsObject {
  tags?: Record<string, string>;
}

/** Request body of a create/update operation. */
export type ResourceBody = Record<string, unknown>;

/** Scope shared by every Azure Resource Manager operation. */
export interface SubscriptionParams {
  subscriptionId?: string;
}

/** Resource-group scoped parameters. */
export type ResourceGroupParams = SubscriptionParams & {
  resourceGroupName: string;
};

/** Virtual network gateway connection scoped parameters. */
export type ConnectionParams = ResourceGroupParams & {
  virtualNetworkGatewayConnectionName: string;
};

/** Local network gateway scoped parameters. */
export type LocalNetworkGatewayParams = ResourceGroupParams & {
  localNetworkGatewayName: string;
};

/** Virtual network gateway scoped parameters. */
export type VirtualNetworkGatewayParams = ResourceGroupParams & {
  virtualNetworkGatewayName: string;
};

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for {@link AzureClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Default subscription id used when a call omits it. */
  subscriptionId?: string;
  /** Default `api-version` query value. */
  apiVersion?: string;
  /** Optional bearer token sent as `Authorization: Bearer <token>`. */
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

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

type BodyMode = "json" | "text";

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

function parseBody(text: string, ok: boolean, mode: BodyMode): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (mode === "text") {
      return text;
    }
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/** Substitute `{name}` tokens of a path template, rejecting unknown values. */
export function fillPath(template: string, args: PathArgs): string {
  return template.replace(/\{(\w+)\}/g, (_match: string, name: string) => {
    const value = args[name];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter "${name}"`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure Network Management Virtual Network Gateway API.
 *
 * @example
 * const client = new AzureClient({ subscriptionId: "0000", token: bearer });
 * const connections = await client.listVirtualNetworkGatewayConnections({ resourceGroupName: "rg1" });
 */
export class AzureClient {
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
    const origin = new URL(base).origin;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  private scope(params: SubscriptionParams, extra: PathArgs): PathArgs {
    return { subscriptionId: params.subscriptionId ?? this.subscriptionId, ...extra };
  }

  // --- VirtualNetworkGatewayConnections ---------------------------------

  /** `GET /connections` — list all gateway connections in a resource group. */
  async listVirtualNetworkGatewayConnections(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayConnectionListResult> {
    return this.request(
      "GET",
      CONNECTIONS_PATH,
      this.scope(params, { resourceGroupName: params.resourceGroupName }),
      {},
      undefined,
      options
    );
  }

  /** `DELETE /connections/{name}` — delete one gateway connection. */
  async deleteVirtualNetworkGatewayConnection(params: ConnectionParams, options: RequestOptions = {}): Promise<void> {
    return this.request(
      "DELETE",
      CONNECTION_PATH,
      this.scope(params, {
        resourceGroupName: params.resourceGroupName,
        virtualNetworkGatewayConnectionName: params.virtualNetworkGatewayConnectionName,
      }),
      {},
      undefined,
      options
    );
  }

  /** `GET /connections/{name}` — read one gateway connection. */
  async getVirtualNetworkGatewayConnection(
    params: ConnectionParams,
    options: RequestOptions = {}
  ): Promise<AzureResource> {
    return this.request(
      "GET",
      CONNECTION_PATH,
      this.scope(params, {
        resourceGroupName: params.resourceGroupName,
        virtualNetworkGatewayConnectionName: params.virtualNetworkGatewayConnectionName,
      }),
      {},
      undefined,
      options
    );
  }

  /** `PATCH /connections/{name}` — update connection tags. */
  async updateVirtualNetworkGatewayConnectionTags(
    params: ConnectionParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<AzureResource> {
    return this.request(
      "PATCH",
      CONNECTION_PATH,
      this.scope(params, {
        resourceGroupName: params.resourceGroupName,
        virtualNetworkGatewayConnectionName: params.virtualNetworkGatewayConnectionName,
      }),
      {},
      body,
      options
    );
  }

  /** `PUT /connections/{name}` — create or update a gateway connection. */
  async createOrUpdateVirtualNetworkGatewayConnection(
    params: ConnectionParams,
    body: ResourceBody,
    options: RequestOptions = {}
  ): Promise<AzureResource> {
    return this.request(
      "PUT",
      CONNECTION_PATH,
      this.scope(params, {
        resourceGroupName: params.resourceGroupName,
        virtualNetworkGatewayConnectionName: params.virtualNetworkGatewayConnectionName,
      }),
      {},
      body,
      options
    );
  }

  /** `GET /connections/{name}/sharedkey` — read the connection shared key. */
  async getVirtualNetworkGatewayConnectionSharedKey(
    params: ConnectionParams,
    options: RequestOptions = {}
  ): Promise<ConnectionSharedKey> {
    return this.request(
      "GET",
      SHARED_KEY_PATH,
      this.scope(params, {
        resourceGroupName: params.resourceGroupName,
        virtualNetworkGatewayConnectionName: params.virtualNetworkGatewayConnectionName,
      }),
      {},
      undefined,
      options
    );
  }

  /** `PUT /connections/{name}/sharedkey` — set the connection shared key. */
  async setVirtualNetworkGatewayConnectionSharedKey(
    params: ConnectionParams,
    body: ConnectionSharedKey,
    options: RequestOptions = {}
  ): Promise<ConnectionSharedKey> {
    return this.request(
      "PUT",
      SHARED_KEY_PATH,
      this.scope(params, {
        resourceGroupName: params.resourceGroupName,
        virtualNetworkGatewayConnectionName: params.virtualNetworkGatewayConnectionName,
      }),
      {},
      body,
      options
    );
  }

  /** `POST /connections/{name}/sharedkey/reset` — reset the shared key. */
  async resetVirtualNetworkGatewayConnectionSharedKey(
    params: ConnectionParams,
    body: ConnectionResetSharedKey,
    options: RequestOptions = {}
  ): Promise<ConnectionResetSharedKey> {
    return this.request(
      "POST",
      SHARED_KEY_RESET_PATH,
      this.scope(params, {
        resourceGroupName: params.resourceGroupName,
        virtualNetworkGatewayConnectionName: params.virtualNetworkGatewayConnectionName,
      }),
      {},
      body,
      options
    );
  }

  /** `POST /connections/{name}/vpndeviceconfigurationscript` — VPN device XML script. */
  async vpnDeviceConfigurationScript(
    params: ConnectionParams,
    body: VpnDeviceScriptParameters,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request(
      "POST",
      VPN_DEVICE_SCRIPT_PATH,
      this.scope(params, {
        resourceGroupName: params.resourceGroupName,
        virtualNetworkGatewayConnectionName: params.virtualNetworkGatewayConnectionName,
      }),
      {},
      body,
      options,
      "text"
    );
  }

  // --- LocalNetworkGateways ---------------------------------------------

  /** `GET /localNetworkGateways` — list local network gateways in a resource group. */
  async listLocalNetworkGateways(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<LocalNetworkGatewayListResult> {
    return this.request(
      "GET",
      LOCAL_GATEWAYS_PATH,
      this.scope(params, { resourceGroupName: params.resourceGroupName }),
      {},
      undefined,
      options
    );
  }

  /** `DELETE /localNetworkGateways/{name}` — delete a local network gateway. */
  async deleteLocalNetworkGateway(params: LocalNetworkGatewayParams, options: RequestOptions = {}): Promise<void> {
    return this.request(
      "DELETE",
      LOCAL_GATEWAY_PATH,
      this.scope(params, {
        resourceGroupName: params.resourceGroupName,
        localNetworkGatewayName: params.localNetworkGatewayName,
      }),
      {},
      undefined,
      options
    );
  }

  /** `GET /localNetworkGateways/{name}` — read a local network gateway. */
  async getLocalNetworkGateway(params: LocalNetworkGatewayParams, options: RequestOptions = {}): Promise<AzureResource> {
    return this.request(
      "GET",
      LOCAL_GATEWAY_PATH,
      this.scope(params, {
        resourceGroupName: params.resourceGroupName,
        localNetworkGatewayName: params.localNetworkGatewayName,
      }),
      {},
      undefined,
      options
    );
  }

  /** `PATCH /localNetworkGateways/{name}` — update local network gateway tags. */
  async updateLocalNetworkGatewayTags(
    params: LocalNetworkGatewayParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<AzureResource> {
    return this.request(
      "PATCH",
      LOCAL_GATEWAY_PATH,
      this.scope(params, {
        resourceGroupName: params.resourceGroupName,
        localNetworkGatewayName: params.localNetworkGatewayName,
      }),
      {},
      body,
      options
    );
  }

  /** `PUT /localNetworkGateways/{name}` — create or update a local network gateway. */
  async createOrUpdateLocalNetworkGateway(
    params: LocalNetworkGatewayParams,
    body: ResourceBody,
    options: RequestOptions = {}
  ): Promise<AzureResource> {
    return this.request(
      "PUT",
      LOCAL_GATEWAY_PATH,
      this.scope(params, {
        resourceGroupName: params.resourceGroupName,
        localNetworkGatewayName: params.localNetworkGatewayName,
      }),
      {},
      body,
      options
    );
  }

  // --- VirtualNetworkGateways -------------------------------------------

  /** `GET /virtualNetworkGateways` — list virtual network gateways in a resource group. */
  async listVirtualNetworkGateways(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayListResult> {
    return this.request(
      "GET",
      GATEWAYS_PATH,
      this.scope(params, { resourceGroupName: params.resourceGroupName }),
      {},
      undefined,
      options
    );
  }

  /** `DELETE /virtualNetworkGateways/{name}` — delete a virtual network gateway. */
  async deleteVirtualNetworkGateway(params: VirtualNetworkGatewayParams, options: RequestOptions = {}): Promise<void> {
    return this.request(
      "DELETE",
      GATEWAY_PATH,
      this.scope(params, {
        resourceGroupName: params.resourceGroupName,
        virtualNetworkGatewayName: params.virtualNetworkGatewayName,
      }),
      {},
      undefined,
      options
    );
  }

  /** `GET /virtualNetworkGateways/{name}` — read a virtual network gateway. */
  async getVirtualNetworkGateway(
    params: VirtualNetworkGatewayParams,
    options: RequestOptions = {}
  ): Promise<AzureResource> {
    return this.request(
      "GET",
      GATEWAY_PATH,
      this.scope(params, {
        resourceGroupName: params.resourceGroupName,
        virtualNetworkGatewayName: params.virtualNetworkGatewayName,
      }),
      {},
      undefined,
      options
    );
  }

  /** `PATCH /virtualNetworkGateways/{name}` — update virtual network gateway tags. */
  async updateVirtualNetworkGatewayTags(
    params: VirtualNetworkGatewayParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<AzureResource> {
    return this.request(
      "PATCH",
      GATEWAY_PATH,
      this.scope(params, {
        resourceGroupName: params.resourceGroupName,
        virtualNetworkGatewayName: params.virtualNetworkGatewayName,
      }),
      {},
      body,
      options
    );
  }

  /** `PUT /virtualNetworkGateways/{name}` — create or update a virtual network gateway. */
  async createOrUpdateVirtualNetworkGateway(
    params: VirtualNetworkGatewayParams,
    body: ResourceBody,
    options: RequestOptions = {}
  ): Promise<AzureResource> {
    return this.request(
      "PUT",
      GATEWAY_PATH,
      this.scope(params, {
        resourceGroupName: params.resourceGroupName,
        virtualNetworkGatewayName: params.virtualNetworkGatewayName,
      }),
      {},
      body,
      options
    );
  }

  /** `GET /virtualNetworkGateways/{name}/connections` — list connections of a gateway. */
  async listGatewayConnections(
    params: VirtualNetworkGatewayParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayListConnectionsResult> {
    return this.request(
      "GET",
      GATEWAY_CONNECTIONS_PATH,
      this.scope(params, {
        resourceGroupName: params.resourceGroupName,
        virtualNetworkGatewayName: params.virtualNetworkGatewayName,
      }),
      {},
      undefined,
      options
    );
  }

  /** `POST /virtualNetworkGateways/{name}/generatevpnclientpackage` — generate a P2S client package. */
  async generateVpnClientPackage(
    params: VirtualNetworkGatewayParams,
    body: VpnClientParameters,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request(
      "POST",
      GATEWAY_GENERATE_CLIENT_PACKAGE_PATH,
      this.scope(params, {
        resourceGroupName: params.resourceGroupName,
        virtualNetworkGatewayName: params.virtualNetworkGatewayName,
      }),
      {},
      body,
      options,
      "text"
    );
  }

  /** `POST /virtualNetworkGateways/{name}/generatevpnprofile` — generate a P2S profile. */
  async generateVpnProfile(
    params: VirtualNetworkGatewayParams,
    body: VpnClientParameters,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request(
      "POST",
      GATEWAY_GENERATE_PROFILE_PATH,
      this.scope(params, {
        resourceGroupName: params.resourceGroupName,
        virtualNetworkGatewayName: params.virtualNetworkGatewayName,
      }),
      {},
      body,
      options,
      "text"
    );
  }

  /** `POST /virtualNetworkGateways/{name}/getAdvertisedRoutes` — routes advertised to a peer. */
  async getAdvertisedRoutes(
    params: VirtualNetworkGatewayParams & { peer: string },
    options: RequestOptions = {}
  ): Promise<GatewayRouteListResult> {
    return this.request(
      "POST",
      GATEWAY_ADVERTISED_ROUTES_PATH,
      this.scope(params, {
        resourceGroupName: params.resourceGroupName,
        virtualNetworkGatewayName: params.virtualNetworkGatewayName,
      }),
      { peer: params.peer },
      undefined,
      options
    );
  }

  /** `POST /virtualNetworkGateways/{name}/getBgpPeerStatus` — status of all BGP peers. */
  async getBgpPeerStatus(
    params: VirtualNetworkGatewayParams & { peer?: string },
    options: RequestOptions = {}
  ): Promise<BgpPeerStatusListResult> {
    return this.request(
      "POST",
      GATEWAY_BGP_PEER_STATUS_PATH,
      this.scope(params, {
        resourceGroupName: params.resourceGroupName,
        virtualNetworkGatewayName: params.virtualNetworkGatewayName,
      }),
      { peer: params.peer },
      undefined,
      options
    );
  }

  /** `POST /virtualNetworkGateways/{name}/getLearnedRoutes` — routes learned by the gateway. */
  async getLearnedRoutes(
    params: VirtualNetworkGatewayParams,
    options: RequestOptions = {}
  ): Promise<GatewayRouteListResult> {
    return this.request(
      "POST",
      GATEWAY_LEARNED_ROUTES_PATH,
      this.scope(params, {
        resourceGroupName: params.resourceGroupName,
        virtualNetworkGatewayName: params.virtualNetworkGatewayName,
      }),
      {},
      undefined,
      options
    );
  }

  /** `POST /virtualNetworkGateways/{name}/getVpnClientConnectionHealth` — P2S connection health. */
  async getVpnClientConnectionHealth(
    params: VirtualNetworkGatewayParams,
    options: RequestOptions = {}
  ): Promise<VpnClientConnectionHealthDetailListResult> {
    return this.request(
      "POST",
      GATEWAY_VPN_CLIENT_HEALTH_PATH,
      this.scope(params, {
        resourceGroupName: params.resourceGroupName,
        virtualNetworkGatewayName: params.virtualNetworkGatewayName,
      }),
      {},
      undefined,
      options
    );
  }

  /** `POST /virtualNetworkGateways/{name}/getvpnclientipsecparameters` — read P2S IPSec policy. */
  async getVpnClientIpsecParameters(
    params: VirtualNetworkGatewayParams,
    options: RequestOptions = {}
  ): Promise<VpnClientIPsecParameters> {
    return this.request(
      "POST",
      GATEWAY_IPSEC_PARAMS_PATH,
      this.scope(params, {
        resourceGroupName: params.resourceGroupName,
        virtualNetworkGatewayName: params.virtualNetworkGatewayName,
      }),
      {},
      undefined,
      options
    );
  }

  /** `POST /virtualNetworkGateways/{name}/getvpnprofilepackageurl` — pre-generated profile URL. */
  async getVpnProfilePackageUrl(params: VirtualNetworkGatewayParams, options: RequestOptions = {}): Promise<string> {
    return this.request(
      "POST",
      GATEWAY_PROFILE_PACKAGE_URL_PATH,
      this.scope(params, {
        resourceGroupName: params.resourceGroupName,
        virtualNetworkGatewayName: params.virtualNetworkGatewayName,
      }),
      {},
      undefined,
      options,
      "text"
    );
  }

  /** `POST /virtualNetworkGateways/{name}/reset` — reset the primary gateway instance. */
  async resetVirtualNetworkGateway(
    params: VirtualNetworkGatewayParams & { gatewayVip?: string },
    options: RequestOptions = {}
  ): Promise<AzureResource> {
    return this.request(
      "POST",
      GATEWAY_RESET_PATH,
      this.scope(params, {
        resourceGroupName: params.resourceGroupName,
        virtualNetworkGatewayName: params.virtualNetworkGatewayName,
      }),
      { gatewayVip: params.gatewayVip },
      undefined,
      options
    );
  }

  /** `POST /virtualNetworkGateways/{name}/resetvpnclientsharedkey` — reset the P2S shared key. */
  async resetVpnClientSharedKey(params: VirtualNetworkGatewayParams, options: RequestOptions = {}): Promise<void> {
    return this.request(
      "POST",
      GATEWAY_RESET_VPN_CLIENT_KEY_PATH,
      this.scope(params, {
        resourceGroupName: params.resourceGroupName,
        virtualNetworkGatewayName: params.virtualNetworkGatewayName,
      }),
      {},
      undefined,
      options
    );
  }

  /** `POST /virtualNetworkGateways/{name}/setvpnclientipsecparameters` — set P2S IPSec policy. */
  async setVpnClientIpsecParameters(
    params: VirtualNetworkGatewayParams,
    body: VpnClientIPsecParameters,
    options: RequestOptions = {}
  ): Promise<VpnClientIPsecParameters> {
    return this.request(
      "POST",
      GATEWAY_SET_IPSEC_PARAMS_PATH,
      this.scope(params, {
        resourceGroupName: params.resourceGroupName,
        virtualNetworkGatewayName: params.virtualNetworkGatewayName,
      }),
      {},
      body,
      options
    );
  }

  /** `POST /virtualNetworkGateways/{name}/supportedvpndevices` — supported VPN device XML. */
  async supportedVpnDevices(params: VirtualNetworkGatewayParams, options: RequestOptions = {}): Promise<string> {
    return this.request(
      "POST",
      GATEWAY_SUPPORTED_DEVICES_PATH,
      this.scope(params, {
        resourceGroupName: params.resourceGroupName,
        virtualNetworkGatewayName: params.virtualNetworkGatewayName,
      }),
      {},
      undefined,
      options,
      "text"
    );
  }

  // --- Transport --------------------------------------------------------

  private async request<T>(
    method: string,
    template: string,
    pathArgs: PathArgs,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions,
    mode: BodyMode = "json"
  ): Promise<T> {
    const path = fillPath(template, pathArgs);
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
    const payload = body === undefined ? undefined : JSON.stringify(body);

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
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, mode);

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
        if (attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new AzureClient(options)`. */
export function createClient(options: ClientOptions = {}): AzureClient {
  return new AzureClient(options);
}
