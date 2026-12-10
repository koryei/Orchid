/**
 * Zero-dependency TypeScript SDK for the Azure Network Virtual Network Gateway
 * Resource Provider (`apisguru-apis-azure.com-network-virtualnetworkgateway-2015-06-15-swagger`).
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
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}",
    operationId: "VirtualNetworkGateways_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/generatevpnclientpackage",
    operationId: "VirtualNetworkGateways_Generatevpnclientpackage",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/reset",
    operationId: "VirtualNetworkGateways_Reset",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Properties shared by every Azure Resource Manager resource. */
export interface ResourceBase {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** BGP settings of a gateway. */
export interface BgpSettings {
  readonly asn?: number;
  readonly bgpPeeringAddress?: string;
  readonly peerWeight?: number;
}

/** Address space of a virtual network or local network gateway. */
export interface AddressSpace {
  readonly addressPrefixes?: readonly string[];
}

/** Azure resource manager sub-resource reference. */
export interface SubResource {
  readonly id?: string;
}

/** Local network gateway properties. */
export interface LocalNetworkGatewayPropertiesFormat {
  readonly bgpSettings?: BgpSettings;
  readonly gatewayIpAddress?: string;
  readonly localNetworkAddressSpace?: AddressSpace;
  readonly provisioningState?: string;
  readonly resourceGuid?: string;
}

/** A common class for general resource information. */
export interface LocalNetworkGateway extends ResourceBase {
  readonly etag?: string;
  readonly properties?: LocalNetworkGatewayPropertiesFormat;
}

/** Response for ListLocalNetworkGateways API service call. */
export interface LocalNetworkGatewayListResult {
  readonly nextLink?: string;
  readonly value?: readonly LocalNetworkGateway[];
}

/** Gateway SKU details. */
export interface VirtualNetworkGatewaySku {
  readonly capacity?: number;
  readonly name?: "Basic" | "HighPerformance" | "Standard";
  readonly tier?: "Basic" | "HighPerformance" | "Standard";
}

/** VPN client root certificate. */
export interface VpnClientRootCertificate extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: {
    readonly provisioningState?: string;
    readonly publicCertData?: string;
  };
}

/** VPN client revoked certificate. */
export interface VpnClientRevokedCertificate extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: {
    readonly provisioningState?: string;
    readonly thumbprint?: string;
  };
}

/** VPN client configuration for a P2S client. */
export interface VpnClientConfiguration {
  readonly vpnClientAddressPool?: AddressSpace;
  readonly vpnClientRevokedCertificates?: readonly VpnClientRevokedCertificate[];
  readonly vpnClientRootCertificates?: readonly VpnClientRootCertificate[];
}

/** IP configuration of a virtual network gateway. */
export interface VirtualNetworkGatewayIPConfiguration extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: {
    readonly privateIPAddress?: string;
    readonly privateIPAllocationMethod?: "Static" | "Dynamic";
    readonly provisioningState?: string;
    readonly publicIPAddress?: SubResource;
    readonly subnet?: SubResource;
  };
}

