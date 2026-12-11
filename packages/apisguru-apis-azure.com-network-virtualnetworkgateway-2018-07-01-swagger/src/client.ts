/**
 * Zero-dependency TypeScript SDK for the Azure Network Virtual Network Gateway
 * resource provider
 * (`apisguru-apis-azure.com-network-virtualnetworkgateway-2018-07-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** HTTP methods supported by this SDK. */
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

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

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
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

/** A JSON object as returned by the ARM resource provider. */
export type JsonObject = { [key: string]: unknown };

/** Parameters shared by every resource-group scoped operation. */
export interface ScopeParams {
  subscriptionId: string;
  resourceGroupName: string;
  apiVersion?: string;
}

/** Parameters of an operation scoped to one gateway connection. */
export interface ConnectionParams extends ScopeParams {
  virtualNetworkGatewayConnectionName: string;
}

/** Parameters of an operation scoped to one local network gateway. */
export interface LocalGatewayParams extends ScopeParams {
  localNetworkGatewayName: string;
}

/** Parameters of an operation scoped to one virtual network gateway. */
export interface GatewayParams extends ScopeParams {
  virtualNetworkGatewayName: string;
}

/** A common ARM resource envelope. */
export interface AzureResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly etag?: string;
  readonly tags?: Record<string, string>;
  readonly properties?: JsonObject;
}

/** Tags payload accepted by the PATCH operations. */
export interface TagsObject {
  tags?: Record<string, string>;
}

/** A virtual network gateway connection resource. */
export interface VirtualNetworkGatewayConnection extends AzureResource {
  readonly properties?: JsonObject;
}

/** A local network gateway resource. */
export interface LocalNetworkGateway extends AzureResource {
  readonly properties?: JsonObject;
}

/** A virtual network gateway resource. */
export interface VirtualNetworkGateway extends AzureResource {
  readonly properties?: JsonObject;
}

/** A connection entity returned by the gateway connections listing. */
export interface VirtualNetworkGatewayConnectionListEntity extends AzureResource {
  readonly properties?: JsonObject;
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

/** Paged list of virtual network gateways. */
export interface VirtualNetworkGatewayListResult {
  readonly value?: readonly VirtualNetworkGateway[];
  readonly nextLink?: string;
}

/** Paged list of gateway connection entities. */
export interface VirtualNetworkGatewayListConnectionsResult {
  readonly value?: readonly VirtualNetworkGatewayConnectionListEntity[];
  readonly nextLink?: string;
}

/** Shared key of a virtual network gateway connection. */
export interface ConnectionSharedKey {
  readonly id?: string;
  readonly value: string;
}

/** Request payload that resets a connection shared key. */
export interface ConnectionResetSharedKey {
  readonly keyLength: number;
}

/** One gateway route entry. */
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
  readonly value?: readonly GatewayRoute[];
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

/** Response for the BGP peer status call. */
export interface BgpPeerStatusListResult {
  readonly value?: readonly BgpPeerStatus[];
}

/** IPSec parameters for a P2S connection. */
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

/** Parameters for VPN client package generation. */
export interface VpnClientParameters {
  authenticationMethod?: "EAPTLS" | "EAPMSCHAPv2";
  clientRootCertificates?: string[];
  processorArchitecture?: "Amd64" | "X86";
  radiusServerAuthCertificate?: string;
}

/** Parameters for VPN device configuration script generation. */
export interface VpnDeviceScriptParameters {
  deviceFamily?: string;
  firmwareVersion?: string;
  vendor?: string;
}

const CONNECTIONS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections";
const CONNECTION = `${CONNECTIONS}/{virtualNetworkGatewayConnectionName}`;
const LOCAL_GATEWAYS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways";
const LOCAL_GATEWAY = `${LOCAL_GATEWAYS}/{localNetworkGatewayName}`;
const GATEWAYS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways";
const GATEWAY = `${GATEWAYS}/{virtualNetworkGatewayName}`;

/** 100% of the operations defined in the OpenAPI document (30 operations). */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: CONNECTIONS, operationId: "VirtualNetworkGatewayConnections_List" },
  { method: "DELETE", path: CONNECTION, operationId: "VirtualNetworkGatewayConnections_Delete" },
  { method: "GET", path: CONNECTION, operationId: "VirtualNetworkGatewayConnections_Get" },
  { method: "PATCH", path: CONNECTION, operationId: "VirtualNetworkGatewayConnections_UpdateTags" },
  { method: "PUT", path: CONNECTION, operationId: "VirtualNetworkGatewayConnections_CreateOrUpdate" },
  {
    method: "GET",
    path: `${CONNECTION}/sharedkey`,
    operationId: "VirtualNetworkGatewayConnections_GetSharedKey",
  },
  {
    method: "PUT",
    path: `${CONNECTION}/sharedkey`,
    operationId: "VirtualNetworkGatewayConnections_SetSharedKey",
  },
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
  {
    method: "GET",
    path: `${GATEWAY}/connections`,
    operationId: "VirtualNetworkGateways_ListConnections",
  },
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
    path: `${GATEWAY}/getvpnclientipsecparameters`,
    operationId: "VirtualNetworkGateways_GetVpnclientIpsecParameters",
  },
  {
    method: "POST",
    path: `${GATEWAY}/getvpnprofilepackageurl`,
    operationId: "VirtualNetworkGateways_GetVpnProfilePackageUrl",
  },
  { method: "POST", path: `${GATEWAY}/reset`, operationId: "VirtualNetworkGateways_Reset" },
  {
    method: "POST",
    path: `${GATEWAY}/setvpnclientipsecparameters`,
    operationId: "VirtualNetworkGateways_SetVpnclientIpsecParameters",
  },
  {
    method: "POST",
    path: `${GATEWAY}/supportedvpndevices`,
    operationId: "VirtualNetworkGateways_SupportedVpnDevices",
  },
];

