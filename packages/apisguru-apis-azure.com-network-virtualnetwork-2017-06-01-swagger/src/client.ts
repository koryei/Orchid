/**
 * Zero-dependency TypeScript SDK for the Azure Virtual Network API
 * (`apisguru-apis-azure.com-network-virtualnetwork-2017-06-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Virtual Network OpenAPI document. */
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

/** An Azure subresource reference. */
export interface SubResource {
  readonly id?: string;
}

/** Common Azure resource envelope. */
export interface AzureResource extends SubResource {
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** AddressSpace contains an array of IP address ranges used by subnets. */
export interface AddressSpace {
  readonly addressPrefixes?: readonly string[];
}

/** DHCP options (custom DNS servers) of a virtual network. */
export interface DhcpOptions {
  readonly dnsServers?: readonly string[];
}

/** The service endpoint properties of a subnet. */
export interface ServiceEndpointPropertiesFormat {
  readonly locations?: readonly string[];
  readonly provisioningState?: string;
  readonly service?: string;
}

/** A reference to an external resource used by a subnet. */
export interface ResourceNavigationLink extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: {
    readonly link?: string;
    readonly linkedResourceType?: string;
    readonly provisioningState?: string;
  };
}

/** Properties of a subnet. */
export interface SubnetPropertiesFormat {
  readonly addressPrefix?: string;
  readonly ipConfigurations?: readonly SubResource[];
  readonly networkSecurityGroup?: SubResource;
  readonly provisioningState?: string;
  readonly resourceNavigationLinks?: readonly ResourceNavigationLink[];
  readonly routeTable?: SubResource;
  readonly serviceEndpoints?: readonly ServiceEndpointPropertiesFormat[];
}

/** Subnet in a virtual network resource. */
export interface Subnet extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: SubnetPropertiesFormat;
}

/** Response for the ListSubnets API call. */
export interface SubnetListResult {
  readonly nextLink?: string;
  readonly value?: readonly Subnet[];
}

/** Properties of the virtual network peering. */
export interface VirtualNetworkPeeringPropertiesFormat {
  readonly allowForwardedTraffic?: boolean;
  readonly allowGatewayTransit?: boolean;
  readonly allowVirtualNetworkAccess?: boolean;
  readonly peeringState?: "Initiated" | "Connected" | "Disconnected";
  readonly provisioningState?: string;
  readonly remoteVirtualNetwork?: SubResource;
  readonly useRemoteGateways?: boolean;
}

/** Peering in a virtual network resource. */
export interface VirtualNetworkPeering extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: VirtualNetworkPeeringPropertiesFormat;
}

/** Properties of the virtual network. */
export interface VirtualNetworkPropertiesFormat {
  readonly addressSpace?: AddressSpace;
  readonly dhcpOptions?: DhcpOptions;
  readonly provisioningState?: string;
  readonly resourceGuid?: string;
  readonly subnets?: readonly Subnet[];
  readonly virtualNetworkPeerings?: readonly VirtualNetworkPeering[];
}

/** Virtual Network resource. */
export interface VirtualNetwork extends AzureResource {
  readonly etag?: string;
  readonly properties?: VirtualNetworkPropertiesFormat;
}

/** Response for the ListVirtualNetworks API call. */
export interface VirtualNetworkListResult {
  readonly nextLink?: string;
  readonly value?: readonly VirtualNetwork[];
}

/** Usage name of a virtual network subnet. */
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

/** Response for the virtual network GetUsage API call. */
export interface VirtualNetworkListUsageResult {
  readonly nextLink?: string;
  readonly value?: readonly VirtualNetworkUsage[];
}

/** Response for the ListPeerings API call. */
export interface VirtualNetworkPeeringListResult {
  readonly nextLink?: string;
  readonly value?: readonly VirtualNetworkPeering[];
}

/** Response for the CheckIPAddressAvailability API call. */
export interface IPAddressAvailabilityResult {
  readonly available?: boolean;
  readonly availableIPAddresses?: readonly string[];
}

/** Outcome of a long-running operation. */
export interface OperationStatus {
  readonly status: number;
}

/** Constructor options for {@link VirtualNetworkClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2017-06-01`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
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
  readonly signal?: AbortSignal;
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
const DEFAULT_API_VERSION = "2017-06-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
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

function encodeSegment(key: string, value: string): string {
  const parts = value.split(/[/\\]/);
  for (const part of parts) {
    if (part === "." || part === "..") {
      throw new Error("Path traversal segment rejected");
    }
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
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
 * const client = new VirtualNetworkClient({ token: process.env.AZURE_TOKEN });
 * const networks = await client.listAllVirtualNetworks("subid");
 */
