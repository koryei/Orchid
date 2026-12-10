/**
 * Zero-dependency TypeScript SDK for the Azure Network Interfaces API
 * (`apisguru-apis-azure.com-network-networkinterface-2017-06-01-swagger`).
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

/** Reference to another Azure subresource. */
export interface SubResource {
  readonly id?: string;
}

/** Common Azure resource representation. */
export interface Resource extends SubResource {
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** DNS settings of a network interface. */
export interface NetworkInterfaceDnsSettings {
  readonly appliedDnsServers?: readonly string[];
  readonly dnsServers?: readonly string[];
  readonly internalDnsNameLabel?: string;
  readonly internalDomainNameSuffix?: string;
  readonly internalFqdn?: string;
}

/** IP configuration of a network interface. */
export interface NetworkInterfaceIPConfiguration extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: {
    readonly primary?: boolean;
    readonly privateIPAddress?: string;
    readonly privateIPAddressVersion?: "IPv4" | "IPv6";
    readonly privateIPAllocationMethod?: "Static" | "Dynamic";
    readonly provisioningState?: string;
    readonly publicIPAddress?: SubResource;
    readonly subnet?: SubResource;
    readonly loadBalancerBackendAddressPools?: readonly SubResource[];
    readonly loadBalancerInboundNatRules?: readonly SubResource[];
  };
}

/** A network interface in a resource group. */
export interface NetworkInterface extends Resource {
  readonly etag?: string;
  readonly properties?: {
    readonly dnsSettings?: NetworkInterfaceDnsSettings;
    readonly enableAcceleratedNetworking?: boolean;
    readonly enableIPForwarding?: boolean;
    readonly ipConfigurations?: readonly NetworkInterfaceIPConfiguration[];
    readonly macAddress?: string;
    readonly networkSecurityGroup?: SubResource;
    readonly primary?: boolean;
    readonly provisioningState?: string;
    readonly resourceGuid?: string;
    readonly virtualMachine?: SubResource;
  };
}

/** Response for the list network interface API service call. */
export interface NetworkInterfaceListResult {
  readonly nextLink?: string;
  readonly value?: readonly NetworkInterface[];
}

/** Response for list ip configurations API service call. */
export interface NetworkInterfaceIPConfigurationListResult {
  readonly nextLink?: string;
  readonly value?: readonly NetworkInterfaceIPConfiguration[];
}

/** Response for list load balancers API service call. */
export interface NetworkInterfaceLoadBalancerListResult {
  readonly nextLink?: string;
  readonly value?: readonly Resource[];
}

/** Effective network security rule applied to a network interface. */
export interface EffectiveNetworkSecurityRule {
  readonly access?: "Allow" | "Deny";
  readonly destinationAddressPrefix?: string;
  readonly destinationPortRange?: string;
  readonly direction?: "Inbound" | "Outbound";
  readonly name?: string;
  readonly priority?: number;
  readonly protocol?: "Tcp" | "Udp" | "All";
  readonly sourceAddressPrefix?: string;
  readonly sourcePortRange?: string;
}

/** Effective network security group applied to a network interface. */
export interface EffectiveNetworkSecurityGroup {
  readonly association?: {
    readonly networkInterface?: SubResource;
    readonly subnet?: SubResource;
  };
  readonly effectiveSecurityRules?: readonly EffectiveNetworkSecurityRule[];
  readonly networkSecurityGroup?: SubResource;
  readonly tagMap?: Record<string, readonly string[]>;
}

/** Response for the list effective network security groups API service call. */
export interface EffectiveNetworkSecurityGroupListResult {
  readonly nextLink?: string;
  readonly value?: readonly EffectiveNetworkSecurityGroup[];
}

/** Effective route applied to a network interface. */
export interface EffectiveRoute {
  readonly addressPrefix?: readonly string[];
  readonly name?: string;
  readonly nextHopIpAddress?: readonly string[];
  readonly nextHopType?: "VirtualNetworkGateway" | "VnetLocal" | "Internet" | "VirtualAppliance" | "None";
  readonly source?: "Unknown" | "User" | "VirtualNetworkGateway" | "Default";
  readonly state?: "Active" | "Invalid";
}

/** Response for the list effective routes API service call. */
export interface EffectiveRouteListResult {
  readonly nextLink?: string;
  readonly value?: readonly EffectiveRoute[];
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
  readonly signal?: AbortSignal;
}

/** Options accepted by `NetworkInterfaces_ListAll`. */
export interface ListAllParams {
  readonly subscriptionId: string;
  readonly apiVersion?: string;
}

/** Options accepted by `NetworkInterfaces_List`. */
export interface ListParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly apiVersion?: string;
}

