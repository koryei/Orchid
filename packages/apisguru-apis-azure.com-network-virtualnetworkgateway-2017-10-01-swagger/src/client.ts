/**
 * Zero-dependency TypeScript SDK for the Azure Network Management API
 * (virtual network gateways & connections, 2017-10-01).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Path parameters declared by the OpenAPI document. */
export type ParamName =
  | "subscriptionId"
  | "resourceGroupName"
  | "virtualNetworkGatewayConnectionName"
  | "localNetworkGatewayName"
  | "virtualNetworkGatewayName";

/** Optional query parameters declared by the OpenAPI document. */
export type QueryName = "peer" | "gatewayVip";

/** Operation metadata that drives both the SDK and the MCP server. */
export interface OperationDef extends EndpointSpec {
  readonly pathParams: readonly ParamName[];
  readonly queryParams: readonly QueryName[];
  readonly requiredQuery: readonly QueryName[];
  readonly hasBody: boolean;
}

const NETWORK = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network";
const CONNECTION = `${NETWORK}/connections/{virtualNetworkGatewayConnectionName}`;
const LOCAL_GATEWAY = `${NETWORK}/localNetworkGateways/{localNetworkGatewayName}`;
const GATEWAY = `${NETWORK}/virtualNetworkGateways/{virtualNetworkGatewayName}`;

const RESOURCE_GROUP_PARAMS: readonly ParamName[] = ["subscriptionId", "resourceGroupName"];
const CONNECTION_PARAMS: readonly ParamName[] = [...RESOURCE_GROUP_PARAMS, "virtualNetworkGatewayConnectionName"];
const LOCAL_GATEWAY_PARAMS: readonly ParamName[] = [...RESOURCE_GROUP_PARAMS, "localNetworkGatewayName"];
const GATEWAY_PARAMS: readonly ParamName[] = [...RESOURCE_GROUP_PARAMS, "virtualNetworkGatewayName"];

function op(
  method: string,
  path: string,
  operationId: string,
  pathParams: readonly ParamName[],
  queryParams: readonly QueryName[] = [],
  requiredQuery: readonly QueryName[] = [],
  hasBody = false
): OperationDef {
  return { method, path, operationId, pathParams, queryParams, requiredQuery, hasBody };
}

/** Every operation of the OpenAPI document, in document order. */
export const OPERATIONS: readonly OperationDef[] = [
  op("GET", `${NETWORK}/connections`, "VirtualNetworkGatewayConnections_List", RESOURCE_GROUP_PARAMS),
  op("DELETE", CONNECTION, "VirtualNetworkGatewayConnections_Delete", CONNECTION_PARAMS),
  op("GET", CONNECTION, "VirtualNetworkGatewayConnections_Get", CONNECTION_PARAMS),
  op("PATCH", CONNECTION, "VirtualNetworkGatewayConnections_UpdateTags", CONNECTION_PARAMS, [], [], true),
  op("PUT", CONNECTION, "VirtualNetworkGatewayConnections_CreateOrUpdate", CONNECTION_PARAMS, [], [], true),
  op("GET", `${CONNECTION}/sharedkey`, "VirtualNetworkGatewayConnections_GetSharedKey", CONNECTION_PARAMS),
  op("PUT", `${CONNECTION}/sharedkey`, "VirtualNetworkGatewayConnections_SetSharedKey", CONNECTION_PARAMS, [], [], true),
  op("POST", `${CONNECTION}/sharedkey/reset`, "VirtualNetworkGatewayConnections_ResetSharedKey", CONNECTION_PARAMS, [], [], true),
  op("POST", `${CONNECTION}/vpndeviceconfigurationscript`, "VirtualNetworkGateways_VpnDeviceConfigurationScript", CONNECTION_PARAMS, [], [], true),
  op("GET", `${NETWORK}/localNetworkGateways`, "LocalNetworkGateways_List", RESOURCE_GROUP_PARAMS),
  op("DELETE", LOCAL_GATEWAY, "LocalNetworkGateways_Delete", LOCAL_GATEWAY_PARAMS),
  op("GET", LOCAL_GATEWAY, "LocalNetworkGateways_Get", LOCAL_GATEWAY_PARAMS),
  op("PATCH", LOCAL_GATEWAY, "LocalNetworkGateways_UpdateTags", LOCAL_GATEWAY_PARAMS, [], [], true),
  op("PUT", LOCAL_GATEWAY, "LocalNetworkGateways_CreateOrUpdate", LOCAL_GATEWAY_PARAMS, [], [], true),
  op("GET", `${NETWORK}/virtualNetworkGateways`, "VirtualNetworkGateways_List", RESOURCE_GROUP_PARAMS),
  op("DELETE", GATEWAY, "VirtualNetworkGateways_Delete", GATEWAY_PARAMS),
  op("GET", GATEWAY, "VirtualNetworkGateways_Get", GATEWAY_PARAMS),
  op("PATCH", GATEWAY, "VirtualNetworkGateways_UpdateTags", GATEWAY_PARAMS, [], [], true),
  op("PUT", GATEWAY, "VirtualNetworkGateways_CreateOrUpdate", GATEWAY_PARAMS, [], [], true),
  op("GET", `${GATEWAY}/connections`, "VirtualNetworkGateways_ListConnections", GATEWAY_PARAMS),
  op("POST", `${GATEWAY}/generatevpnclientpackage`, "VirtualNetworkGateways_Generatevpnclientpackage", GATEWAY_PARAMS, [], [], true),
  op("POST", `${GATEWAY}/generatevpnprofile`, "VirtualNetworkGateways_GenerateVpnProfile", GATEWAY_PARAMS, [], [], true),
  op("POST", `${GATEWAY}/getAdvertisedRoutes`, "VirtualNetworkGateways_GetAdvertisedRoutes", GATEWAY_PARAMS, ["peer"], ["peer"]),
  op("POST", `${GATEWAY}/getBgpPeerStatus`, "VirtualNetworkGateways_GetBgpPeerStatus", GATEWAY_PARAMS, ["peer"]),
  op("POST", `${GATEWAY}/getLearnedRoutes`, "VirtualNetworkGateways_GetLearnedRoutes", GATEWAY_PARAMS),
  op("POST", `${GATEWAY}/getvpnprofilepackageurl`, "VirtualNetworkGateways_GetVpnProfilePackageUrl", GATEWAY_PARAMS),
  op("POST", `${GATEWAY}/reset`, "VirtualNetworkGateways_Reset", GATEWAY_PARAMS, ["gatewayVip"]),
  op("POST", `${GATEWAY}/supportedvpndevices`, "VirtualNetworkGateways_SupportedVpnDevices", GATEWAY_PARAMS),
];

