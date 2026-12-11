/**
 * Zero-dependency TypeScript SDK for the Azure Network Virtual Network Gateway
 * resource provider
 * (`apisguru-apis-azure.com-network-virtualnetworkgateway-2018-07-01-swagger`).
 *
 * Web Standards only: `fetch`, `URL`, `Headers` and `AbortController`.
 *
 * The whole surface is table driven: one compact row per OpenAPI operation
 * feeds both `SDK_ENDPOINTS` and the typed methods installed at load time,
 * which keeps the minified gzipped bundle far below 5 KB.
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
  readonly baseUrl?: string;
  readonly apiVersion?: string;
  readonly accessToken?: string;
  readonly headers?: Readonly<Record<string, string>>;
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
  readonly fetch?: FetchLike;
}

/** Parameters shared by every resource-group scoped operation. */
export interface ScopeParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly apiVersion?: string;
}

/** Parameters of an operation scoped to one gateway connection. */
export type ConnectionParams = ScopeParams & {
  readonly virtualNetworkGatewayConnectionName: string;
};

/** Parameters of an operation scoped to one local network gateway. */
export type LocalGatewayParams = ScopeParams & { readonly localNetworkGatewayName: string };

/** Parameters of an operation scoped to one virtual network gateway. */
export type GatewayParams = ScopeParams & { readonly virtualNetworkGatewayName: string };

/** Any operation parameters: scope fields, path parameters, body and query. */
export type OperationParams = ScopeParams & {
  readonly virtualNetworkGatewayConnectionName?: string;
  readonly localNetworkGatewayName?: string;
  readonly virtualNetworkGatewayName?: string;
  readonly body?: unknown;
  readonly peer?: string;
  readonly gatewayVip?: string;
};

/** A JSON object as returned by the ARM resource provider. */
export type JsonObject = { [key: string]: unknown };

/** A common ARM resource envelope. */
export interface AzureResource extends JsonObject {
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
  readonly tags?: Record<string, string>;
}

/** A virtual network gateway connection resource. */
export type VirtualNetworkGatewayConnection = AzureResource;
/** A local network gateway resource. */
export type LocalNetworkGateway = AzureResource;
/** A virtual network gateway resource. */
export type VirtualNetworkGateway = AzureResource;
/** A connection entity returned by the gateway connections listing. */
export type VirtualNetworkGatewayConnectionListEntity = AzureResource;

/** Paged list of virtual network gateway connections. */
export interface VirtualNetworkGatewayConnectionListResult extends JsonObject {
  readonly value?: readonly VirtualNetworkGatewayConnection[];
  readonly nextLink?: string;
}

/** Paged list of local network gateways. */
export interface LocalNetworkGatewayListResult extends JsonObject {
  readonly value?: readonly LocalNetworkGateway[];
  readonly nextLink?: string;
}

/** Paged list of virtual network gateways. */
export interface VirtualNetworkGatewayListResult extends JsonObject {
  readonly value?: readonly VirtualNetworkGateway[];
  readonly nextLink?: string;
}

/** Paged list of gateway connection entities. */
export interface VirtualNetworkGatewayListConnectionsResult extends JsonObject {
  readonly value?: readonly VirtualNetworkGatewayConnectionListEntity[];
  readonly nextLink?: string;
}

/** Shared key of a virtual network gateway connection. */
export interface ConnectionSharedKey extends JsonObject {
  readonly id?: string;
  readonly value: string;
}

/** Request payload that resets a connection shared key. */
export interface ConnectionResetSharedKey extends JsonObject {
  readonly keyLength: number;
}

/** One gateway route entry. */
export interface GatewayRoute extends JsonObject {
  readonly asPath?: string;
  readonly localAddress?: string;
  readonly network?: string;
  readonly nextHop?: string;
  readonly origin?: string;
  readonly sourcePeer?: string;
  readonly weight?: number;
}

/** List of gateway routes. */
export interface GatewayRouteListResult extends JsonObject {
  readonly value?: readonly GatewayRoute[];
}

/** BGP peer status details. */
export interface BgpPeerStatus extends JsonObject {
  readonly asn?: number;
  readonly connectedDuration?: string;
  readonly localAddress?: string;
  readonly messagesReceived?: number;
  readonly messagesSent?: number;
  readonly neighbor?: string;
  readonly routesReceived?: number;
  readonly state?: string;
}

