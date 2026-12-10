/**
 * Zero-dependency TypeScript SDK for the Azure Network Management API
 * (virtual network gateways, `2019-08-01`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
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

/** 100% of the operations defined in the OpenAPI document (36 operations). */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: CONNECTIONS, operationId: "VirtualNetworkGatewayConnections_List" },
  { method: "DELETE", path: CONNECTION, operationId: "VirtualNetworkGatewayConnections_Delete" },
  { method: "GET", path: CONNECTION, operationId: "VirtualNetworkGatewayConnections_Get" },
  { method: "PATCH", path: CONNECTION, operationId: "VirtualNetworkGatewayConnections_UpdateTags" },
  { method: "PUT", path: CONNECTION, operationId: "VirtualNetworkGatewayConnections_CreateOrUpdate" },
  { method: "GET", path: `${CONNECTION}/sharedkey`, operationId: "VirtualNetworkGatewayConnections_GetSharedKey" },
  { method: "PUT", path: `${CONNECTION}/sharedkey`, operationId: "VirtualNetworkGatewayConnections_SetSharedKey" },
  { method: "POST", path: `${CONNECTION}/sharedkey/reset`, operationId: "VirtualNetworkGatewayConnections_ResetSharedKey" },
  { method: "POST", path: `${CONNECTION}/startPacketCapture`, operationId: "VirtualNetworkGatewayConnections_StartPacketCapture" },
  { method: "POST", path: `${CONNECTION}/stopPacketCapture`, operationId: "VirtualNetworkGatewayConnections_StopPacketCapture" },
  { method: "POST", path: `${CONNECTION}/vpndeviceconfigurationscript`, operationId: "VirtualNetworkGateways_VpnDeviceConfigurationScript" },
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
  { method: "POST", path: `${GATEWAY}/generatevpnclientpackage`, operationId: "VirtualNetworkGateways_Generatevpnclientpackage" },
  { method: "POST", path: `${GATEWAY}/generatevpnprofile`, operationId: "VirtualNetworkGateways_GenerateVpnProfile" },
  { method: "POST", path: `${GATEWAY}/getAdvertisedRoutes`, operationId: "VirtualNetworkGateways_GetAdvertisedRoutes" },
  { method: "POST", path: `${GATEWAY}/getBgpPeerStatus`, operationId: "VirtualNetworkGateways_GetBgpPeerStatus" },
  { method: "POST", path: `${GATEWAY}/getLearnedRoutes`, operationId: "VirtualNetworkGateways_GetLearnedRoutes" },
  { method: "POST", path: `${GATEWAY}/getVpnClientConnectionHealth`, operationId: "VirtualNetworkGateways_GetVpnclientConnectionHealth" },
  { method: "POST", path: `${GATEWAY}/getvpnclientipsecparameters`, operationId: "VirtualNetworkGateways_GetVpnclientIpsecParameters" },
  { method: "POST", path: `${GATEWAY}/getvpnprofilepackageurl`, operationId: "VirtualNetworkGateways_GetVpnProfilePackageUrl" },
  { method: "POST", path: `${GATEWAY}/reset`, operationId: "VirtualNetworkGateways_Reset" },
  { method: "POST", path: `${GATEWAY}/resetvpnclientsharedkey`, operationId: "VirtualNetworkGateways_ResetVpnClientSharedKey" },
  { method: "POST", path: `${GATEWAY}/setvpnclientipsecparameters`, operationId: "VirtualNetworkGateways_SetVpnclientIpsecParameters" },
  { method: "POST", path: `${GATEWAY}/startPacketCapture`, operationId: "VirtualNetworkGateways_StartPacketCapture" },
  { method: "POST", path: `${GATEWAY}/stopPacketCapture`, operationId: "VirtualNetworkGateways_StopPacketCapture" },
  { method: "POST", path: `${GATEWAY}/supportedvpndevices`, operationId: "VirtualNetworkGateways_SupportedVpnDevices" },
];

