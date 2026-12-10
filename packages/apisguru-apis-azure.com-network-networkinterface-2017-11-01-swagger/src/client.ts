/**
 * Zero-dependency TypeScript SDK for the Azure Network Interfaces REST API
 * (Microsoft.Network, api-version 2017-11-01).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface SubResource {
  id?: string;
}

export interface Subnet extends SubResource {
  name?: string;
  etag?: string;
}

export interface PublicIPAddress extends SubResource {
  location?: string;
  name?: string;
  tags?: Record<string, string>;
  type?: string;
  etag?: string;
}

export interface LoadBalancer extends SubResource {
  location?: string;
  name?: string;
  tags?: Record<string, string>;
  type?: string;
  etag?: string;
  provisioningState?: string;
}

export interface NetworkInterfaceIPConfigurationPropertiesFormat {
  primary?: boolean;
  privateIPAddress?: string;
  privateIPAddressVersion?: "IPv4" | "IPv6";
  privateIPAllocationMethod?: "Static" | "Dynamic";
  provisioningState?: string;
  subnet?: Subnet;
  publicIPAddress?: PublicIPAddress;
  loadBalancerBackendAddressPools?: SubResource[];
  loadBalancerInboundNatRules?: SubResource[];
  applicationSecurityGroups?: SubResource[];
}

export interface NetworkInterfaceIPConfiguration extends SubResource {
  name?: string;
  etag?: string;
  properties?: NetworkInterfaceIPConfigurationPropertiesFormat;
}

export interface NetworkInterfaceDnsSettings {
  appliedDnsServers?: string[];
  dnsServers?: string[];
  internalDnsNameLabel?: string;
  internalDomainNameSuffix?: string;
  internalFqdn?: string;
}

export interface NetworkInterfacePropertiesFormat {
  dnsSettings?: NetworkInterfaceDnsSettings;
  enableAcceleratedNetworking?: boolean;
  enableIPForwarding?: boolean;
  ipConfigurations?: NetworkInterfaceIPConfiguration[];
  macAddress?: string;
  networkSecurityGroup?: SubResource;
  primary?: boolean;
  provisioningState?: string;
  resourceGuid?: string;
  virtualMachine?: SubResource;
}

export interface NetworkInterface extends SubResource {
  location?: string;
  name?: string;
  tags?: Record<string, string>;
  type?: string;
  etag?: string;
  properties?: NetworkInterfacePropertiesFormat;
}

export interface TagsObject {
  tags?: Record<string, string>;
}

export interface ListResult<T> {
  value?: T[];
  nextLink?: string;
}

export type NetworkInterfaceListResult = ListResult<NetworkInterface>;
export type NetworkInterfaceIPConfigurationListResult = ListResult<NetworkInterfaceIPConfiguration>;
export type NetworkInterfaceLoadBalancerListResult = ListResult<LoadBalancer>;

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
}

export interface EffectiveNetworkSecurityGroup {
  networkSecurityGroup?: SubResource;
  association?: {
    networkInterface?: SubResource;
    subnet?: SubResource;
  };
  effectiveSecurityRules?: EffectiveNetworkSecurityRule[];
  tagMap?: Record<string, string[]>;
}

export type EffectiveNetworkSecurityGroupListResult = ListResult<EffectiveNetworkSecurityGroup>;

export interface EffectiveRoute {
  name?: string;
  source?: "Unknown" | "User" | "VirtualNetworkGateway" | "Default";
  state?: "Active" | "Invalid";
  addressPrefix?: string[];
  nextHopType?: "VirtualNetworkGateway" | "VnetLocal" | "Internet" | "VirtualAppliance" | "None";
  nextHopIpAddress?: string[];
}

export type EffectiveRouteListResult = ListResult<EffectiveRoute>;

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  apiVersion?: string;
}

export interface SubscriptionScope {
  subscriptionId: string;
}

export interface ResourceGroupScope extends SubscriptionScope {
  resourceGroupName: string;
}

export interface NetworkInterfaceScope extends ResourceGroupScope {
  networkInterfaceName: string;
}

export interface IpConfigurationScope extends NetworkInterfaceScope {
  ipConfigurationName: string;
}

export interface GetNetworkInterfaceParams extends NetworkInterfaceScope {
  expand?: string;
}

export interface CreateOrUpdateParams extends NetworkInterfaceScope {
  body: NetworkInterface;
}

export interface UpdateTagsParams extends NetworkInterfaceScope {
  body: TagsObject;
}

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

const NIC =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}";

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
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
  { method: "DELETE", path: NIC, operationId: "NetworkInterfaces_Delete" },
  { method: "GET", path: NIC, operationId: "NetworkInterfaces_Get" },
  { method: "PATCH", path: NIC, operationId: "NetworkInterfaces_UpdateTags" },
  { method: "PUT", path: NIC, operationId: "NetworkInterfaces_CreateOrUpdate" },
  {
    method: "POST",
    path: `${NIC}/effectiveNetworkSecurityGroups`,
    operationId: "NetworkInterfaces_ListEffectiveNetworkSecurityGroups",
  },
  {
    method: "POST",
    path: `${NIC}/effectiveRouteTable`,
    operationId: "NetworkInterfaces_GetEffectiveRouteTable",
  },
  {
    method: "GET",
    path: `${NIC}/ipConfigurations`,
    operationId: "NetworkInterfaceIPConfigurations_List",
  },
  {
    method: "GET",
    path: `${NIC}/ipConfigurations/{ipConfigurationName}`,
    operationId: "NetworkInterfaceIPConfigurations_Get",
  },
  {
    method: "GET",
    path: `${NIC}/loadBalancers`,
    operationId: "NetworkInterfaceLoadBalancers_List",
  },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-11-01";

export function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (raw.length === 0 || raw.includes("..") || raw.includes("\\") || /[\r\n\u0000]/.test(raw) || /%2e/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

export function buildPath(template: string, params: Record<string, string>): string {
  const resolved = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(value);
  });
  const normalized = resolved.replace(/\/{2,}/g, "/");
  return normalized.startsWith("/") ? normalized : `/${normalized}`;
}

function requireValue(name: string, value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${name} is required`);
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

type QueryValue = string | number | boolean | undefined;

export class NetworkInterfacesClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly apiVersion: string;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
  }

  private buildUrl(path: string, query: Record<string, QueryValue>): string {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}${path}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url.toString();
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        if (/[\r\n]/.test(value)) {
          throw new Error("Invalid CRLF sequence in header value");
        }
        headers.set(key, value);
      }
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 || response.status === 502 || response.status === 503 || response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** Gets all network interfaces in a subscription. */
  async listAllNetworkInterfaces(params: SubscriptionScope): Promise<NetworkInterfaceListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    return this.request<NetworkInterfaceListResult | undefined>(
      "GET",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkInterfaces", { subscriptionId }),
      {}
    );
  }

  /** Gets all network interfaces in a resource group. */
  async listNetworkInterfaces(params: ResourceGroupScope): Promise<NetworkInterfaceListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    return this.request<NetworkInterfaceListResult | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces",
        { subscriptionId, resourceGroupName }
      ),
      {}
    );
  }

  /** Deletes the specified network interface. */
  async deleteNetworkInterface(params: NetworkInterfaceScope): Promise<void> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const networkInterfaceName = requireValue("networkInterfaceName", params.networkInterfaceName);
    await this.request<undefined>(
      "DELETE",
      buildPath(NIC, { subscriptionId, resourceGroupName, networkInterfaceName }),
      {}
    );
  }

  /** Gets information about the specified network interface. */
  async getNetworkInterface(params: GetNetworkInterfaceParams): Promise<NetworkInterface | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const networkInterfaceName = requireValue("networkInterfaceName", params.networkInterfaceName);
    return this.request<NetworkInterface | undefined>(
      "GET",
      buildPath(NIC, { subscriptionId, resourceGroupName, networkInterfaceName }),
      { $expand: params.expand }
    );
  }

  /** Updates a network interface tags. */
  async updateNetworkInterfaceTags(params: UpdateTagsParams): Promise<NetworkInterface | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const networkInterfaceName = requireValue("networkInterfaceName", params.networkInterfaceName);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<NetworkInterface | undefined>(
      "PATCH",
      buildPath(NIC, { subscriptionId, resourceGroupName, networkInterfaceName }),
      {},
      params.body
    );
  }

  /** Creates or updates a network interface. */
  async createOrUpdateNetworkInterface(params: CreateOrUpdateParams): Promise<NetworkInterface | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const networkInterfaceName = requireValue("networkInterfaceName", params.networkInterfaceName);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<NetworkInterface | undefined>(
      "PUT",
      buildPath(NIC, { subscriptionId, resourceGroupName, networkInterfaceName }),
      {},
      params.body
    );
  }

  /** Gets all network security groups applied to a network interface. */
  async listEffectiveNetworkSecurityGroups(
    params: NetworkInterfaceScope
  ): Promise<EffectiveNetworkSecurityGroupListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const networkInterfaceName = requireValue("networkInterfaceName", params.networkInterfaceName);
    return this.request<EffectiveNetworkSecurityGroupListResult | undefined>(
      "POST",
      buildPath(`${NIC}/effectiveNetworkSecurityGroups`, { subscriptionId, resourceGroupName, networkInterfaceName }),
      {}
    );
  }

  /** Gets all route tables applied to a network interface. */
  async getEffectiveRouteTable(params: NetworkInterfaceScope): Promise<EffectiveRouteListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const networkInterfaceName = requireValue("networkInterfaceName", params.networkInterfaceName);
    return this.request<EffectiveRouteListResult | undefined>(
      "POST",
      buildPath(`${NIC}/effectiveRouteTable`, { subscriptionId, resourceGroupName, networkInterfaceName }),
      {}
    );
  }

  /** Get all ip configurations in a network interface. */
  async listIPConfigurations(
    params: NetworkInterfaceScope
  ): Promise<NetworkInterfaceIPConfigurationListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const networkInterfaceName = requireValue("networkInterfaceName", params.networkInterfaceName);
    return this.request<NetworkInterfaceIPConfigurationListResult | undefined>(
      "GET",
      buildPath(`${NIC}/ipConfigurations`, { subscriptionId, resourceGroupName, networkInterfaceName }),
      {}
    );
  }

  /** Gets the specified network interface ip configuration. */
  async getIPConfiguration(params: IpConfigurationScope): Promise<NetworkInterfaceIPConfiguration | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const networkInterfaceName = requireValue("networkInterfaceName", params.networkInterfaceName);
    const ipConfigurationName = requireValue("ipConfigurationName", params.ipConfigurationName);
    return this.request<NetworkInterfaceIPConfiguration | undefined>(
      "GET",
      buildPath(`${NIC}/ipConfigurations/{ipConfigurationName}`, {
        subscriptionId,
        resourceGroupName,
        networkInterfaceName,
        ipConfigurationName,
      }),
      {}
    );
  }

  /** List all load balancers in a network interface. */
  async listLoadBalancers(params: NetworkInterfaceScope): Promise<NetworkInterfaceLoadBalancerListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const networkInterfaceName = requireValue("networkInterfaceName", params.networkInterfaceName);
    return this.request<NetworkInterfaceLoadBalancerListResult | undefined>(
      "GET",
      buildPath(`${NIC}/loadBalancers`, { subscriptionId, resourceGroupName, networkInterfaceName }),
      {}
    );
  }
}

export function createClient(options: ClientOptions = {}): NetworkInterfacesClient {
  return new NetworkInterfacesClient(options);
}
