/**
 * Zero-dependency TypeScript SDK for the Azure Virtual Network management API
 * (`apisguru-apis-azure.com-network-virtualnetwork-2018-12-01-swagger`).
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

/** Common Azure resource representation. */
export interface AzureResource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** A reference to another subresource. */
export interface SubResource {
  readonly id?: string;
}

/** Address space of a virtual network. */
export interface AddressSpace {
  readonly addressPrefixes?: readonly string[];
}

/** DHCP options of a virtual network. */
export interface DhcpOptions {
  readonly dnsServers?: readonly string[];
}

/** Details of a service delegation. */
export interface ServiceDelegationPropertiesFormat {
  readonly actions?: readonly string[];
  readonly provisioningState?: string;
  readonly serviceName?: string;
}

/** A delegation of a subnet to a service. */
export interface Delegation extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: ServiceDelegationPropertiesFormat;
}

/** Service endpoint properties. */
export interface ServiceEndpointPropertiesFormat {
  readonly locations?: readonly string[];
  readonly provisioningState?: string;
  readonly service?: string;
}

/** Properties of a subnet. */
export interface SubnetPropertiesFormat {
  readonly addressPrefix?: string;
  readonly addressPrefixes?: readonly string[];
  readonly delegations?: readonly Delegation[];
  readonly provisioningState?: string;
  readonly purpose?: string;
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

/** Properties of the virtual network peering. */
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

/** Properties of the virtual network. */
export interface VirtualNetworkPropertiesFormat {
  readonly addressSpace?: AddressSpace;
  readonly ddosProtectionPlan?: SubResource;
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

/** Response for the CheckIPAddressAvailability API service call. */
export interface IPAddressAvailabilityResult {
  readonly available?: boolean;
  readonly availableIPAddresses?: readonly string[];
}

/** Network Intent Policy resource. */
export interface NetworkIntentPolicy extends AzureResource {
  readonly etag?: string;
}

/** Configuration of a network intent policy. */
export interface NetworkIntentPolicyConfiguration {
  readonly networkIntentPolicyName?: string;
  readonly sourceNetworkIntentPolicy?: NetworkIntentPolicy;
}

/** Parameters supplied to prepare a subnet by applying network intent policies. */
export interface PrepareNetworkPoliciesRequest {
  readonly networkIntentPolicyConfigurations?: readonly NetworkIntentPolicyConfiguration[];
  readonly resourceGroupName?: string;
  readonly serviceName?: string;
}

/** Tags object for patch operations. */
export interface TagsObject {
  readonly tags?: Readonly<Record<string, string>>;
}

/** Common path parameters of the Virtual Network API. */
export interface VnetPathParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly virtualNetworkName: string;
}

/** Path parameters identifying a subnet. */
export interface SubnetPathParams extends VnetPathParams {
  readonly subnetName: string;
}

/** Path parameters identifying a peering. */
export interface PeeringPathParams extends VnetPathParams {
  readonly virtualNetworkPeeringName: string;
}

/** Constructor options for {@link VirtualNetworkClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-12-01`. */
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
const DEFAULT_API_VERSION = "2018-12-01";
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
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  const filled = template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
  });
  return filled.replace(/\/{2,}/g, "/");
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
 * const networks = await client.listAllVirtualNetworks("0000-0000");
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
  async listAllVirtualNetworks(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks",
      { subscriptionId }
    );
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

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}`. */
  async getVirtualNetwork(
    params: VnetPathParams,
    expand?: string,
    options: RequestOptions = {}
  ): Promise<VirtualNetwork> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
      { ...params }
    );
    return this.send<VirtualNetwork>("GET", path, {
      query: { "$expand": expand },
      signal: options.signal,
    });
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}`. */
  async createOrUpdateVirtualNetwork(
    params: VnetPathParams,
    body: VirtualNetwork,
    options: RequestOptions = {}
  ): Promise<VirtualNetwork> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
      { ...params }
    );
    return this.send<VirtualNetwork>("PUT", path, { body, signal: options.signal });
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}`. */
  async updateVirtualNetworkTags(
    params: VnetPathParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<VirtualNetwork> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
      { ...params }
    );
    return this.send<VirtualNetwork>("PATCH", path, { body, signal: options.signal });
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}`. */
  async deleteVirtualNetwork(params: VnetPathParams, options: RequestOptions = {}): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
      { ...params }
    );
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}/CheckIPAddressAvailability`. */
  async checkIPAddressAvailability(
    params: VnetPathParams,
    ipAddress: string,
    options: RequestOptions = {}
  ): Promise<IPAddressAvailabilityResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/CheckIPAddressAvailability",
      { ...params }
    );
    return this.send<IPAddressAvailabilityResult>("GET", path, {
      query: { ipAddress },
      signal: options.signal,
    });
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}/usages`. */
  async listVirtualNetworkUsage(
    params: VnetPathParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkListUsageResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/usages",
      { ...params }
    );
    return this.send<VirtualNetworkListUsageResult>("GET", path, { signal: options.signal });
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}/subnets`. */
  async listSubnets(params: VnetPathParams, options: RequestOptions = {}): Promise<SubnetListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets",
      { ...params }
    );
    return this.send<SubnetListResult>("GET", path, { signal: options.signal });
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}/subnets/{subnetName}`. */
  async getSubnet(
    params: SubnetPathParams,
    expand?: string,
    options: RequestOptions = {}
  ): Promise<Subnet> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}",
      { ...params }
    );
    return this.send<Subnet>("GET", path, { query: { "$expand": expand }, signal: options.signal });
  }

  /** `PUT .../virtualNetworks/{virtualNetworkName}/subnets/{subnetName}`. */
  async createOrUpdateSubnet(
    params: SubnetPathParams,
    body: Subnet,
    options: RequestOptions = {}
  ): Promise<Subnet> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}",
      { ...params }
    );
    return this.send<Subnet>("PUT", path, { body, signal: options.signal });
  }

  /** `DELETE .../virtualNetworks/{virtualNetworkName}/subnets/{subnetName}`. */
  async deleteSubnet(params: SubnetPathParams, options: RequestOptions = {}): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}",
      { ...params }
    );
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `POST .../virtualNetworks/{virtualNetworkName}/subnets/{subnetName}/PrepareNetworkPolicies`. */
  async prepareNetworkPolicies(
    params: SubnetPathParams,
    body: PrepareNetworkPoliciesRequest,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}/PrepareNetworkPolicies",
      { ...params }
    );
    await this.sendRaw("POST", path, { body, signal: options.signal });
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings`. */
  async listVirtualNetworkPeerings(
    params: VnetPathParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkPeeringListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings",
      { ...params }
    );
    return this.send<VirtualNetworkPeeringListResult>("GET", path, { signal: options.signal });
  }

  /** `GET .../virtualNetworkPeerings/{virtualNetworkPeeringName}`. */
  async getVirtualNetworkPeering(
    params: PeeringPathParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkPeering> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}",
      { ...params }
    );
    return this.send<VirtualNetworkPeering>("GET", path, { signal: options.signal });
  }

  /** `PUT .../virtualNetworkPeerings/{virtualNetworkPeeringName}`. */
  async createOrUpdateVirtualNetworkPeering(
    params: PeeringPathParams,
    body: VirtualNetworkPeering,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkPeering> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}",
      { ...params }
    );
    return this.send<VirtualNetworkPeering>("PUT", path, { body, signal: options.signal });
  }

  /** `DELETE .../virtualNetworkPeerings/{virtualNetworkPeeringName}`. */
  async deleteVirtualNetworkPeering(
    params: PeeringPathParams,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}",
      { ...params }
    );
    await this.sendRaw("DELETE", path, { signal: options.signal });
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
