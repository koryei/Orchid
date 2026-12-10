/**
 * Zero-dependency TypeScript SDK for the Azure Virtual Network management API
 * (`apisguru-apis-azure.com-network-virtualnetwork-2019-08-01-swagger`).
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
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}/PrepareNetworkPolicies",
    operationId: "Subnets_PrepareNetworkPolicies",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}/ResourceNavigationLinks",
    operationId: "ResourceNavigationLinks_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}/ServiceAssociationLinks",
    operationId: "ServiceAssociationLinks_List",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}/UnprepareNetworkPolicies",
    operationId: "Subnets_UnprepareNetworkPolicies",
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

/** Provisioning state of an Azure resource. */
export type ProvisioningState = "Succeeded" | "Updating" | "Deleting" | "Failed";

/** The status of a virtual network peering. */
export type VirtualNetworkPeeringState = "Initiated" | "Connected" | "Disconnected";

/** Reference to another subresource. */
export interface SubResource {
  readonly id?: string;
}

/** Common Azure resource representation. */
export interface Resource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** AddressSpace contains the IP ranges usable by subnets of the virtual network. */
export interface AddressSpace {
  readonly addressPrefixes?: readonly string[];
}

/** DHCP options for the virtual network (custom DNS servers). */
export interface DhcpOptions {
  readonly dnsServers?: readonly string[];
}

/** BGP communities advertised over ExpressRoute for this virtual network. */
export interface VirtualNetworkBgpCommunities {
  readonly regionalCommunity?: string;
  readonly virtualNetworkCommunity: string;
}

/** Properties of a service delegation. */
export interface ServiceDelegationPropertiesFormat {
  readonly actions?: readonly string[];
  readonly provisioningState?: ProvisioningState;
  readonly serviceName?: string;
}

/** Details the service to which the subnet is delegated. */
export interface Delegation extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: ServiceDelegationPropertiesFormat;
}

/** The service endpoint properties. */
export interface ServiceEndpointPropertiesFormat {
  readonly locations?: readonly string[];
  readonly provisioningState?: ProvisioningState;
  readonly service?: string;
}

/** Properties of a resource navigation link. */
export interface ResourceNavigationLinkFormat {
  readonly link?: string;
  readonly linkedResourceType?: string;
  readonly provisioningState?: ProvisioningState;
}

/** ResourceNavigationLink resource. */
export interface ResourceNavigationLink extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: ResourceNavigationLinkFormat;
  readonly type?: string;
}

/** Properties of a service association link. */
export interface ServiceAssociationLinkPropertiesFormat {
  readonly allowDelete?: boolean;
  readonly link?: string;
  readonly linkedResourceType?: string;
  readonly locations?: readonly string[];
  readonly provisioningState?: ProvisioningState;
}

/** ServiceAssociationLink resource. */
export interface ServiceAssociationLink extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: ServiceAssociationLinkPropertiesFormat;
  readonly type?: string;
}

