/**
 * Zero-dependency TypeScript SDK for the Azure Network Management API
 * (virtual networks, 2018-01-01) from `apisguru-apis-azure.com-network-virtualnetwork-2018-01-01-swagger`.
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

/** Address space of a virtual network or peering. */
export interface AddressSpace {
  addressPrefixes?: string[];
}

/** DHCP options (DNS servers) of a virtual network. */
export interface DhcpOptions {
  dnsServers?: string[];
}

/** Service endpoint attached to a subnet. */
export interface ServiceEndpoint {
  service?: string;
  locations?: string[];
  provisioningState?: string;
}

/** Subnet in a virtual network resource. */
export interface Subnet {
  id?: string;
  name?: string;
  etag?: string;
  properties?: {
    addressPrefix?: string;
    provisioningState?: string;
    serviceEndpoints?: ServiceEndpoint[];
  };
}

/** Virtual network resource. */
export interface VirtualNetwork {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  etag?: string;
  tags?: Record<string, string>;
  properties?: {
    addressSpace?: AddressSpace;
    dhcpOptions?: DhcpOptions;
    enableDdosProtection?: boolean;
    enableVmProtection?: boolean;
    provisioningState?: string;
    resourceGuid?: string;
    subnets?: Subnet[];
    virtualNetworkPeerings?: VirtualNetworkPeering[];
  };
}

/** Peering between two virtual networks. */
export interface VirtualNetworkPeering {
  id?: string;
  name?: string;
  etag?: string;
  properties?: {
    allowForwardedTraffic?: boolean;
    allowGatewayTransit?: boolean;
    allowVirtualNetworkAccess?: boolean;
    peeringState?: "Initiated" | "Connected" | "Disconnected";
    provisioningState?: string;
    remoteAddressSpace?: AddressSpace;
    remoteVirtualNetwork?: { id?: string };
    useRemoteGateways?: boolean;
  };
}

/** Response envelope for paged list operations. */
export interface ListResult<T> {
  value?: T[];
  nextLink?: string;
}

/** Private IP address availability result. */
export interface IPAddressAvailabilityResult {
  available?: boolean;
  availableIPAddresses?: string[];
}

/** Usage details for a subnet. */
export interface VirtualNetworkUsage {
  currentValue?: number;
  id?: string;
  limit?: number;
  name?: { localizedValue?: string; value?: string };
  unit?: string;
}

