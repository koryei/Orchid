/**
 * Zero-dependency TypeScript SDK for the Azure Virtual Network Management API
 * (`apisguru-apis-azure.com-network-virtualnetwork-2019-07-01-swagger`).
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
  { method: "GET", path: VNET_BASE, operationId: "VirtualNetworks_Get" },
  { method: "PUT", path: VNET_BASE, operationId: "VirtualNetworks_CreateOrUpdate" },
  { method: "PATCH", path: VNET_BASE, operationId: "VirtualNetworks_UpdateTags" },
  { method: "DELETE", path: VNET_BASE, operationId: "VirtualNetworks_Delete" },
  { method: "GET", path: `${VNET_BASE}/CheckIPAddressAvailability`, operationId: "VirtualNetworks_CheckIPAddressAvailability" },
  { method: "GET", path: `${VNET_BASE}/usages`, operationId: "VirtualNetworks_ListUsage" },
  { method: "GET", path: `${VNET_BASE}/subnets`, operationId: "Subnets_List" },
  { method: "GET", path: `${VNET_BASE}/subnets/{subnetName}`, operationId: "Subnets_Get" },
  { method: "PUT", path: `${VNET_BASE}/subnets/{subnetName}`, operationId: "Subnets_CreateOrUpdate" },
  { method: "DELETE", path: `${VNET_BASE}/subnets/{subnetName}`, operationId: "Subnets_Delete" },
  {
    method: "POST",
    path: `${VNET_BASE}/subnets/{subnetName}/PrepareNetworkPolicies`,
    operationId: "Subnets_PrepareNetworkPolicies",
  },
  {
    method: "POST",
    path: `${VNET_BASE}/subnets/{subnetName}/UnprepareNetworkPolicies`,
    operationId: "Subnets_UnprepareNetworkPolicies",
  },
  {
    method: "GET",
    path: `${VNET_BASE}/subnets/{subnetName}/ResourceNavigationLinks`,
    operationId: "ResourceNavigationLinks_List",
  },
  {
    method: "GET",
    path: `${VNET_BASE}/subnets/{subnetName}/ServiceAssociationLinks`,
    operationId: "ServiceAssociationLinks_List",
  },
  { method: "GET", path: `${VNET_BASE}/virtualNetworkPeerings`, operationId: "VirtualNetworkPeerings_List" },
  {
    method: "GET",
    path: `${VNET_BASE}/virtualNetworkPeerings/{virtualNetworkPeeringName}`,
    operationId: "VirtualNetworkPeerings_Get",
  },
  {
    method: "PUT",
    path: `${VNET_BASE}/virtualNetworkPeerings/{virtualNetworkPeeringName}`,
    operationId: "VirtualNetworkPeerings_CreateOrUpdate",
  },
  {
    method: "DELETE",
    path: `${VNET_BASE}/virtualNetworkPeerings/{virtualNetworkPeeringName}`,
    operationId: "VirtualNetworkPeerings_Delete",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON object returned by the Azure management plane. */
export type JsonObject = Record<string, unknown>;

/** Address space of a virtual network or subnet. */
export interface AddressSpace {
  addressPrefixes?: string[];
}

/** Subnet resource. */
export interface Subnet {
  id?: string;
  name?: string;
  etag?: string;
  properties?: JsonObject;
}

/** Virtual network peering resource. */
export interface VirtualNetworkPeering {
  id?: string;
  name?: string;
  etag?: string;
  properties?: JsonObject;
}

/** Virtual network resource. */
export interface VirtualNetwork {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  tags?: Record<string, string>;
  etag?: string;
  properties?: JsonObject;
}

/** Paged list of virtual networks. */
export interface VirtualNetworkListResult {
  value?: VirtualNetwork[];
  nextLink?: string;
}

/** Paged list of subnets. */
export interface SubnetListResult {
  value?: Subnet[];
  nextLink?: string;
}

