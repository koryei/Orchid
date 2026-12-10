/**
 * Zero-dependency TypeScript SDK for the Azure Network API
 * (`apisguru-apis-azure.com-network-virtualnetworkgateway-2017-09-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections",
    operationId: "VirtualNetworkGatewayConnections_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}",
    operationId: "VirtualNetworkGatewayConnections_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}",
    operationId: "VirtualNetworkGatewayConnections_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}",
    operationId: "VirtualNetworkGatewayConnections_UpdateTags",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}",
    operationId: "VirtualNetworkGatewayConnections_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}/sharedkey",
    operationId: "VirtualNetworkGatewayConnections_GetSharedKey",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}/sharedkey",
    operationId: "VirtualNetworkGatewayConnections_SetSharedKey",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}/sharedkey/reset",
    operationId: "VirtualNetworkGatewayConnections_ResetSharedKey",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}/vpndeviceconfigurationscript",
    operationId: "VirtualNetworkGateways_VpnDeviceConfigurationScript",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways",
    operationId: "LocalNetworkGateways_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways/{localNetworkGatewayName}",
    operationId: "LocalNetworkGateways_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways/{localNetworkGatewayName}",
    operationId: "LocalNetworkGateways_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways/{localNetworkGatewayName}",
    operationId: "LocalNetworkGateways_UpdateTags",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways/{localNetworkGatewayName}",
    operationId: "LocalNetworkGateways_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways",
    operationId: "VirtualNetworkGateways_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}",
    operationId: "VirtualNetworkGateways_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}",
    operationId: "VirtualNetworkGateways_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}",
    operationId: "VirtualNetworkGateways_UpdateTags",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}",
    operationId: "VirtualNetworkGateways_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/connections",
    operationId: "VirtualNetworkGateways_ListConnections",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/generatevpnclientpackage",
    operationId: "VirtualNetworkGateways_Generatevpnclientpackage",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/generatevpnprofile",
    operationId: "VirtualNetworkGateways_GenerateVpnProfile",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/getAdvertisedRoutes",
    operationId: "VirtualNetworkGateways_GetAdvertisedRoutes",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/getBgpPeerStatus",
    operationId: "VirtualNetworkGateways_GetBgpPeerStatus",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/getLearnedRoutes",
    operationId: "VirtualNetworkGateways_GetLearnedRoutes",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/getvpnprofilepackageurl",
    operationId: "VirtualNetworkGateways_GetVpnProfilePackageUrl",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/reset",
    operationId: "VirtualNetworkGateways_Reset",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/supportedvpndevices",
    operationId: "VirtualNetworkGateways_SupportedVpnDevices",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Generic Azure resource envelope returned by most operations. */
export interface AzureResource {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  etag?: string;
  tags?: Record<string, string>;
  properties?: Record<string, unknown>;
}

/** Generic Azure list envelope (`value` + `nextLink`). */
export interface ListResult<T> {
  value?: T[];
  nextLink?: string;
}

/** Tags-only request body used by the PATCH operations. */
export interface TagsObject {
  tags?: Record<string, string>;
}

/** Virtual network connection shared key. */
export interface ConnectionSharedKey {
  value?: string;
}

/** Virtual network connection reset shared key request/response. */
export interface ConnectionResetSharedKey {
  keyLength?: number;
}

/** A gateway route entry. */
export interface GatewayRoute {
  asPath?: string;
  localAddress?: string;
  network?: string;
  nextHop?: string;
  origin?: string;
  sourcePeer?: string;
  weight?: number;
}

/** List of gateway routes. */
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

/** List of BGP peer statuses. */
export interface BgpPeerStatusListResult {
  value?: BgpPeerStatus[];
}

/** Parameters for VPN client package generation. */
export interface VpnClientParameters {
  authenticationMethod?: string;
  clientRootCertificates?: string[];
  processorArchitecture?: string;
  radiusServerAuthCertificate?: string;
}

