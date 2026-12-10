/**
 * Zero-dependency TypeScript SDK for the Azure Network management API
 * (`apisguru-apis-azure.com-network-virtualnetwork-2019-06-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation of the OpenAPI document is exposed both as a typed method and
 * through the {@link SDK_ENDPOINTS} manifest.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the (METHOD, path) operations defined in the OpenAPI document. */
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

/** Path parameters shared by every operation. */
export interface SubscriptionScope {
  subscriptionId: string;
}

/** Path parameters identifying a resource group scope. */
export interface ResourceGroupScope extends SubscriptionScope {
  resourceGroupName: string;
}

/** Path parameters identifying a virtual network scope. */
export interface VirtualNetworkScope extends ResourceGroupScope {
  virtualNetworkName: string;
}

/** Path parameters identifying a subnet scope. */
export interface SubnetScope extends VirtualNetworkScope {
  subnetName: string;
}

/** Path parameters identifying a virtual network peering scope. */
export interface PeeringScope extends VirtualNetworkScope {
  virtualNetworkPeeringName: string;
}

/** A reference to another subresource. */
export interface SubResource {
  id?: string;
}

/** Common Azure resource envelope fields. */
export interface ResourceBase extends SubResource {
  location?: string;
  name?: string;
  type?: string;
  tags?: Record<string, string>;
  etag?: string;
}

/** Address space of a virtual network. */
export interface AddressSpace {
  addressPrefixes?: readonly string[];
}

/** DHCP options of a virtual network. */
export interface DhcpOptions {
  dnsServers?: readonly string[];
}

/** Service delegation applied to a subnet. */
export interface Delegation extends ResourceBase {
  properties?: {
    actions?: readonly string[];
    provisioningState?: string;
    serviceName?: string;
  };
}

/** Service endpoint attached to a subnet. */
export interface ServiceEndpointPropertiesFormat {
  locations?: readonly string[];
  provisioningState?: string;
  service?: string;
}

/** Service endpoint policy reference. */
export interface ServiceEndpointPolicy extends SubResource {
  name?: string;
  type?: string;
}

/** Route table reference. */
export interface RouteTable extends SubResource {
  name?: string;
  type?: string;
}

/** Network security group reference. */
export interface NetworkSecurityGroup extends SubResource {
  name?: string;
  type?: string;
}

/** Private endpoint reference. */
export interface PrivateEndpoint extends SubResource {
  name?: string;
}

/** Properties of a resource navigation link. */
export interface ResourceNavigationLinkFormat {
  link?: string;
  linkedResourceType?: string;
  provisioningState?: string;
}

/** Resource navigation link resource. */
export interface ResourceNavigationLink extends ResourceBase {
  properties?: ResourceNavigationLinkFormat;
}

/** Properties of a service association link. */
export interface ServiceAssociationLinkPropertiesFormat {
  allowDelete?: boolean;
  link?: string;
  linkedResourceType?: string;
  locations?: readonly string[];
  provisioningState?: string;
}

/** Service association link resource. */
export interface ServiceAssociationLink extends ResourceBase {
  properties?: ServiceAssociationLinkPropertiesFormat;
}

/** Properties of a subnet. */
export interface SubnetPropertiesFormat {
  addressPrefix?: string;
  addressPrefixes?: readonly string[];
  delegations?: readonly Delegation[];
  ipConfigurationProfiles?: readonly SubResource[];
  ipConfigurations?: readonly SubResource[];
  natGateway?: SubResource;
  networkSecurityGroup?: NetworkSecurityGroup;
  privateEndpointNetworkPolicies?: string;
  privateEndpoints?: readonly PrivateEndpoint[];
  privateLinkServiceNetworkPolicies?: string;
  provisioningState?: string;
  purpose?: string;
  resourceNavigationLinks?: readonly ResourceNavigationLink[];
  routeTable?: RouteTable;
  serviceAssociationLinks?: readonly ServiceAssociationLink[];
  serviceEndpointPolicies?: readonly ServiceEndpointPolicy[];
  serviceEndpoints?: readonly ServiceEndpointPropertiesFormat[];
}

/** Subnet in a virtual network resource. */
export interface Subnet extends ResourceBase {
  properties?: SubnetPropertiesFormat;
}

/** Properties of the virtual network peering. */
export interface VirtualNetworkPeeringPropertiesFormat {
  allowForwardedTraffic?: boolean;
  allowGatewayTransit?: boolean;
  allowVirtualNetworkAccess?: boolean;
  peeringState?: "Initiated" | "Connected" | "Disconnected" | string;
  provisioningState?: string;
  remoteAddressSpace?: AddressSpace;
  remoteVirtualNetwork?: SubResource;
  useRemoteGateways?: boolean;
}