/** Paged list of peerings. */
export interface VirtualNetworkPeeringListResult {
  value?: VirtualNetworkPeering[];
  nextLink?: string;
}

/** Usage entry of a virtual network. */
export interface VirtualNetworkUsage {
  currentValue?: number;
  id?: string;
  limit?: number;
  name?: { localizedValue?: string; value?: string };
  unit?: string;
}

/** Paged list of virtual network usages. */
export interface VirtualNetworkListUsageResult {
  value?: VirtualNetworkUsage[];
  nextLink?: string;
}

/** Result of the private IP availability check. */
export interface IPAddressAvailabilityResult {
  available?: boolean;
  availableIPAddresses?: string[];
}

/** Paged list of resource navigation links. */
export interface ResourceNavigationLinksListResult {
  value?: JsonObject[];
  nextLink?: string;
}

/** Paged list of service association links. */
export interface ServiceAssociationLinksListResult {
  value?: JsonObject[];
  nextLink?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the Azure Resource Manager endpoint. */
  baseUrl?: string;
  /** Default subscription id used by every call. */
  subscriptionId?: string;
  /** Azure API version, defaults to `2019-07-01`. */
  apiVersion?: string;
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
  subscriptionId?: string;
}

/** Path parameters shared by the virtual network operations. */
export interface VirtualNetworkPath extends RequestOptions {
  resourceGroupName: string;
  virtualNetworkName: string;
}

/** Path parameters shared by the subnet operations. */
export interface SubnetPath extends VirtualNetworkPath {
  subnetName: string;
}

