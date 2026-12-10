/**
 * Zero-dependency TypeScript SDK for the Azure Virtual Network Resource
 * Provider (`apisguru-apis-azure.com-network-virtualnetwork-2018-10-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTION = "/subscriptions/{subscriptionId}";
const RESOURCE_GROUP = `${SUBSCRIPTION}/resourceGroups/{resourceGroupName}`;
const VNET = `${RESOURCE_GROUP}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}`;
const PEERING = `${VNET}/virtualNetworkPeerings/{virtualNetworkPeeringName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: `${SUBSCRIPTION}/providers/Microsoft.Network/virtualNetworks`,
    operationId: "VirtualNetworks_ListAll",
  },
  {
    method: "GET",
    path: `${RESOURCE_GROUP}/providers/Microsoft.Network/virtualNetworks`,
    operationId: "VirtualNetworks_List",
  },
  { method: "DELETE", path: VNET, operationId: "VirtualNetworks_Delete" },
  { method: "GET", path: VNET, operationId: "VirtualNetworks_Get" },
  { method: "PATCH", path: VNET, operationId: "VirtualNetworks_UpdateTags" },
  { method: "PUT", path: VNET, operationId: "VirtualNetworks_CreateOrUpdate" },
  {
    method: "GET",
    path: `${VNET}/CheckIPAddressAvailability`,
    operationId: "VirtualNetworks_CheckIPAddressAvailability",
  },
  { method: "GET", path: `${VNET}/subnets`, operationId: "Subnets_List" },
  { method: "DELETE", path: `${VNET}/subnets/{subnetName}`, operationId: "Subnets_Delete" },
  { method: "GET", path: `${VNET}/subnets/{subnetName}`, operationId: "Subnets_Get" },
  { method: "PUT", path: `${VNET}/subnets/{subnetName}`, operationId: "Subnets_CreateOrUpdate" },
  { method: "GET", path: `${VNET}/usages`, operationId: "VirtualNetworks_ListUsage" },
  {
    method: "GET",
    path: `${VNET}/virtualNetworkPeerings`,
    operationId: "VirtualNetworkPeerings_List",
  },
  { method: "DELETE", path: PEERING, operationId: "VirtualNetworkPeerings_Delete" },
  { method: "GET", path: PEERING, operationId: "VirtualNetworkPeerings_Get" },
  { method: "PUT", path: PEERING, operationId: "VirtualNetworkPeerings_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A referenced sub-resource, identified by its ARM resource id. */
export interface SubResource {
  readonly id?: string;
}

/** Common Azure resource representation. */
export interface Resource extends SubResource {
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** CIDR address blocks reserved for a virtual network. */
export interface AddressSpace {
  readonly addressPrefixes?: readonly string[];
}

/** DNS servers handed out to VMs in the virtual network. */
export interface DhcpOptions {
  readonly dnsServers?: readonly string[];
}

/** The service endpoint properties. */
export interface ServiceEndpointPropertiesFormat {
  readonly locations?: readonly string[];
  readonly provisioningState?: string;
  readonly service?: string;
}

/** Properties of a service delegation. */
export interface ServiceDelegationPropertiesFormat {
  readonly actions?: readonly string[];
  readonly provisioningState?: string;
  readonly serviceName?: string;
}

/** Details the service to which the subnet is delegated. */
export interface Delegation extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: ServiceDelegationPropertiesFormat;
}

/** Properties of the subnet. */
export interface SubnetPropertiesFormat {
  readonly addressPrefix?: string;
  readonly addressPrefixes?: readonly string[];
  readonly delegations?: readonly Delegation[];
  readonly networkSecurityGroup?: SubResource;
  readonly provisioningState?: string;
  readonly purpose?: string;
  readonly routeTable?: SubResource;
  readonly serviceEndpointPolicies?: readonly SubResource[];
  readonly serviceEndpoints?: readonly ServiceEndpointPropertiesFormat[];
}

/** Subnet in a virtual network resource. */
export interface Subnet extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: SubnetPropertiesFormat;
}