/** Parameters for VPN device configuration script generation. */
export interface VpnDeviceScriptParameters {
  deviceFamily?: string;
  firmwareVersion?: string;
  vendor?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure subscription id used for every `{subscriptionId}` path parameter. */
  subscriptionId?: string;
  /** `api-version` query value (default `2017-09-01`). */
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

/** Path parameters shared by every operation of this API. */
export interface ResourceGroupScope {
  subscriptionId?: string;
  resourceGroupName: string;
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
const DEFAULT_API_VERSION = "2017-09-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const NETWORK_BASE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network";

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: string): string {
  if (value.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (/[/\\]|\.\.|%2e|%2E/i.test(value)) {
    throw new Error(`Unsafe path parameter: ${value}`);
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
 * Typed client for the Azure Network virtual network gateway API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: process.env.AZURE_SUBSCRIPTION_ID });
 * const gateways = await client.virtualNetworkGatewaysList({ resourceGroupName: "rg1" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string | undefined;
  readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    pathTemplate: string,
    pathParams?: Record<string, string | undefined>,
    query?: Record<string, QueryValue>
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams?.[key];
      if (value === undefined) {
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
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  private subscription(scope: ResourceGroupScope): Record<string, string> {
    const subscriptionId = scope.subscriptionId ?? this.subscriptionId;
    if (subscriptionId === undefined) {
      throw new Error("Missing subscriptionId (pass it to the client or the call)");
    }
    return {
      subscriptionId,
      resourceGroupName: scope.resourceGroupName,
    };
  }

  private static query(
    apiVersion: string,
    extra: Record<string, QueryValue>
  ): Record<string, QueryValue> {
    return { ...extra, "api-version": apiVersion };
  }

  private async call<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string | undefined>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, query);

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
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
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
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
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

    throw new Error(`Request failed: ${method} ${pathTemplate}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  /** `GET /.../connections` — list every virtual network gateway connection. */
  virtualNetworkGatewayConnectionsList(
    scope: ResourceGroupScope,
    options: RequestOptions = {}
  ): Promise<ListResult<AzureResource>> {
    return this.call("GET", `${NETWORK_BASE}/connections`, this.subscription(scope), OrchidClient.query(this.apiVersion, {}), undefined, options);
  }

  /** `DELETE /.../connections/{virtualNetworkGatewayConnectionName}`. */
  virtualNetworkGatewayConnectionsDelete(
    scope: ResourceGroupScope,
    virtualNetworkGatewayConnectionName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call("DELETE", `${NETWORK_BASE}/connections/{virtualNetworkGatewayConnectionName}`, {
      ...this.subscription(scope),
      virtualNetworkGatewayConnectionName,
    }, OrchidClient.query(this.apiVersion, {}), undefined, options);
  }

  /** `GET /.../connections/{virtualNetworkGatewayConnectionName}`. */
  virtualNetworkGatewayConnectionsGet(
    scope: ResourceGroupScope,
    virtualNetworkGatewayConnectionName: string,
    options: RequestOptions = {}
  ): Promise<AzureResource> {
    return this.call("GET", `${NETWORK_BASE}/connections/{virtualNetworkGatewayConnectionName}`, {
      ...this.subscription(scope),
      virtualNetworkGatewayConnectionName,
    }, OrchidClient.query(this.apiVersion, {}), undefined, options);
  }

  /** `PATCH /.../connections/{virtualNetworkGatewayConnectionName}` — update tags. */
  virtualNetworkGatewayConnectionsUpdateTags(
    scope: ResourceGroupScope,
    virtualNetworkGatewayConnectionName: string,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<AzureResource> {
    return this.call("PATCH", `${NETWORK_BASE}/connections/{virtualNetworkGatewayConnectionName}`, {
      ...this.subscription(scope),
      virtualNetworkGatewayConnectionName,
    }, OrchidClient.query(this.apiVersion, {}), body, options);
  }

  /** `PUT /.../connections/{virtualNetworkGatewayConnectionName}`. */
  virtualNetworkGatewayConnectionsCreateOrUpdate(
    scope: ResourceGroupScope,
    virtualNetworkGatewayConnectionName: string,
    body: AzureResource,
    options: RequestOptions = {}
  ): Promise<AzureResource> {
    return this.call("PUT", `${NETWORK_BASE}/connections/{virtualNetworkGatewayConnectionName}`, {
      ...this.subscription(scope),
      virtualNetworkGatewayConnectionName,
    }, OrchidClient.query(this.apiVersion, {}), body, options);
  }

  /** `GET /.../connections/{virtualNetworkGatewayConnectionName}/sharedkey`. */
  virtualNetworkGatewayConnectionsGetSharedKey(
    scope: ResourceGroupScope,
    virtualNetworkGatewayConnectionName: string,
    options: RequestOptions = {}
  ): Promise<ConnectionSharedKey> {
    return this.call("GET", `${NETWORK_BASE}/connections/{virtualNetworkGatewayConnectionName}/sharedkey`, {
      ...this.subscription(scope),
      virtualNetworkGatewayConnectionName,
    }, OrchidClient.query(this.apiVersion, {}), undefined, options);
  }

  /** `PUT /.../connections/{virtualNetworkGatewayConnectionName}/sharedkey`. */
  virtualNetworkGatewayConnectionsSetSharedKey(
    scope: ResourceGroupScope,
    virtualNetworkGatewayConnectionName: string,
    body: ConnectionSharedKey,
    options: RequestOptions = {}
  ): Promise<ConnectionSharedKey> {
    return this.call("PUT", `${NETWORK_BASE}/connections/{virtualNetworkGatewayConnectionName}/sharedkey`, {
      ...this.subscription(scope),
      virtualNetworkGatewayConnectionName,
    }, OrchidClient.query(this.apiVersion, {}), body, options);
  }

  /** `POST /.../connections/{virtualNetworkGatewayConnectionName}/sharedkey/reset`. */
  virtualNetworkGatewayConnectionsResetSharedKey(
    scope: ResourceGroupScope,
    virtualNetworkGatewayConnectionName: string,
    body: ConnectionResetSharedKey,
    options: RequestOptions = {}
  ): Promise<ConnectionResetSharedKey> {
    return this.call("POST", `${NETWORK_BASE}/connections/{virtualNetworkGatewayConnectionName}/sharedkey/reset`, {
      ...this.subscription(scope),
      virtualNetworkGatewayConnectionName,
    }, OrchidClient.query(this.apiVersion, {}), body, options);
  }

  /** `POST /.../connections/{virtualNetworkGatewayConnectionName}/vpndeviceconfigurationscript`. */
  virtualNetworkGatewaysVpnDeviceConfigurationScript(
    scope: ResourceGroupScope,
    virtualNetworkGatewayConnectionName: string,
    body: VpnDeviceScriptParameters,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.call("POST", `${NETWORK_BASE}/connections/{virtualNetworkGatewayConnectionName}/vpndeviceconfigurationscript`, {
      ...this.subscription(scope),
      virtualNetworkGatewayConnectionName,
    }, OrchidClient.query(this.apiVersion, {}), body, options);
  }

  /** `GET /.../localNetworkGateways` — list local network gateways in a resource group. */
  localNetworkGatewaysList(
    scope: ResourceGroupScope,
    options: RequestOptions = {}
  ): Promise<ListResult<AzureResource>> {
    return this.call("GET", `${NETWORK_BASE}/localNetworkGateways`, this.subscription(scope), OrchidClient.query(this.apiVersion, {}), undefined, options);
  }

  /** `DELETE /.../localNetworkGateways/{localNetworkGatewayName}`. */
  localNetworkGatewaysDelete(
    scope: ResourceGroupScope,
    localNetworkGatewayName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call("DELETE", `${NETWORK_BASE}/localNetworkGateways/{localNetworkGatewayName}`, {
      ...this.subscription(scope),
      localNetworkGatewayName,
    }, OrchidClient.query(this.apiVersion, {}), undefined, options);
  }

  /** `GET /.../localNetworkGateways/{localNetworkGatewayName}`. */
  localNetworkGatewaysGet(
    scope: ResourceGroupScope,
    localNetworkGatewayName: string,
    options: RequestOptions = {}
  ): Promise<AzureResource> {
    return this.call("GET", `${NETWORK_BASE}/localNetworkGateways/{localNetworkGatewayName}`, {
      ...this.subscription(scope),
      localNetworkGatewayName,
    }, OrchidClient.query(this.apiVersion, {}), undefined, options);
  }

  /** `PATCH /.../localNetworkGateways/{localNetworkGatewayName}` — update tags. */
  localNetworkGatewaysUpdateTags(
    scope: ResourceGroupScope,
    localNetworkGatewayName: string,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<AzureResource> {
    return this.call("PATCH", `${NETWORK_BASE}/localNetworkGateways/{localNetworkGatewayName}`, {
      ...this.subscription(scope),
      localNetworkGatewayName,
    }, OrchidClient.query(this.apiVersion, {}), body, options);
  }

  /** `PUT /.../localNetworkGateways/{localNetworkGatewayName}`. */
  localNetworkGatewaysCreateOrUpdate(
    scope: ResourceGroupScope,
    localNetworkGatewayName: string,
    body: AzureResource,
    options: RequestOptions = {}
  ): Promise<AzureResource> {
    return this.call("PUT", `${NETWORK_BASE}/localNetworkGateways/{localNetworkGatewayName}`, {
      ...this.subscription(scope),
      localNetworkGatewayName,
    }, OrchidClient.query(this.apiVersion, {}), body, options);
  }

  /** `GET /.../virtualNetworkGateways` — list virtual network gateways in a resource group. */
  virtualNetworkGatewaysList(
    scope: ResourceGroupScope,
    options: RequestOptions = {}
  ): Promise<ListResult<AzureResource>> {
    return this.call("GET", `${NETWORK_BASE}/virtualNetworkGateways`, this.subscription(scope), OrchidClient.query(this.apiVersion, {}), undefined, options);
  }

  /** `DELETE /.../virtualNetworkGateways/{virtualNetworkGatewayName}`. */
  virtualNetworkGatewaysDelete(
    scope: ResourceGroupScope,
    virtualNetworkGatewayName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call("DELETE", `${NETWORK_BASE}/virtualNetworkGateways/{virtualNetworkGatewayName}`, {
      ...this.subscription(scope),
      virtualNetworkGatewayName,
    }, OrchidClient.query(this.apiVersion, {}), undefined, options);
  }

  /** `GET /.../virtualNetworkGateways/{virtualNetworkGatewayName}`. */
  virtualNetworkGatewaysGet(
    scope: ResourceGroupScope,
    virtualNetworkGatewayName: string,
    options: RequestOptions = {}
  ): Promise<AzureResource> {
    return this.call("GET", `${NETWORK_BASE}/virtualNetworkGateways/{virtualNetworkGatewayName}`, {
      ...this.subscription(scope),
      virtualNetworkGatewayName,
    }, OrchidClient.query(this.apiVersion, {}), undefined, options);
  }

  /** `PATCH /.../virtualNetworkGateways/{virtualNetworkGatewayName}` — update tags. */
  virtualNetworkGatewaysUpdateTags(
    scope: ResourceGroupScope,
    virtualNetworkGatewayName: string,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<AzureResource> {
    return this.call("PATCH", `${NETWORK_BASE}/virtualNetworkGateways/{virtualNetworkGatewayName}`, {
      ...this.subscription(scope),
      virtualNetworkGatewayName,
    }, OrchidClient.query(this.apiVersion, {}), body, options);
  }

  /** `PUT /.../virtualNetworkGateways/{virtualNetworkGatewayName}`. */
  virtualNetworkGatewaysCreateOrUpdate(
    scope: ResourceGroupScope,
    virtualNetworkGatewayName: string,
    body: AzureResource,
    options: RequestOptions = {}
  ): Promise<AzureResource> {
    return this.call("PUT", `${NETWORK_BASE}/virtualNetworkGateways/{virtualNetworkGatewayName}`, {
      ...this.subscription(scope),
      virtualNetworkGatewayName,
    }, OrchidClient.query(this.apiVersion, {}), body, options);
  }

  /** `GET /.../virtualNetworkGateways/{virtualNetworkGatewayName}/connections`. */
  virtualNetworkGatewaysListConnections(
    scope: ResourceGroupScope,
    virtualNetworkGatewayName: string,
    options: RequestOptions = {}
  ): Promise<ListResult<AzureResource>> {
    return this.call("GET", `${NETWORK_BASE}/virtualNetworkGateways/{virtualNetworkGatewayName}/connections`, {
      ...this.subscription(scope),
      virtualNetworkGatewayName,
    }, OrchidClient.query(this.apiVersion, {}), undefined, options);
  }

  /** `POST /.../virtualNetworkGateways/{virtualNetworkGatewayName}/generatevpnclientpackage`. */
  virtualNetworkGatewaysGenerateVpnClientPackage(
    scope: ResourceGroupScope,
    virtualNetworkGatewayName: string,
    body: VpnClientParameters,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.call("POST", `${NETWORK_BASE}/virtualNetworkGateways/{virtualNetworkGatewayName}/generatevpnclientpackage`, {
      ...this.subscription(scope),
      virtualNetworkGatewayName,
    }, OrchidClient.query(this.apiVersion, {}), body, options);
  }

  /** `POST /.../virtualNetworkGateways/{virtualNetworkGatewayName}/generatevpnprofile`. */
  virtualNetworkGatewaysGenerateVpnProfile(
    scope: ResourceGroupScope,
    virtualNetworkGatewayName: string,
    body: VpnClientParameters,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.call("POST", `${NETWORK_BASE}/virtualNetworkGateways/{virtualNetworkGatewayName}/generatevpnprofile`, {
      ...this.subscription(scope),
      virtualNetworkGatewayName,
    }, OrchidClient.query(this.apiVersion, {}), body, options);
  }

  /** `POST /.../virtualNetworkGateways/{virtualNetworkGatewayName}/getAdvertisedRoutes`. */
  virtualNetworkGatewaysGetAdvertisedRoutes(
    scope: ResourceGroupScope,
    virtualNetworkGatewayName: string,
    peer: string,
    options: RequestOptions = {}
  ): Promise<GatewayRouteListResult> {
    return this.call("POST", `${NETWORK_BASE}/virtualNetworkGateways/{virtualNetworkGatewayName}/getAdvertisedRoutes`, {
      ...this.subscription(scope),
      virtualNetworkGatewayName,
    }, OrchidClient.query(this.apiVersion, { peer }), undefined, options);
  }

  /** `POST /.../virtualNetworkGateways/{virtualNetworkGatewayName}/getBgpPeerStatus`. */
  virtualNetworkGatewaysGetBgpPeerStatus(
    scope: ResourceGroupScope,
    virtualNetworkGatewayName: string,
    peer?: string,
    options: RequestOptions = {}
  ): Promise<BgpPeerStatusListResult> {
    return this.call("POST", `${NETWORK_BASE}/virtualNetworkGateways/{virtualNetworkGatewayName}/getBgpPeerStatus`, {
      ...this.subscription(scope),
      virtualNetworkGatewayName,
    }, OrchidClient.query(this.apiVersion, { peer }), undefined, options);
  }

  /** `POST /.../virtualNetworkGateways/{virtualNetworkGatewayName}/getLearnedRoutes`. */
  virtualNetworkGatewaysGetLearnedRoutes(
    scope: ResourceGroupScope,
    virtualNetworkGatewayName: string,
    options: RequestOptions = {}
  ): Promise<GatewayRouteListResult> {
    return this.call("POST", `${NETWORK_BASE}/virtualNetworkGateways/{virtualNetworkGatewayName}/getLearnedRoutes`, {
      ...this.subscription(scope),
      virtualNetworkGatewayName,
    }, OrchidClient.query(this.apiVersion, {}), undefined, options);
  }

  /** `POST /.../virtualNetworkGateways/{virtualNetworkGatewayName}/getvpnprofilepackageurl`. */
  virtualNetworkGatewaysGetVpnProfilePackageUrl(
    scope: ResourceGroupScope,
    virtualNetworkGatewayName: string,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.call("POST", `${NETWORK_BASE}/virtualNetworkGateways/{virtualNetworkGatewayName}/getvpnprofilepackageurl`, {
      ...this.subscription(scope),
      virtualNetworkGatewayName,
    }, OrchidClient.query(this.apiVersion, {}), undefined, options);
  }

  /** `POST /.../virtualNetworkGateways/{virtualNetworkGatewayName}/reset`. */
  virtualNetworkGatewaysReset(
    scope: ResourceGroupScope,
    virtualNetworkGatewayName: string,
    gatewayVip?: string,
    options: RequestOptions = {}
  ): Promise<AzureResource> {
    return this.call("POST", `${NETWORK_BASE}/virtualNetworkGateways/{virtualNetworkGatewayName}/reset`, {
      ...this.subscription(scope),
      virtualNetworkGatewayName,
    }, OrchidClient.query(this.apiVersion, { gatewayVip }), undefined, options);
  }

  /** `POST /.../virtualNetworkGateways/{virtualNetworkGatewayName}/supportedvpndevices`. */
  virtualNetworkGatewaysSupportedVpnDevices(
    scope: ResourceGroupScope,
    virtualNetworkGatewayName: string,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.call("POST", `${NETWORK_BASE}/virtualNetworkGateways/{virtualNetworkGatewayName}/supportedvpndevices`, {
      ...this.subscription(scope),
      virtualNetworkGatewayName,
    }, OrchidClient.query(this.apiVersion, {}), undefined, options);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
