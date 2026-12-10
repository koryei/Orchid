/**
 * Zero-dependency TypeScript SDK for the Azure Network Management API
 * (`apisguru-apis-azure.com-network-virtualnetwork-2019-04-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const VNET_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}";
const VNET_SUBSCRIPTION = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks";
const VNET_RESOURCE_GROUP =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks";
const SUBNET_BASE = `${VNET_BASE}/subnets/{subnetName}`;
const PEERING_BASE = `${VNET_BASE}/virtualNetworkPeerings/{virtualNetworkPeeringName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: VNET_SUBSCRIPTION, operationId: "VirtualNetworks_ListAll" },
  { method: "GET", path: VNET_RESOURCE_GROUP, operationId: "VirtualNetworks_List" },
  { method: "DELETE", path: VNET_BASE, operationId: "VirtualNetworks_Delete" },
  { method: "GET", path: VNET_BASE, operationId: "VirtualNetworks_Get" },
  { method: "PATCH", path: VNET_BASE, operationId: "VirtualNetworks_UpdateTags" },
  { method: "PUT", path: VNET_BASE, operationId: "VirtualNetworks_CreateOrUpdate" },
  { method: "GET", path: `${VNET_BASE}/CheckIPAddressAvailability`, operationId: "VirtualNetworks_CheckIPAddressAvailability" },
  { method: "GET", path: `${VNET_BASE}/usages`, operationId: "VirtualNetworks_ListUsage" },
  { method: "GET", path: `${VNET_BASE}/virtualNetworkPeerings`, operationId: "VirtualNetworkPeerings_List" },
  { method: "DELETE", path: PEERING_BASE, operationId: "VirtualNetworkPeerings_Delete" },
  { method: "GET", path: PEERING_BASE, operationId: "VirtualNetworkPeerings_Get" },
  { method: "PUT", path: PEERING_BASE, operationId: "VirtualNetworkPeerings_CreateOrUpdate" },
  { method: "GET", path: `${VNET_BASE}/subnets`, operationId: "Subnets_List" },
  { method: "DELETE", path: SUBNET_BASE, operationId: "Subnets_Delete" },
  { method: "GET", path: SUBNET_BASE, operationId: "Subnets_Get" },
  { method: "PUT", path: SUBNET_BASE, operationId: "Subnets_CreateOrUpdate" },
  { method: "POST", path: `${SUBNET_BASE}/PrepareNetworkPolicies`, operationId: "Subnets_PrepareNetworkPolicies" },
  { method: "GET", path: `${SUBNET_BASE}/ResourceNavigationLinks`, operationId: "ResourceNavigationLinks_List" },
  { method: "GET", path: `${SUBNET_BASE}/ServiceAssociationLinks`, operationId: "ServiceAssociationLinks_List" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query-string bag used internally by the SDK. */
export type Query = Record<string, QueryValue>;

/** A JSON object as returned by Azure Resource Manager. */
export interface JsonObject {
  readonly [key: string]: unknown;
}

/** Common Azure resource envelope. */
export interface AzureResource extends JsonObject {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly etag?: string;
  readonly tags?: Record<string, string>;
}

/** Address space of a virtual network. */
export interface AddressSpace {
  readonly addressPrefixes?: readonly string[];
}

/** DNS servers configured for a virtual network. */
export interface DhcpOptions {
  readonly dnsServers?: readonly string[];
}

/** Subnet properties as described by `SubnetPropertiesFormat`. */
export interface SubnetProperties extends JsonObject {
  readonly addressPrefix?: string;
  readonly addressPrefixes?: readonly string[];
  readonly provisioningState?: string;
  readonly purpose?: string;
  readonly privateEndpointNetworkPolicies?: string;
  readonly privateLinkServiceNetworkPolicies?: string;
  readonly serviceEndpoints?: readonly JsonObject[];
}

/** Subnet in a virtual network resource. */
export interface Subnet extends AzureResource {
  readonly properties?: SubnetProperties;
}

