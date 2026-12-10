/**
 * Zero-dependency TypeScript SDK for the Azure Network Virtual Networks API
 * (`apisguru-apis-azure.com-network-virtualnetwork-2017-09-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTION_VNETS = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks";
const GROUP_VNETS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks";
const VNET =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}";
const VNET_IP_CHECK = `${VNET}/CheckIPAddressAvailability`;
const VNET_SUBNETS = `${VNET}/subnets`;
const SUBNET = `${VNET_SUBNETS}/{subnetName}`;
const VNET_USAGES = `${VNET}/usages`;
const VNET_PEERINGS = `${VNET}/virtualNetworkPeerings`;
const PEERING = `${VNET_PEERINGS}/{virtualNetworkPeeringName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SUBSCRIPTION_VNETS, operationId: "VirtualNetworks_ListAll" },
  { method: "GET", path: GROUP_VNETS, operationId: "VirtualNetworks_List" },
  { method: "DELETE", path: VNET, operationId: "VirtualNetworks_Delete" },
  { method: "GET", path: VNET, operationId: "VirtualNetworks_Get" },
  { method: "PATCH", path: VNET, operationId: "VirtualNetworks_UpdateTags" },
  { method: "PUT", path: VNET, operationId: "VirtualNetworks_CreateOrUpdate" },
  { method: "GET", path: VNET_IP_CHECK, operationId: "VirtualNetworks_CheckIPAddressAvailability" },
  { method: "GET", path: VNET_SUBNETS, operationId: "Subnets_List" },
  { method: "DELETE", path: SUBNET, operationId: "Subnets_Delete" },
  { method: "GET", path: SUBNET, operationId: "Subnets_Get" },
  { method: "PUT", path: SUBNET, operationId: "Subnets_CreateOrUpdate" },
  { method: "GET", path: VNET_USAGES, operationId: "VirtualNetworks_ListUsage" },
  { method: "GET", path: VNET_PEERINGS, operationId: "VirtualNetworkPeerings_List" },
  { method: "DELETE", path: PEERING, operationId: "VirtualNetworkPeerings_Delete" },
  { method: "GET", path: PEERING, operationId: "VirtualNetworkPeerings_Get" },
  { method: "PUT", path: PEERING, operationId: "VirtualNetworkPeerings_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Address space of a virtual network. */
export interface AddressSpace {
  readonly addressPrefixes?: readonly string[];
}

/** DHCP options of a virtual network. */
export interface DhcpOptions {
  readonly dnsServers?: readonly string[];
}

/** Resource reference (subresource) used by peering and subnet payloads. */
export interface SubResource {
  readonly id?: string;
}

/** Service endpoint attached to a subnet. */
export interface ServiceEndpointPropertiesFormat {
  readonly locations?: readonly string[];
  readonly provisioningState?: string;
  readonly service?: string;
}

/** Subnet properties. */
export interface SubnetPropertiesFormat {
  readonly addressPrefix?: string;
  readonly ipConfigurations?: readonly { readonly id?: string }[];
  readonly networkSecurityGroup?: SubResource;
  readonly provisioningState?: string;
  readonly resourceNavigationLinks?: readonly { readonly id?: string; readonly name?: string }[];
  readonly routeTable?: SubResource;
  readonly serviceEndpoints?: readonly ServiceEndpointPropertiesFormat[];
}

/** A subnet in a virtual network. */
export interface Subnet extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: SubnetPropertiesFormat;
}

/** Response for the list-subnets call. */
export interface SubnetListResult {
  readonly nextLink?: string;
  readonly value?: readonly Subnet[];
}

/** Virtual network peering properties. */
export interface VirtualNetworkPeeringPropertiesFormat {
  readonly allowForwardedTraffic?: boolean;
  readonly allowGatewayTransit?: boolean;
  readonly allowVirtualNetworkAccess?: boolean;
  readonly peeringState?: "Initiated" | "Connected" | "Disconnected";
  readonly provisioningState?: string;
  readonly remoteAddressSpace?: AddressSpace;
  readonly remoteVirtualNetwork?: SubResource;
  readonly useRemoteGateways?: boolean;
}

/** A peering in a virtual network. */
export interface VirtualNetworkPeering extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: VirtualNetworkPeeringPropertiesFormat;
}

/** Response for the list-peerings call. */
export interface VirtualNetworkPeeringListResult {
  readonly nextLink?: string;
  readonly value?: readonly VirtualNetworkPeering[];
}

/** Virtual network properties. */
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