/** Virtual network gateway properties. */
export interface VirtualNetworkGatewayPropertiesFormat {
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
export interface VirtualNetworkGateway extends ResourceBase {
  readonly etag?: string;
  readonly properties?: VirtualNetworkGatewayPropertiesFormat;
}

/** Response for the ListVirtualNetworkGateways API service call. */
export interface VirtualNetworkGatewayListResult {
  readonly nextLink?: string;
  readonly value?: readonly VirtualNetworkGateway[];
}

/** Virtual network gateway connection properties. */
export interface VirtualNetworkGatewayConnectionPropertiesFormat {
  readonly authorizationKey?: string;
  readonly connectionStatus?: "Unknown" | "Connecting" | "Connected" | "NotConnected";
  readonly connectionType?: "IPsec" | "Vnet2Vnet" | "ExpressRoute" | "VPNClient";
  readonly egressBytesTransferred?: number;
  readonly enableBgp?: boolean;
  readonly ingressBytesTransferred?: number;
  readonly localNetworkGateway2?: LocalNetworkGateway;
  readonly peer?: SubResource;
  readonly provisioningState?: string;
  readonly resourceGuid?: string;
  readonly routingWeight?: number;
  readonly sharedKey?: string;
  readonly virtualNetworkGateway1?: VirtualNetworkGateway;
  readonly virtualNetworkGateway2?: VirtualNetworkGateway;
}

/** A common class for general resource information. */
export interface VirtualNetworkGatewayConnection extends ResourceBase {
  readonly etag?: string;
  readonly properties?: VirtualNetworkGatewayConnectionPropertiesFormat;
}

/** Response for the ListVirtualNetworkGatewayConnections API service call. */
export interface VirtualNetworkGatewayConnectionListResult {
  readonly nextLink?: string;
  readonly value?: readonly VirtualNetworkGatewayConnection[];
}

/** Response for the GetConnectionSharedKey API service call. */
export interface ConnectionSharedKeyResult {
  readonly value?: string;
}

/** Response for the SetConnectionSharedKey API service call. */
export interface ConnectionSharedKey {
  readonly value?: string;
}

/** Parameters for the ResetSharedKey API service call. */
export interface ConnectionResetSharedKey {
  readonly keyLength?: number;
}

/** Parameters for generating a VPN client package. */
export interface VpnClientParameters {
  readonly ProcessorArchitecture?: "Amd64" | "X86";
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

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Options accepted by connection operations. */
export interface ConnectionParams {
  subscriptionId: string;
  resourceGroupName: string;
  virtualNetworkGatewayConnectionName: string;
  apiVersion?: string;
}

/** Options accepted by the connection collection operations. */
export interface ConnectionListParams {
  subscriptionId: string;
  resourceGroupName: string;
  apiVersion?: string;
}

/** Options accepted by local network gateway operations. */
export interface LocalNetworkGatewayParams {
  subscriptionId: string;
  resourceGroupName: string;
  localNetworkGatewayName: string;
  apiVersion?: string;
}

/** Options accepted by the local network gateway collection operations. */
export interface LocalNetworkGatewayListParams {
  subscriptionId: string;
  resourceGroupName: string;
  apiVersion?: string;
}

/** Options accepted by virtual network gateway operations. */
export interface VirtualNetworkGatewayParams {
  subscriptionId: string;
  resourceGroupName: string;
  virtualNetworkGatewayName: string;
  apiVersion?: string;
}

/** Options accepted by the virtual network gateway collection operations. */
export interface VirtualNetworkGatewayListParams {
  subscriptionId: string;
  resourceGroupName: string;
  apiVersion?: string;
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
const DEFAULT_API_VERSION = "2015-06-15";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const NETWORK_ROOT = "/providers/Microsoft.Network";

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