/** Peerings in a virtual network resource. */
export interface VirtualNetworkPeering extends ResourceBase {
  properties?: VirtualNetworkPeeringPropertiesFormat;
}

/** Properties of the virtual network. */
export interface VirtualNetworkPropertiesFormat {
  addressSpace?: AddressSpace;
  ddosProtectionPlan?: SubResource;
  dhcpOptions?: DhcpOptions;
  enableDdosProtection?: boolean;
  enableVmProtection?: boolean;
  provisioningState?: string;
  resourceGuid?: string;
  subnets?: readonly Subnet[];
  virtualNetworkPeerings?: readonly VirtualNetworkPeering[];
}

/** Virtual Network resource. */
export interface VirtualNetwork extends ResourceBase {
  properties?: VirtualNetworkPropertiesFormat;
}

/** Tags object for patch operations. */
export interface TagsObject {
  tags?: Record<string, string>;
}

/** Response for the ListVirtualNetworks API service call. */
export interface VirtualNetworkListResult {
  value?: readonly VirtualNetwork[];
  nextLink?: string;
}

/** Response for the ListSubnets API service call. */
export interface SubnetListResult {
  value?: readonly Subnet[];
  nextLink?: string;
}

/** Response for the ListVirtualNetworkPeerings API service call. */
export interface VirtualNetworkPeeringListResult {
  value?: readonly VirtualNetworkPeering[];
  nextLink?: string;
}

/** Response for CheckIPAddressAvailability API service call. */
export interface IPAddressAvailabilityResult {
  available?: boolean;
  availableIPAddresses?: readonly string[];
}

/** Usage strings container. */
export interface VirtualNetworkUsageName {
  localizedValue?: string;
  value?: string;
}

/** Usage details for subnet. */
export interface VirtualNetworkUsage {
  currentValue?: number;
  id?: string;
  limit?: number;
  name?: VirtualNetworkUsageName;
  unit?: string;
}

/** Response for the virtual networks GetUsage API service call. */
export interface VirtualNetworkListUsageResult {
  value?: readonly VirtualNetworkUsage[];
  nextLink?: string;
}

/** Response for ResourceNavigationLinks_List operation. */
export interface ResourceNavigationLinksListResult {
  value?: readonly ResourceNavigationLink[];
  nextLink?: string;
}

/** Response for ServiceAssociationLinks_List operation. */
export interface ServiceAssociationLinksListResult {
  value?: readonly ServiceAssociationLink[];
  nextLink?: string;
}

/** Network Intent Policy resource. */
export interface NetworkIntentPolicy extends ResourceBase {}

/** Details of NetworkIntentPolicyConfiguration for PrepareNetworkPoliciesRequest. */
export interface NetworkIntentPolicyConfiguration {
  networkIntentPolicyName?: string;
  sourceNetworkIntentPolicy?: NetworkIntentPolicy;
}

/** Details of PrepareNetworkPolicies for Subnet. */
export interface PrepareNetworkPoliciesRequest {
  networkIntentPolicyConfigurations?: readonly NetworkIntentPolicyConfiguration[];
  serviceName?: string;
}

/** Details of UnprepareNetworkPolicies for Subnet. */
export interface UnprepareNetworkPoliciesRequest {
  serviceName?: string;
}

/** Query parameters appended to every operation (`api-version` is required). */
export interface CommonQuery {
  apiVersion?: string;
}

/** Query parameters accepted by `VirtualNetworks_Get` and `Subnets_Get`. */
export interface ExpandQuery extends CommonQuery {
  expand?: string;
}

/** Query parameters accepted by `VirtualNetworks_CheckIPAddressAvailability`. */
export interface CheckIpAvailabilityQuery extends CommonQuery {
  ipAddress: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure API version, defaults to `2019-06-01`. */
  apiVersion?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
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
const DEFAULT_API_VERSION = "2019-06-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

const VNET_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}";
const SUBNET_PREFIX = `${VNET_PREFIX}/subnets/{subnetName}`;
const PEERING_PREFIX = `${VNET_PREFIX}/virtualNetworkPeerings/{virtualNetworkPeeringName}`;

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
 * Expand `{name}` path placeholders with encoded parameter values.
 *
 * Every value is `encodeURIComponent`-encoded, so path traversal sequences such
 * as `../` can never escape the templated segment.
 */
export function expandPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