/** JSON-compatible value produced by the Azure REST API. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Common Azure resource envelope. */
export interface AzureResource {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  etag?: string;
  tags?: Record<string, string>;
  properties?: Record<string, JsonValue>;
}

/** Paginated Azure list envelope. */
export interface ListResult<T> {
  value?: T[];
  nextLink?: string;
}

/** Tags payload accepted by the PATCH operations. */
export interface TagsObject {
  tags?: Record<string, string>;
}

/** Shared key value returned by the shared key operations. */
export interface ConnectionSharedKey {
  id?: string;
  value: string;
}

/** Shared key reset payload. */
export interface ConnectionResetSharedKey {
  keyLength: number;
}

/** A single learned/advertised gateway route. */
export interface GatewayRoute {
  asPath?: string;
  localAddress?: string;
  network?: string;
  nextHop?: string;
  origin?: string;
  sourcePeer?: string;
  weight?: number;
}

/** Route list envelope. */
export interface GatewayRouteListResult {
  value?: GatewayRoute[];
}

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

/** BGP peer status envelope. */
export interface BgpPeerStatusListResult {
  value?: BgpPeerStatus[];
}

/** IKE/IPsec parameters for the P2S client. */
export interface VpnClientIPsecParameters {
  saLifeTimeSeconds: number;
  saDataSizeKilobytes: number;
  ipsecEncryption: string;
  ipsecIntegrity: string;
  ikeEncryption: string;
  ikeIntegrity: string;
  dhGroup: string;
  pfsGroup: string;
}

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

/** VPN client connection health envelope. */
export interface VpnClientConnectionHealthDetailListResult {
  value?: VpnClientConnectionHealthDetail[];
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Azure API version, defaults to `2019-08-01`. */
  apiVersion?: string;
  /** Bearer token sent as the `Authorization` header. */
  bearerToken?: string;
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

/** Per-call options shared by every SDK method. */
export interface RequestOptions {
  signal?: AbortSignal;
  apiVersion?: string;
  query?: Record<string, QueryValue>;
}

/** Subscription + resource group scope shared by every operation. */
export interface Scope {
  subscriptionId: string;
  resourceGroupName: string;
}

/** Scope of the virtual network gateway connection operations. */
export interface ConnectionScope extends Scope {
  virtualNetworkGatewayConnectionName: string;
}

/** Scope of the local network gateway operations. */
export interface LocalNetworkGatewayScope extends Scope {
  localNetworkGatewayName: string;
}

/** Scope of the virtual network gateway operations. */
export interface VirtualNetworkGatewayScope extends Scope {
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
const DEFAULT_API_VERSION = "2019-08-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizeSegment(key: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  if (value.includes("/") || value.includes("\\") || value.includes("..") || /[\u0000-\u001f]/.test(value)) {
    throw new Error(`Invalid path parameter: ${key}`);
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

function scopePath(template: string, values: Record<string, string>): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match: string, key: string) => {
    const value = values[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return sanitizeSegment(key, value);
  });
}

function scopeValues(scope: Scope): Record<string, string> {
  const values: Record<string, string> = {
    subscriptionId: scope.subscriptionId,
    resourceGroupName: scope.resourceGroupName,
  };
  for (const [key, value] of Object.entries(scope)) {
    if (typeof value === "string") {
      values[key] = value;
    }
  }
  return values;
}