/** Properties of the virtual network peering. */
export interface VirtualNetworkPeeringProperties extends JsonObject {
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
export interface VirtualNetworkPeering extends AzureResource {
  readonly properties?: VirtualNetworkPeeringProperties;
}

/** Properties of the virtual network. */
export interface VirtualNetworkProperties extends JsonObject {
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
export interface VirtualNetwork extends AzureResource {
  readonly properties?: VirtualNetworkProperties;
}

/** Generic ARM list response. */
export interface ListResult<T> {
  readonly value?: readonly T[];
  readonly nextLink?: string;
}

/** Usage details for a subnet. */
export interface VirtualNetworkUsage extends JsonObject {
  readonly currentValue?: number;
  readonly id?: string;
  readonly limit?: number;
  readonly unit?: string;
  readonly name?: { readonly localizedValue?: string; readonly value?: string };
}

/** Response for CheckIPAddressAvailability. */
export interface IpAddressAvailabilityResult extends JsonObject {
  readonly available?: boolean;
  readonly availableIPAddresses?: readonly string[];
}

/** Resource navigation link entry. */
export interface ResourceNavigationLink extends AzureResource {
  readonly properties?: {
    readonly link?: string;
    readonly linkedResourceType?: string;
    readonly provisioningState?: string;
  };
}

/** Service association link entry. */
export interface ServiceAssociationLink extends AzureResource {
  readonly properties?: {
    readonly allowDelete?: boolean;
    readonly link?: string;
    readonly linkedResourceType?: string;
    readonly locations?: readonly string[];
    readonly provisioningState?: string;
  };
}

/** Tags-only payload accepted by the PATCH operation. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** Parameters supplied to PrepareNetworkPolicies. */
export interface PrepareNetworkPoliciesRequest extends JsonObject {
  readonly serviceName?: string;
  readonly resourceGroupName?: string;
  readonly networkIntentPolicyConfigurations?: readonly JsonObject[];
}

/** Subscription-scoped path parameters. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Resource-group-scoped path parameters. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Virtual-network-scoped path parameters. */
export interface VirtualNetworkParams extends ResourceGroupParams {
  virtualNetworkName: string;
  expand?: string;
}

/** Subnet-scoped path parameters. */
export interface SubnetParams extends VirtualNetworkParams {
  subnetName: string;
}

/** Peering-scoped path parameters. */
export interface PeeringParams extends VirtualNetworkParams {
  virtualNetworkPeeringName: string;
}

/** Parameters for CheckIPAddressAvailability. */
export interface CheckIpAvailabilityParams extends VirtualNetworkParams {
  ipAddress: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  baseUrl?: string;
  apiVersion?: string;
  accessToken?: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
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
const DEFAULT_API_VERSION = "2019-04-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const NETWORK_PREFIX = "/providers/Microsoft.Network/virtualNetworks";

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function segment(value: string, label: string): string {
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
 * Typed client for the Azure Network Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const vnets = await client.virtualNetworksListAll({ subscriptionId: "sub" });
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

  /** Build a same-origin URL for a known endpoint path (SSRF-guarded). */
  buildUrl(path: string, query?: Query): URL {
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks`. */
  virtualNetworksListAll(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ListResult<VirtualNetwork>> {
    return this.request<ListResult<VirtualNetwork>>(
      "GET",
      `/subscriptions/${segment(params.subscriptionId, "subscriptionId")}${NETWORK_PREFIX}`,
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks`. */
  virtualNetworksList(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ListResult<VirtualNetwork>> {
    return this.request<ListResult<VirtualNetwork>>(
      "GET",
      this.vnetCollectionPath(params),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}`. */
  virtualNetworksGet(params: VirtualNetworkParams, options: RequestOptions = {}): Promise<VirtualNetwork> {
    return this.request<VirtualNetwork>("GET", this.vnetPath(params), this.versionQuery(params, params.expand), undefined, options);
  }

  /** `PUT .../virtualNetworks/{virtualNetworkName}`. */
  virtualNetworksCreateOrUpdate(
    params: VirtualNetworkParams,
    body: VirtualNetwork,
    options: RequestOptions = {}
  ): Promise<VirtualNetwork> {
    return this.request<VirtualNetwork>("PUT", this.vnetPath(params), this.versionQuery(params), body, options);
  }

  /** `PATCH .../virtualNetworks/{virtualNetworkName}`. */
  virtualNetworksUpdateTags(
    params: VirtualNetworkParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<VirtualNetwork> {
    return this.request<VirtualNetwork>("PATCH", this.vnetPath(params), this.versionQuery(params), body, options);
  }

  /** `DELETE .../virtualNetworks/{virtualNetworkName}`. */
  virtualNetworksDelete(params: VirtualNetworkParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", this.vnetPath(params), this.versionQuery(params), undefined, options);
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}/CheckIPAddressAvailability`. */
  virtualNetworksCheckIpAddressAvailability(
    params: CheckIpAvailabilityParams,
    options: RequestOptions = {}
  ): Promise<IpAddressAvailabilityResult> {
    return this.request<IpAddressAvailabilityResult>(
      "GET",
      `${this.vnetPath(params)}/CheckIPAddressAvailability`,
      { ...this.versionQuery(params), ipAddress: params.ipAddress },
      undefined,
      options
    );
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}/usages`. */
  virtualNetworksListUsage(
    params: VirtualNetworkParams,
    options: RequestOptions = {}
  ): Promise<ListResult<VirtualNetworkUsage>> {
    return this.request<ListResult<VirtualNetworkUsage>>(
      "GET",
      `${this.vnetPath(params)}/usages`,
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}/subnets`. */
  subnetsList(params: VirtualNetworkParams, options: RequestOptions = {}): Promise<ListResult<Subnet>> {
    return this.request<ListResult<Subnet>>(
      "GET",
      `${this.vnetPath(params)}/subnets`,
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../subnets/{subnetName}`. */
  subnetsGet(params: SubnetParams, options: RequestOptions = {}): Promise<Subnet> {
    return this.request<Subnet>("GET", this.subnetPath(params), this.versionQuery(params, params.expand), undefined, options);
  }

  /** `PUT .../subnets/{subnetName}`. */
  subnetsCreateOrUpdate(params: SubnetParams, body: Subnet, options: RequestOptions = {}): Promise<Subnet> {
    return this.request<Subnet>("PUT", this.subnetPath(params), this.versionQuery(params), body, options);
  }

  /** `DELETE .../subnets/{subnetName}`. */
  subnetsDelete(params: SubnetParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", this.subnetPath(params), this.versionQuery(params), undefined, options);
  }

  /** `POST .../subnets/{subnetName}/PrepareNetworkPolicies`. */
  subnetsPrepareNetworkPolicies(
    params: SubnetParams,
    body: PrepareNetworkPoliciesRequest,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "POST",
      `${this.subnetPath(params)}/PrepareNetworkPolicies`,
      this.versionQuery(params),
      body,
      options
    );
  }

  /** `GET .../subnets/{subnetName}/ResourceNavigationLinks`. */
  resourceNavigationLinksList(
    params: SubnetParams,
    options: RequestOptions = {}
  ): Promise<ListResult<ResourceNavigationLink>> {
    return this.request<ListResult<ResourceNavigationLink>>(
      "GET",
      `${this.subnetPath(params)}/ResourceNavigationLinks`,
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../subnets/{subnetName}/ServiceAssociationLinks`. */
  serviceAssociationLinksList(
    params: SubnetParams,
    options: RequestOptions = {}
  ): Promise<ListResult<ServiceAssociationLink>> {
    return this.request<ListResult<ServiceAssociationLink>>(
      "GET",
      `${this.subnetPath(params)}/ServiceAssociationLinks`,
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../virtualNetworkPeerings`. */
  virtualNetworkPeeringsList(
    params: VirtualNetworkParams,
    options: RequestOptions = {}
  ): Promise<ListResult<VirtualNetworkPeering>> {
    return this.request<ListResult<VirtualNetworkPeering>>(
      "GET",
      `${this.vnetPath(params)}/virtualNetworkPeerings`,
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../virtualNetworkPeerings/{virtualNetworkPeeringName}`. */
  virtualNetworkPeeringsGet(params: PeeringParams, options: RequestOptions = {}): Promise<VirtualNetworkPeering> {
    return this.request<VirtualNetworkPeering>(
      "GET",
      this.peeringPath(params),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `PUT .../virtualNetworkPeerings/{virtualNetworkPeeringName}`. */
  virtualNetworkPeeringsCreateOrUpdate(
    params: PeeringParams,
    body: VirtualNetworkPeering,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkPeering> {
    return this.request<VirtualNetworkPeering>(
      "PUT",
      this.peeringPath(params),
      this.versionQuery(params),
      body,
      options
    );
  }

  /** `DELETE .../virtualNetworkPeerings/{virtualNetworkPeeringName}`. */
  virtualNetworkPeeringsDelete(params: PeeringParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", this.peeringPath(params), this.versionQuery(params), undefined, options);
  }

  private versionQuery(params: SubscriptionParams, expand?: string): Query {
    const query: Query = { "api-version": params.apiVersion ?? this.apiVersion };
    if (expand !== undefined && expand.length > 0) {
      query["$expand"] = expand;
    }
    return query;
  }

  private vnetCollectionPath(params: ResourceGroupParams): string {
    return (
      `/subscriptions/${segment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${segment(params.resourceGroupName, "resourceGroupName")}${NETWORK_PREFIX}`
    );
  }

  private vnetPath(params: VirtualNetworkParams): string {
    return `${this.vnetCollectionPath(params)}/${segment(params.virtualNetworkName, "virtualNetworkName")}`;
  }

  private subnetPath(params: SubnetParams): string {
    return `${this.vnetPath(params)}/subnets/${segment(params.subnetName, "subnetName")}`;
  }

  private peeringPath(params: PeeringParams): string {
    return `${this.vnetPath(params)}/virtualNetworkPeerings/${segment(
      params.virtualNetworkPeeringName,
      "virtualNetworkPeeringName"
    )}`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Query,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);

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