/** Options accepted by the per-interface operations. */
export interface InterfaceParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly networkInterfaceName: string;
  readonly apiVersion?: string;
}

/** Options accepted by `NetworkInterfaces_Get`. */
export interface GetParams extends InterfaceParams {
  /** Expands referenced resources. */
  readonly expand?: string;
}

/** Options accepted by `NetworkInterfaces_CreateOrUpdate`. */
export interface CreateOrUpdateParams extends InterfaceParams {
  readonly body: NetworkInterface;
}

/** Options accepted by `NetworkInterfaceIPConfigurations_Get`. */
export interface IpConfigurationGetParams extends InterfaceParams {
  readonly ipConfigurationName: string;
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
const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);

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
  if (value === "." || value === "..") {
    throw new Error(`Unsafe path parameter: ${label}`);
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

/**
 * Typed client for the Azure Network Interfaces API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const nics = await client.networkInterfacesListAll({ subscriptionId: "sub" });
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
    const baseUrl = new URL(base);
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.startsWith("//") || relative.includes("://")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== baseUrl.origin || !url.pathname.startsWith(baseUrl.pathname)) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkInterfaces` */
  async networkInterfacesListAll(
    params: ListAllParams,
    options: RequestOptions = {}
  ): Promise<NetworkInterfaceListResult> {
    const path = `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.Network/networkInterfaces`;
    return this.request<NetworkInterfaceListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces` */
  async networkInterfacesList(
    params: ListParams,
    options: RequestOptions = {}
  ): Promise<NetworkInterfaceListResult> {
    return this.request<NetworkInterfaceListResult>(
      "GET",
      this.groupPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../networkInterfaces/{networkInterfaceName}` */
  async networkInterfacesGet(
    params: GetParams,
    options: RequestOptions = {}
  ): Promise<NetworkInterface> {
    return this.request<NetworkInterface>(
      "GET",
      this.interfacePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion, $expand: params.expand },
      undefined,
      options
    );
  }

  /** `PUT .../networkInterfaces/{networkInterfaceName}` */
  async networkInterfacesCreateOrUpdate(
    params: CreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<NetworkInterface> {
    return this.request<NetworkInterface>(
      "PUT",
      this.interfacePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `DELETE .../networkInterfaces/{networkInterfaceName}` */
  async networkInterfacesDelete(
    params: InterfaceParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      this.interfacePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../networkInterfaces/{networkInterfaceName}/effectiveNetworkSecurityGroups` */
  async networkInterfacesListEffectiveNetworkSecurityGroups(
    params: InterfaceParams,
    options: RequestOptions = {}
  ): Promise<EffectiveNetworkSecurityGroupListResult> {
    return this.request<EffectiveNetworkSecurityGroupListResult>(
      "POST",
      `${this.interfacePath(params)}/effectiveNetworkSecurityGroups`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../networkInterfaces/{networkInterfaceName}/effectiveRouteTable` */
  async networkInterfacesGetEffectiveRouteTable(
    params: InterfaceParams,
    options: RequestOptions = {}
  ): Promise<EffectiveRouteListResult> {
    return this.request<EffectiveRouteListResult>(
      "POST",
      `${this.interfacePath(params)}/effectiveRouteTable`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../networkInterfaces/{networkInterfaceName}/ipConfigurations` */
  async networkInterfaceIpConfigurationsList(
    params: InterfaceParams,
    options: RequestOptions = {}
  ): Promise<NetworkInterfaceIPConfigurationListResult> {
    return this.request<NetworkInterfaceIPConfigurationListResult>(
      "GET",
      `${this.interfacePath(params)}/ipConfigurations`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../networkInterfaces/{networkInterfaceName}/ipConfigurations/{ipConfigurationName}` */
  async networkInterfaceIpConfigurationsGet(
    params: IpConfigurationGetParams,
    options: RequestOptions = {}
  ): Promise<NetworkInterfaceIPConfiguration> {
    return this.request<NetworkInterfaceIPConfiguration>(
      "GET",
      `${this.interfacePath(params)}/ipConfigurations/${encodeSegment(params.ipConfigurationName, "ipConfigurationName")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../networkInterfaces/{networkInterfaceName}/loadBalancers` */
  async networkInterfaceLoadBalancersList(
    params: InterfaceParams,
    options: RequestOptions = {}
  ): Promise<NetworkInterfaceLoadBalancerListResult> {
    return this.request<NetworkInterfaceLoadBalancerListResult>(
      "GET",
      `${this.interfacePath(params)}/loadBalancers`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private groupPath(params: ListParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Network/networkInterfaces"
    );
  }

  private interfacePath(params: InterfaceParams): string {
    return `${this.groupPath(params)}/${encodeSegment(params.networkInterfaceName, "networkInterfaceName")}`;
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