/**
 * Typed client for the Azure Network Management API.
 *
 * @example
 * const client = new OrchidClient({ bearerToken: process.env.AZURE_TOKEN });
 * const gateways = await client.listVirtualNetworkGateways({ subscriptionId, resourceGroupName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly bearerToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.bearerToken = options.bearerToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build an absolute URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    if (!base.startsWith("https://") && !base.startsWith("http://")) {
      throw new Error(`Unsupported protocol for base URL: ${base}`);
    }
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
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

  // ---------------------------------------------------------------- connections

  /** `GET /connections` — list the connection resources of a resource group. */
  listVirtualNetworkGatewayConnections(
    scope: Scope,
    options: RequestOptions = {}
  ): Promise<ListResult<AzureResource>> {
    return this.request("GET", CONNECTIONS, scope, options);
  }

  /** `DELETE /connections/{name}`. */
  deleteVirtualNetworkGatewayConnection(
    scope: ConnectionScope,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request("DELETE", CONNECTION, scope, options);
  }

  /** `GET /connections/{name}`. */
  getVirtualNetworkGatewayConnection(
    scope: ConnectionScope,
    options: RequestOptions = {}
  ): Promise<AzureResource> {
    return this.request("GET", CONNECTION, scope, options);
  }

  /** `PATCH /connections/{name}` — update connection tags. */
  updateVirtualNetworkGatewayConnectionTags(
    scope: ConnectionScope,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<AzureResource> {
    return this.request("PATCH", CONNECTION, scope, options, body);
  }

  /** `PUT /connections/{name}`. */
  createOrUpdateVirtualNetworkGatewayConnection(
    scope: ConnectionScope,
    body: AzureResource,
    options: RequestOptions = {}
  ): Promise<AzureResource> {
    return this.request("PUT", CONNECTION, scope, options, body);
  }

  /** `GET /connections/{name}/sharedkey`. */
  getVirtualNetworkGatewayConnectionSharedKey(
    scope: ConnectionScope,
    options: RequestOptions = {}
  ): Promise<ConnectionSharedKey> {
    return this.request("GET", `${CONNECTION}/sharedkey`, scope, options);
  }

  /** `PUT /connections/{name}/sharedkey`. */
  setVirtualNetworkGatewayConnectionSharedKey(
    scope: ConnectionScope,
    body: ConnectionSharedKey,
    options: RequestOptions = {}
  ): Promise<ConnectionSharedKey> {
    return this.request("PUT", `${CONNECTION}/sharedkey`, scope, options, body);
  }

  /** `POST /connections/{name}/sharedkey/reset`. */
  resetVirtualNetworkGatewayConnectionSharedKey(
    scope: ConnectionScope,
    body: ConnectionResetSharedKey,
    options: RequestOptions = {}
  ): Promise<ConnectionResetSharedKey> {
    return this.request("POST", `${CONNECTION}/sharedkey/reset`, scope, options, body);
  }

  /** `POST /connections/{name}/startPacketCapture`. */
  startVirtualNetworkGatewayConnectionPacketCapture(
    scope: ConnectionScope,
    body: Record<string, unknown> = {},
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request("POST", `${CONNECTION}/startPacketCapture`, scope, options, body);
  }

  /** `POST /connections/{name}/stopPacketCapture`. */
  stopVirtualNetworkGatewayConnectionPacketCapture(
    scope: ConnectionScope,
    body: Record<string, unknown>,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request("POST", `${CONNECTION}/stopPacketCapture`, scope, options, body);
  }

  /** `POST /connections/{name}/vpndeviceconfigurationscript`. */
  vpnDeviceConfigurationScript(
    scope: ConnectionScope,
    body: Record<string, unknown>,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request("POST", `${CONNECTION}/vpndeviceconfigurationscript`, scope, options, body);
  }

  // --------------------------------------------------------- local gateways

  /** `GET /localNetworkGateways`. */
  listLocalNetworkGateways(scope: Scope, options: RequestOptions = {}): Promise<ListResult<AzureResource>> {
    return this.request("GET", LOCAL_GATEWAYS, scope, options);
  }

  /** `DELETE /localNetworkGateways/{name}`. */
  deleteLocalNetworkGateway(scope: LocalNetworkGatewayScope, options: RequestOptions = {}): Promise<void> {
    return this.request("DELETE", LOCAL_GATEWAY, scope, options);
  }

  /** `GET /localNetworkGateways/{name}`. */
  getLocalNetworkGateway(scope: LocalNetworkGatewayScope, options: RequestOptions = {}): Promise<AzureResource> {
    return this.request("GET", LOCAL_GATEWAY, scope, options);
  }

  /** `PATCH /localNetworkGateways/{name}`. */
  updateLocalNetworkGatewayTags(
    scope: LocalNetworkGatewayScope,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<AzureResource> {
    return this.request("PATCH", LOCAL_GATEWAY, scope, options, body);
  }

  /** `PUT /localNetworkGateways/{name}`. */
  createOrUpdateLocalNetworkGateway(
    scope: LocalNetworkGatewayScope,
    body: AzureResource,
    options: RequestOptions = {}
  ): Promise<AzureResource> {
    return this.request("PUT", LOCAL_GATEWAY, scope, options, body);
  }

  // ------------------------------------------------------ virtual gateways

  /** `GET /virtualNetworkGateways`. */
  listVirtualNetworkGateways(scope: Scope, options: RequestOptions = {}): Promise<ListResult<AzureResource>> {
    return this.request("GET", GATEWAYS, scope, options);
  }

  /** `DELETE /virtualNetworkGateways/{name}`. */
  deleteVirtualNetworkGateway(scope: VirtualNetworkGatewayScope, options: RequestOptions = {}): Promise<void> {
    return this.request("DELETE", GATEWAY, scope, options);
  }

  /** `GET /virtualNetworkGateways/{name}`. */
  getVirtualNetworkGateway(
    scope: VirtualNetworkGatewayScope,
    options: RequestOptions = {}
  ): Promise<AzureResource> {
    return this.request("GET", GATEWAY, scope, options);
  }

  /** `PATCH /virtualNetworkGateways/{name}`. */
  updateVirtualNetworkGatewayTags(
    scope: VirtualNetworkGatewayScope,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<AzureResource> {
    return this.request("PATCH", GATEWAY, scope, options, body);
  }

  /** `PUT /virtualNetworkGateways/{name}`. */
  createOrUpdateVirtualNetworkGateway(
    scope: VirtualNetworkGatewayScope,
    body: AzureResource,
    options: RequestOptions = {}
  ): Promise<AzureResource> {
    return this.request("PUT", GATEWAY, scope, options, body);
  }

  /** `GET /virtualNetworkGateways/{name}/connections`. */
  listConnectionsOfVirtualNetworkGateway(
    scope: VirtualNetworkGatewayScope,
    options: RequestOptions = {}
  ): Promise<ListResult<AzureResource>> {
    return this.request("GET", `${GATEWAY}/connections`, scope, options);
  }

  /** `POST /virtualNetworkGateways/{name}/generatevpnclientpackage`. */
  generateVpnClientPackage(
    scope: VirtualNetworkGatewayScope,
    body: Record<string, unknown>,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request("POST", `${GATEWAY}/generatevpnclientpackage`, scope, options, body);
  }

  /** `POST /virtualNetworkGateways/{name}/generatevpnprofile`. */
  generateVpnProfile(
    scope: VirtualNetworkGatewayScope,
    body: Record<string, unknown>,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request("POST", `${GATEWAY}/generatevpnprofile`, scope, options, body);
  }

  /** `POST /virtualNetworkGateways/{name}/getAdvertisedRoutes`. */
  getAdvertisedRoutes(
    scope: VirtualNetworkGatewayScope,
    peer: string,
    options: RequestOptions = {}
  ): Promise<GatewayRouteListResult> {
    return this.request("POST", `${GATEWAY}/getAdvertisedRoutes`, scope, {
      ...options,
      query: { peer, ...options.query },
    });
  }

  /** `POST /virtualNetworkGateways/{name}/getBgpPeerStatus`. */
  getBgpPeerStatus(
    scope: VirtualNetworkGatewayScope,
    options: RequestOptions = {}
  ): Promise<BgpPeerStatusListResult> {
    return this.request("POST", `${GATEWAY}/getBgpPeerStatus`, scope, options);
  }

  /** `POST /virtualNetworkGateways/{name}/getLearnedRoutes`. */
  getLearnedRoutes(
    scope: VirtualNetworkGatewayScope,
    options: RequestOptions = {}
  ): Promise<GatewayRouteListResult> {
    return this.request("POST", `${GATEWAY}/getLearnedRoutes`, scope, options);
  }

  /** `POST /virtualNetworkGateways/{name}/getVpnClientConnectionHealth`. */
  getVpnClientConnectionHealth(
    scope: VirtualNetworkGatewayScope,
    options: RequestOptions = {}
  ): Promise<VpnClientConnectionHealthDetailListResult> {
    return this.request("POST", `${GATEWAY}/getVpnClientConnectionHealth`, scope, options);
  }

  /** `POST /virtualNetworkGateways/{name}/getvpnclientipsecparameters`. */
  getVpnClientIpsecParameters(
    scope: VirtualNetworkGatewayScope,
    options: RequestOptions = {}
  ): Promise<VpnClientIPsecParameters> {
    return this.request("POST", `${GATEWAY}/getvpnclientipsecparameters`, scope, options);
  }

  /** `POST /virtualNetworkGateways/{name}/getvpnprofilepackageurl`. */
  getVpnProfilePackageUrl(
    scope: VirtualNetworkGatewayScope,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request("POST", `${GATEWAY}/getvpnprofilepackageurl`, scope, options);
  }

  /** `POST /virtualNetworkGateways/{name}/reset`. */
  resetVirtualNetworkGateway(
    scope: VirtualNetworkGatewayScope,
    options: RequestOptions = {}
  ): Promise<AzureResource> {
    return this.request("POST", `${GATEWAY}/reset`, scope, options);
  }

  /** `POST /virtualNetworkGateways/{name}/resetvpnclientsharedkey`. */
  resetVpnClientSharedKey(scope: VirtualNetworkGatewayScope, options: RequestOptions = {}): Promise<void> {
    return this.request("POST", `${GATEWAY}/resetvpnclientsharedkey`, scope, options);
  }

  /** `POST /virtualNetworkGateways/{name}/setvpnclientipsecparameters`. */
  setVpnClientIpsecParameters(
    scope: VirtualNetworkGatewayScope,
    body: VpnClientIPsecParameters,
    options: RequestOptions = {}
  ): Promise<VpnClientIPsecParameters> {
    return this.request("POST", `${GATEWAY}/setvpnclientipsecparameters`, scope, options, body);
  }

  /** `POST /virtualNetworkGateways/{name}/startPacketCapture`. */
  startVirtualNetworkGatewayPacketCapture(
    scope: VirtualNetworkGatewayScope,
    body: Record<string, unknown> = {},
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request("POST", `${GATEWAY}/startPacketCapture`, scope, options, body);
  }

  /** `POST /virtualNetworkGateways/{name}/stopPacketCapture`. */
  stopVirtualNetworkGatewayPacketCapture(
    scope: VirtualNetworkGatewayScope,
    body: Record<string, unknown>,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request("POST", `${GATEWAY}/stopPacketCapture`, scope, options, body);
  }

  /** `POST /virtualNetworkGateways/{name}/supportedvpndevices`. */
  supportedVpnDevices(scope: VirtualNetworkGatewayScope, options: RequestOptions = {}): Promise<string> {
    return this.request("POST", `${GATEWAY}/supportedvpndevices`, scope, options);
  }

  // ------------------------------------------------------------------- engine

  private async request<T>(
    method: string,
    template: string,
    scope: Scope,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const path = scopePath(template, scopeValues(scope));
    const query: Record<string, QueryValue> = {
      "api-version": options.apiVersion ?? this.apiVersion,
      ...options.query,
    };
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
        if (this.bearerToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.bearerToken)}`);
        }
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
          body: body === undefined ? undefined : JSON.stringify(body),
        });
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