/** Tags patch payload accepted by `PATCH .../virtualNetworks/{name}`. */
export interface TagsObject {
  tags?: Record<string, string>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure subscription id used for `{subscriptionId}` path parameters. */
  subscriptionId?: string;
  /** API version query parameter (default `2018-01-01`). */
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
  /** Extra query parameters appended to the request. */
  query?: Record<string, QueryValue>;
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
const DEFAULT_API_VERSION = "2018-01-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function fillTemplate(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string): string => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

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
 * Typed client for the Azure Network Management API (virtual networks).
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: "subid" });
 * const networks = await client.listVirtualNetworks("rg1");
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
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

  /** Subscription-scoped paths, e.g. `/subscriptions/subid/providers/Microsoft.Network/virtualNetworks`. */
  private subscriptionPath(suffix: string): string {
    return `/subscriptions/${encodeURIComponent(this.subscriptionId)}${suffix}`;
  }

  private resourceGroupPath(resourceGroupName: string, suffix: string): string {
    return this.subscriptionPath(
      `/resourceGroups/${encodeURIComponent(resourceGroupName)}/providers/Microsoft.Network/virtualNetworks${suffix}`
    );
  }

  private networkPath(resourceGroupName: string, virtualNetworkName: string, suffix = ""): string {
    return this.resourceGroupPath(resourceGroupName, `/${encodeURIComponent(virtualNetworkName)}${suffix}`);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks` */
  async listAllVirtualNetworks(options: RequestOptions = {}): Promise<ListResult<VirtualNetwork>> {
    return this.request("GET", this.subscriptionPath("/providers/Microsoft.Network/virtualNetworks"), options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks` */
  async listVirtualNetworks(
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ListResult<VirtualNetwork>> {
    return this.request("GET", this.resourceGroupPath(resourceGroupName, ""), options);
  }

  /** `DELETE .../virtualNetworks/{virtualNetworkName}` */
  async deleteVirtualNetwork(
    resourceGroupName: string,
    virtualNetworkName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request("DELETE", this.networkPath(resourceGroupName, virtualNetworkName), options);
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}` */
  async getVirtualNetwork(
    resourceGroupName: string,
    virtualNetworkName: string,
    options: RequestOptions = {}
  ): Promise<VirtualNetwork> {
    return this.request("GET", this.networkPath(resourceGroupName, virtualNetworkName), options);
  }

  /** `PATCH .../virtualNetworks/{virtualNetworkName}` */
  async updateVirtualNetworkTags(
    resourceGroupName: string,
    virtualNetworkName: string,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<VirtualNetwork> {
    return this.request("PATCH", this.networkPath(resourceGroupName, virtualNetworkName), options, body);
  }

  /** `PUT .../virtualNetworks/{virtualNetworkName}` */
  async createOrUpdateVirtualNetwork(
    resourceGroupName: string,
    virtualNetworkName: string,
    body: VirtualNetwork,
    options: RequestOptions = {}
  ): Promise<VirtualNetwork> {
    return this.request("PUT", this.networkPath(resourceGroupName, virtualNetworkName), options, body);
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}/CheckIPAddressAvailability` */
  async checkIPAddressAvailability(
    resourceGroupName: string,
    virtualNetworkName: string,
    ipAddress?: string,
    options: RequestOptions = {}
  ): Promise<IPAddressAvailabilityResult> {
    return this.request(
      "GET",
      this.networkPath(resourceGroupName, virtualNetworkName, "/CheckIPAddressAvailability"),
      { ...options, query: { ipAddress, ...options.query } }
    );
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}/subnets` */
  async listSubnets(
    resourceGroupName: string,
    virtualNetworkName: string,
    options: RequestOptions = {}
  ): Promise<ListResult<Subnet>> {
    return this.request("GET", this.networkPath(resourceGroupName, virtualNetworkName, "/subnets"), options);
  }

  /** `DELETE .../virtualNetworks/{virtualNetworkName}/subnets/{subnetName}` */
  async deleteSubnet(
    resourceGroupName: string,
    virtualNetworkName: string,
    subnetName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request(
      "DELETE",
      this.networkPath(resourceGroupName, virtualNetworkName, `/subnets/${encodeURIComponent(subnetName)}`),
      options
    );
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}/subnets/{subnetName}` */
  async getSubnet(
    resourceGroupName: string,
    virtualNetworkName: string,
    subnetName: string,
    options: RequestOptions = {}
  ): Promise<Subnet> {
    return this.request(
      "GET",
      this.networkPath(resourceGroupName, virtualNetworkName, `/subnets/${encodeURIComponent(subnetName)}`),
      options
    );
  }

  /** `PUT .../virtualNetworks/{virtualNetworkName}/subnets/{subnetName}` */
  async createOrUpdateSubnet(
    resourceGroupName: string,
    virtualNetworkName: string,
    subnetName: string,
    body: Subnet,
    options: RequestOptions = {}
  ): Promise<Subnet> {
    return this.request(
      "PUT",
      this.networkPath(resourceGroupName, virtualNetworkName, `/subnets/${encodeURIComponent(subnetName)}`),
      options,
      body
    );
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}/usages` */
  async listVirtualNetworkUsage(
    resourceGroupName: string,
    virtualNetworkName: string,
    options: RequestOptions = {}
  ): Promise<ListResult<VirtualNetworkUsage>> {
    return this.request("GET", this.networkPath(resourceGroupName, virtualNetworkName, "/usages"), options);
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings` */
  async listVirtualNetworkPeerings(
    resourceGroupName: string,
    virtualNetworkName: string,
    options: RequestOptions = {}
  ): Promise<ListResult<VirtualNetworkPeering>> {
    return this.request(
      "GET",
      this.networkPath(resourceGroupName, virtualNetworkName, "/virtualNetworkPeerings"),
      options
    );
  }

  /** `DELETE .../virtualNetworkPeerings/{virtualNetworkPeeringName}` */
  async deleteVirtualNetworkPeering(
    resourceGroupName: string,
    virtualNetworkName: string,
    virtualNetworkPeeringName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request(
      "DELETE",
      this.networkPath(
        resourceGroupName,
        virtualNetworkName,
        `/virtualNetworkPeerings/${encodeURIComponent(virtualNetworkPeeringName)}`
      ),
      options
    );
  }

  /** `GET .../virtualNetworkPeerings/{virtualNetworkPeeringName}` */
  async getVirtualNetworkPeering(
    resourceGroupName: string,
    virtualNetworkName: string,
    virtualNetworkPeeringName: string,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkPeering> {
    return this.request(
      "GET",
      this.networkPath(
        resourceGroupName,
        virtualNetworkName,
        `/virtualNetworkPeerings/${encodeURIComponent(virtualNetworkPeeringName)}`
      ),
      options
    );
  }

  /** `PUT .../virtualNetworkPeerings/{virtualNetworkPeeringName}` */
  async createOrUpdateVirtualNetworkPeering(
    resourceGroupName: string,
    virtualNetworkName: string,
    virtualNetworkPeeringName: string,
    body: VirtualNetworkPeering,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkPeering> {
    return this.request(
      "PUT",
      this.networkPath(
        resourceGroupName,
        virtualNetworkName,
        `/virtualNetworkPeerings/${encodeURIComponent(virtualNetworkPeeringName)}`
      ),
      options,
      body
    );
  }

  /** Resolve an endpoint template such as `SDK_ENDPOINTS[0].path` into a concrete path. */
  resolvePath(template: string, params: Record<string, string>): string {
    return fillTemplate(template, { subscriptionId: this.subscriptionId, ...params });
  }

  private async request<T>(
    method: string,
    path: string,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, { "api-version": this.apiVersion, ...options.query });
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

        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
          body: body === undefined ? undefined : JSON.stringify(body),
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