/** A virtual network resource. */
export interface VirtualNetwork extends SubResource {
  readonly etag?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: VirtualNetworkPropertiesFormat;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Response for the list-virtual-networks calls. */
export interface VirtualNetworkListResult {
  readonly nextLink?: string;
  readonly value?: readonly VirtualNetwork[];
}

/** Usage details for a subnet. */
export interface VirtualNetworkUsageName {
  readonly localizedValue?: string;
  readonly value?: string;
}

/** Usage entry of a virtual network. */
export interface VirtualNetworkUsage {
  readonly currentValue?: number;
  readonly id?: string;
  readonly limit?: number;
  readonly name?: VirtualNetworkUsageName;
  readonly unit?: string;
}

/** Response for the virtual network usages call. */
export interface VirtualNetworkListUsageResult {
  readonly nextLink?: string;
  readonly value?: readonly VirtualNetworkUsage[];
}

/** Response for the check-IP-availability call. */
export interface IPAddressAvailabilityResult {
  readonly available?: boolean;
  readonly availableIPAddresses?: readonly string[];
}

/** Tags-only payload accepted by the PATCH operation. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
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

/** Options accepted by the subscription-wide list. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by the resource-group list. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Options accepted by virtual network scoped operations. */
export interface VirtualNetworkParams extends ResourceGroupParams {
  virtualNetworkName: string;
}

/** Options accepted by subnet scoped operations. */
export interface SubnetParams extends VirtualNetworkParams {
  subnetName: string;
}

/** Options accepted by peering scoped operations. */
export interface PeeringParams extends VirtualNetworkParams {
  virtualNetworkPeeringName: string;
}

/** Options accepted by `VirtualNetworks_Get` and `Subnets_Get`. */
export interface ExpandParams {
  $expand?: string;
}

/** Options accepted by `VirtualNetworks_CheckIPAddressAvailability`. */
export interface CheckIpAvailabilityParams {
  ipAddress?: string;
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

function vnetPath(params: VirtualNetworkParams): string {
  return (
    `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
    `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
    `/providers/Microsoft.Network/virtualNetworks/${encodeSegment(params.virtualNetworkName, "virtualNetworkName")}`
  );
}

/**
 * Typed client for the Azure Network Virtual Networks API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const vnets = await client.virtualNetworksListAll({ subscriptionId: "subid" });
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks` */
  virtualNetworksListAll(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkListResult> {
    const path = `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.Network/virtualNetworks`;
    return this.request<VirtualNetworkListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks` */
  virtualNetworksList(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkListResult> {
    const path =
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Network/virtualNetworks";
    return this.request<VirtualNetworkListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}` */
  virtualNetworksGet(
    params: VirtualNetworkParams & ExpandParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetwork> {
    return this.request<VirtualNetwork>(
      "GET",
      vnetPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion, $expand: params.$expand },
      undefined,
      options
    );
  }

  /** `PUT .../virtualNetworks/{virtualNetworkName}` */
  virtualNetworksCreateOrUpdate(
    params: VirtualNetworkParams,
    body: VirtualNetwork,
    options: RequestOptions = {}
  ): Promise<VirtualNetwork> {
    return this.request<VirtualNetwork>(
      "PUT",
      vnetPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `PATCH .../virtualNetworks/{virtualNetworkName}` */
  virtualNetworksUpdateTags(
    params: VirtualNetworkParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<VirtualNetwork> {
    return this.request<VirtualNetwork>(
      "PATCH",
      vnetPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../virtualNetworks/{virtualNetworkName}` */
  virtualNetworksDelete(params: VirtualNetworkParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      vnetPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}/CheckIPAddressAvailability` */
  virtualNetworksCheckIpAddressAvailability(
    params: VirtualNetworkParams & CheckIpAvailabilityParams,
    options: RequestOptions = {}
  ): Promise<IPAddressAvailabilityResult> {
    return this.request<IPAddressAvailabilityResult>(
      "GET",
      `${vnetPath(params)}/CheckIPAddressAvailability`,
      { "api-version": params.apiVersion ?? this.apiVersion, ipAddress: params.ipAddress },
      undefined,
      options
    );
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}/usages` */
  virtualNetworksListUsage(
    params: VirtualNetworkParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkListUsageResult> {
    return this.request<VirtualNetworkListUsageResult>(
      "GET",
      `${vnetPath(params)}/usages`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}/subnets` */
  subnetsList(params: VirtualNetworkParams, options: RequestOptions = {}): Promise<SubnetListResult> {
    return this.request<SubnetListResult>(
      "GET",
      `${vnetPath(params)}/subnets`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}/subnets/{subnetName}` */
  subnetsGet(params: SubnetParams & ExpandParams, options: RequestOptions = {}): Promise<Subnet> {
    return this.request<Subnet>(
      "GET",
      this.subnetPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion, $expand: params.$expand },
      undefined,
      options
    );
  }

  /** `PUT .../virtualNetworks/{virtualNetworkName}/subnets/{subnetName}` */
  subnetsCreateOrUpdate(
    params: SubnetParams,
    body: Subnet,
    options: RequestOptions = {}
  ): Promise<Subnet> {
    return this.request<Subnet>(
      "PUT",
      this.subnetPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../virtualNetworks/{virtualNetworkName}/subnets/{subnetName}` */
  subnetsDelete(params: SubnetParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      this.subnetPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings` */
  virtualNetworkPeeringsList(
    params: VirtualNetworkParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkPeeringListResult> {
    return this.request<VirtualNetworkPeeringListResult>(
      "GET",
      `${vnetPath(params)}/virtualNetworkPeerings`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../virtualNetworkPeerings/{virtualNetworkPeeringName}` */
  virtualNetworkPeeringsGet(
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

  /** `PUT .../virtualNetworkPeerings/{virtualNetworkPeeringName}` */
  virtualNetworkPeeringsCreateOrUpdate(
    params: PeeringParams,
    body: VirtualNetworkPeering,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkPeering> {
    return this.request<VirtualNetworkPeering>(
      "PUT",
      this.peeringPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../virtualNetworkPeerings/{virtualNetworkPeeringName}` */
  virtualNetworkPeeringsDelete(params: PeeringParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      this.peeringPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private subnetPath(params: SubnetParams): string {
    return `${vnetPath(params)}/subnets/${encodeSegment(params.subnetName, "subnetName")}`;
  }

  private peeringPath(params: PeeringParams): string {
    return (
      `${vnetPath(params)}/virtualNetworkPeerings/` +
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
