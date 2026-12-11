/**
 * Zero-dependency TypeScript SDK for the Azure Network management API
 * (`apisguru-apis-azure.com-network-virtualnetwork-2019-06-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation lives in one compact route table ({@link ROWS}); the public
 * methods, the {@link SDK_ENDPOINTS} manifest and the MCP tools are all derived
 * from it, which keeps the minified gzipped bundle tiny.
 */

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
  properties?: { actions?: readonly string[]; provisioningState?: string; serviceName?: string };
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

const SUB = "/subscriptions/{subscriptionId}";
const ALL = `${SUB}/providers/Microsoft.Network/virtualNetworks`;
const COL = `${SUB}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks`;
const VNET = `${COL}/{virtualNetworkName}`;
const SUBNET = `${VNET}/subnets/{subnetName}`;
const PEERING = `${VNET}/virtualNetworkPeerings/{virtualNetworkPeeringName}`;

/** `[method, path, operationId]` for 100% of the OpenAPI operations. */
const ROWS: readonly (readonly [string, string, string])[] = [
  ["GET", ALL, "VirtualNetworks_ListAll"],
  ["GET", COL, "VirtualNetworks_List"],
  ["DELETE", VNET, "VirtualNetworks_Delete"],
  ["GET", VNET, "VirtualNetworks_Get"],
  ["PATCH", VNET, "VirtualNetworks_UpdateTags"],
  ["PUT", VNET, "VirtualNetworks_CreateOrUpdate"],
  ["GET", `${VNET}/CheckIPAddressAvailability`, "VirtualNetworks_CheckIPAddressAvailability"],
  ["GET", `${VNET}/subnets`, "Subnets_List"],
  ["DELETE", SUBNET, "Subnets_Delete"],
  ["GET", SUBNET, "Subnets_Get"],
  ["PUT", SUBNET, "Subnets_CreateOrUpdate"],
  ["POST", `${SUBNET}/PrepareNetworkPolicies`, "Subnets_PrepareNetworkPolicies"],
  ["GET", `${SUBNET}/ResourceNavigationLinks`, "ResourceNavigationLinks_List"],
  ["GET", `${SUBNET}/ServiceAssociationLinks`, "ServiceAssociationLinks_List"],
  ["POST", `${SUBNET}/UnprepareNetworkPolicies`, "Subnets_UnprepareNetworkPolicies"],
  ["GET", `${VNET}/usages`, "VirtualNetworks_ListUsage"],
  ["GET", `${VNET}/virtualNetworkPeerings`, "VirtualNetworkPeerings_List"],
  ["DELETE", PEERING, "VirtualNetworkPeerings_Delete"],
  ["GET", PEERING, "VirtualNetworkPeerings_Get"],
  ["PUT", PEERING, "VirtualNetworkPeerings_CreateOrUpdate"],
];

