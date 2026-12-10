/**
 * Zero-dependency TypeScript SDK for the Azure Network Management API
 * (virtual networks, subnets and peerings) version 2017-03-01.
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

/** Generic Azure resource envelope shared by every payload. */
export interface AzureResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Record<string, string>;
  readonly etag?: string;
  readonly [key: string]: unknown;
}

/** Address space of a virtual network. */
export interface AddressSpace {
  readonly addressPrefixes?: readonly string[];
}

/** DHCP options (custom DNS servers) of a virtual network. */
export interface DhcpOptions {
  readonly dnsServers?: readonly string[];
}

/** Subnet resource inside a virtual network. */
export interface Subnet extends AzureResource {
  readonly properties?: {
    readonly addressPrefix?: string;
    readonly provisioningState?: string;
    readonly [key: string]: unknown;
  };
}

/** Peering between two virtual networks. */
export interface VirtualNetworkPeering extends AzureResource {
  readonly properties?: {
    readonly allowForwardedTraffic?: boolean;
    readonly allowGatewayTransit?: boolean;
    readonly allowVirtualNetworkAccess?: boolean;
    readonly peeringState?: string;
    readonly provisioningState?: string;
    readonly useRemoteGateways?: boolean;
    readonly [key: string]: unknown;
  };
}

/** Virtual network resource. */
export interface VirtualNetwork extends AzureResource {
  readonly properties?: {
    readonly addressSpace?: AddressSpace;
    readonly dhcpOptions?: DhcpOptions;
    readonly provisioningState?: string;
    readonly resourceGuid?: string;
    readonly subnets?: readonly Subnet[];
    readonly virtualNetworkPeerings?: readonly VirtualNetworkPeering[];
  };
}

/** Paged list of virtual networks. */
export interface VirtualNetworkListResult {
  readonly value?: readonly VirtualNetwork[];
  readonly nextLink?: string;
}

/** Paged list of subnets. */
export interface SubnetListResult {
  readonly value?: readonly Subnet[];
  readonly nextLink?: string;
}

/** Paged list of peerings. */
export interface VirtualNetworkPeeringListResult {
  readonly value?: readonly VirtualNetworkPeering[];
  readonly nextLink?: string;
}

/** Usage entry for a subnet of a virtual network. */
export interface VirtualNetworkUsage {
  readonly currentValue?: number;
  readonly id?: string;
  readonly limit?: number;
  readonly name?: { readonly localizedValue?: string; readonly value?: string };
  readonly unit?: string;
}

/** Paged list of virtual network usages. */
export interface VirtualNetworkListUsageResult {
  readonly value?: readonly VirtualNetworkUsage[];
  readonly nextLink?: string;
}