export class VirtualNetworkClient {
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
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const origin = new URL(base).origin;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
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
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkListResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks", {
      subscriptionId,
    });
    return this.send<VirtualNetworkListResult>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks`. */
  async listVirtualNetworks(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks",
      { subscriptionId, resourceGroupName }
    );
    return this.send<VirtualNetworkListResult>("GET", path, { signal: options.signal });
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}`. */
  async getVirtualNetwork(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkName: string,
    expand?: string,
    options: RequestOptions = {}
  ): Promise<VirtualNetwork> {
    const path = this.virtualNetworkPath(subscriptionId, resourceGroupName, virtualNetworkName);
    return this.send<VirtualNetwork>("GET", path, {
      query: { "$expand": expand },
      signal: options.signal,
    });
  }

  /** `PUT .../virtualNetworks/{virtualNetworkName}`. */
  async createOrUpdateVirtualNetwork(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkName: string,
    body: VirtualNetwork,
    options: RequestOptions = {}
  ): Promise<VirtualNetwork> {
    const path = this.virtualNetworkPath(subscriptionId, resourceGroupName, virtualNetworkName);
    return this.send<VirtualNetwork>("PUT", path, { body, signal: options.signal });
  }

  /** `DELETE .../virtualNetworks/{virtualNetworkName}` (long-running). */
  async deleteVirtualNetwork(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkName: string,
    options: RequestOptions = {}
  ): Promise<OperationStatus> {
    const path = this.virtualNetworkPath(subscriptionId, resourceGroupName, virtualNetworkName);
    const result = await this.sendRaw("DELETE", path, { signal: options.signal });
    return { status: result.status };
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}/CheckIPAddressAvailability`. */
  async checkIPAddressAvailability(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkName: string,
    ipAddress?: string,
    options: RequestOptions = {}
  ): Promise<IPAddressAvailabilityResult> {
    const path = `${this.virtualNetworkPath(subscriptionId, resourceGroupName, virtualNetworkName)}/CheckIPAddressAvailability`;
    return this.send<IPAddressAvailabilityResult>("GET", path, {
      query: { ipAddress },
      signal: options.signal,
    });
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}/usages`. */
  async listVirtualNetworkUsage(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkName: string,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkListUsageResult> {
    const path = `${this.virtualNetworkPath(subscriptionId, resourceGroupName, virtualNetworkName)}/usages`;
    return this.send<VirtualNetworkListUsageResult>("GET", path, { signal: options.signal });
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}/subnets`. */
  async listSubnets(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkName: string,
    options: RequestOptions = {}
  ): Promise<SubnetListResult> {
    const path = `${this.virtualNetworkPath(subscriptionId, resourceGroupName, virtualNetworkName)}/subnets`;
    return this.send<SubnetListResult>("GET", path, { signal: options.signal });
  }

  /** `GET .../subnets/{subnetName}`. */
  async getSubnet(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkName: string,
    subnetName: string,
    expand?: string,
    options: RequestOptions = {}
  ): Promise<Subnet> {
    const path = this.subnetPath(subscriptionId, resourceGroupName, virtualNetworkName, subnetName);
    return this.send<Subnet>("GET", path, { query: { "$expand": expand }, signal: options.signal });
  }

  /** `PUT .../subnets/{subnetName}`. */
  async createOrUpdateSubnet(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkName: string,
    subnetName: string,
    body: Subnet,
    options: RequestOptions = {}
  ): Promise<Subnet> {
    const path = this.subnetPath(subscriptionId, resourceGroupName, virtualNetworkName, subnetName);
    return this.send<Subnet>("PUT", path, { body, signal: options.signal });
  }

  /** `DELETE .../subnets/{subnetName}` (long-running). */
  async deleteSubnet(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkName: string,
    subnetName: string,
    options: RequestOptions = {}
  ): Promise<OperationStatus> {
    const path = this.subnetPath(subscriptionId, resourceGroupName, virtualNetworkName, subnetName);
    const result = await this.sendRaw("DELETE", path, { signal: options.signal });
    return { status: result.status };
  }

  /** `GET .../virtualNetworkPeerings`. */
  async listVirtualNetworkPeerings(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkName: string,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkPeeringListResult> {
    const path = `${this.virtualNetworkPath(subscriptionId, resourceGroupName, virtualNetworkName)}/virtualNetworkPeerings`;
    return this.send<VirtualNetworkPeeringListResult>("GET", path, { signal: options.signal });
  }

  /** `GET .../virtualNetworkPeerings/{virtualNetworkPeeringName}`. */
  async getVirtualNetworkPeering(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkName: string,
    virtualNetworkPeeringName: string,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkPeering> {
    const path = this.peeringPath(
      subscriptionId,
      resourceGroupName,
      virtualNetworkName,
      virtualNetworkPeeringName
    );
    return this.send<VirtualNetworkPeering>("GET", path, { signal: options.signal });
  }

  /** `PUT .../virtualNetworkPeerings/{virtualNetworkPeeringName}`. */
  async createOrUpdateVirtualNetworkPeering(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkName: string,
    virtualNetworkPeeringName: string,
    body: VirtualNetworkPeering,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkPeering> {
    const path = this.peeringPath(
      subscriptionId,
      resourceGroupName,
      virtualNetworkName,
      virtualNetworkPeeringName
    );
    return this.send<VirtualNetworkPeering>("PUT", path, { body, signal: options.signal });
  }

  /** `DELETE .../virtualNetworkPeerings/{virtualNetworkPeeringName}` (long-running). */
  async deleteVirtualNetworkPeering(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkName: string,
    virtualNetworkPeeringName: string,
    options: RequestOptions = {}
  ): Promise<OperationStatus> {
    const path = this.peeringPath(
      subscriptionId,
      resourceGroupName,
      virtualNetworkName,
      virtualNetworkPeeringName
    );
    const result = await this.sendRaw("DELETE", path, { signal: options.signal });
    return { status: result.status };
  }

  private virtualNetworkPath(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkName: string
  ): string {
    return fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
      { subscriptionId, resourceGroupName, virtualNetworkName }
    );
  }

  private subnetPath(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkName: string,
    subnetName: string
  ): string {
    return `${this.virtualNetworkPath(subscriptionId, resourceGroupName, virtualNetworkName)}/subnets/${encodeSegment("subnetName", subnetName)}`;
  }

  private peeringPath(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkName: string,
    virtualNetworkPeeringName: string
  ): string {
    return `${this.virtualNetworkPath(subscriptionId, resourceGroupName, virtualNetworkName)}/virtualNetworkPeerings/${encodeSegment("virtualNetworkPeeringName", virtualNetworkPeeringName)}`;
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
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
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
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

/** Convenience factory mirroring `new VirtualNetworkClient(options)`. */
export function createClient(options: ClientOptions = {}): VirtualNetworkClient {
  return new VirtualNetworkClient(options);
}
