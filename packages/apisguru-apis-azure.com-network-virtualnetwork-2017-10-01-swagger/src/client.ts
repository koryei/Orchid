/**
 * Zero-dependency TypeScript SDK for the Azure Virtual Network management
 * service (`Microsoft.Network/virtualNetworks`, API version 2017-10-01).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTION_SCOPE = "/subscriptions/{subscriptionId}";
const VNET_COLLECTION = `${SUBSCRIPTION_SCOPE}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks`;
const VNET = `${VNET_COLLECTION}/{virtualNetworkName}`;
const SUBNET_COLLECTION = `${VNET}/subnets`;
const SUBNET = `${SUBNET_COLLECTION}/{subnetName}`;
const PEERING_COLLECTION = `${VNET}/virtualNetworkPeerings`;
const PEERING = `${PEERING_COLLECTION}/{virtualNetworkPeeringName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: `${SUBSCRIPTION_SCOPE}/providers/Microsoft.Network/virtualNetworks`, operationId: "VirtualNetworks_ListAll" },
  { method: "GET", path: VNET_COLLECTION, operationId: "VirtualNetworks_List" },
  { method: "DELETE", path: VNET, operationId: "VirtualNetworks_Delete" },
  { method: "GET", path: VNET, operationId: "VirtualNetworks_Get" },
  { method: "PATCH", path: VNET, operationId: "VirtualNetworks_UpdateTags" },
  { method: "PUT", path: VNET, operationId: "VirtualNetworks_CreateOrUpdate" },
  { method: "GET", path: `${VNET}/CheckIPAddressAvailability`, operationId: "VirtualNetworks_CheckIPAddressAvailability" },
  { method: "GET", path: SUBNET_COLLECTION, operationId: "Subnets_List" },
  { method: "DELETE", path: SUBNET, operationId: "Subnets_Delete" },
  { method: "GET", path: SUBNET, operationId: "Subnets_Get" },
  { method: "PUT", path: SUBNET, operationId: "Subnets_CreateOrUpdate" },
  { method: "GET", path: `${VNET}/usages`, operationId: "VirtualNetworks_ListUsage" },
  { method: "GET", path: PEERING_COLLECTION, operationId: "VirtualNetworkPeerings_List" },
  { method: "DELETE", path: PEERING, operationId: "VirtualNetworkPeerings_Delete" },
  { method: "GET", path: PEERING, operationId: "VirtualNetworkPeerings_Get" },
  { method: "PUT", path: PEERING, operationId: "VirtualNetworkPeerings_CreateOrUpdate" },
];

/** HTTP verbs used by the service. */
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated service routes. */
export type PathValue = string | number | boolean;

/** Reference to another subresource. */
export interface SubResource {
  id?: string;
}

/** Address space shared by a virtual network and its peerings. */
export interface AddressSpace {
  addressPrefixes?: string[];
}

/** DHCP options applied to subnets of a virtual network. */
export interface DhcpOptions {
  dnsServers?: string[];
}

/** Service endpoint attached to a subnet. */
export interface ServiceEndpointPropertiesFormat {
  locations?: string[];
  provisioningState?: string;
  service?: string;
}

/** Properties of a subnet. */
export interface SubnetPropertiesFormat {
  addressPrefix?: string;
  networkSecurityGroup?: SubResource;
  provisioningState?: string;
  serviceEndpoints?: ServiceEndpointPropertiesFormat[];
}

/** Subnet in a virtual network resource. */
export interface Subnet extends SubResource {
  etag?: string;
  name?: string;
  properties?: SubnetPropertiesFormat;
}

/** Response for the list subnets operation. */
export interface SubnetListResult {
  nextLink?: string;
  value?: Subnet[];
}

/** Properties of a virtual network peering. */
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
export interface VirtualNetworkPeering extends SubResource {
  etag?: string;
  name?: string;
  properties?: VirtualNetworkPeeringPropertiesFormat;
}

/** Response for the list peerings operation. */
export interface VirtualNetworkPeeringListResult {
  nextLink?: string;
  value?: VirtualNetworkPeering[];
}