/** Extra query parameters accepted by individual operations. */
export type ExtraQuery = Record<string, QueryValue>;

/** Error thrown for non-2xx responses. */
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
const DEFAULT_API_VERSION = "2018-07-01";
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

function parseBody(text: string): unknown {
  const trimmed = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  if (trimmed.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(trimmed);
  } catch {
    return text;
  }
}

/** `true` when the caller already aborted, checked without narrowing tricks. */
function isAborted(signal: AbortSignal | undefined): boolean {
  return signal !== undefined && signal.aborted;
}

/**
 * Typed client for the Azure Network Virtual Network Gateway provider.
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
    this.fetchFn = options.fetch ?? ((input, init) => globalThis.fetch(input, init));
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.username !== "" || url.password !== "") {
      throw new Error("Credentials in URL are not allowed");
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

  private scope(params: ScopeParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Network"
    );
  }

  private connectionPath(params: ConnectionParams): string {
    const name = encodeSegment(
      params.virtualNetworkGatewayConnectionName,
      "virtualNetworkGatewayConnectionName"
    );
    return `${this.scope(params)}/connections/${name}`;
  }

  private localGatewayPath(params: LocalGatewayParams): string {
    const name = encodeSegment(params.localNetworkGatewayName, "localNetworkGatewayName");
    return `${this.scope(params)}/localNetworkGateways/${name}`;
  }

  private gatewayPath(params: GatewayParams): string {
    const name = encodeSegment(params.virtualNetworkGatewayName, "virtualNetworkGatewayName");
    return `${this.scope(params)}/virtualNetworkGateways/${name}`;
  }

  /**
   * Single transport seam for every request: subclasses may narrow it (for
   * example to refuse hostile paths) without duplicating the retry loop.
   */
  protected send(
    method: string,
    url: URL,
    headers: Headers,
    body: string | undefined,
    signal: AbortSignal
  ): Promise<Response> {
    const init: RequestInit = { method, headers, signal };
    if (body !== undefined) {
      init.body = body;
    }
    return this.fetchFn(url, init);
  }

  private async request<T>(
    method: HttpMethod,
    path: string,
    apiVersion: string | undefined,
    body: unknown,
    options: RequestOptions,
    extraQuery: ExtraQuery = {}
  ): Promise<T> {
    const url = this.buildUrl(path, { "api-version": apiVersion ?? this.apiVersion, ...extraQuery });
    const callerSignal = options.signal;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (isAborted(callerSignal)) {
        throw new Error(`Request aborted: ${method} ${path}`);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      callerSignal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.send(method, url, headers, payload, controller.signal);
        const parsed = parseBody(await response.text());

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
        if (isAborted(callerSignal)) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        callerSignal?.removeEventListener("abort", forwardAbort);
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

  /** `GET .../connections` — list every gateway connection in a resource group. */
  async virtualNetworkGatewayConnectionsList(
    params: ScopeParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayConnectionListResult> {
    return this.request(
      "GET",
      `${this.scope(params)}/connections`,
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `GET .../connections/{name}` — get one gateway connection. */
  async virtualNetworkGatewayConnectionsGet(
    params: ConnectionParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayConnection> {
    return this.request("GET", this.connectionPath(params), params.apiVersion, undefined, options);
  }

  /** `PUT .../connections/{name}` — create or update a gateway connection. */
  async virtualNetworkGatewayConnectionsCreateOrUpdate(
    params: ConnectionParams & { body: VirtualNetworkGatewayConnection },
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayConnection> {
    return this.request(
      "PUT",
      this.connectionPath(params),
      params.apiVersion,
      params.body,
      options
    );
  }

  /** `PATCH .../connections/{name}` — update the tags of a gateway connection. */
  async virtualNetworkGatewayConnectionsUpdateTags(
    params: ConnectionParams & { body: TagsObject },
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayConnection> {
    return this.request(
      "PATCH",
      this.connectionPath(params),
      params.apiVersion,
      params.body,
      options
    );
  }

  /** `DELETE .../connections/{name}` — delete a gateway connection. */
  async virtualNetworkGatewayConnectionsDelete(
    params: ConnectionParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request(
      "DELETE",
      this.connectionPath(params),
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `GET .../connections/{name}/sharedkey` — read the connection shared key. */
  async virtualNetworkGatewayConnectionsGetSharedKey(
    params: ConnectionParams,
    options: RequestOptions = {}
  ): Promise<ConnectionSharedKey> {
    return this.request(
      "GET",
      `${this.connectionPath(params)}/sharedkey`,
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `PUT .../connections/{name}/sharedkey` — set the connection shared key. */
  async virtualNetworkGatewayConnectionsSetSharedKey(
    params: ConnectionParams & { body: ConnectionSharedKey },
    options: RequestOptions = {}
  ): Promise<ConnectionSharedKey> {
    return this.request(
      "PUT",
      `${this.connectionPath(params)}/sharedkey`,
      params.apiVersion,
      params.body,
      options
    );
  }

  /** `POST .../connections/{name}/sharedkey/reset` — reset the connection shared key. */
  async virtualNetworkGatewayConnectionsResetSharedKey(
    params: ConnectionParams & { body: ConnectionResetSharedKey },
    options: RequestOptions = {}
  ): Promise<ConnectionResetSharedKey> {
    return this.request(
      "POST",
      `${this.connectionPath(params)}/sharedkey/reset`,
      params.apiVersion,
      params.body,
      options
    );
  }

  /** `POST .../connections/{name}/vpndeviceconfigurationscript` — render a device script. */
  async virtualNetworkGatewaysVpnDeviceConfigurationScript(
    params: ConnectionParams & { body: VpnDeviceScriptParameters },
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request(
      "POST",
      `${this.connectionPath(params)}/vpndeviceconfigurationscript`,
      params.apiVersion,
      params.body,
      options
    );
  }

  /** `GET .../localNetworkGateways` — list local network gateways in a resource group. */
  async localNetworkGatewaysList(
    params: ScopeParams,
    options: RequestOptions = {}
  ): Promise<LocalNetworkGatewayListResult> {
    return this.request(
      "GET",
      `${this.scope(params)}/localNetworkGateways`,
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `GET .../localNetworkGateways/{name}` — get one local network gateway. */
  async localNetworkGatewaysGet(
    params: LocalGatewayParams,
    options: RequestOptions = {}
  ): Promise<LocalNetworkGateway> {
    return this.request("GET", this.localGatewayPath(params), params.apiVersion, undefined, options);
  }

  /** `PUT .../localNetworkGateways/{name}` — create or update a local network gateway. */
  async localNetworkGatewaysCreateOrUpdate(
    params: LocalGatewayParams & { body: LocalNetworkGateway },
    options: RequestOptions = {}
  ): Promise<LocalNetworkGateway> {
    return this.request(
      "PUT",
      this.localGatewayPath(params),
      params.apiVersion,
      params.body,
      options
    );
  }

  /** `PATCH .../localNetworkGateways/{name}` — update local network gateway tags. */
  async localNetworkGatewaysUpdateTags(
    params: LocalGatewayParams & { body: TagsObject },
    options: RequestOptions = {}
  ): Promise<LocalNetworkGateway> {
    return this.request(
      "PATCH",
      this.localGatewayPath(params),
      params.apiVersion,
      params.body,
      options
    );
  }

  /** `DELETE .../localNetworkGateways/{name}` — delete a local network gateway. */
  async localNetworkGatewaysDelete(
    params: LocalGatewayParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request(
      "DELETE",
      this.localGatewayPath(params),
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `GET .../virtualNetworkGateways` — list virtual network gateways in a resource group. */
  async virtualNetworkGatewaysList(
    params: ScopeParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayListResult> {
    return this.request(
      "GET",
      `${this.scope(params)}/virtualNetworkGateways`,
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `GET .../virtualNetworkGateways/{name}` — get one virtual network gateway. */
  async virtualNetworkGatewaysGet(
    params: GatewayParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGateway> {
    return this.request("GET", this.gatewayPath(params), params.apiVersion, undefined, options);
  }

  /** `PUT .../virtualNetworkGateways/{name}` — create or update a gateway. */
  async virtualNetworkGatewaysCreateOrUpdate(
    params: GatewayParams & { body: VirtualNetworkGateway },
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGateway> {
    return this.request("PUT", this.gatewayPath(params), params.apiVersion, params.body, options);
  }

  /** `PATCH .../virtualNetworkGateways/{name}` — update gateway tags. */
  async virtualNetworkGatewaysUpdateTags(
    params: GatewayParams & { body: TagsObject },
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGateway> {
    return this.request("PATCH", this.gatewayPath(params), params.apiVersion, params.body, options);
  }

  /** `DELETE .../virtualNetworkGateways/{name}` — delete a gateway. */
  async virtualNetworkGatewaysDelete(
    params: GatewayParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request("DELETE", this.gatewayPath(params), params.apiVersion, undefined, options);
  }

  /** `GET .../virtualNetworkGateways/{name}/connections` — list gateway connections. */
  async virtualNetworkGatewaysListConnections(
    params: GatewayParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayListConnectionsResult> {
    return this.request(
      "GET",
      `${this.gatewayPath(params)}/connections`,
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `POST .../virtualNetworkGateways/{name}/generatevpnclientpackage` — build a VPN client package. */
  async virtualNetworkGatewaysGeneratevpnclientpackage(
    params: GatewayParams & { body: VpnClientParameters },
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request(
      "POST",
      `${this.gatewayPath(params)}/generatevpnclientpackage`,
      params.apiVersion,
      params.body,
      options
    );
  }

  /** `POST .../virtualNetworkGateways/{name}/generatevpnprofile` — generate the VPN profile. */
  async virtualNetworkGatewaysGenerateVpnProfile(
    params: GatewayParams & { body: VpnClientParameters },
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request(
      "POST",
      `${this.gatewayPath(params)}/generatevpnprofile`,
      params.apiVersion,
      params.body,
      options
    );
  }

  /** `POST .../virtualNetworkGateways/{name}/getAdvertisedRoutes` — routes advertised to a peer. */
  async virtualNetworkGatewaysGetAdvertisedRoutes(
    params: GatewayParams & { peer: string },
    options: RequestOptions = {}
  ): Promise<GatewayRouteListResult> {
    return this.request(
      "POST",
      `${this.gatewayPath(params)}/getAdvertisedRoutes`,
      params.apiVersion,
      undefined,
      options,
      { peer: params.peer }
    );
  }

  /** `POST .../virtualNetworkGateways/{name}/getBgpPeerStatus` — status of all BGP peers. */
  async virtualNetworkGatewaysGetBgpPeerStatus(
    params: GatewayParams & { peer?: string },
    options: RequestOptions = {}
  ): Promise<BgpPeerStatusListResult> {
    return this.request(
      "POST",
      `${this.gatewayPath(params)}/getBgpPeerStatus`,
      params.apiVersion,
      undefined,
      options,
      { peer: params.peer }
    );
  }

  /** `POST .../virtualNetworkGateways/{name}/getLearnedRoutes` — routes learned by the gateway. */
  async virtualNetworkGatewaysGetLearnedRoutes(
    params: GatewayParams,
    options: RequestOptions = {}
  ): Promise<GatewayRouteListResult> {
    return this.request(
      "POST",
      `${this.gatewayPath(params)}/getLearnedRoutes`,
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `POST .../virtualNetworkGateways/{name}/getvpnclientipsecparameters` — read P2S IPSec policy. */
  async virtualNetworkGatewaysGetVpnclientIpsecParameters(
    params: GatewayParams,
    options: RequestOptions = {}
  ): Promise<VpnClientIPsecParameters> {
    return this.request(
      "POST",
      `${this.gatewayPath(params)}/getvpnclientipsecparameters`,
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `POST .../virtualNetworkGateways/{name}/getvpnprofilepackageurl` — pre-generated profile URL. */
  async virtualNetworkGatewaysGetVpnProfilePackageUrl(
    params: GatewayParams,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request(
      "POST",
      `${this.gatewayPath(params)}/getvpnprofilepackageurl`,
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `POST .../virtualNetworkGateways/{name}/reset` — reset the primary gateway instance. */
  async virtualNetworkGatewaysReset(
    params: GatewayParams & { gatewayVip?: string },
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGateway> {
    return this.request(
      "POST",
      `${this.gatewayPath(params)}/reset`,
      params.apiVersion,
      undefined,
      options,
      { gatewayVip: params.gatewayVip }
    );
  }

  /** `POST .../virtualNetworkGateways/{name}/setvpnclientipsecparameters` — set P2S IPSec policy. */
  async virtualNetworkGatewaysSetVpnclientIpsecParameters(
    params: GatewayParams & { body: VpnClientIPsecParameters },
    options: RequestOptions = {}
  ): Promise<VpnClientIPsecParameters> {
    return this.request(
      "POST",
      `${this.gatewayPath(params)}/setvpnclientipsecparameters`,
      params.apiVersion,
      params.body,
      options
    );
  }

  /** `POST .../virtualNetworkGateways/{name}/supportedvpndevices` — supported VPN devices XML. */
  async virtualNetworkGatewaysSupportedVpnDevices(
    params: GatewayParams,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request(
      "POST",
      `${this.gatewayPath(params)}/supportedvpndevices`,
      params.apiVersion,
      undefined,
      options
    );
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