/** Response for the BGP peer status call. */
export interface BgpPeerStatusListResult extends JsonObject {
  readonly value?: readonly BgpPeerStatus[];
}

/** IPSec parameters for a P2S connection. */
export interface VpnClientIPsecParameters extends JsonObject {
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
export interface VpnClientParameters extends JsonObject {
  readonly authenticationMethod?: string;
  readonly clientRootCertificates?: string[];
  readonly processorArchitecture?: string;
  readonly radiusServerAuthCertificate?: string;
}

/** Parameters for VPN device configuration script generation. */
export interface VpnDeviceScriptParameters extends JsonObject {
  readonly deviceFamily?: string;
  readonly firmwareVersion?: string;
  readonly vendor?: string;
}

/** Extra query parameters accepted by individual operations. */
export type ExtraQuery = Record<string, QueryValue>;

const N = "/providers/Microsoft.Network";
const S = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}";
const CONNECTIONS = `${S}${N}/connections`;
const CONNECTION = `${CONNECTIONS}/{virtualNetworkGatewayConnectionName}`;
const LOCAL_GATEWAYS = `${S}${N}/localNetworkGateways`;
const LOCAL_GATEWAY = `${LOCAL_GATEWAYS}/{localNetworkGatewayName}`;
const GATEWAYS = `${S}${N}/virtualNetworkGateways`;
const GATEWAY = `${GATEWAYS}/{virtualNetworkGatewayName}`;

/**
 * Every operation of the OpenAPI document as one compact row:
 * `method path operationId`.
 */
const ROWS: readonly string[] = [
  `GET ${CONNECTIONS} VirtualNetworkGatewayConnections_List`,
  `DELETE ${CONNECTION} VirtualNetworkGatewayConnections_Delete`,
  `GET ${CONNECTION} VirtualNetworkGatewayConnections_Get`,
  `PATCH ${CONNECTION} VirtualNetworkGatewayConnections_UpdateTags`,
  `PUT ${CONNECTION} VirtualNetworkGatewayConnections_CreateOrUpdate`,
  `GET ${CONNECTION}/sharedkey VirtualNetworkGatewayConnections_GetSharedKey`,
  `PUT ${CONNECTION}/sharedkey VirtualNetworkGatewayConnections_SetSharedKey`,
  `POST ${CONNECTION}/sharedkey/reset VirtualNetworkGatewayConnections_ResetSharedKey`,
  `POST ${CONNECTION}/vpndeviceconfigurationscript VirtualNetworkGateways_VpnDeviceConfigurationScript`,
  `GET ${LOCAL_GATEWAYS} LocalNetworkGateways_List`,
  `DELETE ${LOCAL_GATEWAY} LocalNetworkGateways_Delete`,
  `GET ${LOCAL_GATEWAY} LocalNetworkGateways_Get`,
  `PATCH ${LOCAL_GATEWAY} LocalNetworkGateways_UpdateTags`,
  `PUT ${LOCAL_GATEWAY} LocalNetworkGateways_CreateOrUpdate`,
  `GET ${GATEWAYS} VirtualNetworkGateways_List`,
  `DELETE ${GATEWAY} VirtualNetworkGateways_Delete`,
  `GET ${GATEWAY} VirtualNetworkGateways_Get`,
  `PATCH ${GATEWAY} VirtualNetworkGateways_UpdateTags`,
  `PUT ${GATEWAY} VirtualNetworkGateways_CreateOrUpdate`,
  `GET ${GATEWAY}/connections VirtualNetworkGateways_ListConnections`,
  `POST ${GATEWAY}/generatevpnclientpackage VirtualNetworkGateways_Generatevpnclientpackage`,
  `POST ${GATEWAY}/generatevpnprofile VirtualNetworkGateways_GenerateVpnProfile`,
  `POST ${GATEWAY}/getAdvertisedRoutes VirtualNetworkGateways_GetAdvertisedRoutes`,
  `POST ${GATEWAY}/getBgpPeerStatus VirtualNetworkGateways_GetBgpPeerStatus`,
  `POST ${GATEWAY}/getLearnedRoutes VirtualNetworkGateways_GetLearnedRoutes`,
  `POST ${GATEWAY}/getvpnclientipsecparameters VirtualNetworkGateways_GetVpnclientIpsecParameters`,
  `POST ${GATEWAY}/getvpnprofilepackageurl VirtualNetworkGateways_GetVpnProfilePackageUrl`,
  `POST ${GATEWAY}/reset VirtualNetworkGateways_Reset`,
  `POST ${GATEWAY}/setvpnclientipsecparameters VirtualNetworkGateways_SetVpnclientIpsecParameters`,
  `POST ${GATEWAY}/supportedvpndevices VirtualNetworkGateways_SupportedVpnDevices`,
];