/** Properties of a virtual network. */
export interface VirtualNetworkPropertiesFormat {
  addressSpace?: AddressSpace;
  dhcpOptions?: DhcpOptions;
  enableDdosProtection?: boolean;
  enableVmProtection?: boolean;
  provisioningState?: string;
  resourceGuid?: string;
  subnets?: Subnet[];
  virtualNetworkPeerings?: VirtualNetworkPeering[];
}

/** Virtual network resource. */
export interface VirtualNetwork extends SubResource {
  etag?: string;
  location?: string;
  name?: string;
  tags?: Record<string, string>;
  type?: string;
  properties?: VirtualNetworkPropertiesFormat;
}

/** Response for the list virtual networks operation. */
export interface VirtualNetworkListResult {
  nextLink?: string;
  value?: VirtualNetwork[];
}

/** Name of a virtual network usage entry. */
export interface VirtualNetworkUsageName {
  localizedValue?: string;
  value?: string;
}

/** Usage details for a subnet. */
export interface VirtualNetworkUsage {
  currentValue?: number;
  id?: string;
  limit?: number;
  name?: VirtualNetworkUsageName;
  unit?: string;
}

/** Response for the virtual network usages operation. */
export interface VirtualNetworkListUsageResult {
  nextLink?: string;
  value?: VirtualNetworkUsage[];
}

/** Response for the check IP address availability operation. */
export interface IPAddressAvailabilityResult {
  available?: boolean;
  availableIPAddresses?: string[];
}

/** Tags payload accepted by the PATCH virtual network operation. */
export interface TagsObject {
  tags?: Record<string, string>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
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
  signal?: AbortSignal;
  apiVersion?: string;
}

/** Parameters identifying the Azure subscription. */
export interface SubscriptionParams {
  subscriptionId: string;
}

/** Parameters identifying a resource group. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Parameters identifying a virtual network. */
export interface VirtualNetworkParams extends ResourceGroupParams {
  virtualNetworkName: string;
}

/** Parameters identifying a subnet. */
export interface SubnetParams extends VirtualNetworkParams {
  subnetName: string;
}

