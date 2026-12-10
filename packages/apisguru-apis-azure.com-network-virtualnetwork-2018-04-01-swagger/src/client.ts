/**
 * Zero-dependency TypeScript SDK for the Azure Virtual Network management API
 * (`apisguru-apis-azure.com-network-virtualnetwork-2018-04-01-swagger`).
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

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Reference to another subresource (base type of every Azure resource). */
export interface SubResource {
  readonly id?: string;
}

/** AddressSpace contains an array of IP address ranges that can be used by subnets. */
export interface AddressSpace {
  readonly addressPrefixes?: readonly string[];
}

/** DHCP options of a virtual network. */
export interface DhcpOptions {
  readonly dnsServers?: readonly string[];
}

/** The service endpoint properties. */
export interface ServiceEndpointPropertiesFormat {
  readonly locations?: readonly string[];
  readonly provisioningState?: string;
  readonly service?: string;
}

/** ResourceNavigationLink resource. */
export interface ResourceNavigationLink extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: ResourceNavigationLinkFormat;
}

/** Properties of ResourceNavigationLink. */
export interface ResourceNavigationLinkFormat {
  readonly link?: string;
  readonly linkedResourceType?: string;
  readonly provisioningState?: string;
}

/** An IP configuration referencing a subnet (from networkInterface.json). */
export interface IpConfiguration extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: {
    readonly privateIPAddress?: string;
    readonly privateIPAllocationMethod?: "Static" | "Dynamic";
    readonly provisioningState?: string;
    readonly publicIPAddress?: SubResource;
  };
}

/** Network security group attached to a subnet (from networkSecurityGroup.json). */
export interface NetworkSecurityGroup extends SubResource {
  readonly etag?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
  readonly properties?: {
    readonly provisioningState?: string;
    readonly resourceGuid?: string;
    readonly securityRules?: readonly SubResource[];
  };
}

/** Route table attached to a subnet (from routeTable.json). */
export interface RouteTable extends SubResource {
  readonly etag?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
  readonly properties?: {
    readonly provisioningState?: string;
    readonly disableBgpRoutePropagation?: boolean;
    readonly routes?: readonly SubResource[];
  };
}

/** Properties of the subnet. */
export interface SubnetPropertiesFormat {
  readonly addressPrefix?: string;
  readonly ipConfigurations?: readonly IpConfiguration[];
  readonly networkSecurityGroup?: NetworkSecurityGroup;
  readonly provisioningState?: string;
  readonly resourceNavigationLinks?: readonly ResourceNavigationLink[];
  readonly routeTable?: RouteTable;
  readonly serviceEndpoints?: readonly ServiceEndpointPropertiesFormat[];
}

/** Subnet in a virtual network resource. */
export interface Subnet extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: SubnetPropertiesFormat;
}

/** Response for ListSubnets API service call. */
export interface SubnetListResult {
  readonly nextLink?: string;
  readonly value?: readonly Subnet[];
}

/** Properties of the virtual network. */
export interface VirtualNetworkPropertiesFormat {
  readonly addressSpace?: AddressSpace;
  readonly ddosProtectionPlan?: SubResource;
  readonly dhcpOptions?: DhcpOptions;
  readonly enableDdosProtection?: boolean;
  readonly enableVmProtection?: boolean;
  readonly provisioningState?: string;
  readonly resourceGuid?: string;
  readonly subnets?: readonly Subnet[];
  readonly virtualNetworkPeerings?: readonly VirtualNetworkPeering[];
}

/** Virtual Network resource. */
export interface VirtualNetwork extends SubResource {
  readonly etag?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
  readonly properties?: VirtualNetworkPropertiesFormat;
}

/** Response for the ListVirtualNetworks API service call. */
export interface VirtualNetworkListResult {
  readonly nextLink?: string;
  readonly value?: readonly VirtualNetwork[];
}

/** The status of a virtual network peering. */
export type VirtualNetworkPeeringState = "Initiated" | "Connected" | "Disconnected";

