/**
 * Zero-dependency TypeScript SDK for the Azure Network Management API
 * (`apisguru-apis-azure.com-network-virtualnetwork-2017-11-01-swagger`).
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks",
    operationId: "VirtualNetworks_ListAll",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks",
    operationId: "VirtualNetworks_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
    operationId: "VirtualNetworks_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
    operationId: "VirtualNetworks_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
    operationId: "VirtualNetworks_UpdateTags",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
    operationId: "VirtualNetworks_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/CheckIPAddressAvailability",
    operationId: "VirtualNetworks_CheckIPAddressAvailability",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets",
    operationId: "Subnets_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}",
    operationId: "Subnets_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}",
    operationId: "Subnets_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}",
    operationId: "Subnets_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/usages",
    operationId: "VirtualNetworks_ListUsage",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings",
    operationId: "VirtualNetworkPeerings_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}",
    operationId: "VirtualNetworkPeerings_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}",
    operationId: "VirtualNetworkPeerings_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}",
    operationId: "VirtualNetworkPeerings_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** API version pinned by the OpenAPI document. */
export const DEFAULT_API_VERSION = "2017-11-01";

/** Default API root taken from the OpenAPI `servers` entry. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** AddressSpace contains an array of IP address ranges usable by subnets. */
export interface AddressSpace {
  readonly addressPrefixes?: readonly string[];
}

/** DHCP options applied to VMs deployed in the virtual network. */
export interface DhcpOptions {
  readonly dnsServers?: readonly string[];
}

/** Service endpoint attached to a subnet. */
export interface ServiceEndpointPropertiesFormat {
  readonly service?: string;
  readonly locations?: readonly string[];
  readonly provisioningState?: string;
}

/** Subnet properties. */
export interface SubnetPropertiesFormat {
  readonly addressPrefix?: string;
  readonly provisioningState?: string;
  readonly serviceEndpoints?: readonly ServiceEndpointPropertiesFormat[];
}

/** Subnet in a virtual network resource. */
export interface Subnet {
  readonly id?: string;
  readonly name?: string;
  readonly etag?: string;
  readonly properties?: SubnetPropertiesFormat;
}

/** Properties of the virtual network peering. */
export interface VirtualNetworkPeeringPropertiesFormat {
  readonly allowForwardedTraffic?: boolean;
  readonly allowGatewayTransit?: boolean;
  readonly allowVirtualNetworkAccess?: boolean;
  readonly peeringState?: "Initiated" | "Connected" | "Disconnected";
  readonly provisioningState?: string;
  readonly remoteAddressSpace?: AddressSpace;
  readonly remoteVirtualNetwork?: { readonly id?: string };
  readonly useRemoteGateways?: boolean;
}

/** Peerings in a virtual network resource. */
export interface VirtualNetworkPeering {
  readonly id?: string;
  readonly name?: string;
  readonly etag?: string;
  readonly properties?: VirtualNetworkPeeringPropertiesFormat;
}

/** Properties of the virtual network resource. */
export interface VirtualNetworkPropertiesFormat {
  readonly addressSpace?: AddressSpace;
  readonly dhcpOptions?: DhcpOptions;
  readonly enableDdosProtection?: boolean;
  readonly enableVmProtection?: boolean;
  readonly provisioningState?: string;
  readonly resourceGuid?: string;
  readonly subnets?: readonly Subnet[];
  readonly virtualNetworkPeerings?: readonly VirtualNetworkPeering[];
}

/** Virtual Network resource. */
export interface VirtualNetwork {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Record<string, string>;
  readonly etag?: string;
  readonly properties?: VirtualNetworkPropertiesFormat;
}

/** Tags payload accepted by `PATCH` operations. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** Response for `CheckIPAddressAvailability`. */
export interface IPAddressAvailabilityResult {
  readonly available?: boolean;
  readonly availableIPAddresses?: readonly string[];
}

/** Usage details for a subnet. */
export interface VirtualNetworkUsage {
  readonly currentValue?: number;
  readonly id?: string;
  readonly limit?: number;
  readonly name?: { readonly localizedValue?: string; readonly value?: string };
  readonly unit?: string;
}