/** Response for the ListSubnets API service call. */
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
export interface VirtualNetwork extends Resource {
  readonly etag?: string;
  readonly properties?: VirtualNetworkPropertiesFormat;
}

/** Response for the ListVirtualNetworks API service call. */
export interface VirtualNetworkListResult {
  readonly nextLink?: string;
  readonly value?: readonly VirtualNetwork[];
}

/** The status of the virtual network peering. */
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

/** Usage details for a subnet. */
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

/** Response for the CheckIPAddressAvailability API service call. */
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

/** Options accepted by the subscription-wide list operation. */
export interface ListAllParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by the resource-group list operation. */
export interface ListParams {
  subscriptionId: string;
  resourceGroupName: string;
  apiVersion?: string;
}

/** Options accepted by the virtual network operations. */
export interface VirtualNetworkParams {
  subscriptionId: string;
  resourceGroupName: string;
  virtualNetworkName: string;
  apiVersion?: string;
  /** Expands referenced resources. */
  expand?: string;
}

/** Options accepted by the virtual network create/update-tags operations. */
export interface VirtualNetworkBodyParams {
  subscriptionId: string;
  resourceGroupName: string;
  virtualNetworkName: string;
  body: VirtualNetwork | TagsObject;
  apiVersion?: string;
}

/** Options accepted by the IP availability check operation. */
export interface CheckIPAvailabilityParams {
  subscriptionId: string;
  resourceGroupName: string;
  virtualNetworkName: string;
  ipAddress: string;
  apiVersion?: string;
}

/** Options accepted by the subnet collection operation. */
export interface SubnetCollectionParams {
  subscriptionId: string;
  resourceGroupName: string;
  virtualNetworkName: string;
  apiVersion?: string;
}

/** Options accepted by the subnet operations. */
export interface SubnetParams extends SubnetCollectionParams {
  subnetName: string;
  expand?: string;
}

/** Options accepted by the subnet create/update operation. */
export interface SubnetBodyParams extends SubnetCollectionParams {
  subnetName: string;
  body: Subnet;
}

/** Options accepted by the peering operations. */
export interface PeeringParams extends SubnetCollectionParams {
  virtualNetworkPeeringName: string;
}

/** Options accepted by the peering create/update operation. */
export interface PeeringBodyParams extends PeeringParams {
  body: VirtualNetworkPeering;
}

/** One page of a paginated ARM response. */
export interface Page<T> {
  readonly nextLink?: string;
  readonly value?: readonly T[];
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
const DEFAULT_API_VERSION = "2018-10-01";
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
 * Typed client for the Azure Virtual Network Resource Provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const networks = await client.virtualNetworksListAll({ subscriptionId: "sub" });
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