/** Properties of the virtual network peering. */
export interface VirtualNetworkPeeringPropertiesFormat {
  readonly allowForwardedTraffic?: boolean;
  readonly allowGatewayTransit?: boolean;
  readonly allowVirtualNetworkAccess?: boolean;
  readonly peeringState?: VirtualNetworkPeeringState;
  readonly provisioningState?: string;
  readonly remoteAddressSpace?: AddressSpace;
  readonly remoteVirtualNetwork?: SubResource;
  readonly useRemoteGateways?: boolean;
}

/** Peerings in a virtual network resource. */
export interface VirtualNetworkPeering extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: VirtualNetworkPeeringPropertiesFormat;
}

/** Response for the ListPeerings API service call. */
export interface VirtualNetworkPeeringListResult {
  readonly nextLink?: string;
  readonly value?: readonly VirtualNetworkPeering[];
}

/** Usage strings container. */
export interface VirtualNetworkUsageName {
  readonly localizedValue?: string;
  readonly value?: string;
}

/** Usage details for subnet. */
export interface VirtualNetworkUsage {
  readonly currentValue?: number;
  readonly id?: string;
  readonly limit?: number;
  readonly name?: VirtualNetworkUsageName;
  readonly unit?: string;
}

/** Response for the virtual networks GetUsage API service call. */
export interface VirtualNetworkListUsageResult {
  readonly nextLink?: string;
  readonly value?: readonly VirtualNetworkUsage[];
}

/** Response for CheckIPAddressAvailability API service call. */
export interface IPAddressAvailabilityResult {
  readonly available?: boolean;
  readonly availableIPAddresses?: readonly string[];
}

/** Tags object for patch operations. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Subscription used when a path parameter is not supplied per call. */
  subscriptionId?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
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
  readonly apiVersion?: string;
}

/** Per-call options for read operations that support `$expand`. */
export interface GetOptions extends RequestOptions {
  readonly expand?: string;
}

/** Parameters identifying one virtual network. */
export interface VirtualNetworkParams {
  readonly resourceGroupName: string;
  readonly virtualNetworkName: string;
}

/** Parameters identifying one subnet. */
export interface SubnetParams extends VirtualNetworkParams {
  readonly subnetName: string;
}