/** Path parameters shared by the peering operations. */
export interface PeeringPath extends VirtualNetworkPath {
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
const DEFAULT_API_VERSION = "2019-07-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

function fillPath(template: string, values: Record<string, string | undefined>): string {
  return template.replace(/\{(\w+)\}/g, (_match, key: string) => {
    const value = values[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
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

interface RequestConfig {
  readonly method: string;
  readonly pathTemplate: string;
  readonly pathValues: Record<string, string | undefined>;
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly options?: RequestOptions;
}

/**
 * Typed client for the Azure Virtual Network Management API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: "subid" });
 * const vnets = await client.listVirtualNetworks();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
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
  async listVirtualNetworks(options: RequestOptions = {}): Promise<VirtualNetworkListResult> {
    return this.request<VirtualNetworkListResult>({
      method: "GET",
      pathTemplate: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks",
      pathValues: { subscriptionId: this.subFor(options) },
      options,
    });
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks` */
  async listVirtualNetworksInResourceGroup(
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkListResult> {
    return this.request<VirtualNetworkListResult>({
      method: "GET",
      pathTemplate:
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks",
      pathValues: { subscriptionId: this.subFor(options), resourceGroupName },
      options,
    });
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}` */
  async getVirtualNetwork(params: VirtualNetworkPath & { expand?: string }): Promise<VirtualNetwork> {
    return this.request<VirtualNetwork>({
      method: "GET",
      pathTemplate: VNET_BASE,
      pathValues: this.vnetValues(params),
      query: { "$expand": params.expand },
      options: params,
    });
  }

  /** `PUT .../virtualNetworks/{virtualNetworkName}` */
  async createOrUpdateVirtualNetwork(params: VirtualNetworkPath & { body: VirtualNetwork }): Promise<VirtualNetwork> {
    return this.request<VirtualNetwork>({
      method: "PUT",
      pathTemplate: VNET_BASE,
      pathValues: this.vnetValues(params),
      body: params.body,
      options: params,
    });
  }

  /** `PATCH .../virtualNetworks/{virtualNetworkName}` */
  async updateVirtualNetworkTags(
    params: VirtualNetworkPath & { tags: Record<string, string> }
  ): Promise<VirtualNetwork> {
    return this.request<VirtualNetwork>({
      method: "PATCH",
      pathTemplate: VNET_BASE,
      pathValues: this.vnetValues(params),
      body: { tags: params.tags },
      options: params,
    });
  }

  /** `DELETE .../virtualNetworks/{virtualNetworkName}` */
  async deleteVirtualNetwork(params: VirtualNetworkPath): Promise<void> {
    await this.request<unknown>({
      method: "DELETE",
      pathTemplate: VNET_BASE,
      pathValues: this.vnetValues(params),
      options: params,
    });
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}/CheckIPAddressAvailability` */
  async checkIpAddressAvailability(
    params: VirtualNetworkPath & { ipAddress: string }
  ): Promise<IPAddressAvailabilityResult> {
    return this.request<IPAddressAvailabilityResult>({
      method: "GET",
      pathTemplate: `${VNET_BASE}/CheckIPAddressAvailability`,
      pathValues: this.vnetValues(params),
      query: { ipAddress: params.ipAddress },
      options: params,
    });
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}/usages` */
  async listVirtualNetworkUsage(params: VirtualNetworkPath): Promise<VirtualNetworkListUsageResult> {
    return this.request<VirtualNetworkListUsageResult>({
      method: "GET",
      pathTemplate: `${VNET_BASE}/usages`,
      pathValues: this.vnetValues(params),
      options: params,
    });
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}/subnets` */
  async listSubnets(params: VirtualNetworkPath): Promise<SubnetListResult> {
    return this.request<SubnetListResult>({
      method: "GET",
      pathTemplate: `${VNET_BASE}/subnets`,
      pathValues: this.vnetValues(params),
      options: params,
    });
  }

  /** `GET .../subnets/{subnetName}` */
  async getSubnet(params: SubnetPath & { expand?: string }): Promise<Subnet> {
    return this.request<Subnet>({
      method: "GET",
      pathTemplate: `${VNET_BASE}/subnets/{subnetName}`,
      pathValues: this.subnetValues(params),
      query: { "$expand": params.expand },
      options: params,
    });
  }

  /** `PUT .../subnets/{subnetName}` */
  async createOrUpdateSubnet(params: SubnetPath & { body: Subnet }): Promise<Subnet> {
    return this.request<Subnet>({
      method: "PUT",
      pathTemplate: `${VNET_BASE}/subnets/{subnetName}`,
      pathValues: this.subnetValues(params),
      body: params.body,
      options: params,
    });
  }

  /** `DELETE .../subnets/{subnetName}` */
  async deleteSubnet(params: SubnetPath): Promise<void> {
    await this.request<unknown>({
      method: "DELETE",
      pathTemplate: `${VNET_BASE}/subnets/{subnetName}`,
      pathValues: this.subnetValues(params),
      options: params,
    });
  }

  /** `POST .../subnets/{subnetName}/PrepareNetworkPolicies` */
  async prepareNetworkPolicies(
    params: SubnetPath & { serviceName?: string; networkIntentPolicyConfigurations?: JsonObject[] }
  ): Promise<void> {
    await this.request<unknown>({
      method: "POST",
      pathTemplate: `${VNET_BASE}/subnets/{subnetName}/PrepareNetworkPolicies`,
      pathValues: this.subnetValues(params),
      body: {
        serviceName: params.serviceName,
        networkIntentPolicyConfigurations: params.networkIntentPolicyConfigurations,
      },
      options: params,
    });
  }

  /** `POST .../subnets/{subnetName}/UnprepareNetworkPolicies` */
  async unprepareNetworkPolicies(params: SubnetPath & { serviceName?: string }): Promise<void> {
    await this.request<unknown>({
      method: "POST",
      pathTemplate: `${VNET_BASE}/subnets/{subnetName}/UnprepareNetworkPolicies`,
      pathValues: this.subnetValues(params),
      body: { serviceName: params.serviceName },
      options: params,
    });
  }

  /** `GET .../subnets/{subnetName}/ResourceNavigationLinks` */
  async listResourceNavigationLinks(params: SubnetPath): Promise<ResourceNavigationLinksListResult> {
    return this.request<ResourceNavigationLinksListResult>({
      method: "GET",
      pathTemplate: `${VNET_BASE}/subnets/{subnetName}/ResourceNavigationLinks`,
      pathValues: this.subnetValues(params),
      options: params,
    });
  }

  /** `GET .../subnets/{subnetName}/ServiceAssociationLinks` */
  async listServiceAssociationLinks(params: SubnetPath): Promise<ServiceAssociationLinksListResult> {
    return this.request<ServiceAssociationLinksListResult>({
      method: "GET",
      pathTemplate: `${VNET_BASE}/subnets/{subnetName}/ServiceAssociationLinks`,
      pathValues: this.subnetValues(params),
      options: params,
    });
  }

  /** `GET .../virtualNetworkPeerings` */
  async listVirtualNetworkPeerings(params: VirtualNetworkPath): Promise<VirtualNetworkPeeringListResult> {
    return this.request<VirtualNetworkPeeringListResult>({
      method: "GET",
      pathTemplate: `${VNET_BASE}/virtualNetworkPeerings`,
      pathValues: this.vnetValues(params),
      options: params,
    });
  }

  /** `GET .../virtualNetworkPeerings/{virtualNetworkPeeringName}` */
  async getVirtualNetworkPeering(params: PeeringPath): Promise<VirtualNetworkPeering> {
    return this.request<VirtualNetworkPeering>({
      method: "GET",
      pathTemplate: `${VNET_BASE}/virtualNetworkPeerings/{virtualNetworkPeeringName}`,
      pathValues: this.peeringValues(params),
      options: params,
    });
  }

  /** `PUT .../virtualNetworkPeerings/{virtualNetworkPeeringName}` */
  async createOrUpdateVirtualNetworkPeering(
    params: PeeringPath & { body: VirtualNetworkPeering }
  ): Promise<VirtualNetworkPeering> {
    return this.request<VirtualNetworkPeering>({
      method: "PUT",
      pathTemplate: `${VNET_BASE}/virtualNetworkPeerings/{virtualNetworkPeeringName}`,
      pathValues: this.peeringValues(params),
      body: params.body,
      options: params,
    });
  }

  /** `DELETE .../virtualNetworkPeerings/{virtualNetworkPeeringName}` */
  async deleteVirtualNetworkPeering(params: PeeringPath): Promise<void> {
    await this.request<unknown>({
      method: "DELETE",
      pathTemplate: `${VNET_BASE}/virtualNetworkPeerings/{virtualNetworkPeeringName}`,
      pathValues: this.peeringValues(params),
      options: params,
    });
  }

  private subFor(options: RequestOptions): string | undefined {
    return options.subscriptionId ?? this.subscriptionId;
  }

  private vnetValues(params: VirtualNetworkPath): Record<string, string | undefined> {
    return {
      subscriptionId: this.subFor(params),
      resourceGroupName: params.resourceGroupName,
      virtualNetworkName: params.virtualNetworkName,
    };
  }

  private subnetValues(params: SubnetPath): Record<string, string | undefined> {
    return { ...this.vnetValues(params), subnetName: params.subnetName };
  }

  private peeringValues(params: PeeringPath): Record<string, string | undefined> {
    return { ...this.vnetValues(params), virtualNetworkPeeringName: params.virtualNetworkPeeringName };
  }

  private async request<T>(config: RequestConfig): Promise<T> {
    const path = fillPath(config.pathTemplate, config.pathValues);
    const query: Record<string, QueryValue> = { "api-version": this.apiVersion, ...(config.query ?? {}) };
    const url = this.buildUrl(path, query);
    const signal = config.options?.signal;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (config.body !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const init: RequestInit = { method: config.method, headers, signal: controller.signal };
        if (config.body !== undefined) {
          init.body = JSON.stringify(config.body);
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
        throw new ApiError(`HTTP ${response.status} for ${config.method} ${path}`, response.status, parsed);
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
        signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw new Error(`Request failed: ${config.method} ${path}`);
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