/** Pageable list envelope returned by Azure collection endpoints. */
export interface ListResult<T> {
  readonly value?: readonly T[];
  readonly nextLink?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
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

/** Path parameters shared by every operation of this document. */
export interface SubscriptionRequest {
  subscriptionId: string;
  apiVersion?: string;
}

/** Path parameters shared by resource-group scoped operations. */
export interface ResourceGroupRequest extends SubscriptionRequest {
  resourceGroupName: string;
}

/** Path parameters identifying one virtual network. */
export interface VirtualNetworkRequest extends ResourceGroupRequest {
  virtualNetworkName: string;
  expand?: string;
}

/** Path parameters identifying one subnet. */
export interface SubnetRequest extends VirtualNetworkRequest {
  subnetName: string;
}

/** Path parameters identifying one virtual network peering. */
export interface PeeringRequest extends VirtualNetworkRequest {
  virtualNetworkPeeringName: string;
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

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function segment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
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
 * Typed client for the Azure Network Management API (virtual networks).
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const nets = await client.virtualNetworksListAll({ subscriptionId: "subid" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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
    if (relative.startsWith("//") || relative.includes("\\") || relative.split("/").includes("..")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks` */
  virtualNetworksListAll(
    params: SubscriptionRequest,
    options: RequestOptions = {}
  ): Promise<ListResult<VirtualNetwork>> {
    return this.request(
      "GET",
      `/subscriptions/${segment(params.subscriptionId)}/providers/Microsoft.Network/virtualNetworks`,
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks` */
  virtualNetworksList(
    params: ResourceGroupRequest,
    options: RequestOptions = {}
  ): Promise<ListResult<VirtualNetwork>> {
    return this.request(
      "GET",
      `${this.groupPath(params)}/virtualNetworks`,
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      undefined,
      options
    );
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}` */
  virtualNetworksGet(
    params: VirtualNetworkRequest,
    options: RequestOptions = {}
  ): Promise<VirtualNetwork> {
    return this.request(
      "GET",
      this.vnetPath(params),
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION, $expand: params.expand },
      undefined,
      options
    );
  }

  /** `PUT .../virtualNetworks/{virtualNetworkName}` */
  virtualNetworksCreateOrUpdate(
    params: VirtualNetworkRequest,
    body: VirtualNetwork,
    options: RequestOptions = {}
  ): Promise<VirtualNetwork> {
    return this.request(
      "PUT",
      this.vnetPath(params),
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      body,
      options
    );
  }

  /** `PATCH .../virtualNetworks/{virtualNetworkName}` */
  virtualNetworksUpdateTags(
    params: VirtualNetworkRequest,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<VirtualNetwork> {
    return this.request(
      "PATCH",
      this.vnetPath(params),
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      body,
      options
    );
  }

  /** `DELETE .../virtualNetworks/{virtualNetworkName}` */
  virtualNetworksDelete(
    params: VirtualNetworkRequest,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request(
      "DELETE",
      this.vnetPath(params),
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      undefined,
      options
    );
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}/CheckIPAddressAvailability` */
  virtualNetworksCheckIpAddressAvailability(
    params: VirtualNetworkRequest & { ipAddress?: string },
    options: RequestOptions = {}
  ): Promise<IPAddressAvailabilityResult> {
    return this.request(
      "GET",
      `${this.vnetPath(params)}/CheckIPAddressAvailability`,
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION, ipAddress: params.ipAddress },
      undefined,
      options
    );
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}/usages` */
  virtualNetworksListUsage(
    params: VirtualNetworkRequest,
    options: RequestOptions = {}
  ): Promise<ListResult<VirtualNetworkUsage>> {
    return this.request(
      "GET",
      `${this.vnetPath(params)}/usages`,
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      undefined,
      options
    );
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}/subnets` */
  subnetsList(
    params: VirtualNetworkRequest,
    options: RequestOptions = {}
  ): Promise<ListResult<Subnet>> {
    return this.request(
      "GET",
      `${this.vnetPath(params)}/subnets`,
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      undefined,
      options
    );
  }

  /** `GET .../subnets/{subnetName}` */
  subnetsGet(params: SubnetRequest, options: RequestOptions = {}): Promise<Subnet> {
    return this.request(
      "GET",
      this.subnetPath(params),
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION, $expand: params.expand },
      undefined,
      options
    );
  }

  /** `PUT .../subnets/{subnetName}` */
  subnetsCreateOrUpdate(
    params: SubnetRequest,
    body: Subnet,
    options: RequestOptions = {}
  ): Promise<Subnet> {
    return this.request(
      "PUT",
      this.subnetPath(params),
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      body,
      options
    );
  }

  /** `DELETE .../subnets/{subnetName}` */
  subnetsDelete(params: SubnetRequest, options: RequestOptions = {}): Promise<void> {
    return this.request(
      "DELETE",
      this.subnetPath(params),
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      undefined,
      options
    );
  }

  /** `GET .../virtualNetworkPeerings` */
  virtualNetworkPeeringsList(
    params: VirtualNetworkRequest,
    options: RequestOptions = {}
  ): Promise<ListResult<VirtualNetworkPeering>> {
    return this.request(
      "GET",
      `${this.vnetPath(params)}/virtualNetworkPeerings`,
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      undefined,
      options
    );
  }

  /** `GET .../virtualNetworkPeerings/{virtualNetworkPeeringName}` */
  virtualNetworkPeeringsGet(
    params: PeeringRequest,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkPeering> {
    return this.request(
      "GET",
      this.peeringPath(params),
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      undefined,
      options
    );
  }

  /** `PUT .../virtualNetworkPeerings/{virtualNetworkPeeringName}` */
  virtualNetworkPeeringsCreateOrUpdate(
    params: PeeringRequest,
    body: VirtualNetworkPeering,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkPeering> {
    return this.request(
      "PUT",
      this.peeringPath(params),
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      body,
      options
    );
  }

  /** `DELETE .../virtualNetworkPeerings/{virtualNetworkPeeringName}` */
  virtualNetworkPeeringsDelete(
    params: PeeringRequest,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request(
      "DELETE",
      this.peeringPath(params),
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      undefined,
      options
    );
  }

  private groupPath(params: ResourceGroupRequest): string {
    const subscription = segment(params.subscriptionId);
    const group = segment(params.resourceGroupName);
    return `/subscriptions/${subscription}/resourceGroups/${group}/providers/Microsoft.Network`;
  }

  private vnetPath(params: VirtualNetworkRequest): string {
    return `${this.groupPath(params)}/virtualNetworks/${segment(params.virtualNetworkName)}`;
  }

  private subnetPath(params: SubnetRequest): string {
    return `${this.vnetPath(params)}/subnets/${segment(params.subnetName)}`;
  }

  private peeringPath(params: PeeringRequest): string {
    return `${this.vnetPath(params)}/virtualNetworkPeerings/${segment(
      params.virtualNetworkPeeringName
    )}`;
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
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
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