/** Parameters identifying one virtual network peering. */
export interface PeeringParams extends VirtualNetworkParams {
  readonly virtualNetworkPeeringName: string;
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
const DEFAULT_API_VERSION = "2018-04-01";
const SUBSCRIPTION_VNETS = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks";
const RESOURCE_GROUP_VNETS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks";
const VIRTUAL_NETWORK = `${RESOURCE_GROUP_VNETS}/{virtualNetworkName}`;
const SUBNET = `${VIRTUAL_NETWORK}/subnets/{subnetName}`;
const PEERING = `${VIRTUAL_NETWORK}/virtualNetworkPeerings/{virtualNetworkPeeringName}`;
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Virtual Network management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token, subscriptionId });
 * const networks = await client.listAllVirtualNetworks();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = key === "subscriptionId" && pathParams[key] === undefined ? this.subscriptionId : pathParams[key];
      if (value === undefined || value === "") {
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
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../providers/Microsoft.Network/virtualNetworks` — all virtual networks in a subscription. */
  async listAllVirtualNetworks(options: RequestOptions = {}): Promise<VirtualNetworkListResult> {
    return this.request<VirtualNetworkListResult>("GET", SUBSCRIPTION_VNETS, {}, undefined, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../virtualNetworks` — all virtual networks in a resource group. */
  async listVirtualNetworks(
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkListResult> {
    return this.request<VirtualNetworkListResult>(
      "GET",
      RESOURCE_GROUP_VNETS,
      { resourceGroupName },
      undefined,
      options
    );
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}` — one virtual network by resource group. */
  async getVirtualNetwork(
    params: VirtualNetworkParams,
    options: GetOptions = {}
  ): Promise<VirtualNetwork> {
    return this.request<VirtualNetwork>(
      "GET",
      VIRTUAL_NETWORK,
      { ...params },
      undefined,
      { apiVersion: options.apiVersion, signal: options.signal },
      { $expand: options.expand }
    );
  }

  /** `PUT .../virtualNetworks/{virtualNetworkName}` — create or update a virtual network. */
  async createOrUpdateVirtualNetwork(
    params: VirtualNetworkParams,
    body: VirtualNetwork,
    options: RequestOptions = {}
  ): Promise<VirtualNetwork> {
    return this.request<VirtualNetwork>("PUT", VIRTUAL_NETWORK, { ...params }, body, options);
  }

  /** `PATCH .../virtualNetworks/{virtualNetworkName}` — update virtual network tags. */
  async updateVirtualNetworkTags(
    params: VirtualNetworkParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<VirtualNetwork> {
    return this.request<VirtualNetwork>("PATCH", VIRTUAL_NETWORK, { ...params }, body, options);
  }

  /** `DELETE .../virtualNetworks/{virtualNetworkName}` — delete a virtual network (long running). */
  async deleteVirtualNetwork(params: VirtualNetworkParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", VIRTUAL_NETWORK, { ...params }, undefined, options);
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}/CheckIPAddressAvailability` — private IP availability. */
  async checkIPAddressAvailability(
    params: VirtualNetworkParams,
    ipAddress?: string,
    options: RequestOptions = {}
  ): Promise<IPAddressAvailabilityResult> {
    return this.request<IPAddressAvailabilityResult>(
      "GET",
      `${VIRTUAL_NETWORK}/CheckIPAddressAvailability`,
      { ...params },
      undefined,
      options,
      { ipAddress }
    );
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}/usages` — usage stats for a virtual network. */
  async listUsage(params: VirtualNetworkParams, options: RequestOptions = {}): Promise<VirtualNetworkListUsageResult> {
    return this.request<VirtualNetworkListUsageResult>(
      "GET",
      `${VIRTUAL_NETWORK}/usages`,
      { ...params },
      undefined,
      options
    );
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}/subnets` — all subnets in a virtual network. */
  async listSubnets(params: VirtualNetworkParams, options: RequestOptions = {}): Promise<SubnetListResult> {
    return this.request<SubnetListResult>("GET", `${VIRTUAL_NETWORK}/subnets`, { ...params }, undefined, options);
  }

  /** `GET .../subnets/{subnetName}` — one subnet by virtual network and resource group. */
  async getSubnet(params: SubnetParams, options: GetOptions = {}): Promise<Subnet> {
    return this.request<Subnet>(
      "GET",
      SUBNET,
      { ...params },
      undefined,
      { apiVersion: options.apiVersion, signal: options.signal },
      { $expand: options.expand }
    );
  }

  /** `PUT .../subnets/{subnetName}` — create or update a subnet. */
  async createOrUpdateSubnet(params: SubnetParams, body: Subnet, options: RequestOptions = {}): Promise<Subnet> {
    return this.request<Subnet>("PUT", SUBNET, { ...params }, body, options);
  }

  /** `DELETE .../subnets/{subnetName}` — delete a subnet (long running). */
  async deleteSubnet(params: SubnetParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", SUBNET, { ...params }, undefined, options);
  }

  /** `GET .../virtualNetworkPeerings` — all peerings in a virtual network. */
  async listPeerings(
    params: VirtualNetworkParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkPeeringListResult> {
    return this.request<VirtualNetworkPeeringListResult>(
      "GET",
      `${VIRTUAL_NETWORK}/virtualNetworkPeerings`,
      { ...params },
      undefined,
      options
    );
  }

  /** `GET .../virtualNetworkPeerings/{virtualNetworkPeeringName}` — one peering. */
  async getPeering(params: PeeringParams, options: RequestOptions = {}): Promise<VirtualNetworkPeering> {
    return this.request<VirtualNetworkPeering>("GET", PEERING, { ...params }, undefined, options);
  }

  /** `PUT .../virtualNetworkPeerings/{virtualNetworkPeeringName}` — create or update a peering. */
  async createOrUpdatePeering(
    params: PeeringParams,
    body: VirtualNetworkPeering,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkPeering> {
    return this.request<VirtualNetworkPeering>("PUT", PEERING, { ...params }, body, options);
  }

  /** `DELETE .../virtualNetworkPeerings/{virtualNetworkPeeringName}` — delete a peering (long running). */
  async deletePeering(params: PeeringParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", PEERING, { ...params }, undefined, options);
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    body: unknown,
    options: RequestOptions,
    query: Record<string, QueryValue> = {}
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      ...query,
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    const payload = body === undefined ? undefined : JSON.stringify(body);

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
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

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
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