function vnetParams(scope: VirtualNetworkScope): Record<string, string> {
  return {
    subscriptionId: scope.subscriptionId,
    resourceGroupName: scope.resourceGroupName,
    virtualNetworkName: scope.virtualNetworkName,
  };
}

/**
 * Typed client for the Azure Network management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken });
 * const vnets = await client.virtualNetworksListAll({ subscriptionId });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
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
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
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
  async virtualNetworksListAll(
    scope: SubscriptionScope,
    query: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<VirtualNetworkListResult> {
    return this.request<VirtualNetworkListResult>(
      "GET",
      expandPath("/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks", {
        subscriptionId: scope.subscriptionId,
      }),
      this.commonQuery(query),
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks` */
  async virtualNetworksList(
    scope: ResourceGroupScope,
    query: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<VirtualNetworkListResult> {
    return this.request<VirtualNetworkListResult>(
      "GET",
      expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks",
        { subscriptionId: scope.subscriptionId, resourceGroupName: scope.resourceGroupName }
      ),
      this.commonQuery(query),
      undefined,
      options
    );
  }

  /** `DELETE` on a single virtual network. */
  async virtualNetworksDelete(
    scope: VirtualNetworkScope,
    query: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      expandPath(VNET_PREFIX, vnetParams(scope)),
      this.commonQuery(query),
      undefined,
      options
    );
  }

  /** `GET` on a single virtual network. */
  async virtualNetworksGet(
    scope: VirtualNetworkScope,
    query: ExpandQuery = {},
    options: RequestOptions = {}
  ): Promise<VirtualNetwork> {
    return this.request<VirtualNetwork>(
      "GET",
      expandPath(VNET_PREFIX, vnetParams(scope)),
      { ...this.commonQuery(query), $expand: query.expand },
      undefined,
      options
    );
  }

  /** `PATCH` virtual network tags. */
  async virtualNetworksUpdateTags(
    scope: VirtualNetworkScope,
    body: TagsObject,
    query: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<VirtualNetwork> {
    return this.request<VirtualNetwork>(
      "PATCH",
      expandPath(VNET_PREFIX, vnetParams(scope)),
      this.commonQuery(query),
      body,
      options
    );
  }

  /** `PUT` (create or update) a virtual network. */
  async virtualNetworksCreateOrUpdate(
    scope: VirtualNetworkScope,
    body: VirtualNetwork,
    query: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<VirtualNetwork> {
    return this.request<VirtualNetwork>(
      "PUT",
      expandPath(VNET_PREFIX, vnetParams(scope)),
      this.commonQuery(query),
      body,
      options
    );
  }

  /** `GET .../CheckIPAddressAvailability` */
  async virtualNetworksCheckIpAddressAvailability(
    scope: VirtualNetworkScope,
    query: CheckIpAvailabilityQuery,
    options: RequestOptions = {}
  ): Promise<IPAddressAvailabilityResult> {
    return this.request<IPAddressAvailabilityResult>(
      "GET",
      expandPath(`${VNET_PREFIX}/CheckIPAddressAvailability`, vnetParams(scope)),
      { ...this.commonQuery(query), ipAddress: query.ipAddress },
      undefined,
      options
    );
  }

  /** `GET .../subnets` */
  async subnetsList(
    scope: VirtualNetworkScope,
    query: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<SubnetListResult> {
    return this.request<SubnetListResult>(
      "GET",
      expandPath(`${VNET_PREFIX}/subnets`, vnetParams(scope)),
      this.commonQuery(query),
      undefined,
      options
    );
  }

  /** `DELETE .../subnets/{subnetName}` */
  async subnetsDelete(
    scope: SubnetScope,
    query: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      expandPath(SUBNET_PREFIX, { ...vnetParams(scope), subnetName: scope.subnetName }),
      this.commonQuery(query),
      undefined,
      options
    );
  }

  /** `GET .../subnets/{subnetName}` */
  async subnetsGet(scope: SubnetScope, query: ExpandQuery = {}, options: RequestOptions = {}): Promise<Subnet> {
    return this.request<Subnet>(
      "GET",
      expandPath(SUBNET_PREFIX, { ...vnetParams(scope), subnetName: scope.subnetName }),
      { ...this.commonQuery(query), $expand: query.expand },
      undefined,
      options
    );
  }

  /** `PUT .../subnets/{subnetName}` */
  async subnetsCreateOrUpdate(
    scope: SubnetScope,
    body: Subnet,
    query: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<Subnet> {
    return this.request<Subnet>(
      "PUT",
      expandPath(SUBNET_PREFIX, { ...vnetParams(scope), subnetName: scope.subnetName }),
      this.commonQuery(query),
      body,
      options
    );
  }

  /** `POST .../subnets/{subnetName}/PrepareNetworkPolicies` */
  async subnetsPrepareNetworkPolicies(
    scope: SubnetScope,
    body: PrepareNetworkPoliciesRequest,
    query: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      "POST",
      expandPath(`${SUBNET_PREFIX}/PrepareNetworkPolicies`, {
        ...vnetParams(scope),
        subnetName: scope.subnetName,
      }),
      this.commonQuery(query),
      body,
      options
    );
  }

  /** `GET .../subnets/{subnetName}/ResourceNavigationLinks` */
  async resourceNavigationLinksList(
    scope: SubnetScope,
    query: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<ResourceNavigationLinksListResult> {
    return this.request<ResourceNavigationLinksListResult>(
      "GET",
      expandPath(`${SUBNET_PREFIX}/ResourceNavigationLinks`, {
        ...vnetParams(scope),
        subnetName: scope.subnetName,
      }),
      this.commonQuery(query),
      undefined,
      options
    );
  }

  /** `GET .../subnets/{subnetName}/ServiceAssociationLinks` */
  async serviceAssociationLinksList(
    scope: SubnetScope,
    query: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<ServiceAssociationLinksListResult> {
    return this.request<ServiceAssociationLinksListResult>(
      "GET",
      expandPath(`${SUBNET_PREFIX}/ServiceAssociationLinks`, {
        ...vnetParams(scope),
        subnetName: scope.subnetName,
      }),
      this.commonQuery(query),
      undefined,
      options
    );
  }

  /** `POST .../subnets/{subnetName}/UnprepareNetworkPolicies` */
  async subnetsUnprepareNetworkPolicies(
    scope: SubnetScope,
    body: UnprepareNetworkPoliciesRequest,
    query: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      "POST",
      expandPath(`${SUBNET_PREFIX}/UnprepareNetworkPolicies`, {
        ...vnetParams(scope),
        subnetName: scope.subnetName,
      }),
      this.commonQuery(query),
      body,
      options
    );
  }

  /** `GET .../usages` */
  async virtualNetworksListUsage(
    scope: VirtualNetworkScope,
    query: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<VirtualNetworkListUsageResult> {
    return this.request<VirtualNetworkListUsageResult>(
      "GET",
      expandPath(`${VNET_PREFIX}/usages`, vnetParams(scope)),
      this.commonQuery(query),
      undefined,
      options
    );
  }

  /** `GET .../virtualNetworkPeerings` */
  async virtualNetworkPeeringsList(
    scope: VirtualNetworkScope,
    query: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<VirtualNetworkPeeringListResult> {
    return this.request<VirtualNetworkPeeringListResult>(
      "GET",
      expandPath(`${VNET_PREFIX}/virtualNetworkPeerings`, vnetParams(scope)),
      this.commonQuery(query),
      undefined,
      options
    );
  }

  /** `DELETE .../virtualNetworkPeerings/{virtualNetworkPeeringName}` */
  async virtualNetworkPeeringsDelete(
    scope: PeeringScope,
    query: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      expandPath(PEERING_PREFIX, {
        ...vnetParams(scope),
        virtualNetworkPeeringName: scope.virtualNetworkPeeringName,
      }),
      this.commonQuery(query),
      undefined,
      options
    );
  }

  /** `GET .../virtualNetworkPeerings/{virtualNetworkPeeringName}` */
  async virtualNetworkPeeringsGet(
    scope: PeeringScope,
    query: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<VirtualNetworkPeering> {
    return this.request<VirtualNetworkPeering>(
      "GET",
      expandPath(PEERING_PREFIX, {
        ...vnetParams(scope),
        virtualNetworkPeeringName: scope.virtualNetworkPeeringName,
      }),
      this.commonQuery(query),
      undefined,
      options
    );
  }

  /** `PUT .../virtualNetworkPeerings/{virtualNetworkPeeringName}` */
  async virtualNetworkPeeringsCreateOrUpdate(
    scope: PeeringScope,
    body: VirtualNetworkPeering,
    query: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<VirtualNetworkPeering> {
    return this.request<VirtualNetworkPeering>(
      "PUT",
      expandPath(PEERING_PREFIX, {
        ...vnetParams(scope),
        virtualNetworkPeeringName: scope.virtualNetworkPeeringName,
      }),
      this.commonQuery(query),
      body,
      options
    );
  }

  private commonQuery(query: CommonQuery): Record<string, QueryValue> {
    return { "api-version": query.apiVersion ?? this.apiVersion };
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
        if (this.accessToken) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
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