  /** Follow an ARM `nextLink` returned by a paginated list operation. */
  async nextPage<T>(nextLink: string, options: RequestOptions = {}): Promise<Page<T>> {
    const expected = new URL(this.baseUrl).origin;
    if (new URL(nextLink).origin !== expected) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    return this.request<Page<T>>("GET", nextLink, {}, undefined, options, true);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks`. */
  async virtualNetworksListAll(
    params: ListAllParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkListResult> {
    return this.request<VirtualNetworkListResult>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.Network/virtualNetworks`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks`. */
  async virtualNetworksList(
    params: ListParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkListResult> {
    return this.request<VirtualNetworkListResult>(
      "GET",
      this.vnetCollectionPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}`. */
  async virtualNetworksGet(
    params: VirtualNetworkParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetwork> {
    return this.request<VirtualNetwork>(
      "GET",
      this.vnetPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion, $expand: params.expand },
      undefined,
      options
    );
  }

  /** `PUT .../virtualNetworks/{virtualNetworkName}` (long-running). */
  async virtualNetworksCreateOrUpdate(
    params: VirtualNetworkBodyParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetwork> {
    return this.request<VirtualNetwork>(
      "PUT",
      this.vnetPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `PATCH .../virtualNetworks/{virtualNetworkName}` (long-running tag update). */
  async virtualNetworksUpdateTags(
    params: VirtualNetworkBodyParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetwork> {
    return this.request<VirtualNetwork>(
      "PATCH",
      this.vnetPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `DELETE .../virtualNetworks/{virtualNetworkName}` (long-running). */
  async virtualNetworksDelete(params: VirtualNetworkParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.vnetPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}/CheckIPAddressAvailability`. */
  async virtualNetworksCheckIPAddressAvailability(
    params: CheckIPAvailabilityParams,
    options: RequestOptions = {}
  ): Promise<IPAddressAvailabilityResult> {
    return this.request<IPAddressAvailabilityResult>(
      "GET",
      `${this.vnetPath(params)}/CheckIPAddressAvailability`,
      { "api-version": params.apiVersion ?? this.apiVersion, ipAddress: params.ipAddress },
      undefined,
      options
    );
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}/usages`. */
  async virtualNetworksListUsage(
    params: VirtualNetworkParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkListUsageResult> {
    return this.request<VirtualNetworkListUsageResult>(
      "GET",
      `${this.vnetPath(params)}/usages`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}/subnets`. */
  async subnetsList(params: SubnetCollectionParams, options: RequestOptions = {}): Promise<SubnetListResult> {
    return this.request<SubnetListResult>(
      "GET",
      `${this.vnetPath(params)}/subnets`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../subnets/{subnetName}`. */
  async subnetsGet(params: SubnetParams, options: RequestOptions = {}): Promise<Subnet> {
    return this.request<Subnet>(
      "GET",
      `${this.vnetPath(params)}/subnets/${encodeSegment(params.subnetName, "subnetName")}`,
      { "api-version": params.apiVersion ?? this.apiVersion, $expand: params.expand },
      undefined,
      options
    );
  }

  /** `PUT .../subnets/{subnetName}` (long-running). */
  async subnetsCreateOrUpdate(params: SubnetBodyParams, options: RequestOptions = {}): Promise<Subnet> {
    return this.request<Subnet>(
      "PUT",
      `${this.vnetPath(params)}/subnets/${encodeSegment(params.subnetName, "subnetName")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `DELETE .../subnets/{subnetName}` (long-running). */
  async subnetsDelete(params: SubnetParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      `${this.vnetPath(params)}/subnets/${encodeSegment(params.subnetName, "subnetName")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings`. */
  async virtualNetworkPeeringsList(
    params: SubnetCollectionParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkPeeringListResult> {
    return this.request<VirtualNetworkPeeringListResult>(
      "GET",
      `${this.vnetPath(params)}/virtualNetworkPeerings`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../virtualNetworkPeerings/{virtualNetworkPeeringName}`. */
  async virtualNetworkPeeringsGet(
    params: PeeringParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkPeering> {
    return this.request<VirtualNetworkPeering>(
      "GET",
      this.peeringPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../virtualNetworkPeerings/{virtualNetworkPeeringName}` (long-running). */
  async virtualNetworkPeeringsCreateOrUpdate(
    params: PeeringBodyParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkPeering> {
    return this.request<VirtualNetworkPeering>(
      "PUT",
      this.peeringPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `DELETE .../virtualNetworkPeerings/{virtualNetworkPeeringName}` (long-running). */
  async virtualNetworkPeeringsDelete(params: PeeringParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.peeringPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private vnetCollectionPath(params: ListParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Network/virtualNetworks"
    );
  }

  private vnetPath(params: VirtualNetworkParams): string {
    return (
      `${this.vnetCollectionPath(params)}/${encodeSegment(params.virtualNetworkName, "virtualNetworkName")}`
    );
  }

  private peeringPath(params: PeeringParams): string {
    return (
      `${this.vnetPath(params)}/virtualNetworkPeerings/` +
      `${encodeSegment(params.virtualNetworkPeeringName, "virtualNetworkPeeringName")}`
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions,
    absolutePath = false
  ): Promise<T> {
    const url = absolutePath ? new URL(path) : this.buildUrl(path, query);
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
