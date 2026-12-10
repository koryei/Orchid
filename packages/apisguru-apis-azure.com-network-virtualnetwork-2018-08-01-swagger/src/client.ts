/**
 * Zero-dependency TypeScript SDK for the Azure Network Virtual Networks REST API
 * (Microsoft.Network 2018-08-01). Pure Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface Resource {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  tags?: Record<string, string>;
}

export interface AddressSpace {
  addressPrefixes?: string[];
}

export interface DhcpOptions {
  dnsServers?: string[];
}

export interface ServiceEndpointPropertiesFormat {
  locations?: string[];
  provisioningState?: string;
  service?: string;
}

export interface SubResource {
  id?: string;
}

export interface DelegationProperties {
  actions?: string[];
  provisioningState?: string;
  serviceName?: string;
}

export interface Delegation extends SubResource {
  etag?: string;
  name?: string;
  properties?: DelegationProperties;
}

export interface ResourceNavigationLinkProperties {
  link?: string;
  linkedResourceType?: string;
  provisioningState?: string;
}

export interface ResourceNavigationLink extends SubResource {
  etag?: string;
  name?: string;
  properties?: ResourceNavigationLinkProperties;
}

export interface ServiceAssociationLink extends SubResource {
  etag?: string;
  name?: string;
  properties?: ResourceNavigationLinkProperties;
}

export interface SubnetPropertiesFormat {
  addressPrefix?: string;
  addressPrefixes?: string[];
  delegations?: Delegation[];
  ipConfigurationProfiles?: SubResource[];
  ipConfigurations?: SubResource[];
  networkSecurityGroup?: SubResource;
  provisioningState?: string;
  purpose?: string;
  resourceNavigationLinks?: ResourceNavigationLink[];
  routeTable?: SubResource;
  serviceAssociationLinks?: ServiceAssociationLink[];
  serviceEndpointPolicies?: SubResource[];
  serviceEndpoints?: ServiceEndpointPropertiesFormat[];
}

export interface Subnet extends SubResource {
  etag?: string;
  name?: string;
  properties?: SubnetPropertiesFormat;
}

export interface SubnetListResult {
  nextLink?: string;
  value?: Subnet[];
}

export type VirtualNetworkPeeringState = "Initiated" | "Connected" | "Disconnected";

export interface VirtualNetworkPeeringPropertiesFormat {
  allowForwardedTraffic?: boolean;
  allowGatewayTransit?: boolean;
  allowVirtualNetworkAccess?: boolean;
  peeringState?: VirtualNetworkPeeringState;
  provisioningState?: string;
  remoteAddressSpace?: AddressSpace;
  remoteVirtualNetwork?: SubResource;
  useRemoteGateways?: boolean;
}

export interface VirtualNetworkPeering extends SubResource {
  etag?: string;
  name?: string;
  properties?: VirtualNetworkPeeringPropertiesFormat;
}

export interface VirtualNetworkPeeringListResult {
  nextLink?: string;
  value?: VirtualNetworkPeering[];
}

export interface VirtualNetworkPropertiesFormat {
  addressSpace?: AddressSpace;
  ddosProtectionPlan?: SubResource;
  dhcpOptions?: DhcpOptions;
  enableDdosProtection?: boolean;
  enableVmProtection?: boolean;
  provisioningState?: string;
  resourceGuid?: string;
  subnets?: Subnet[];
  virtualNetworkPeerings?: VirtualNetworkPeering[];
}

export interface VirtualNetwork extends Resource {
  etag?: string;
  properties?: VirtualNetworkPropertiesFormat;
}

export interface VirtualNetworkListResult {
  nextLink?: string;
  value?: VirtualNetwork[];
}

export interface VirtualNetworkUsageName {
  localizedValue?: string;
  value?: string;
}

export interface VirtualNetworkUsage {
  currentValue?: number;
  id?: string;
  limit?: number;
  name?: VirtualNetworkUsageName;
  unit?: string;
}

export interface VirtualNetworkListUsageResult {
  nextLink?: string;
  value?: VirtualNetworkUsage[];
}

export interface IPAddressAvailabilityResult {
  available?: boolean;
  availableIPAddresses?: string[];
}

export interface TagsObject {
  tags?: Record<string, string>;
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
}

export interface SubscriptionScope {
  subscriptionId: string;
}

export interface ResourceGroupScope extends SubscriptionScope {
  resourceGroupName: string;
}

export interface VirtualNetworkScope extends ResourceGroupScope {
  virtualNetworkName: string;
}

export interface SubnetScope extends VirtualNetworkScope {
  subnetName: string;
}

export interface PeeringScope extends VirtualNetworkScope {
  virtualNetworkPeeringName: string;
}

export interface CreateVirtualNetworkParams extends VirtualNetworkScope {
  body: VirtualNetwork;
}

export interface UpdateVirtualNetworkParams extends VirtualNetworkScope {
  body: TagsObject;
}

export interface CheckIPAddressAvailabilityParams extends VirtualNetworkScope {
  ipAddress: string;
}

export interface CreateSubnetParams extends SubnetScope {
  body: Subnet;
}

export interface CreatePeeringParams extends PeeringScope {
  body: VirtualNetworkPeering;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-08-01";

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

export class VirtualNetworkClient {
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

  /** Gets all virtual networks in a subscription. */
  async listAllVirtualNetworks(params: SubscriptionScope): Promise<VirtualNetworkListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    return this.request<VirtualNetworkListResult | undefined>(
      "GET",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks", { subscriptionId }),
      {}
    );
  }

  /** Gets all virtual networks in a resource group. */
  async listVirtualNetworks(params: ResourceGroupScope): Promise<VirtualNetworkListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    return this.request<VirtualNetworkListResult | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks",
        { subscriptionId, resourceGroupName }
      ),
      {}
    );
  }

  /** Deletes the specified virtual network. */
  async deleteVirtualNetwork(params: VirtualNetworkScope): Promise<void> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const virtualNetworkName = requireValue("virtualNetworkName", params.virtualNetworkName);
    await this.request<undefined>(
      "DELETE",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
        { subscriptionId, resourceGroupName, virtualNetworkName }
      ),
      {}
    );
  }

  /** Gets the specified virtual network by resource group. */
  async getVirtualNetwork(
    params: VirtualNetworkScope & { expand?: string }
  ): Promise<VirtualNetwork | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const virtualNetworkName = requireValue("virtualNetworkName", params.virtualNetworkName);
    return this.request<VirtualNetwork | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
        { subscriptionId, resourceGroupName, virtualNetworkName }
      ),
      { $expand: params.expand }
    );
  }

  /** Updates a virtual network tags. */
  async updateVirtualNetworkTags(params: UpdateVirtualNetworkParams): Promise<VirtualNetwork | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const virtualNetworkName = requireValue("virtualNetworkName", params.virtualNetworkName);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<VirtualNetwork | undefined>(
      "PATCH",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
        { subscriptionId, resourceGroupName, virtualNetworkName }
      ),
      {},
      params.body
    );
  }

  /** Creates or updates a virtual network in the specified resource group. */
  async createOrUpdateVirtualNetwork(
    params: CreateVirtualNetworkParams
  ): Promise<VirtualNetwork | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const virtualNetworkName = requireValue("virtualNetworkName", params.virtualNetworkName);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<VirtualNetwork | undefined>(
      "PUT",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
        { subscriptionId, resourceGroupName, virtualNetworkName }
      ),
      {},
      params.body
    );
  }

  /** Checks whether a private IP address is available for use. */
  async checkIPAddressAvailability(
    params: CheckIPAddressAvailabilityParams
  ): Promise<IPAddressAvailabilityResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const virtualNetworkName = requireValue("virtualNetworkName", params.virtualNetworkName);
    const ipAddress = requireValue("ipAddress", params.ipAddress);
    return this.request<IPAddressAvailabilityResult | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/CheckIPAddressAvailability",
        { subscriptionId, resourceGroupName, virtualNetworkName }
      ),
      { ipAddress }
    );
  }

  /** Gets all subnets in a virtual network. */
  async listSubnets(params: VirtualNetworkScope): Promise<SubnetListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const virtualNetworkName = requireValue("virtualNetworkName", params.virtualNetworkName);
    return this.request<SubnetListResult | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets",
        { subscriptionId, resourceGroupName, virtualNetworkName }
      ),
      {}
    );
  }

  /** Deletes the specified subnet. */
  async deleteSubnet(params: SubnetScope): Promise<void> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const virtualNetworkName = requireValue("virtualNetworkName", params.virtualNetworkName);
    const subnetName = requireValue("subnetName", params.subnetName);
    await this.request<undefined>(
      "DELETE",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}",
        { subscriptionId, resourceGroupName, virtualNetworkName, subnetName }
      ),
      {}
    );
  }

  /** Gets the specified subnet by virtual network and resource group. */
  async getSubnet(params: SubnetScope & { expand?: string }): Promise<Subnet | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const virtualNetworkName = requireValue("virtualNetworkName", params.virtualNetworkName);
    const subnetName = requireValue("subnetName", params.subnetName);
    return this.request<Subnet | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}",
        { subscriptionId, resourceGroupName, virtualNetworkName, subnetName }
      ),
      { $expand: params.expand }
    );
  }

  /** Creates or updates a subnet in the specified virtual network. */
  async createOrUpdateSubnet(params: CreateSubnetParams): Promise<Subnet | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const virtualNetworkName = requireValue("virtualNetworkName", params.virtualNetworkName);
    const subnetName = requireValue("subnetName", params.subnetName);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<Subnet | undefined>(
      "PUT",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}",
        { subscriptionId, resourceGroupName, virtualNetworkName, subnetName }
      ),
      {},
      params.body
    );
  }

  /** Lists usage stats for a virtual network. */
  async listVirtualNetworkUsage(params: VirtualNetworkScope): Promise<VirtualNetworkListUsageResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const virtualNetworkName = requireValue("virtualNetworkName", params.virtualNetworkName);
    return this.request<VirtualNetworkListUsageResult | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/usages",
        { subscriptionId, resourceGroupName, virtualNetworkName }
      ),
      {}
    );
  }

  /** Gets all virtual network peerings in a virtual network. */
  async listVirtualNetworkPeerings(params: VirtualNetworkScope): Promise<VirtualNetworkPeeringListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const virtualNetworkName = requireValue("virtualNetworkName", params.virtualNetworkName);
    return this.request<VirtualNetworkPeeringListResult | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings",
        { subscriptionId, resourceGroupName, virtualNetworkName }
      ),
      {}
    );
  }

  /** Deletes the specified virtual network peering. */
  async deleteVirtualNetworkPeering(params: PeeringScope): Promise<void> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const virtualNetworkName = requireValue("virtualNetworkName", params.virtualNetworkName);
    const virtualNetworkPeeringName = requireValue("virtualNetworkPeeringName", params.virtualNetworkPeeringName);
    await this.request<undefined>(
      "DELETE",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}",
        { subscriptionId, resourceGroupName, virtualNetworkName, virtualNetworkPeeringName }
      ),
      {}
    );
  }

  /** Gets the specified virtual network peering. */
  async getVirtualNetworkPeering(params: PeeringScope): Promise<VirtualNetworkPeering | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const virtualNetworkName = requireValue("virtualNetworkName", params.virtualNetworkName);
    const virtualNetworkPeeringName = requireValue("virtualNetworkPeeringName", params.virtualNetworkPeeringName);
    return this.request<VirtualNetworkPeering | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}",
        { subscriptionId, resourceGroupName, virtualNetworkName, virtualNetworkPeeringName }
      ),
      {}
    );
  }

  /** Creates or updates a peering in the specified virtual network. */
  async createOrUpdateVirtualNetworkPeering(
    params: CreatePeeringParams
  ): Promise<VirtualNetworkPeering | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const virtualNetworkName = requireValue("virtualNetworkName", params.virtualNetworkName);
    const virtualNetworkPeeringName = requireValue("virtualNetworkPeeringName", params.virtualNetworkPeeringName);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<VirtualNetworkPeering | undefined>(
      "PUT",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}",
        { subscriptionId, resourceGroupName, virtualNetworkName, virtualNetworkPeeringName }
      ),
      {},
      params.body
    );
  }

  /** Lists all virtual networks across all pages using the nextLink cursor. */
  async listAllVirtualNetworksPaged(params: SubscriptionScope): Promise<VirtualNetwork[]> {
    const collected: VirtualNetwork[] = [];
    let page = await this.listAllVirtualNetworks(params);
    while (page) {
      collected.push(...(page.value ?? []));
      const next = page.nextLink;
      if (!next) break;
      page = await this.request<VirtualNetworkListResult | undefined>(
        "GET",
        new URL(next).pathname,
        Object.fromEntries(new URL(next).searchParams.entries())
      );
    }
    return collected;
  }
}

export function createClient(options: ClientOptions = {}): VirtualNetworkClient {
  return new VirtualNetworkClient(options);
}
