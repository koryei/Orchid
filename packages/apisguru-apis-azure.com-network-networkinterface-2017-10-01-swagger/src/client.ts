/**
 * Zero-dependency TypeScript SDK for the Azure Network Management API
 * (`apisguru-apis-azure.com-network-networkinterface-2017-10-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const NIC_PATH = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}";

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
  { method: "DELETE", path: NIC_PATH, operationId: "NetworkInterfaces_Delete" },
  { method: "GET", path: NIC_PATH, operationId: "NetworkInterfaces_Get" },
  { method: "PATCH", path: NIC_PATH, operationId: "NetworkInterfaces_UpdateTags" },
  { method: "PUT", path: NIC_PATH, operationId: "NetworkInterfaces_CreateOrUpdate" },
  {
    method: "POST",
    path: `${NIC_PATH}/effectiveNetworkSecurityGroups`,
    operationId: "NetworkInterfaces_ListEffectiveNetworkSecurityGroups",
  },
  {
    method: "POST",
    path: `${NIC_PATH}/effectiveRouteTable`,
    operationId: "NetworkInterfaces_GetEffectiveRouteTable",
  },
  {
    method: "GET",
    path: `${NIC_PATH}/ipConfigurations`,
    operationId: "NetworkInterfaceIPConfigurations_List",
  },
  {
    method: "GET",
    path: `${NIC_PATH}/ipConfigurations/{ipConfigurationName}`,
    operationId: "NetworkInterfaceIPConfigurations_Get",
  },
  {
    method: "GET",
    path: `${NIC_PATH}/loadBalancers`,
    operationId: "NetworkInterfaceLoadBalancers_List",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Reference to another ARM sub-resource. */
export interface SubResource {
  readonly id?: string;
}