/** Parameters identifying a virtual network peering. */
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
const DEFAULT_API_VERSION = "2017-10-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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
 * Typed client for the Azure Virtual Network management service.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const networks = await client.listVirtualNetworks({ subscriptionId: "sub", resourceGroupName: "rg" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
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
      const value = pathParams[key];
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
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks` */
  async listAllVirtualNetworks(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkListResult> {
    return this.request<VirtualNetworkListResult>(
      "GET",
      `${SUBSCRIPTION_SCOPE}/providers/Microsoft.Network/virtualNetworks`,
      { subscriptionId: params.subscriptionId },
      {},
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks` */
  async listVirtualNetworks(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkListResult> {
    return this.request<VirtualNetworkListResult>(
      "GET",
      VNET_COLLECTION,
      { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName },
      {},
      undefined,
      options
    );
  }

  /** `DELETE .../virtualNetworks/{virtualNetworkName}` */
  async deleteVirtualNetwork(params: VirtualNetworkParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", VNET, this.vnetPath(params), {}, undefined, options);
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}` */
  async getVirtualNetwork(
    params: VirtualNetworkParams & { expand?: string },
    options: RequestOptions = {}
  ): Promise<VirtualNetwork> {
    return this.request<VirtualNetwork>(
      "GET",
      VNET,
      this.vnetPath(params),
      { $expand: params.expand },
      undefined,
      options
    );
  }

  /** `PATCH .../virtualNetworks/{virtualNetworkName}` */
  async updateVirtualNetworkTags(
    params: VirtualNetworkParams & { tags?: Record<string, string> },
    options: RequestOptions = {}
  ): Promise<VirtualNetwork> {
    const body: TagsObject = { tags: params.tags };
    return this.request<VirtualNetwork>("PATCH", VNET, this.vnetPath(params), {}, body, options);
  }

  /** `PUT .../virtualNetworks/{virtualNetworkName}` */
  async createOrUpdateVirtualNetwork(
    params: VirtualNetworkParams & { virtualNetwork: VirtualNetwork },
    options: RequestOptions = {}
  ): Promise<VirtualNetwork> {
    return this.request<VirtualNetwork>("PUT", VNET, this.vnetPath(params), {}, params.virtualNetwork, options);
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}/CheckIPAddressAvailability` */
  async checkIpAddressAvailability(
    params: VirtualNetworkParams & { ipAddress?: string },
    options: RequestOptions = {}
  ): Promise<IPAddressAvailabilityResult> {
    return this.request<IPAddressAvailabilityResult>(
      "GET",
      `${VNET}/CheckIPAddressAvailability`,
      this.vnetPath(params),
      { ipAddress: params.ipAddress },
      undefined,
      options
    );
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}/subnets` */
  async listSubnets(params: VirtualNetworkParams, options: RequestOptions = {}): Promise<SubnetListResult> {
    return this.request<SubnetListResult>("GET", SUBNET_COLLECTION, this.vnetPath(params), {}, undefined, options);
  }

  /** `DELETE .../virtualNetworks/{virtualNetworkName}/subnets/{subnetName}` */
  async deleteSubnet(params: SubnetParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", SUBNET, this.subnetPath(params), {}, undefined, options);
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}/subnets/{subnetName}` */
  async getSubnet(params: SubnetParams & { expand?: string }, options: RequestOptions = {}): Promise<Subnet> {
    return this.request<Subnet>(
      "GET",
      SUBNET,
      this.subnetPath(params),
      { $expand: params.expand },
      undefined,
      options
    );
  }

  /** `PUT .../virtualNetworks/{virtualNetworkName}/subnets/{subnetName}` */
  async createOrUpdateSubnet(
    params: SubnetParams & { subnet: Subnet },
    options: RequestOptions = {}
  ): Promise<Subnet> {
    return this.request<Subnet>("PUT", SUBNET, this.subnetPath(params), {}, params.subnet, options);
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}/usages` */
  async listUsage(
    params: VirtualNetworkParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkListUsageResult> {
    return this.request<VirtualNetworkListUsageResult>(
      "GET",
      `${VNET}/usages`,
      this.vnetPath(params),
      {},
      undefined,
      options
    );
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings` */
  async listPeerings(
    params: VirtualNetworkParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkPeeringListResult> {
    return this.request<VirtualNetworkPeeringListResult>(
      "GET",
      PEERING_COLLECTION,
      this.vnetPath(params),
      {},
      undefined,
      options
    );
  }

  /** `DELETE .../virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}` */
  async deletePeering(params: PeeringParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", PEERING, this.peeringPath(params), {}, undefined, options);
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}` */
  async getPeering(params: PeeringParams, options: RequestOptions = {}): Promise<VirtualNetworkPeering> {
    return this.request<VirtualNetworkPeering>(
      "GET",
      PEERING,
      this.peeringPath(params),
      {},
      undefined,
      options
    );
  }

  /** `PUT .../virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}` */
  async createOrUpdatePeering(
    params: PeeringParams & { peering: VirtualNetworkPeering },
    options: RequestOptions = {}
  ): Promise<VirtualNetworkPeering> {
    return this.request<VirtualNetworkPeering>(
      "PUT",
      PEERING,
      this.peeringPath(params),
      {},
      params.peering,
      options
    );
  }

  private vnetPath(params: VirtualNetworkParams): Record<string, PathValue> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      virtualNetworkName: params.virtualNetworkName,
    };
  }

  private subnetPath(params: SubnetParams): Record<string, PathValue> {
    return { ...this.vnetPath(params), subnetName: params.subnetName };
  }

  private peeringPath(params: PeeringParams): Record<string, PathValue> {
    return { ...this.vnetPath(params), virtualNetworkPeeringName: params.virtualNetworkPeeringName };
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(
    method: HttpMethod,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      ...query,
      "api-version": options.apiVersion ?? this.apiVersion,
    });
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
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = JSON.stringify(body);
        }
        const response = await this.fetchFn(url, init);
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
