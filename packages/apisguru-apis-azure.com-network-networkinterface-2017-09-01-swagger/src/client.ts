/**
 * Zero-dependency TypeScript SDK for the Azure Network Management API
 * (`apisguru-apis-azure.com-network-networkinterface-2017-09-01-swagger`).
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkInterfaces",
    operationId: "NetworkInterfaces_ListAll",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces",
    operationId: "NetworkInterfaces_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}",
    operationId: "NetworkInterfaces_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}",
    operationId: "NetworkInterfaces_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}",
    operationId: "NetworkInterfaces_UpdateTags",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}",
    operationId: "NetworkInterfaces_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}/effectiveNetworkSecurityGroups",
    operationId: "NetworkInterfaces_ListEffectiveNetworkSecurityGroups",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}/effectiveRouteTable",
    operationId: "NetworkInterfaces_GetEffectiveRouteTable",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}/ipConfigurations",
    operationId: "NetworkInterfaceIPConfigurations_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}/ipConfigurations/{ipConfigurationName}",
    operationId: "NetworkInterfaceIPConfigurations_Get",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}/loadBalancers",
    operationId: "NetworkInterfaceLoadBalancers_List",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Base shape of every Azure Resource Manager resource. */
export interface ArmResource {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  tags?: Record<string, string>;
  etag?: string;
}

/** Reference to another ARM subresource. */
export interface SubResource {
  id?: string;
}

/** DNS settings of a network interface. */
export interface NetworkInterfaceDnsSettings {
  dnsServers?: string[];
  appliedDnsServers?: string[];
  internalDnsNameLabel?: string;
  internalFqdn?: string;
  internalDomainNameSuffix?: string;
}

/** Properties of a network interface IP configuration. */
export interface NetworkInterfaceIPConfigurationPropertiesFormat {
  applicationGatewayBackendAddressPools?: SubResource[];
  applicationSecurityGroups?: ArmResource[];
  loadBalancerBackendAddressPools?: SubResource[];
  loadBalancerInboundNatRules?: SubResource[];
  privateIPAddress?: string;
  privateIPAddressVersion?: "IPv4" | "IPv6";
  privateIPAllocationMethod?: "Static" | "Dynamic";
  subnet?: SubResource;
  primary?: boolean;
  publicIPAddress?: SubResource;
  provisioningState?: string;
}

/** An IP configuration of a network interface. */
export interface NetworkInterfaceIPConfiguration extends SubResource {
  name?: string;
  etag?: string;
  properties?: NetworkInterfaceIPConfigurationPropertiesFormat;
}

/** Properties of a network interface. */
export interface NetworkInterfacePropertiesFormat {
  virtualMachine?: SubResource;
  networkSecurityGroup?: ArmResource;
  ipConfigurations?: NetworkInterfaceIPConfiguration[];
  dnsSettings?: NetworkInterfaceDnsSettings;
  macAddress?: string;
  primary?: boolean;
  enableAcceleratedNetworking?: boolean;
  enableIPForwarding?: boolean;
  resourceGuid?: string;
  provisioningState?: string;
}

/** A network interface in a resource group. */
export interface NetworkInterface extends ArmResource {
  properties?: NetworkInterfacePropertiesFormat;
}

/** Response for the list network interface API call. */
export interface NetworkInterfaceListResult {
  value?: NetworkInterface[];
  nextLink?: string;
}

/** Response for the list ip configurations API call. */
export interface NetworkInterfaceIPConfigurationListResult {
  value?: NetworkInterfaceIPConfiguration[];
  nextLink?: string;
}

/** Response for the list load balancers API call. */
export interface NetworkInterfaceLoadBalancerListResult {
  value?: ArmResource[];
  nextLink?: string;
}

/** Association of an effective security group. */
export interface EffectiveNetworkSecurityGroupAssociation {
  subnet?: SubResource;
  networkInterface?: SubResource;
}