  /** `GET .../connections` — all virtual network gateway connections in a resource group. */
  async virtualNetworkGatewayConnectionsList(
    params: ConnectionListParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayConnectionListResult> {
    return this.request<VirtualNetworkGatewayConnectionListResult>(
      "GET",
      this.groupPath(params) + "/connections",
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `GET .../connections/{name}` — one virtual network gateway connection. */
  async virtualNetworkGatewayConnectionsGet(
    params: ConnectionParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayConnection> {
    return this.request<VirtualNetworkGatewayConnection>(
      "GET",
      this.connectionPath(params),
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `PUT .../connections/{name}` — create or update a virtual network gateway connection. */
  async virtualNetworkGatewayConnectionsCreateOrUpdate(
    params: ConnectionParams,
    body: VirtualNetworkGatewayConnection,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayConnection> {
    return this.request<VirtualNetworkGatewayConnection>(
      "PUT",
      this.connectionPath(params),
      params.apiVersion,
      body,
      options
    );
  }

  /** `DELETE .../connections/{name}` — delete a virtual network gateway connection. */
  async virtualNetworkGatewayConnectionsDelete(
    params: ConnectionParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>("DELETE", this.connectionPath(params), params.apiVersion, undefined, options);
  }

  /** `GET .../connections/{name}/sharedkey` — the shared key of a connection. */
  async virtualNetworkGatewayConnectionsGetSharedKey(
    params: ConnectionParams,
    options: RequestOptions = {}
  ): Promise<ConnectionSharedKeyResult> {
    return this.request<ConnectionSharedKeyResult>(
      "GET",
      `${this.connectionPath(params)}/sharedkey`,
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `PUT .../connections/{name}/sharedkey` — set the shared key of a connection. */
  async virtualNetworkGatewayConnectionsSetSharedKey(
    params: ConnectionParams,
    body: ConnectionSharedKey,
    options: RequestOptions = {}
  ): Promise<ConnectionSharedKey> {
    return this.request<ConnectionSharedKey>(
      "PUT",
      `${this.connectionPath(params)}/sharedkey`,
      params.apiVersion,
      body,
      options
    );
  }

  /** `POST .../connections/{name}/sharedkey/reset` — reset the shared key of a connection. */
  async virtualNetworkGatewayConnectionsResetSharedKey(
    params: ConnectionParams,
    body: ConnectionResetSharedKey,
    options: RequestOptions = {}
  ): Promise<ConnectionResetSharedKey> {
    return this.request<ConnectionResetSharedKey>(
      "POST",
      `${this.connectionPath(params)}/sharedkey/reset`,
      params.apiVersion,
      body,
      options
    );
  }

  /** `GET .../localNetworkGateways` — all local network gateways in a resource group. */
  async localNetworkGatewaysList(
    params: LocalNetworkGatewayListParams,
    options: RequestOptions = {}
  ): Promise<LocalNetworkGatewayListResult> {
    return this.request<LocalNetworkGatewayListResult>(
      "GET",
      this.groupPath(params) + "/localNetworkGateways",
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `GET .../localNetworkGateways/{name}` — one local network gateway. */
  async localNetworkGatewaysGet(
    params: LocalNetworkGatewayParams,
    options: RequestOptions = {}
  ): Promise<LocalNetworkGateway> {
    return this.request<LocalNetworkGateway>(
      "GET",
      this.localGatewayPath(params),
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `PUT .../localNetworkGateways/{name}` — create or update a local network gateway. */
  async localNetworkGatewaysCreateOrUpdate(
    params: LocalNetworkGatewayParams,
    body: LocalNetworkGateway,
    options: RequestOptions = {}
  ): Promise<LocalNetworkGateway> {
    return this.request<LocalNetworkGateway>(
      "PUT",
      this.localGatewayPath(params),
      params.apiVersion,
      body,
      options
    );
  }

  /** `DELETE .../localNetworkGateways/{name}` — delete a local network gateway. */
  async localNetworkGatewaysDelete(
    params: LocalNetworkGatewayParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>("DELETE", this.localGatewayPath(params), params.apiVersion, undefined, options);
  }

  /** `GET .../virtualNetworkGateways` — all virtual network gateways in a resource group. */
  async virtualNetworkGatewaysList(
    params: VirtualNetworkGatewayListParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayListResult> {
    return this.request<VirtualNetworkGatewayListResult>(
      "GET",
      this.groupPath(params) + "/virtualNetworkGateways",
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `GET .../virtualNetworkGateways/{name}` — one virtual network gateway. */
  async virtualNetworkGatewaysGet(
    params: VirtualNetworkGatewayParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGateway> {
    return this.request<VirtualNetworkGateway>(
      "GET",
      this.gatewayPath(params),
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `PUT .../virtualNetworkGateways/{name}` — create or update a virtual network gateway. */
  async virtualNetworkGatewaysCreateOrUpdate(
    params: VirtualNetworkGatewayParams,
    body: VirtualNetworkGateway,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGateway> {
    return this.request<VirtualNetworkGateway>(
      "PUT",
      this.gatewayPath(params),
      params.apiVersion,
      body,
      options
    );
  }

  /** `DELETE .../virtualNetworkGateways/{name}` — delete a virtual network gateway. */
  async virtualNetworkGatewaysDelete(
    params: VirtualNetworkGatewayParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>("DELETE", this.gatewayPath(params), params.apiVersion, undefined, options);
  }

  /** `POST .../virtualNetworkGateways/{name}/generatevpnclientpackage` — generate a VPN client package. */
  async virtualNetworkGatewaysGeneratevpnclientpackage(
    params: VirtualNetworkGatewayParams,
    body: VpnClientParameters,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request<string>(
      "POST",
      `${this.gatewayPath(params)}/generatevpnclientpackage`,
      params.apiVersion,
      body,
      options
    );
  }

  /** `POST .../virtualNetworkGateways/{name}/reset` — reset the primary of a virtual network gateway. */
  async virtualNetworkGatewaysReset(
    params: VirtualNetworkGatewayParams,
    body: VirtualNetworkGateway,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGateway> {
    return this.request<VirtualNetworkGateway>(
      "POST",
      `${this.gatewayPath(params)}/reset`,
      params.apiVersion,
      body,
      options
    );
  }

  private groupPath(params: { subscriptionId: string; resourceGroupName: string }): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      NETWORK_ROOT
    );
  }

  private connectionPath(params: ConnectionParams): string {
    return `${this.groupPath(params)}/connections/${encodeSegment(
      params.virtualNetworkGatewayConnectionName,
      "virtualNetworkGatewayConnectionName"
    )}`;
  }

  private localGatewayPath(params: LocalNetworkGatewayParams): string {
    return `${this.groupPath(params)}/localNetworkGateways/${encodeSegment(
      params.localNetworkGatewayName,
      "localNetworkGatewayName"
    )}`;
  }

  private gatewayPath(params: VirtualNetworkGatewayParams): string {
    return `${this.groupPath(params)}/virtualNetworkGateways/${encodeSegment(
      params.virtualNetworkGatewayName,
      "virtualNetworkGatewayName"
    )}`;
  }

  private async request<T>(
    method: string,
    path: string,
    apiVersion: string | undefined,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { "api-version": apiVersion ?? this.apiVersion });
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
