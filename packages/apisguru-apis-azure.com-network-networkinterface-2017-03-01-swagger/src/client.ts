/**
 * Zero-dependency TypeScript SDK for the Azure Network Management
 * networkInterfaces API (2017-03-01).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Reference to another Azure resource by id. */
export interface ResourceRef {
  id?: string;
}

export interface DnsSettings {
  dnsServers?: string[];
  appliedDnsServers?: string[];
  internalDnsNameLabel?: string;
  internalFqdn?: string;
  internalDomainNameSuffix?: string;
}

export interface IpConfigurationProperties {
  privateIPAddress?: string;
  privateIPAllocationMethod?: string;
  privateIPAddressVersion?: string;
  primary?: boolean;
  provisioningState?: string;
  subnet?: ResourceRef;
  publicIPAddress?: ResourceRef;
}

export interface NetworkInterfaceIpConfiguration {
  id?: string;
  name?: string;
  etag?: string;
  properties?: IpConfigurationProperties;
}

export interface NetworkInterfaceProperties {
  dnsSettings?: DnsSettings;
  enableAcceleratedNetworking?: boolean;
  enableIPForwarding?: boolean;
  ipConfigurations?: NetworkInterfaceIpConfiguration[];
  macAddress?: string;
  networkSecurityGroup?: ResourceRef;
  primary?: boolean;
  provisioningState?: string;
  resourceGuid?: string;
  virtualMachine?: ResourceRef;
}

/** A network interface in a resource group. */
export interface NetworkInterface {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  tags?: Record<string, string>;
  etag?: string;
  properties?: NetworkInterfaceProperties;
}

/** Response for the ListNetworkInterface API service call. */
export interface NetworkInterfaceListResult {
  value?: NetworkInterface[];
  nextLink?: string;
}

export interface EffectiveNetworkSecurityGroupAssociation {
  networkInterface?: ResourceRef;
  subnet?: ResourceRef;
}

export interface EffectiveNetworkSecurityRule {
  name?: string;
  protocol?: string;
  sourcePortRange?: string;
  destinationPortRange?: string;
  sourceAddressPrefix?: string;
  destinationAddressPrefix?: string;
  expandedSourceAddressPrefix?: string[];
  expandedDestinationAddressPrefix?: string[];
  access?: string;
  priority?: number;
  direction?: string;
}

export interface EffectiveNetworkSecurityGroup {
  networkSecurityGroup?: ResourceRef;
  association?: EffectiveNetworkSecurityGroupAssociation;
  effectiveSecurityRules?: EffectiveNetworkSecurityRule[];
}

/** Response for the list effective network security groups API call. */
export interface EffectiveNetworkSecurityGroupListResult {
  value?: EffectiveNetworkSecurityGroup[];
  nextLink?: string;
}

export interface EffectiveRoute {
  name?: string;
  source?: string;
  state?: string;
  addressPrefix?: string[];
  nextHopType?: string;
  nextHopIpAddress?: string[];
}

/** Response for the list effective route API call. */
export interface EffectiveRouteListResult {
  value?: EffectiveRoute[];
  nextLink?: string;
}

export interface SubscriptionParams {
  subscriptionId?: string;
}

export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

export interface NetworkInterfaceParams extends ResourceGroupParams {
  networkInterfaceName: string;
}

export interface GetNetworkInterfaceParams extends NetworkInterfaceParams {
  expand?: string;
}

export interface CreateOrUpdateParams extends NetworkInterfaceParams {
  body: NetworkInterface;
}

export interface ClientOptions {
  baseUrl?: string;
  apiVersion?: string;
  subscriptionId?: string;
  token?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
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
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-03-01";

function fillPath(template: string, vars: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string): string => {
    const value = vars[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function buildUrl(
  baseUrl: string,
  path: string,
  query: Record<string, string | undefined>
): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, value);
    }
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class NetworkManagementClient {
  private readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly token: string | undefined;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.token = options.token;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  private resolveSubscription(override: string | undefined): string {
    const value = override ?? this.subscriptionId;
    if (!value) {
      throw new Error("subscriptionId is required");
    }
    return value;
  }

  private async request<T>(
    method: string,
    template: string,
    vars: Record<string, string>,
    query: Record<string, string | undefined>,
    body?: unknown
  ): Promise<T> {
    const path = fillPath(template, vars);
    const url = buildUrl(this.baseUrl, path, { "api-version": this.apiVersion, ...query });
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      if (this.token) {
        headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
      }
      if (body !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = JSON.stringify(body);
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
  async listAll(params: SubscriptionParams = {}): Promise<NetworkInterfaceListResult> {
    return this.request<NetworkInterfaceListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkInterfaces",
      { subscriptionId: this.resolveSubscription(params.subscriptionId) },
      {}
    );
  }

  /** Gets all network interfaces in a resource group. */
  async list(params: ResourceGroupParams): Promise<NetworkInterfaceListResult> {
    return this.request<NetworkInterfaceListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces",
      {
        subscriptionId: this.resolveSubscription(params.subscriptionId),
        resourceGroupName: params.resourceGroupName,
      },
      {}
    );
  }

  /** Gets information about the specified network interface. */
  async get(params: GetNetworkInterfaceParams): Promise<NetworkInterface> {
    return this.request<NetworkInterface>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}",
      {
        subscriptionId: this.resolveSubscription(params.subscriptionId),
        resourceGroupName: params.resourceGroupName,
        networkInterfaceName: params.networkInterfaceName,
      },
      { $expand: params.expand }
    );
  }

  /** Creates or updates a network interface. */
  async createOrUpdate(params: CreateOrUpdateParams): Promise<NetworkInterface> {
    return this.request<NetworkInterface>(
      "PUT",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}",
      {
        subscriptionId: this.resolveSubscription(params.subscriptionId),
        resourceGroupName: params.resourceGroupName,
        networkInterfaceName: params.networkInterfaceName,
      },
      {},
      params.body
    );
  }

  /** Deletes the specified network interface. */
  async delete(params: NetworkInterfaceParams): Promise<void> {
    await this.request<void>(
      "DELETE",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}",
      {
        subscriptionId: this.resolveSubscription(params.subscriptionId),
        resourceGroupName: params.resourceGroupName,
        networkInterfaceName: params.networkInterfaceName,
      },
      {}
    );
  }

  /** Gets all network security groups applied to a network interface. */
  async listEffectiveNetworkSecurityGroups(
    params: NetworkInterfaceParams
  ): Promise<EffectiveNetworkSecurityGroupListResult> {
    return this.request<EffectiveNetworkSecurityGroupListResult>(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}/effectiveNetworkSecurityGroups",
      {
        subscriptionId: this.resolveSubscription(params.subscriptionId),
        resourceGroupName: params.resourceGroupName,
        networkInterfaceName: params.networkInterfaceName,
      },
      {}
    );
  }

  /** Gets all route tables applied to a network interface. */
  async getEffectiveRouteTable(params: NetworkInterfaceParams): Promise<EffectiveRouteListResult> {
    return this.request<EffectiveRouteListResult>(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}/effectiveRouteTable",
      {
        subscriptionId: this.resolveSubscription(params.subscriptionId),
        resourceGroupName: params.resourceGroupName,
        networkInterfaceName: params.networkInterfaceName,
      },
      {}
    );
  }
}

export function createClient(options: ClientOptions = {}): NetworkManagementClient {
  return new NetworkManagementClient(options);
}