/** An effective network security rule. */
export interface EffectiveNetworkSecurityRule {
  name?: string;
  protocol?: "Tcp" | "Udp" | "All";
  sourcePortRange?: string;
  destinationPortRange?: string;
  sourceAddressPrefix?: string;
  destinationAddressPrefix?: string;
  expandedSourceAddressPrefix?: string[];
  expandedDestinationAddressPrefix?: string[];
  access?: "Allow" | "Deny";
  priority?: number;
  direction?: "Inbound" | "Outbound";
  sourcePortRanges?: string[];
  destinationPortRanges?: string[];
  sourceAddressPrefixes?: string[];
  destinationAddressPrefixes?: string[];
}

/** An effective network security group. */
export interface EffectiveNetworkSecurityGroup {
  networkSecurityGroup?: SubResource;
  association?: EffectiveNetworkSecurityGroupAssociation;
  effectiveSecurityRules?: EffectiveNetworkSecurityRule[];
  tagMap?: Record<string, string[]>;
}

/** Response for the list effective network security groups API call. */
export interface EffectiveNetworkSecurityGroupListResult {
  value?: EffectiveNetworkSecurityGroup[];
  nextLink?: string;
}

/** An effective route. */
export interface EffectiveRoute {
  name?: string;
  source?: "Unknown" | "User" | "VirtualNetworkGateway" | "Default";
  state?: "Active" | "Invalid";
  addressPrefix?: string[];
  nextHopType?: "VirtualNetworkGateway" | "VnetLocal" | "Internet" | "VirtualAppliance" | "None";
  nextHopIpAddress?: string[];
}

/** Response for the list effective routes API call. */
export interface EffectiveRouteListResult {
  value?: EffectiveRoute[];
  nextLink?: string;
}

/** Tags object accepted by PATCH operations. */
export interface TagsObject {
  tags?: Record<string, string>;
}

/** The ARM error body returned for failed requests. */
export interface ArmErrorResponseBody {
  code?: string;
  message?: string;
}

