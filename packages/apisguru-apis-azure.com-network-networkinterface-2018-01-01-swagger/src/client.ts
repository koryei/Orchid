/**
 * Zero-dependency TypeScript SDK for the Azure Network Management API
 * (networkInterface, 2018-01-01). Uses only Web Standards: fetch, URL,
 * Headers and AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface SubResource {
  id?: string;
}

export interface Resource extends SubResource {
  location?: string;
  readonly name?: string;
  tags?: Record<string, string>;
  readonly type?: string;
}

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
  getAuthHeader?: () => Promise<string | undefined> | string | undefined;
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

export interface CreateNetworkInterfaceParams extends NetworkInterfaceScope {
  body: NetworkInterface;
}

export interface UpdateNetworkInterfaceTagsParams extends NetworkInterfaceScope {
  body: TagsObject;
}

export interface DnsSettings {
  appliedDnsServers?: string[];
  dnsServers?: string[];
  internalDnsNameLabel?: string;
  internalDomainNameSuffix?: string;
  internalFqdn?: string;
}

export interface IpConfigurationProperties {
  primary?: boolean;
  privateIPAddress?: string;
  privateIPAddressVersion?: "IPv4" | "IPv6";
  privateIPAllocationMethod?: "Static" | "Dynamic";
  provisioningState?: string;
  publicIPAddress?: SubResource;
  subnet?: SubResource;
  applicationSecurityGroups?: SubResource[];
  loadBalancerBackendAddressPools?: SubResource[];
  loadBalancerInboundNatRules?: SubResource[];
}

export interface NetworkInterfaceIpConfiguration extends SubResource {
  etag?: string;
  name?: string;
  properties?: IpConfigurationProperties;
}

export interface NetworkInterfaceProperties {
  dnsSettings?: DnsSettings;
  enableAcceleratedNetworking?: boolean;
  enableIPForwarding?: boolean;
  ipConfigurations?: NetworkInterfaceIpConfiguration[];
  macAddress?: string;
  networkSecurityGroup?: SubResource;
  primary?: boolean;
  provisioningState?: string;
  resourceGuid?: string;
  virtualMachine?: SubResource;
}

export interface NetworkInterface extends Resource {
  etag?: string;
  properties?: NetworkInterfaceProperties;
}

export interface TagsObject {
  tags?: Record<string, string>;
}

export interface NetworkInterfaceListResult {
  readonly nextLink?: string;
  value?: NetworkInterface[];
}

export interface NetworkInterfaceIpConfigurationListResult {
  readonly nextLink?: string;
  value?: NetworkInterfaceIpConfiguration[];
}

export interface NetworkInterfaceLoadBalancerListResult {
  readonly nextLink?: string;
  value?: Resource[];
}

export interface EffectiveNetworkSecurityRule {
  access?: "Allow" | "Deny";
  destinationAddressPrefix?: string;
  destinationAddressPrefixes?: string[];
  destinationPortRange?: string;
  destinationPortRanges?: string[];
  direction?: "Inbound" | "Outbound";
  expandedDestinationAddressPrefix?: string[];
  expandedSourceAddressPrefix?: string[];
  name?: string;
  priority?: number;
  protocol?: "Tcp" | "Udp" | "All";
  sourceAddressPrefix?: string;
  sourceAddressPrefixes?: string[];
  sourcePortRange?: string;
  sourcePortRanges?: string[];
}

export interface EffectiveNetworkSecurityGroupAssociation {
  networkInterface?: SubResource;
  subnet?: SubResource;
}

export interface EffectiveNetworkSecurityGroup {
  association?: EffectiveNetworkSecurityGroupAssociation;
  effectiveSecurityRules?: EffectiveNetworkSecurityRule[];
  networkSecurityGroup?: SubResource;
  tagMap?: Record<string, string[]>;
}

export interface EffectiveNetworkSecurityGroupListResult {
  readonly nextLink?: string;
  value?: EffectiveNetworkSecurityGroup[];
}

export interface EffectiveRoute {
  addressPrefix?: string[];
  name?: string;
  nextHopIpAddress?: string[];
  nextHopType?: "VirtualNetworkGateway" | "VnetLocal" | "Internet" | "VirtualAppliance" | "None";
  source?: "Unknown" | "User" | "VirtualNetworkGateway" | "Default";
  state?: "Active" | "Invalid";
}

export interface EffectiveRouteListResult {
  readonly nextLink?: string;
  value?: EffectiveRoute[];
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-01-01";

export function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (
    raw.length === 0 ||
    raw.includes("..") ||
    raw.includes("\\") ||
    /[\r\n\u0000]/.test(raw) ||
    /%2e/i.test(raw)
  ) {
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

export class NetworkInterfaceClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly apiVersion: string;
  private readonly getAuthHeader: (() => Promise<string | undefined> | string | undefined) | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.getAuthHeader = options.getAuthHeader;
  }

  private buildUrl(path: string, query: Record<string, string | number | undefined>): string {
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
    query: Record<string, string | number | undefined>,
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
      if (this.getAuthHeader) {
        const auth = await this.getAuthHeader();
        if (auth) {
          if (/[\r\n]/.test(auth)) {
            throw new Error("Invalid CRLF sequence in header value");
          }
          headers.set("Authorization", auth);
        }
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
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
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
  async listAllNetworkInterfaces(
    params: SubscriptionScope
  ): Promise<NetworkInterfaceListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    return this.request<NetworkInterfaceListResult | undefined>(
      "GET",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkInterfaces", { subscriptionId }),
      {}
    );
  }

  /** Gets all network interfaces in a resource group. */
  async listNetworkInterfaces(
    params: ResourceGroupScope
  ): Promise<NetworkInterfaceListResult | undefined> {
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
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}",
        { subscriptionId, resourceGroupName, networkInterfaceName }
      ),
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
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}",
        { subscriptionId, resourceGroupName, networkInterfaceName }
      ),
      { $expand: params.expand }
    );
  }

  /** Updates a network interface tags. */
  async updateNetworkInterfaceTags(
    params: UpdateNetworkInterfaceTagsParams
  ): Promise<NetworkInterface | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const networkInterfaceName = requireValue("networkInterfaceName", params.networkInterfaceName);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<NetworkInterface | undefined>(
      "PATCH",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}",
        { subscriptionId, resourceGroupName, networkInterfaceName }
      ),
      {},
      params.body
    );
  }

  /** Creates or updates a network interface. */
  async createOrUpdateNetworkInterface(
    params: CreateNetworkInterfaceParams
  ): Promise<NetworkInterface | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const networkInterfaceName = requireValue("networkInterfaceName", params.networkInterfaceName);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<NetworkInterface | undefined>(
      "PUT",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}",
        { subscriptionId, resourceGroupName, networkInterfaceName }
      ),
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
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}/effectiveNetworkSecurityGroups",
        { subscriptionId, resourceGroupName, networkInterfaceName }
      ),
      {}
    );
  }

  /** Gets all route tables applied to a network interface. */
  async getEffectiveRouteTable(
    params: NetworkInterfaceScope
  ): Promise<EffectiveRouteListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const networkInterfaceName = requireValue("networkInterfaceName", params.networkInterfaceName);
    return this.request<EffectiveRouteListResult | undefined>(
      "POST",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}/effectiveRouteTable",
        { subscriptionId, resourceGroupName, networkInterfaceName }
      ),
      {}
    );
  }

  /** Get all ip configurations in a network interface. */
  async listIpConfigurations(
    params: NetworkInterfaceScope
  ): Promise<NetworkInterfaceIpConfigurationListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const networkInterfaceName = requireValue("networkInterfaceName", params.networkInterfaceName);
    return this.request<NetworkInterfaceIpConfigurationListResult | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}/ipConfigurations",
        { subscriptionId, resourceGroupName, networkInterfaceName }
      ),
      {}
    );
  }

  /** Gets the specified network interface ip configuration. */
  async getIpConfiguration(
    params: IpConfigurationScope
  ): Promise<NetworkInterfaceIpConfiguration | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const networkInterfaceName = requireValue("networkInterfaceName", params.networkInterfaceName);
    const ipConfigurationName = requireValue("ipConfigurationName", params.ipConfigurationName);
    return this.request<NetworkInterfaceIpConfiguration | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}/ipConfigurations/{ipConfigurationName}",
        { subscriptionId, resourceGroupName, networkInterfaceName, ipConfigurationName }
      ),
      {}
    );
  }

  /** List all load balancers in a network interface. */
  async listLoadBalancers(
    params: NetworkInterfaceScope
  ): Promise<NetworkInterfaceLoadBalancerListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const networkInterfaceName = requireValue("networkInterfaceName", params.networkInterfaceName);
    return this.request<NetworkInterfaceLoadBalancerListResult | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}/loadBalancers",
        { subscriptionId, resourceGroupName, networkInterfaceName }
      ),
      {}
    );
  }
}

export function createClient(options: ClientOptions = {}): NetworkInterfaceClient {
  return new NetworkInterfaceClient(options);
}