/** 100% of the (METHOD, path) operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-06-01";
const RETRYABLE = [429, 502, 503, 504];

function sanitize(value: string): string {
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
  if (text === "") {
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
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/$/, "");
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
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

  virtualNetworksListAll(s: SubscriptionScope, q: CommonQuery = {}, o: RequestOptions = {}) {
    return this.call<VirtualNetworkListResult>(0, s, q, undefined, o);
  }

  virtualNetworksList(s: ResourceGroupScope, q: CommonQuery = {}, o: RequestOptions = {}) {
    return this.call<VirtualNetworkListResult>(1, s, q, undefined, o);
  }

  virtualNetworksDelete(s: VirtualNetworkScope, q: CommonQuery = {}, o: RequestOptions = {}) {
    return this.call<undefined>(2, s, q, undefined, o);
  }

  virtualNetworksGet(s: VirtualNetworkScope, q: ExpandQuery = {}, o: RequestOptions = {}) {
    return this.call<VirtualNetwork>(3, s, q, undefined, o);
  }

  virtualNetworksUpdateTags(s: VirtualNetworkScope, body: TagsObject, q: CommonQuery = {}, o: RequestOptions = {}) {
    return this.call<VirtualNetwork>(4, s, q, body, o);
  }

  virtualNetworksCreateOrUpdate(s: VirtualNetworkScope, body: VirtualNetwork, q: CommonQuery = {}, o: RequestOptions = {}) {
    return this.call<VirtualNetwork>(5, s, q, body, o);
  }

  virtualNetworksCheckIpAddressAvailability(s: VirtualNetworkScope, q: CheckIpAvailabilityQuery, o: RequestOptions = {}) {
    return this.call<IPAddressAvailabilityResult>(6, s, q, undefined, o);
  }

  subnetsList(s: VirtualNetworkScope, q: CommonQuery = {}, o: RequestOptions = {}) {
    return this.call<SubnetListResult>(7, s, q, undefined, o);
  }

  subnetsDelete(s: SubnetScope, q: CommonQuery = {}, o: RequestOptions = {}) {
    return this.call<undefined>(8, s, q, undefined, o);
  }

  subnetsGet(s: SubnetScope, q: ExpandQuery = {}, o: RequestOptions = {}) {
    return this.call<Subnet>(9, s, q, undefined, o);
  }

  subnetsCreateOrUpdate(s: SubnetScope, body: Subnet, q: CommonQuery = {}, o: RequestOptions = {}) {
    return this.call<Subnet>(10, s, q, body, o);
  }

  subnetsPrepareNetworkPolicies(s: SubnetScope, body: PrepareNetworkPoliciesRequest, q: CommonQuery = {}, o: RequestOptions = {}) {
    return this.call<undefined>(11, s, q, body, o);
  }

  resourceNavigationLinksList(s: SubnetScope, q: CommonQuery = {}, o: RequestOptions = {}) {
    return this.call<ResourceNavigationLinksListResult>(12, s, q, undefined, o);
  }

  serviceAssociationLinksList(s: SubnetScope, q: CommonQuery = {}, o: RequestOptions = {}) {
    return this.call<ServiceAssociationLinksListResult>(13, s, q, undefined, o);
  }

  subnetsUnprepareNetworkPolicies(s: SubnetScope, body: UnprepareNetworkPoliciesRequest, q: CommonQuery = {}, o: RequestOptions = {}) {
    return this.call<undefined>(14, s, q, body, o);
  }

  virtualNetworksListUsage(s: VirtualNetworkScope, q: CommonQuery = {}, o: RequestOptions = {}) {
    return this.call<VirtualNetworkListUsageResult>(15, s, q, undefined, o);
  }

  virtualNetworkPeeringsList(s: VirtualNetworkScope, q: CommonQuery = {}, o: RequestOptions = {}) {
    return this.call<VirtualNetworkPeeringListResult>(16, s, q, undefined, o);
  }

  virtualNetworkPeeringsDelete(s: PeeringScope, q: CommonQuery = {}, o: RequestOptions = {}) {
    return this.call<undefined>(17, s, q, undefined, o);
  }

  virtualNetworkPeeringsGet(s: PeeringScope, q: CommonQuery = {}, o: RequestOptions = {}) {
    return this.call<VirtualNetworkPeering>(18, s, q, undefined, o);
  }

  virtualNetworkPeeringsCreateOrUpdate(s: PeeringScope, body: VirtualNetworkPeering, q: CommonQuery = {}, o: RequestOptions = {}) {
    return this.call<VirtualNetworkPeering>(19, s, q, body, o);
  }

  private query(q: object): Record<string, QueryValue> {
    const src = q as Record<string, QueryValue>;
    const out: Record<string, QueryValue> = { "api-version": src.apiVersion ?? this.apiVersion };
    for (const [key, value] of Object.entries(src)) {
      if (key !== "apiVersion") {
        out[key === "expand" ? "$expand" : key] = value;
      }
    }
    return out;
  }

  private call<T>(index: number, params: object, q: object, body: unknown, o: RequestOptions): Promise<T> {
    const row = ROWS[index];
    if (!row) {
      throw new Error(`Unknown operation index: ${index}`);
    }
    return this.request<T>(row[0], expandPath(row[1], params as Record<string, string>), this.query(q), body, o);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      options.signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitize(value));
        }
        headers.set("Accept", "application/json");
        if (this.token) {
          headers.set("Authorization", `Bearer ${sanitize(this.token)}`);
        }
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.indexOf(response.status) >= 0 && attempt < this.maxRetries) {
          await sleep(this.delay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forward);
      }
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private delay(response: Response, attempt: number): number {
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