/** Optional query parameters forwarded by individual operations. */
export const QUERY_PARAMS: Readonly<Record<string, readonly string[]>> = {
  VirtualNetworkGateways_GetAdvertisedRoutes: ["peer"],
  VirtualNetworkGateways_GetBgpPeerStatus: ["peer"],
  VirtualNetworkGateways_Reset: ["gatewayVip"],
};

/** Client method name of one operation (`VirtualNetworkGateways_Get` → `virtualNetworkGatewaysGet`). */
export function methodName(operationId: string): string {
  const [group = "", action = ""] = operationId.split("_");
  return `${group.charAt(0).toLowerCase()}${group.slice(1)}${action.charAt(0).toUpperCase()}${action.slice(1)}`;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map((row) => {
  const [method = "", path = "", operationId = ""] = row.split(" ");
  return { method, path, operationId };
});

/** Error thrown for non-2xx responses. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-07-01";
const RETRYABLE: readonly number[] = [429, 502, 503, 504];

function header(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function segment(value: string | undefined, label: string): string {
  if (value === undefined || value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

function isAborted(signal: AbortSignal | undefined): boolean {
  return signal !== undefined && signal.aborted;
}

function parseBody(text: string): unknown {
  const body = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  if (body.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(body);
  } catch {
    return text;
  }
}

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

function lookup(params: OperationParams, name: string): string | undefined {
  return (params as unknown as Record<string, string | undefined>)[name];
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
  readonly apiVersion: string;
  readonly accessToken: string | undefined;
  readonly headers: Readonly<Record<string, string>>;
  readonly timeoutMs: number;
  readonly maxRetries: number;
  readonly baseDelayMs: number;
  readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15e3;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? ((input, init) => globalThis.fetch(input, init));
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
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

  /** Fills every `{name}` template slot from `params`. */
  resolvePath(template: string, params: OperationParams): string {
    return template.replace(/\{(\w+)\}/g, (_match, name: string) =>
      segment(lookup(params, name), name)
    );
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

  /** Retry/backoff delay for one attempt, honouring `Retry-After`. */
  retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    return retryAfter > 0
      ? Math.min(retryAfter * 1e3, 2e3)
      : this.baseDelayMs * (attempt + 1);
  }

  /** Issue one request with timeouts, aborts and retries. */
  async request<T>(
    method: string,
    path: string,
    apiVersion: string | undefined,
    body: unknown,
    options: RequestOptions = {},
    extraQuery: ExtraQuery = {}
  ): Promise<T> {
    const url = this.buildUrl(path, {
      "api-version": apiVersion ?? this.apiVersion,
      ...extraQuery,
    });
    const caller = options.signal;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (isAborted(caller)) {
        throw new Error(`Request aborted: ${method} ${path}`);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      caller?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, header(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${header(this.accessToken)}`);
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
        if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (isAborted(caller)) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        caller?.removeEventListener("abort", forward);
      }
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  /** Call any operation by its `operationId` (path parameters resolve synchronously). */
  call<T>(operationId: string, params: OperationParams, options: RequestOptions = {}): Promise<T> {
    const spec = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (spec === undefined) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    const path = this.resolvePath(spec.path, params);
    const query: ExtraQuery = {};
    for (const key of QUERY_PARAMS[operationId] ?? []) {
      query[key] = lookup(params, key);
    }
    return this.request<T>(spec.method, path, params.apiVersion, params.body, options, query);
  }
}

/**
 * Typed method surface of {@link OrchidClient}, installed at load time from
 * {@link SDK_ENDPOINTS} so the runtime stays a single generic code path.
 */
export interface OrchidClient {
  virtualNetworkGatewayConnectionsList(p: ScopeParams, o?: RequestOptions): Promise<VirtualNetworkGatewayConnectionListResult>;
  virtualNetworkGatewayConnectionsGet(p: OperationParams, o?: RequestOptions): Promise<VirtualNetworkGatewayConnection>;
  virtualNetworkGatewayConnectionsCreateOrUpdate(p: OperationParams, o?: RequestOptions): Promise<VirtualNetworkGatewayConnection>;
  virtualNetworkGatewayConnectionsUpdateTags(p: OperationParams, o?: RequestOptions): Promise<VirtualNetworkGatewayConnection>;
  virtualNetworkGatewayConnectionsDelete(p: OperationParams, o?: RequestOptions): Promise<void>;
  virtualNetworkGatewayConnectionsGetSharedKey(p: OperationParams, o?: RequestOptions): Promise<ConnectionSharedKey>;
  virtualNetworkGatewayConnectionsSetSharedKey(p: OperationParams, o?: RequestOptions): Promise<ConnectionSharedKey>;
  virtualNetworkGatewayConnectionsResetSharedKey(p: OperationParams, o?: RequestOptions): Promise<ConnectionResetSharedKey>;
  virtualNetworkGatewaysVpnDeviceConfigurationScript(p: OperationParams, o?: RequestOptions): Promise<string>;
  localNetworkGatewaysList(p: ScopeParams, o?: RequestOptions): Promise<LocalNetworkGatewayListResult>;
  localNetworkGatewaysGet(p: OperationParams, o?: RequestOptions): Promise<LocalNetworkGateway>;
  localNetworkGatewaysCreateOrUpdate(p: OperationParams, o?: RequestOptions): Promise<LocalNetworkGateway>;
  localNetworkGatewaysUpdateTags(p: OperationParams, o?: RequestOptions): Promise<LocalNetworkGateway>;
  localNetworkGatewaysDelete(p: OperationParams, o?: RequestOptions): Promise<void>;
  virtualNetworkGatewaysList(p: ScopeParams, o?: RequestOptions): Promise<VirtualNetworkGatewayListResult>;
  virtualNetworkGatewaysGet(p: OperationParams, o?: RequestOptions): Promise<VirtualNetworkGateway>;
  virtualNetworkGatewaysCreateOrUpdate(p: OperationParams, o?: RequestOptions): Promise<VirtualNetworkGateway>;
  virtualNetworkGatewaysUpdateTags(p: OperationParams, o?: RequestOptions): Promise<VirtualNetworkGateway>;
  virtualNetworkGatewaysDelete(p: OperationParams, o?: RequestOptions): Promise<void>;
  virtualNetworkGatewaysListConnections(p: OperationParams, o?: RequestOptions): Promise<VirtualNetworkGatewayListConnectionsResult>;
  virtualNetworkGatewaysGeneratevpnclientpackage(p: OperationParams, o?: RequestOptions): Promise<string>;
  virtualNetworkGatewaysGenerateVpnProfile(p: OperationParams, o?: RequestOptions): Promise<string>;
  virtualNetworkGatewaysGetAdvertisedRoutes(p: OperationParams, o?: RequestOptions): Promise<GatewayRouteListResult>;
  virtualNetworkGatewaysGetBgpPeerStatus(p: OperationParams, o?: RequestOptions): Promise<BgpPeerStatusListResult>;
  virtualNetworkGatewaysGetLearnedRoutes(p: OperationParams, o?: RequestOptions): Promise<GatewayRouteListResult>;
  virtualNetworkGatewaysGetVpnclientIpsecParameters(p: OperationParams, o?: RequestOptions): Promise<VpnClientIPsecParameters>;
  virtualNetworkGatewaysGetVpnProfilePackageUrl(p: OperationParams, o?: RequestOptions): Promise<string>;
  virtualNetworkGatewaysReset(p: OperationParams, o?: RequestOptions): Promise<VirtualNetworkGateway>;
  virtualNetworkGatewaysSetVpnclientIpsecParameters(p: OperationParams, o?: RequestOptions): Promise<VpnClientIPsecParameters>;
  virtualNetworkGatewaysSupportedVpnDevices(p: OperationParams, o?: RequestOptions): Promise<string>;
}

const proto = OrchidClient.prototype as unknown as Record<string, unknown>;

for (const entry of SDK_ENDPOINTS) {
  const operationId = entry.operationId;
  proto[methodName(operationId)] = function (
    this: OrchidClient,
    params: OperationParams,
    options?: RequestOptions
  ): Promise<unknown> {
    return this.call(operationId, params, options);
  };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

/** Path parameter names used by a path template, in template order. */
export function pathParams(path: string): string[] {
  return [...path.matchAll(/\{(\w+)\}/g)].map((match) => match[1] ?? "");
}