/** Common ARM resource shape. */
export interface ArmResource extends SubResource {
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly etag?: string;
  readonly tags?: Record<string, string>;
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
export interface NetworkInterfaceIPConfiguration extends ArmResource {
  readonly properties?: {
    readonly primary?: boolean;
    readonly privateIPAddress?: string;
    readonly privateIPAddressVersion?: "IPv4" | "IPv6";
    readonly privateIPAllocationMethod?: "Static" | "Dynamic";
    readonly provisioningState?: string;
    readonly subnet?: SubResource;
    readonly publicIPAddress?: SubResource;
  };
}

/** Properties of a network interface. */
export interface NetworkInterfaceProperties {
  readonly dnsSettings?: NetworkInterfaceDnsSettings;
  readonly enableAcceleratedNetworking?: boolean;
  readonly enableIPForwarding?: boolean;
  readonly ipConfigurations?: readonly NetworkInterfaceIPConfiguration[];
  readonly macAddress?: string;
  readonly primary?: boolean;
  readonly provisioningState?: string;
  readonly resourceGuid?: string;
  readonly virtualMachine?: SubResource;
  readonly networkSecurityGroup?: SubResource;
}

/** A network interface resource. */
export interface NetworkInterface extends ArmResource {
  readonly properties?: NetworkInterfaceProperties;
}

/** Paged list of network interfaces. */
export interface NetworkInterfaceListResult {
  readonly value?: readonly NetworkInterface[];
  readonly nextLink?: string;
}

/** Paged list of network interface IP configurations. */
export interface NetworkInterfaceIPConfigurationListResult {
  readonly value?: readonly NetworkInterfaceIPConfiguration[];
  readonly nextLink?: string;
}

/** Paged list of load balancers attached to a network interface. */
export interface NetworkInterfaceLoadBalancerListResult {
  readonly value?: readonly ArmResource[];
  readonly nextLink?: string;
}

/** Effective security rule applied to a network interface. */
export interface EffectiveNetworkSecurityRule {
  readonly name?: string;
  readonly protocol?: "Tcp" | "Udp" | "All";
  readonly sourcePortRange?: string;
  readonly destinationPortRange?: string;
  readonly sourceAddressPrefix?: string;
  readonly destinationAddressPrefix?: string;
  readonly access?: "Allow" | "Deny";
  readonly priority?: number;
  readonly direction?: "Inbound" | "Outbound";
}

/** Effective network security group applied to a network interface. */
export interface EffectiveNetworkSecurityGroup {
  readonly networkSecurityGroup?: SubResource;
  readonly association?: {
    readonly networkInterface?: SubResource;
    readonly subnet?: SubResource;
  };
  readonly effectiveSecurityRules?: readonly EffectiveNetworkSecurityRule[];
  readonly tagMap?: Record<string, readonly string[]>;
}

/** Response of the effective network security groups operation. */
export interface EffectiveNetworkSecurityGroupListResult {
  readonly value?: readonly EffectiveNetworkSecurityGroup[];
  readonly nextLink?: string;
}

/** Effective route of a network interface. */
export interface EffectiveRoute {
  readonly name?: string;
  readonly addressPrefix?: readonly string[];
  readonly nextHopIpAddress?: readonly string[];
  readonly nextHopType?: "VirtualNetworkGateway" | "VnetLocal" | "Internet" | "VirtualAppliance" | "None";
  readonly source?: "Unknown" | "User" | "VirtualNetworkGateway" | "Default";
  readonly state?: "Active" | "Invalid";
}

/** Response of the effective route table operation. */
export interface EffectiveRouteListResult {
  readonly value?: readonly EffectiveRoute[];
  readonly nextLink?: string;
}

/** Tags-only payload accepted by the PATCH operation. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** Constructor options for {@link NetworkClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Default subscription id used when a call omits it. */
  subscriptionId?: string;
  /** API version, defaults to `2017-10-01`. */
  apiVersion?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  bearerToken?: string;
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

/** Scope of a subscription-level call. */
export interface SubscriptionScope {
  readonly subscriptionId?: string;
}

/** Scope of a resource-group-level call. */
export interface ResourceGroupScope extends SubscriptionScope {
  readonly resourceGroupName: string;
}

/** Scope of a network-interface-level call. */
export interface NetworkInterfaceScope extends ResourceGroupScope {
  readonly networkInterfaceName: string;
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

function fillPath(template: string, params: Record<string, string | undefined>): string {
  return template.replace(/\{(\w+)\}/g, (_match: string, key: string): string => {
    const value = params[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure Network Management API.
 *
 * @example
 * const client = new NetworkClient({ subscriptionId: "subid", bearerToken: token });
 * const interfaces = await client.networkInterfacesListAll();
 */
export class NetworkClient {
  readonly baseUrl: string;
  readonly subscriptionId: string | undefined;
  readonly apiVersion: string;
  private readonly bearerToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.bearerToken = options.bearerToken;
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

  /** Resolve the subscription id for a call. */
  resolveSubscription(subscriptionId?: string): string {
    const resolved = subscriptionId ?? this.subscriptionId;
    if (resolved === undefined || resolved === "") {
      throw new Error("Missing required path parameter: subscriptionId");
    }
    return resolved;
  }

  /** `NetworkInterfaces_ListAll` — all network interfaces in a subscription. */
  async networkInterfacesListAll(
    params: SubscriptionScope = {},
    options: RequestOptions = {}
  ): Promise<NetworkInterfaceListResult> {
    const subscriptionId = this.resolveSubscription(params.subscriptionId);
    return this.send<NetworkInterfaceListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkInterfaces",
      { subscriptionId },
      {},
      undefined,
      options
    );
  }

  /** `NetworkInterfaces_List` — all network interfaces in a resource group. */
  async networkInterfacesList(
    params: ResourceGroupScope,
    options: RequestOptions = {}
  ): Promise<NetworkInterfaceListResult> {
    const subscriptionId = this.resolveSubscription(params.subscriptionId);
    return this.send<NetworkInterfaceListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces",
      { subscriptionId, resourceGroupName: params.resourceGroupName },
      {},
      undefined,
      options
    );
  }

  /** `NetworkInterfaces_Get` — one network interface, optionally expanded. */
  async networkInterfacesGet(
    params: NetworkInterfaceScope & { readonly expand?: string },
    options: RequestOptions = {}
  ): Promise<NetworkInterface> {
    const subscriptionId = this.resolveSubscription(params.subscriptionId);
    return this.send<NetworkInterface>(
      "GET",
      NIC_PATH,
      {
        subscriptionId,
        resourceGroupName: params.resourceGroupName,
        networkInterfaceName: params.networkInterfaceName,
      },
      { "$expand": params.expand },
      undefined,
      options
    );
  }

  /** `NetworkInterfaces_CreateOrUpdate` — creates or replaces a network interface. */
  async networkInterfacesCreateOrUpdate(
    params: NetworkInterfaceScope & { readonly body: NetworkInterface },
    options: RequestOptions = {}
  ): Promise<NetworkInterface> {
    const subscriptionId = this.resolveSubscription(params.subscriptionId);
    return this.send<NetworkInterface>(
      "PUT",
      NIC_PATH,
      {
        subscriptionId,
        resourceGroupName: params.resourceGroupName,
        networkInterfaceName: params.networkInterfaceName,
      },
      {},
      params.body,
      options
    );
  }

  /** `NetworkInterfaces_UpdateTags` — patches the tags of a network interface. */
  async networkInterfacesUpdateTags(
    params: NetworkInterfaceScope & { readonly body: TagsObject },
    options: RequestOptions = {}
  ): Promise<NetworkInterface> {
    const subscriptionId = this.resolveSubscription(params.subscriptionId);
    return this.send<NetworkInterface>(
      "PATCH",
      NIC_PATH,
      {
        subscriptionId,
        resourceGroupName: params.resourceGroupName,
        networkInterfaceName: params.networkInterfaceName,
      },
      {},
      params.body,
      options
    );
  }

  /** `NetworkInterfaces_Delete` — deletes a network interface. */
  async networkInterfacesDelete(
    params: NetworkInterfaceScope,
    options: RequestOptions = {}
  ): Promise<void> {
    const subscriptionId = this.resolveSubscription(params.subscriptionId);
    await this.send<undefined>(
      "DELETE",
      NIC_PATH,
      {
        subscriptionId,
        resourceGroupName: params.resourceGroupName,
        networkInterfaceName: params.networkInterfaceName,
      },
      {},
      undefined,
      options
    );
  }

  /** `NetworkInterfaces_ListEffectiveNetworkSecurityGroups`. */
  async networkInterfacesListEffectiveNetworkSecurityGroups(
    params: NetworkInterfaceScope,
    options: RequestOptions = {}
  ): Promise<EffectiveNetworkSecurityGroupListResult> {
    const subscriptionId = this.resolveSubscription(params.subscriptionId);
    return this.send<EffectiveNetworkSecurityGroupListResult>(
      "POST",
      `${NIC_PATH}/effectiveNetworkSecurityGroups`,
      {
        subscriptionId,
        resourceGroupName: params.resourceGroupName,
        networkInterfaceName: params.networkInterfaceName,
      },
      {},
      undefined,
      options
    );
  }

  /** `NetworkInterfaces_GetEffectiveRouteTable`. */
  async networkInterfacesGetEffectiveRouteTable(
    params: NetworkInterfaceScope,
    options: RequestOptions = {}
  ): Promise<EffectiveRouteListResult> {
    const subscriptionId = this.resolveSubscription(params.subscriptionId);
    return this.send<EffectiveRouteListResult>(
      "POST",
      `${NIC_PATH}/effectiveRouteTable`,
      {
        subscriptionId,
        resourceGroupName: params.resourceGroupName,
        networkInterfaceName: params.networkInterfaceName,
      },
      {},
      undefined,
      options
    );
  }

  /** `NetworkInterfaceIPConfigurations_List` — IP configurations of a NIC. */
  async networkInterfaceIpConfigurationsList(
    params: NetworkInterfaceScope,
    options: RequestOptions = {}
  ): Promise<NetworkInterfaceIPConfigurationListResult> {
    const subscriptionId = this.resolveSubscription(params.subscriptionId);
    return this.send<NetworkInterfaceIPConfigurationListResult>(
      "GET",
      `${NIC_PATH}/ipConfigurations`,
      {
        subscriptionId,
        resourceGroupName: params.resourceGroupName,
        networkInterfaceName: params.networkInterfaceName,
      },
      {},
      undefined,
      options
    );
  }

  /** `NetworkInterfaceIPConfigurations_Get` — one IP configuration of a NIC. */
  async networkInterfaceIpConfigurationsGet(
    params: NetworkInterfaceScope & { readonly ipConfigurationName: string },
    options: RequestOptions = {}
  ): Promise<NetworkInterfaceIPConfiguration> {
    const subscriptionId = this.resolveSubscription(params.subscriptionId);
    return this.send<NetworkInterfaceIPConfiguration>(
      "GET",
      `${NIC_PATH}/ipConfigurations/{ipConfigurationName}`,
      {
        subscriptionId,
        resourceGroupName: params.resourceGroupName,
        networkInterfaceName: params.networkInterfaceName,
        ipConfigurationName: params.ipConfigurationName,
      },
      {},
      undefined,
      options
    );
  }

  /** `NetworkInterfaceLoadBalancers_List` — load balancers of a NIC. */
  async networkInterfaceLoadBalancersList(
    params: NetworkInterfaceScope,
    options: RequestOptions = {}
  ): Promise<NetworkInterfaceLoadBalancerListResult> {
    const subscriptionId = this.resolveSubscription(params.subscriptionId);
    return this.send<NetworkInterfaceLoadBalancerListResult>(
      "GET",
      `${NIC_PATH}/loadBalancers`,
      {
        subscriptionId,
        resourceGroupName: params.resourceGroupName,
        networkInterfaceName: params.networkInterfaceName,
      },
      {},
      undefined,
      options
    );
  }

  private async send<T>(
    method: string,
    template: string,
    pathParams: Record<string, string | undefined>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const path = fillPath(template, pathParams);
    const url = this.buildUrl(path, { "api-version": this.apiVersion, ...query });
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
        if (this.bearerToken !== undefined && this.bearerToken !== "") {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.bearerToken)}`);
        }
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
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

/** Convenience factory mirroring `new NetworkClient(options)`. */
export function createClient(options: ClientOptions = {}): NetworkClient {
  return new NetworkClient(options);
}