/** Properties of the subnet. */
export interface SubnetPropertiesFormat {
  readonly addressPrefix?: string;
  readonly addressPrefixes?: readonly string[];
  readonly delegations?: readonly Delegation[];
  readonly natGateway?: SubResource;
  readonly networkSecurityGroup?: SubResource;
  readonly privateEndpointNetworkPolicies?: string;
  readonly privateEndpoints?: readonly SubResource[];
  readonly privateLinkServiceNetworkPolicies?: string;
  readonly provisioningState?: ProvisioningState;
  readonly purpose?: string;
  readonly resourceNavigationLinks?: readonly ResourceNavigationLink[];
  readonly routeTable?: SubResource;
  readonly serviceAssociationLinks?: readonly ServiceAssociationLink[];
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

/** Response for ResourceNavigationLinks_List operation. */
export interface ResourceNavigationLinksListResult {
  readonly nextLink?: string;
  readonly value?: readonly ResourceNavigationLink[];
}

/** Response for ServiceAssociationLinks_List operation. */
export interface ServiceAssociationLinksListResult {
  readonly nextLink?: string;
  readonly value?: readonly ServiceAssociationLink[];
}

/** Properties of the virtual network. */
export interface VirtualNetworkPropertiesFormat {
  readonly addressSpace?: AddressSpace;
  readonly bgpCommunities?: VirtualNetworkBgpCommunities;
  readonly ddosProtectionPlan?: SubResource;
  readonly dhcpOptions?: DhcpOptions;
  readonly enableDdosProtection?: boolean;
  readonly enableVmProtection?: boolean;
  readonly provisioningState?: ProvisioningState;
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

/** Properties of the virtual network peering. */
export interface VirtualNetworkPeeringPropertiesFormat {
  readonly allowForwardedTraffic?: boolean;
  readonly allowGatewayTransit?: boolean;
  readonly allowVirtualNetworkAccess?: boolean;
  readonly peeringState?: VirtualNetworkPeeringState;
  readonly provisioningState?: ProvisioningState;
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

/** Response for CheckIPAddressAvailability API service call. */
export interface IPAddressAvailabilityResult {
  readonly available?: boolean;
  readonly availableIPAddresses?: readonly string[];
}

/** Details of a NetworkIntentPolicyConfiguration for PrepareNetworkPoliciesRequest. */
export interface NetworkIntentPolicyConfiguration {
  readonly networkIntentPolicyName?: string;
  readonly sourceNetworkIntentPolicy?: SubResource;
}

/** Details of PrepareNetworkPolicies for Subnet. */
export interface PrepareNetworkPoliciesRequest {
  readonly networkIntentPolicyConfigurations?: readonly NetworkIntentPolicyConfiguration[];
  readonly serviceName?: string;
}

/** Details of UnprepareNetworkPolicies for Subnet. */
export interface UnprepareNetworkPoliciesRequest {
  readonly serviceName?: string;
}

/** Tags object for patch operations. */
export interface TagsObject {
  readonly tags?: Readonly<Record<string, string>>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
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

/** Common parameters for subscription scoped operations. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Common parameters for resource-group scoped operations. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Parameters for virtual-network scoped operations. */
export interface VirtualNetworkParams extends ResourceGroupParams {
  virtualNetworkName: string;
}

/** Parameters for subnet scoped operations. */
export interface SubnetParams extends VirtualNetworkParams {
  subnetName: string;
}

/** Parameters for virtual network peering scoped operations. */
export interface PeeringParams extends VirtualNetworkParams {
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-08-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const VNETS = "virtualNetworks";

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
 * Typed client for the Azure Virtual Network management API.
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks`. */
  async virtualNetworksListAll(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkListResult> {
    return this.request<VirtualNetworkListResult>(
      "GET",
      `${this.subscriptionPath(params.subscriptionId)}/providers/Microsoft.Network/${VNETS}`,
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks`. */
  async virtualNetworksList(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkListResult> {
    return this.request<VirtualNetworkListResult>(
      "GET",
      this.collectionPath(params),
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}`. */
  async virtualNetworksGet(
    params: VirtualNetworkParams & { expand?: string },
    options: RequestOptions = {}
  ): Promise<VirtualNetwork> {
    return this.request<VirtualNetwork>(
      "GET",
      this.itemPath(params),
      { ...this.versionQuery(params.apiVersion), $expand: params.expand },
      undefined,
      options
    );
  }

  /** `PUT .../virtualNetworks/{virtualNetworkName}`. */
  async virtualNetworksCreateOrUpdate(
    params: VirtualNetworkParams,
    body: VirtualNetwork,
    options: RequestOptions = {}
  ): Promise<VirtualNetwork> {
    return this.request<VirtualNetwork>(
      "PUT",
      this.itemPath(params),
      this.versionQuery(params.apiVersion),
      body,
      options
    );
  }

  /** `PATCH .../virtualNetworks/{virtualNetworkName}` — updates tags only. */
  async virtualNetworksUpdateTags(
    params: VirtualNetworkParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<VirtualNetwork> {
    return this.request<VirtualNetwork>(
      "PATCH",
      this.itemPath(params),
      this.versionQuery(params.apiVersion),
      body,
      options
    );
  }

  /** `DELETE .../virtualNetworks/{virtualNetworkName}`. */
  async virtualNetworksDelete(
    params: VirtualNetworkParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      this.itemPath(params),
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}/CheckIPAddressAvailability`. */
  async virtualNetworksCheckIPAddressAvailability(
    params: VirtualNetworkParams & { ipAddress: string },
    options: RequestOptions = {}
  ): Promise<IPAddressAvailabilityResult> {
    return this.request<IPAddressAvailabilityResult>(
      "GET",
      `${this.itemPath(params)}/CheckIPAddressAvailability`,
      { ...this.versionQuery(params.apiVersion), ipAddress: params.ipAddress },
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
      `${this.itemPath(params)}/usages`,
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}/subnets`. */
  async subnetsList(
    params: VirtualNetworkParams,
    options: RequestOptions = {}
  ): Promise<SubnetListResult> {
    return this.request<SubnetListResult>(
      "GET",
      `${this.itemPath(params)}/subnets`,
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../subnets/{subnetName}`. */
  async subnetsGet(
    params: SubnetParams & { expand?: string },
    options: RequestOptions = {}
  ): Promise<Subnet> {
    return this.request<Subnet>(
      "GET",
      this.subnetPath(params),
      { ...this.versionQuery(params.apiVersion), $expand: params.expand },
      undefined,
      options
    );
  }

  /** `PUT .../subnets/{subnetName}`. */
  async subnetsCreateOrUpdate(
    params: SubnetParams,
    body: Subnet,
    options: RequestOptions = {}
  ): Promise<Subnet> {
    return this.request<Subnet>(
      "PUT",
      this.subnetPath(params),
      this.versionQuery(params.apiVersion),
      body,
      options
    );
  }

  /** `DELETE .../subnets/{subnetName}`. */
  async subnetsDelete(params: SubnetParams, options: RequestOptions = {}): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      this.subnetPath(params),
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `POST .../subnets/{subnetName}/PrepareNetworkPolicies`. */
  async subnetsPrepareNetworkPolicies(
    params: SubnetParams,
    body: PrepareNetworkPoliciesRequest,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      "POST",
      `${this.subnetPath(params)}/PrepareNetworkPolicies`,
      this.versionQuery(params.apiVersion),
      body,
      options
    );
  }

  /** `POST .../subnets/{subnetName}/UnprepareNetworkPolicies`. */
  async subnetsUnprepareNetworkPolicies(
    params: SubnetParams,
    body: UnprepareNetworkPoliciesRequest,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      "POST",
      `${this.subnetPath(params)}/UnprepareNetworkPolicies`,
      this.versionQuery(params.apiVersion),
      body,
      options
    );
  }

  /** `GET .../subnets/{subnetName}/ResourceNavigationLinks`. */
  async resourceNavigationLinksList(
    params: SubnetParams,
    options: RequestOptions = {}
  ): Promise<ResourceNavigationLinksListResult> {
    return this.request<ResourceNavigationLinksListResult>(
      "GET",
      `${this.subnetPath(params)}/ResourceNavigationLinks`,
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../subnets/{subnetName}/ServiceAssociationLinks`. */
  async serviceAssociationLinksList(
    params: SubnetParams,
    options: RequestOptions = {}
  ): Promise<ServiceAssociationLinksListResult> {
    return this.request<ServiceAssociationLinksListResult>(
      "GET",
      `${this.subnetPath(params)}/ServiceAssociationLinks`,
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings`. */
  async virtualNetworkPeeringsList(
    params: VirtualNetworkParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkPeeringListResult> {
    return this.request<VirtualNetworkPeeringListResult>(
      "GET",
      `${this.itemPath(params)}/virtualNetworkPeerings`,
      this.versionQuery(params.apiVersion),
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
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `PUT .../virtualNetworkPeerings/{virtualNetworkPeeringName}`. */
  async virtualNetworkPeeringsCreateOrUpdate(
    params: PeeringParams,
    body: VirtualNetworkPeering,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkPeering> {
    return this.request<VirtualNetworkPeering>(
      "PUT",
      this.peeringPath(params),
      this.versionQuery(params.apiVersion),
      body,
      options
    );
  }

  /** `DELETE .../virtualNetworkPeerings/{virtualNetworkPeeringName}`. */
  async virtualNetworkPeeringsDelete(
    params: PeeringParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      this.peeringPath(params),
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  private versionQuery(apiVersion?: string): Record<string, QueryValue> {
    return { "api-version": apiVersion ?? this.apiVersion };
  }

  private subscriptionPath(subscriptionId: string): string {
    return `/subscriptions/${encodeSegment(subscriptionId, "subscriptionId")}`;
  }

  private collectionPath(params: ResourceGroupParams): string {
    return (
      `${this.subscriptionPath(params.subscriptionId)}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      `/providers/Microsoft.Network/${VNETS}`
    );
  }

  private itemPath(params: VirtualNetworkParams): string {
    return `${this.collectionPath(params)}/${encodeSegment(params.virtualNetworkName, "virtualNetworkName")}`;
  }

  private subnetPath(params: SubnetParams): string {
    return `${this.itemPath(params)}/subnets/${encodeSegment(params.subnetName, "subnetName")}`;
  }

  private peeringPath(params: PeeringParams): string {
    return (
      `${this.itemPath(params)}/virtualNetworkPeerings/` +
      encodeSegment(params.virtualNetworkPeeringName, "virtualNetworkPeeringName")
    );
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