const OPERATION_BY_ID: ReadonlyMap<string, OperationDef> = new Map(
  OPERATIONS.map((operation) => [operation.operationId, operation])
);

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATIONS.map((operation) => ({
  method: operation.method,
  path: operation.path,
  operationId: operation.operationId,
}));

/** JSON value accepted and returned by the SDK. */
export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Input accepted by {@link OrchidClient.invoke}. */
export interface OperationInput {
  subscriptionId?: string;
  apiVersion?: string;
  resourceGroupName?: string;
  virtualNetworkGatewayConnectionName?: string;
  localNetworkGatewayName?: string;
  virtualNetworkGatewayName?: string;
  peer?: string;
  gatewayVip?: string;
  body?: Json;
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the `servers[0].url` of the OpenAPI document. */
  baseUrl?: string;
  /** Default subscription id used when a call does not provide one. */
  subscriptionId?: string;
  /** Default `api-version` query value (2017-10-01). */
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

/** Parameters for operations scoped to a resource group. */
export interface ResourceGroupParams extends OperationInput {
  resourceGroupName: string;
}

/** Parameters for operations scoped to a virtual network gateway connection. */
export interface ConnectionParams extends ResourceGroupParams {
  virtualNetworkGatewayConnectionName: string;
}

/** Parameters for operations scoped to a local network gateway. */
export interface LocalGatewayParams extends ResourceGroupParams {
  localNetworkGatewayName: string;
}

/** Parameters for operations scoped to a virtual network gateway. */
export interface GatewayParams extends ResourceGroupParams {
  virtualNetworkGatewayName: string;
}

/** Parameters for the advertised routes operation. */
export interface AdvertisedRoutesParams extends GatewayParams {
  peer: string;
}

/** Connection parameters carrying a JSON request body. */
export interface ConnectionBodyParams extends ConnectionParams {
  body: Json;
}

/** Local network gateway parameters carrying a JSON request body. */
export interface LocalGatewayBodyParams extends LocalGatewayParams {
  body: Json;
}

/** Virtual network gateway parameters carrying a JSON request body. */
export interface GatewayBodyParams extends GatewayParams {
  body: Json;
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
const DEFAULT_API_VERSION = "2017-10-01";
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

function parseBody(text: string, ok: boolean): Json {
  if (text.length === 0) {
    return null;
  }
  try {
    return JSON.parse(text) as Json;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Network Management API (2017-10-01).
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: process.env.AZURE_SUBSCRIPTION_ID });
 * const gateways = await client.virtualNetworkGatewaysList({ resourceGroupName: "rg1" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Execute any operation of the API by its `operationId`. */
  async invoke(operationId: string, input: OperationInput = {}): Promise<Json> {
    const operation = OPERATION_BY_ID.get(operationId);
    if (!operation) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    const path = operation.path.replace(/\{(\w+)\}/g, (_match, raw: string) => {
      const name = raw as ParamName;
      const value = name === "subscriptionId" ? (input.subscriptionId ?? this.subscriptionId) : input[name];
      if (value === undefined || value === "") {
        throw new Error(`Missing path parameter "${name}" for ${operationId}`);
      }
      return encodeURIComponent(value);
    });
    const query: Record<string, QueryValue> = { "api-version": input.apiVersion ?? this.apiVersion };
    for (const name of operation.queryParams) {
      query[name] = input[name];
    }
    if (operation.hasBody && input.body === undefined) {
      throw new Error(`Missing request body for ${operationId}`);
    }
    return this.request(operation.method, path, query, operation.hasBody ? input.body : undefined, input.signal);
  }

  /** `GET .../connections` — list virtual network gateway connections in a resource group. */
  virtualNetworkGatewayConnectionsList(params: ResourceGroupParams): Promise<Json> {
    return this.invoke("VirtualNetworkGatewayConnections_List", params);
  }

  /** `DELETE .../connections/{name}` — delete a virtual network gateway connection. */
  virtualNetworkGatewayConnectionsDelete(params: ConnectionParams): Promise<Json> {
    return this.invoke("VirtualNetworkGatewayConnections_Delete", params);
  }

  /** `GET .../connections/{name}` — get a virtual network gateway connection. */
  virtualNetworkGatewayConnectionsGet(params: ConnectionParams): Promise<Json> {
    return this.invoke("VirtualNetworkGatewayConnections_Get", params);
  }

  /** `PATCH .../connections/{name}` — update connection tags. */
  virtualNetworkGatewayConnectionsUpdateTags(params: ConnectionBodyParams): Promise<Json> {
    return this.invoke("VirtualNetworkGatewayConnections_UpdateTags", params);
  }

  /** `PUT .../connections/{name}` — create or update a connection. */
  virtualNetworkGatewayConnectionsCreateOrUpdate(params: ConnectionBodyParams): Promise<Json> {
    return this.invoke("VirtualNetworkGatewayConnections_CreateOrUpdate", params);
  }

  /** `GET .../connections/{name}/sharedkey` — read the connection shared key. */
  virtualNetworkGatewayConnectionsGetSharedKey(params: ConnectionParams): Promise<Json> {
    return this.invoke("VirtualNetworkGatewayConnections_GetSharedKey", params);
  }

  /** `PUT .../connections/{name}/sharedkey` — set the connection shared key. */
  virtualNetworkGatewayConnectionsSetSharedKey(params: ConnectionBodyParams): Promise<Json> {
    return this.invoke("VirtualNetworkGatewayConnections_SetSharedKey", params);
  }

  /** `POST .../connections/{name}/sharedkey/reset` — reset the shared key. */
  virtualNetworkGatewayConnectionsResetSharedKey(params: ConnectionBodyParams): Promise<Json> {
    return this.invoke("VirtualNetworkGatewayConnections_ResetSharedKey", params);
  }

  /** `POST .../connections/{name}/vpndeviceconfigurationscript` — VPN device configuration script. */
  virtualNetworkGatewaysVpnDeviceConfigurationScript(params: ConnectionBodyParams): Promise<Json> {
    return this.invoke("VirtualNetworkGateways_VpnDeviceConfigurationScript", params);
  }

  /** `GET .../localNetworkGateways` — list local network gateways. */
  localNetworkGatewaysList(params: ResourceGroupParams): Promise<Json> {
    return this.invoke("LocalNetworkGateways_List", params);
  }

  /** `DELETE .../localNetworkGateways/{name}` — delete a local network gateway. */
  localNetworkGatewaysDelete(params: LocalGatewayParams): Promise<Json> {
    return this.invoke("LocalNetworkGateways_Delete", params);
  }

  /** `GET .../localNetworkGateways/{name}` — get a local network gateway. */
  localNetworkGatewaysGet(params: LocalGatewayParams): Promise<Json> {
    return this.invoke("LocalNetworkGateways_Get", params);
  }

  /** `PATCH .../localNetworkGateways/{name}` — update local network gateway tags. */
  localNetworkGatewaysUpdateTags(params: LocalGatewayBodyParams): Promise<Json> {
    return this.invoke("LocalNetworkGateways_UpdateTags", params);
  }

  /** `PUT .../localNetworkGateways/{name}` — create or update a local network gateway. */
  localNetworkGatewaysCreateOrUpdate(params: LocalGatewayBodyParams): Promise<Json> {
    return this.invoke("LocalNetworkGateways_CreateOrUpdate", params);
  }

  /** `GET .../virtualNetworkGateways` — list virtual network gateways. */
  virtualNetworkGatewaysList(params: ResourceGroupParams): Promise<Json> {
    return this.invoke("VirtualNetworkGateways_List", params);
  }

  /** `DELETE .../virtualNetworkGateways/{name}` — delete a virtual network gateway. */
  virtualNetworkGatewaysDelete(params: GatewayParams): Promise<Json> {
    return this.invoke("VirtualNetworkGateways_Delete", params);
  }

  /** `GET .../virtualNetworkGateways/{name}` — get a virtual network gateway. */
  virtualNetworkGatewaysGet(params: GatewayParams): Promise<Json> {
    return this.invoke("VirtualNetworkGateways_Get", params);
  }

  /** `PATCH .../virtualNetworkGateways/{name}` — update virtual network gateway tags. */
  virtualNetworkGatewaysUpdateTags(params: GatewayBodyParams): Promise<Json> {
    return this.invoke("VirtualNetworkGateways_UpdateTags", params);
  }

  /** `PUT .../virtualNetworkGateways/{name}` — create or update a virtual network gateway. */
  virtualNetworkGatewaysCreateOrUpdate(params: GatewayBodyParams): Promise<Json> {
    return this.invoke("VirtualNetworkGateways_CreateOrUpdate", params);
  }

  /** `GET .../virtualNetworkGateways/{name}/connections` — list gateway connections. */
  virtualNetworkGatewaysListConnections(params: GatewayParams): Promise<Json> {
    return this.invoke("VirtualNetworkGateways_ListConnections", params);
  }

  /** `POST .../virtualNetworkGateways/{name}/generatevpnclientpackage` — generate a VPN client package. */
  virtualNetworkGatewaysGenerateVpnClientPackage(params: GatewayBodyParams): Promise<Json> {
    return this.invoke("VirtualNetworkGateways_Generatevpnclientpackage", params);
  }

  /** `POST .../virtualNetworkGateways/{name}/generatevpnprofile` — generate a VPN profile. */
  virtualNetworkGatewaysGenerateVpnProfile(params: GatewayBodyParams): Promise<Json> {
    return this.invoke("VirtualNetworkGateways_GenerateVpnProfile", params);
  }

  /** `POST .../virtualNetworkGateways/{name}/getAdvertisedRoutes` — advertised BGP routes. */
  virtualNetworkGatewaysGetAdvertisedRoutes(params: AdvertisedRoutesParams): Promise<Json> {
    return this.invoke("VirtualNetworkGateways_GetAdvertisedRoutes", params);
  }

  /** `POST .../virtualNetworkGateways/{name}/getBgpPeerStatus` — BGP peer status. */
  virtualNetworkGatewaysGetBgpPeerStatus(params: GatewayParams): Promise<Json> {
    return this.invoke("VirtualNetworkGateways_GetBgpPeerStatus", params);
  }

  /** `POST .../virtualNetworkGateways/{name}/getLearnedRoutes` — learned BGP routes. */
  virtualNetworkGatewaysGetLearnedRoutes(params: GatewayParams): Promise<Json> {
    return this.invoke("VirtualNetworkGateways_GetLearnedRoutes", params);
  }

  /** `POST .../virtualNetworkGateways/{name}/getvpnprofilepackageurl` — pre-generated profile URL. */
  virtualNetworkGatewaysGetVpnProfilePackageUrl(params: GatewayParams): Promise<Json> {
    return this.invoke("VirtualNetworkGateways_GetVpnProfilePackageUrl", params);
  }

  /** `POST .../virtualNetworkGateways/{name}/reset` — reset the primary gateway instance. */
  virtualNetworkGatewaysReset(params: GatewayParams): Promise<Json> {
    return this.invoke("VirtualNetworkGateways_Reset", params);
  }

  /** `POST .../virtualNetworkGateways/{name}/supportedvpndevices` — supported VPN devices XML. */
  virtualNetworkGatewaysSupportedVpnDevices(params: GatewayParams): Promise<Json> {
    return this.invoke("VirtualNetworkGateways_SupportedVpnDevices", params);
  }

  private async request(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: Json | undefined,
    signal: AbortSignal | undefined
  ): Promise<Json> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);
        if (response.ok) {
          return parsed;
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
        signal?.removeEventListener("abort", forwardAbort);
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