/** The ARM error envelope returned for failed requests. */
export interface ArmErrorResponse {
  error?: ArmErrorResponseBody;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** ARM API version, defaults to `2017-09-01`. */
  apiVersion?: string;
  /** Default subscription id used by subscription-scoped operations. */
  subscriptionId?: string;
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

/** Options accepted by `NetworkInterfaces_Get`. */
export interface GetNetworkInterfaceParams {
  subscriptionId?: string;
  expand?: string;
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

function encodeSegment(value: string | number | boolean): string {
  const raw = String(value);
  if (/[\r\n]/.test(raw)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  if (raw.includes("..") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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
 * Typed client for the Azure Network Interfaces API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: process.env.AZURE_SUBSCRIPTION_ID });
 * const interfaces = await client.listNetworkInterfacesInSubscription();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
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

  private subscriptionOf(subscriptionId: string | undefined): string {
    const resolved = subscriptionId ?? this.subscriptionId;
    if (!resolved) {
      throw new Error("Missing required path parameter: subscriptionId");
    }
    return resolved;
  }

  private nicPath(subscriptionId: string | undefined, resourceGroupName: string, networkInterfaceName?: string): string {
    const sub = this.subscriptionOf(subscriptionId);
    const base = `/subscriptions/${encodeSegment(sub)}/resourceGroups/${encodeSegment(
      resourceGroupName
    )}/providers/Microsoft.Network/networkInterfaces`;
    if (networkInterfaceName === undefined) {
      return base;
    }
    return `${base}/${encodeSegment(networkInterfaceName)}`;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkInterfaces` — list every NIC of a subscription. */
  async listNetworkInterfacesInSubscription(
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<NetworkInterfaceListResult> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<NetworkInterfaceListResult>(
      "GET",
      `/subscriptions/${encodeSegment(sub)}/providers/Microsoft.Network/networkInterfaces`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces` — list NICs of a resource group. */
  async listNetworkInterfaces(
    resourceGroupName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<NetworkInterfaceListResult> {
    return this.request<NetworkInterfaceListResult>(
      "GET",
      this.nicPath(subscriptionId, resourceGroupName),
      {},
      undefined,
      options
    );
  }

  /** `GET .../networkInterfaces/{networkInterfaceName}` — get one network interface. */
  async getNetworkInterface(
    resourceGroupName: string,
    networkInterfaceName: string,
    params: GetNetworkInterfaceParams = {},
    options: RequestOptions = {}
  ): Promise<NetworkInterface> {
    return this.request<NetworkInterface>(
      "GET",
      this.nicPath(params.subscriptionId, resourceGroupName, networkInterfaceName),
      { $expand: params.expand },
      undefined,
      options
    );
  }

  /** `PUT .../networkInterfaces/{networkInterfaceName}` — create or update a network interface. */
  async createOrUpdateNetworkInterface(
    resourceGroupName: string,
    networkInterfaceName: string,
    body: NetworkInterface,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<NetworkInterface> {
    return this.request<NetworkInterface>(
      "PUT",
      this.nicPath(subscriptionId, resourceGroupName, networkInterfaceName),
      {},
      body,
      options
    );
  }

  /** `PATCH .../networkInterfaces/{networkInterfaceName}` — update the tags of a network interface. */
  async updateNetworkInterfaceTags(
    resourceGroupName: string,
    networkInterfaceName: string,
    body: TagsObject,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<NetworkInterface> {
    return this.request<NetworkInterface>(
      "PATCH",
      this.nicPath(subscriptionId, resourceGroupName, networkInterfaceName),
      {},
      body,
      options
    );
  }

  /** `DELETE .../networkInterfaces/{networkInterfaceName}` — delete a network interface. */
  async deleteNetworkInterface(
    resourceGroupName: string,
    networkInterfaceName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.nicPath(subscriptionId, resourceGroupName, networkInterfaceName),
      {},
      undefined,
      options
    );
  }

  /** `POST .../networkInterfaces/{networkInterfaceName}/effectiveNetworkSecurityGroups` — list applied NSGs. */
  async listEffectiveNetworkSecurityGroups(
    resourceGroupName: string,
    networkInterfaceName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<EffectiveNetworkSecurityGroupListResult> {
    return this.request<EffectiveNetworkSecurityGroupListResult>(
      "POST",
      `${this.nicPath(subscriptionId, resourceGroupName, networkInterfaceName)}/effectiveNetworkSecurityGroups`,
      {},
      undefined,
      options
    );
  }

  /** `POST .../networkInterfaces/{networkInterfaceName}/effectiveRouteTable` — list applied route tables. */
  async getEffectiveRouteTable(
    resourceGroupName: string,
    networkInterfaceName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<EffectiveRouteListResult> {
    return this.request<EffectiveRouteListResult>(
      "POST",
      `${this.nicPath(subscriptionId, resourceGroupName, networkInterfaceName)}/effectiveRouteTable`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../networkInterfaces/{networkInterfaceName}/ipConfigurations` — list IP configurations. */
  async listIpConfigurations(
    resourceGroupName: string,
    networkInterfaceName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<NetworkInterfaceIPConfigurationListResult> {
    return this.request<NetworkInterfaceIPConfigurationListResult>(
      "GET",
      `${this.nicPath(subscriptionId, resourceGroupName, networkInterfaceName)}/ipConfigurations`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../networkInterfaces/{networkInterfaceName}/ipConfigurations/{ipConfigurationName}` — get one IP configuration. */
  async getIpConfiguration(
    resourceGroupName: string,
    networkInterfaceName: string,
    ipConfigurationName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<NetworkInterfaceIPConfiguration> {
    return this.request<NetworkInterfaceIPConfiguration>(
      "GET",
      `${this.nicPath(subscriptionId, resourceGroupName, networkInterfaceName)}/ipConfigurations/${encodeSegment(
        ipConfigurationName
      )}`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../networkInterfaces/{networkInterfaceName}/loadBalancers` — list load balancers of a NIC. */
  async listLoadBalancers(
    resourceGroupName: string,
    networkInterfaceName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<NetworkInterfaceLoadBalancerListResult> {
    return this.request<NetworkInterfaceLoadBalancerListResult>(
      "GET",
      `${this.nicPath(subscriptionId, resourceGroupName, networkInterfaceName)}/loadBalancers`,
      {},
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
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
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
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