/** Result of the private IP availability probe. */
export interface IPAddressAvailabilityResult {
  readonly available?: boolean;
  readonly availableIPAddresses?: readonly string[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** Management endpoint, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Azure subscription id used for every request path. */
  subscriptionId?: string;
  /** `api-version` query value, defaults to `2017-03-01`. */
  apiVersion?: string;
  /** Bearer token sent as the `Authorization` header. */
  accessToken?: string;
  /** Resource group used when a call does not pass one explicitly. */
  resourceGroupName?: string;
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
const DEFAULT_API_VERSION = "2017-03-01";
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

function requireSegment(value: string | undefined, name: string): string {
  if (value === undefined || value.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  return value;
}

/**
 * Typed client for the Azure Network Management API (2017-03-01).
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, accessToken });
 * const vnets = await client.listAllVirtualNetworks();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly subscriptionId: string | undefined;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly resourceGroupName: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.resourceGroupName = options.resourceGroupName;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Fill `{placeholder}` segments of an OpenAPI path template. */
  expandPath(template: string, params: Readonly<Record<string, string>>): string {
    return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
      const value = params[name];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${name}`);
      }
      return encodeURIComponent(value);
    });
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks`. */
  async listAllVirtualNetworks(
    params: { subscriptionId?: string } = {},
    options: RequestOptions = {}
  ): Promise<VirtualNetworkListResult> {
    const subscriptionId = requireSegment(params.subscriptionId ?? this.subscriptionId, "subscriptionId");
    return this.request<VirtualNetworkListResult>(
      "GET",
      this.expandPath("/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks", {
        subscriptionId,
      }),
      {},
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks`. */
  async listVirtualNetworks(
    params: { resourceGroupName?: string; subscriptionId?: string } = {},
    options: RequestOptions = {}
  ): Promise<VirtualNetworkListResult> {
    const subscriptionId = requireSegment(params.subscriptionId ?? this.subscriptionId, "subscriptionId");
    const resourceGroupName = requireSegment(params.resourceGroupName ?? this.resourceGroupName, "resourceGroupName");
    return this.request<VirtualNetworkListResult>(
      "GET",
      this.expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks",
        { subscriptionId, resourceGroupName }
      ),
      {},
      options
    );
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}`. */
  async getVirtualNetwork(
    params: {
      virtualNetworkName: string;
      resourceGroupName?: string;
      subscriptionId?: string;
      expand?: string;
    },
    options: RequestOptions = {}
  ): Promise<VirtualNetwork> {
    const subscriptionId = requireSegment(params.subscriptionId ?? this.subscriptionId, "subscriptionId");
    const resourceGroupName = requireSegment(params.resourceGroupName ?? this.resourceGroupName, "resourceGroupName");
    return this.request<VirtualNetwork>(
      "GET",
      this.expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
        { subscriptionId, resourceGroupName, virtualNetworkName: params.virtualNetworkName }
      ),
      { "$expand": params.expand },
      options
    );
  }

  /** `PUT .../virtualNetworks/{virtualNetworkName}`. */
  async createOrUpdateVirtualNetwork(
    params: {
      virtualNetworkName: string;
      body: VirtualNetwork;
      resourceGroupName?: string;
      subscriptionId?: string;
    },
    options: RequestOptions = {}
  ): Promise<VirtualNetwork> {
    const subscriptionId = requireSegment(params.subscriptionId ?? this.subscriptionId, "subscriptionId");
    const resourceGroupName = requireSegment(params.resourceGroupName ?? this.resourceGroupName, "resourceGroupName");
    return this.request<VirtualNetwork>(
      "PUT",
      this.expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
        { subscriptionId, resourceGroupName, virtualNetworkName: params.virtualNetworkName }
      ),
      {},
      options,
      params.body
    );
  }

  /** `DELETE .../virtualNetworks/{virtualNetworkName}`. */
  async deleteVirtualNetwork(
    params: { virtualNetworkName: string; resourceGroupName?: string; subscriptionId?: string },
    options: RequestOptions = {}
  ): Promise<void> {
    const subscriptionId = requireSegment(params.subscriptionId ?? this.subscriptionId, "subscriptionId");
    const resourceGroupName = requireSegment(params.resourceGroupName ?? this.resourceGroupName, "resourceGroupName");
    await this.request<void>(
      "DELETE",
      this.expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
        { subscriptionId, resourceGroupName, virtualNetworkName: params.virtualNetworkName }
      ),
      {},
      options
    );
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}/CheckIPAddressAvailability`. */
  async checkIpAddressAvailability(
    params: {
      virtualNetworkName: string;
      ipAddress?: string;
      resourceGroupName?: string;
      subscriptionId?: string;
    },
    options: RequestOptions = {}
  ): Promise<IPAddressAvailabilityResult> {
    const subscriptionId = requireSegment(params.subscriptionId ?? this.subscriptionId, "subscriptionId");
    const resourceGroupName = requireSegment(params.resourceGroupName ?? this.resourceGroupName, "resourceGroupName");
    return this.request<IPAddressAvailabilityResult>(
      "GET",
      this.expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/CheckIPAddressAvailability",
        { subscriptionId, resourceGroupName, virtualNetworkName: params.virtualNetworkName }
      ),
      { ipAddress: params.ipAddress },
      options
    );
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}/subnets`. */
  async listSubnets(
    params: { virtualNetworkName: string; resourceGroupName?: string; subscriptionId?: string },
    options: RequestOptions = {}
  ): Promise<SubnetListResult> {
    const subscriptionId = requireSegment(params.subscriptionId ?? this.subscriptionId, "subscriptionId");
    const resourceGroupName = requireSegment(params.resourceGroupName ?? this.resourceGroupName, "resourceGroupName");
    return this.request<SubnetListResult>(
      "GET",
      this.expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets",
        { subscriptionId, resourceGroupName, virtualNetworkName: params.virtualNetworkName }
      ),
      {},
      options
    );
  }

  /** `GET .../subnets/{subnetName}`. */
  async getSubnet(
    params: {
      virtualNetworkName: string;
      subnetName: string;
      resourceGroupName?: string;
      subscriptionId?: string;
      expand?: string;
    },
    options: RequestOptions = {}
  ): Promise<Subnet> {
    const subscriptionId = requireSegment(params.subscriptionId ?? this.subscriptionId, "subscriptionId");
    const resourceGroupName = requireSegment(params.resourceGroupName ?? this.resourceGroupName, "resourceGroupName");
    return this.request<Subnet>(
      "GET",
      this.expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}",
        { subscriptionId, resourceGroupName, virtualNetworkName: params.virtualNetworkName, subnetName: params.subnetName }
      ),
      { "$expand": params.expand },
      options
    );
  }

  /** `PUT .../subnets/{subnetName}`. */
  async createOrUpdateSubnet(
    params: {
      virtualNetworkName: string;
      subnetName: string;
      body: Subnet;
      resourceGroupName?: string;
      subscriptionId?: string;
    },
    options: RequestOptions = {}
  ): Promise<Subnet> {
    const subscriptionId = requireSegment(params.subscriptionId ?? this.subscriptionId, "subscriptionId");
    const resourceGroupName = requireSegment(params.resourceGroupName ?? this.resourceGroupName, "resourceGroupName");
    return this.request<Subnet>(
      "PUT",
      this.expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}",
        { subscriptionId, resourceGroupName, virtualNetworkName: params.virtualNetworkName, subnetName: params.subnetName }
      ),
      {},
      options,
      params.body
    );
  }

  /** `DELETE .../subnets/{subnetName}`. */
  async deleteSubnet(
    params: { virtualNetworkName: string; subnetName: string; resourceGroupName?: string; subscriptionId?: string },
    options: RequestOptions = {}
  ): Promise<void> {
    const subscriptionId = requireSegment(params.subscriptionId ?? this.subscriptionId, "subscriptionId");
    const resourceGroupName = requireSegment(params.resourceGroupName ?? this.resourceGroupName, "resourceGroupName");
    await this.request<void>(
      "DELETE",
      this.expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}",
        { subscriptionId, resourceGroupName, virtualNetworkName: params.virtualNetworkName, subnetName: params.subnetName }
      ),
      {},
      options
    );
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}/usages`. */
  async listUsage(
    params: { virtualNetworkName: string; resourceGroupName?: string; subscriptionId?: string },
    options: RequestOptions = {}
  ): Promise<VirtualNetworkListUsageResult> {
    const subscriptionId = requireSegment(params.subscriptionId ?? this.subscriptionId, "subscriptionId");
    const resourceGroupName = requireSegment(params.resourceGroupName ?? this.resourceGroupName, "resourceGroupName");
    return this.request<VirtualNetworkListUsageResult>(
      "GET",
      this.expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/usages",
        { subscriptionId, resourceGroupName, virtualNetworkName: params.virtualNetworkName }
      ),
      {},
      options
    );
  }

  /** `GET .../virtualNetworkPeerings`. */
  async listPeerings(
    params: { virtualNetworkName: string; resourceGroupName?: string; subscriptionId?: string },
    options: RequestOptions = {}
  ): Promise<VirtualNetworkPeeringListResult> {
    const subscriptionId = requireSegment(params.subscriptionId ?? this.subscriptionId, "subscriptionId");
    const resourceGroupName = requireSegment(params.resourceGroupName ?? this.resourceGroupName, "resourceGroupName");
    return this.request<VirtualNetworkPeeringListResult>(
      "GET",
      this.expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings",
        { subscriptionId, resourceGroupName, virtualNetworkName: params.virtualNetworkName }
      ),
      {},
      options
    );
  }

  /** `GET .../virtualNetworkPeerings/{virtualNetworkPeeringName}`. */
  async getPeering(
    params: {
      virtualNetworkName: string;
      virtualNetworkPeeringName: string;
      resourceGroupName?: string;
      subscriptionId?: string;
    },
    options: RequestOptions = {}
  ): Promise<VirtualNetworkPeering> {
    const subscriptionId = requireSegment(params.subscriptionId ?? this.subscriptionId, "subscriptionId");
    const resourceGroupName = requireSegment(params.resourceGroupName ?? this.resourceGroupName, "resourceGroupName");
    return this.request<VirtualNetworkPeering>(
      "GET",
      this.expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}",
        {
          subscriptionId,
          resourceGroupName,
          virtualNetworkName: params.virtualNetworkName,
          virtualNetworkPeeringName: params.virtualNetworkPeeringName,
        }
      ),
      {},
      options
    );
  }

  /** `PUT .../virtualNetworkPeerings/{virtualNetworkPeeringName}`. */
  async createOrUpdatePeering(
    params: {
      virtualNetworkName: string;
      virtualNetworkPeeringName: string;
      body: VirtualNetworkPeering;
      resourceGroupName?: string;
      subscriptionId?: string;
    },
    options: RequestOptions = {}
  ): Promise<VirtualNetworkPeering> {
    const subscriptionId = requireSegment(params.subscriptionId ?? this.subscriptionId, "subscriptionId");
    const resourceGroupName = requireSegment(params.resourceGroupName ?? this.resourceGroupName, "resourceGroupName");
    return this.request<VirtualNetworkPeering>(
      "PUT",
      this.expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}",
        {
          subscriptionId,
          resourceGroupName,
          virtualNetworkName: params.virtualNetworkName,
          virtualNetworkPeeringName: params.virtualNetworkPeeringName,
        }
      ),
      {},
      options,
      params.body
    );
  }

  /** `DELETE .../virtualNetworkPeerings/{virtualNetworkPeeringName}`. */
  async deletePeering(
    params: {
      virtualNetworkName: string;
      virtualNetworkPeeringName: string;
      resourceGroupName?: string;
      subscriptionId?: string;
    },
    options: RequestOptions = {}
  ): Promise<void> {
    const subscriptionId = requireSegment(params.subscriptionId ?? this.subscriptionId, "subscriptionId");
    const resourceGroupName = requireSegment(params.resourceGroupName ?? this.resourceGroupName, "resourceGroupName");
    await this.request<void>(
      "DELETE",
      this.expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}",
        {
          subscriptionId,
          resourceGroupName,
          virtualNetworkName: params.virtualNetworkName,
          virtualNetworkPeeringName: params.virtualNetworkPeeringName,
        }
      ),
      {},
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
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
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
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
