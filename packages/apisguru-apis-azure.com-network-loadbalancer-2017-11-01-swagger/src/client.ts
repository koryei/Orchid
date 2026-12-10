/**
 * Zero-dependency TypeScript SDK for the Azure Network LoadBalancer REST API (2017-11-01).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface AzureResource {
  id?: string;
  location?: string;
  name?: string;
  tags?: Record<string, string>;
  type?: string;
}

export interface SubResource {
  id?: string;
}

export interface Sku {
  name?: "Basic" | "Standard" | string;
}

export interface BackendAddressPoolProperties {
  backendIPConfigurations?: SubResource[];
  loadBalancingRules?: SubResource[];
  outboundNatRule?: SubResource;
  provisioningState?: string;
}

export interface BackendAddressPool extends SubResource {
  etag?: string;
  name?: string;
  properties?: BackendAddressPoolProperties;
}

export interface FrontendIPConfigurationProperties {
  inboundNatPools?: SubResource[];
  inboundNatRules?: SubResource[];
  loadBalancingRules?: SubResource[];
  outboundNatRules?: SubResource[];
  privateIPAddress?: string;
  privateIPAllocationMethod?: "Static" | "Dynamic" | string;
  provisioningState?: string;
  publicIPAddress?: SubResource;
  subnet?: SubResource;
}

export interface FrontendIPConfiguration extends SubResource {
  etag?: string;
  name?: string;
  properties?: FrontendIPConfigurationProperties;
  zones?: string[];
}

export interface InboundNatPoolProperties {
  backendPort?: number;
  enableFloatingIP?: boolean;
  frontendIPConfiguration?: SubResource;
  frontendPortRangeEnd?: number;
  frontendPortRangeStart?: number;
  idleTimeoutInMinutes?: number;
  protocol?: "Udp" | "Tcp" | "All" | string;
  provisioningState?: string;
}

export interface InboundNatPool extends SubResource {
  etag?: string;
  name?: string;
  properties?: InboundNatPoolProperties;
}

export interface InboundNatRuleProperties {
  backendIPConfiguration?: SubResource;
  backendPort?: number;
  enableFloatingIP?: boolean;
  frontendIPConfiguration?: SubResource;
  frontendPort?: number;
  idleTimeoutInMinutes?: number;
  protocol?: "Udp" | "Tcp" | "All" | string;
  provisioningState?: string;
}

export interface InboundNatRule extends SubResource {
  etag?: string;
  name?: string;
  properties?: InboundNatRuleProperties;
}

export interface LoadBalancingRuleProperties {
  backendAddressPool?: SubResource;
  backendPort?: number;
  disableOutboundSnat?: boolean;
  enableFloatingIP?: boolean;
  frontendIPConfiguration?: SubResource;
  frontendPort?: number;
  idleTimeoutInMinutes?: number;
  loadDistribution?: "Default" | "SourceIP" | "SourceIPProtocol" | string;
  probe?: SubResource;
  protocol?: "Udp" | "Tcp" | "All" | string;
  provisioningState?: string;
}

export interface LoadBalancingRule extends SubResource {
  etag?: string;
  name?: string;
  properties?: LoadBalancingRuleProperties;
}

export interface OutboundNatRuleProperties {
  allocatedOutboundPorts?: number;
  backendAddressPool?: SubResource;
  frontendIPConfigurations?: SubResource[];
  provisioningState?: string;
}

export interface OutboundNatRule extends SubResource {
  etag?: string;
  name?: string;
  properties?: OutboundNatRuleProperties;
}

export interface ProbeProperties {
  intervalInSeconds?: number;
  loadBalancingRules?: SubResource[];
  numberOfProbes?: number;
  port?: number;
  protocol?: "Http" | "Tcp" | string;
  provisioningState?: string;
  requestPath?: string;
}

export interface Probe extends SubResource {
  etag?: string;
  name?: string;
  properties?: ProbeProperties;
}

export interface LoadBalancerProperties {
  backendAddressPools?: BackendAddressPool[];
  frontendIPConfigurations?: FrontendIPConfiguration[];
  inboundNatPools?: InboundNatPool[];
  inboundNatRules?: InboundNatRule[];
  loadBalancingRules?: LoadBalancingRule[];
  outboundNatRules?: OutboundNatRule[];
  probes?: Probe[];
  provisioningState?: string;
  resourceGuid?: string;
}

export interface LoadBalancer extends AzureResource {
  etag?: string;
  properties?: LoadBalancerProperties;
  sku?: Sku;
}

export interface LoadBalancerListResult {
  nextLink?: string;
  value?: LoadBalancer[];
}

export interface BackendAddressPoolListResult {
  nextLink?: string;
  value?: BackendAddressPool[];
}

export interface FrontendIPConfigurationListResult {
  nextLink?: string;
  value?: FrontendIPConfiguration[];
}

export interface InboundNatRuleListResult {
  nextLink?: string;
  value?: InboundNatRule[];
}

export interface LoadBalancingRuleListResult {
  nextLink?: string;
  value?: LoadBalancingRule[];
}

export interface ProbeListResult {
  nextLink?: string;
  value?: Probe[];
}

export interface NetworkInterfaceListResult {
  nextLink?: string;
  value?: SubResource[];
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

export interface Scope {
  subscriptionId: string;
}

export interface ResourceGroupScope extends Scope {
  resourceGroupName: string;
}

export interface LoadBalancerScope extends ResourceGroupScope {
  loadBalancerName: string;
}

export interface NamedScope {
  name: string;
}

export interface GetLoadBalancerParams extends LoadBalancerScope {
  expand?: string;
}

export interface UpdateTagsParams extends LoadBalancerScope {
  body: TagsObject;
}

export interface CreateLoadBalancerParams extends LoadBalancerScope {
  body: LoadBalancer;
}

export interface GetInboundNatRuleParams extends LoadBalancerScope {
  inboundNatRuleName: string;
  expand?: string;
}

export interface CreateInboundNatRuleParams extends LoadBalancerScope {
  inboundNatRuleName: string;
  body: InboundNatRule;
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

const LB_BASE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers";

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers",
    operationId: "LoadBalancers_ListAll",
  },
  { method: "GET", path: LB_BASE, operationId: "LoadBalancers_List" },
  { method: "DELETE", path: `${LB_BASE}/{loadBalancerName}`, operationId: "LoadBalancers_Delete" },
  { method: "GET", path: `${LB_BASE}/{loadBalancerName}`, operationId: "LoadBalancers_Get" },
  { method: "PATCH", path: `${LB_BASE}/{loadBalancerName}`, operationId: "LoadBalancers_UpdateTags" },
  { method: "PUT", path: `${LB_BASE}/{loadBalancerName}`, operationId: "LoadBalancers_CreateOrUpdate" },
  {
    method: "GET",
    path: `${LB_BASE}/{loadBalancerName}/backendAddressPools`,
    operationId: "LoadBalancerBackendAddressPools_List",
  },
  {
    method: "GET",
    path: `${LB_BASE}/{loadBalancerName}/backendAddressPools/{backendAddressPoolName}`,
    operationId: "LoadBalancerBackendAddressPools_Get",
  },
  {
    method: "GET",
    path: `${LB_BASE}/{loadBalancerName}/frontendIPConfigurations`,
    operationId: "LoadBalancerFrontendIPConfigurations_List",
  },
  {
    method: "GET",
    path: `${LB_BASE}/{loadBalancerName}/frontendIPConfigurations/{frontendIPConfigurationName}`,
    operationId: "LoadBalancerFrontendIPConfigurations_Get",
  },
  {
    method: "GET",
    path: `${LB_BASE}/{loadBalancerName}/inboundNatRules`,
    operationId: "InboundNatRules_List",
  },
  {
    method: "DELETE",
    path: `${LB_BASE}/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}`,
    operationId: "InboundNatRules_Delete",
  },
  {
    method: "GET",
    path: `${LB_BASE}/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}`,
    operationId: "InboundNatRules_Get",
  },
  {
    method: "PUT",
    path: `${LB_BASE}/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}`,
    operationId: "InboundNatRules_CreateOrUpdate",
  },
  {
    method: "GET",
    path: `${LB_BASE}/{loadBalancerName}/loadBalancingRules`,
    operationId: "LoadBalancerLoadBalancingRules_List",
  },
  {
    method: "GET",
    path: `${LB_BASE}/{loadBalancerName}/loadBalancingRules/{loadBalancingRuleName}`,
    operationId: "LoadBalancerLoadBalancingRules_Get",
  },
  {
    method: "GET",
    path: `${LB_BASE}/{loadBalancerName}/networkInterfaces`,
    operationId: "LoadBalancerNetworkInterfaces_List",
  },
  { method: "GET", path: `${LB_BASE}/{loadBalancerName}/probes`, operationId: "LoadBalancerProbes_List" },
  {
    method: "GET",
    path: `${LB_BASE}/{loadBalancerName}/probes/{probeName}`,
    operationId: "LoadBalancerProbes_Get",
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

export class LoadBalancerClient {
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
    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        if (/[\r\n]/.test(key) || /[\r\n]/.test(value)) {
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
    throw new ApiError("Request failed", 0, undefined);
  }

  /** Gets all the load balancers in a subscription. */
  async listAll(params: Scope): Promise<LoadBalancerListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    return this.request<LoadBalancerListResult | undefined>(
      "GET",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers", { subscriptionId }),
      {}
    );
  }

  /** Gets all the load balancers in a resource group. */
  async list(params: ResourceGroupScope): Promise<LoadBalancerListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    return this.request<LoadBalancerListResult | undefined>("GET", buildPath(LB_BASE, { subscriptionId, resourceGroupName }), {});
  }

  /** Deletes the specified load balancer. */
  async delete(params: LoadBalancerScope): Promise<void> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const loadBalancerName = requireValue("loadBalancerName", params.loadBalancerName);
    await this.request<undefined>(
      "DELETE",
      buildPath(`${LB_BASE}/{loadBalancerName}`, { subscriptionId, resourceGroupName, loadBalancerName }),
      {}
    );
  }

  /** Gets the specified load balancer. */
  async get(params: GetLoadBalancerParams): Promise<LoadBalancer | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const loadBalancerName = requireValue("loadBalancerName", params.loadBalancerName);
    return this.request<LoadBalancer | undefined>(
      "GET",
      buildPath(`${LB_BASE}/{loadBalancerName}`, { subscriptionId, resourceGroupName, loadBalancerName }),
      { $expand: params.expand }
    );
  }

  /** Updates a load balancer tags. */
  async updateTags(params: UpdateTagsParams): Promise<LoadBalancer | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const loadBalancerName = requireValue("loadBalancerName", params.loadBalancerName);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<LoadBalancer | undefined>(
      "PATCH",
      buildPath(`${LB_BASE}/{loadBalancerName}`, { subscriptionId, resourceGroupName, loadBalancerName }),
      {},
      params.body
    );
  }

  /** Creates or updates a load balancer. */
  async createOrUpdate(params: CreateLoadBalancerParams): Promise<LoadBalancer | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const loadBalancerName = requireValue("loadBalancerName", params.loadBalancerName);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<LoadBalancer | undefined>(
      "PUT",
      buildPath(`${LB_BASE}/{loadBalancerName}`, { subscriptionId, resourceGroupName, loadBalancerName }),
      {},
      params.body
    );
  }

  /** Gets all the load balancer backed address pools. */
  async listBackendAddressPools(params: LoadBalancerScope): Promise<BackendAddressPoolListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const loadBalancerName = requireValue("loadBalancerName", params.loadBalancerName);
    return this.request<BackendAddressPoolListResult | undefined>(
      "GET",
      buildPath(`${LB_BASE}/{loadBalancerName}/backendAddressPools`, {
        subscriptionId,
        resourceGroupName,
        loadBalancerName,
      }),
      {}
    );
  }

  /** Gets load balancer backend address pool. */
  async getBackendAddressPool(params: LoadBalancerScope & NamedScope): Promise<BackendAddressPool | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const loadBalancerName = requireValue("loadBalancerName", params.loadBalancerName);
    const backendAddressPoolName = requireValue("name", params.name);
    return this.request<BackendAddressPool | undefined>(
      "GET",
      buildPath(`${LB_BASE}/{loadBalancerName}/backendAddressPools/{backendAddressPoolName}`, {
        subscriptionId,
        resourceGroupName,
        loadBalancerName,
        backendAddressPoolName,
      }),
      {}
    );
  }

  /** Gets all the load balancer frontend IP configurations. */
  async listFrontendIPConfigurations(
    params: LoadBalancerScope
  ): Promise<FrontendIPConfigurationListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const loadBalancerName = requireValue("loadBalancerName", params.loadBalancerName);
    return this.request<FrontendIPConfigurationListResult | undefined>(
      "GET",
      buildPath(`${LB_BASE}/{loadBalancerName}/frontendIPConfigurations`, {
        subscriptionId,
        resourceGroupName,
        loadBalancerName,
      }),
      {}
    );
  }

  /** Gets load balancer frontend IP configuration. */
  async getFrontendIPConfiguration(
    params: LoadBalancerScope & NamedScope
  ): Promise<FrontendIPConfiguration | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const loadBalancerName = requireValue("loadBalancerName", params.loadBalancerName);
    const frontendIPConfigurationName = requireValue("name", params.name);
    return this.request<FrontendIPConfiguration | undefined>(
      "GET",
      buildPath(`${LB_BASE}/{loadBalancerName}/frontendIPConfigurations/{frontendIPConfigurationName}`, {
        subscriptionId,
        resourceGroupName,
        loadBalancerName,
        frontendIPConfigurationName,
      }),
      {}
    );
  }

  /** Gets all the inbound nat rules in a load balancer. */
  async listInboundNatRules(params: LoadBalancerScope): Promise<InboundNatRuleListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const loadBalancerName = requireValue("loadBalancerName", params.loadBalancerName);
    return this.request<InboundNatRuleListResult | undefined>(
      "GET",
      buildPath(`${LB_BASE}/{loadBalancerName}/inboundNatRules`, {
        subscriptionId,
        resourceGroupName,
        loadBalancerName,
      }),
      {}
    );
  }

  /** Deletes the specified load balancer inbound nat rule. */
  async deleteInboundNatRule(params: LoadBalancerScope & { inboundNatRuleName: string }): Promise<void> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const loadBalancerName = requireValue("loadBalancerName", params.loadBalancerName);
    const inboundNatRuleName = requireValue("inboundNatRuleName", params.inboundNatRuleName);
    await this.request<undefined>(
      "DELETE",
      buildPath(`${LB_BASE}/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}`, {
        subscriptionId,
        resourceGroupName,
        loadBalancerName,
        inboundNatRuleName,
      }),
      {}
    );
  }

  /** Gets the specified load balancer inbound nat rule. */
  async getInboundNatRule(params: GetInboundNatRuleParams): Promise<InboundNatRule | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const loadBalancerName = requireValue("loadBalancerName", params.loadBalancerName);
    const inboundNatRuleName = requireValue("inboundNatRuleName", params.inboundNatRuleName);
    return this.request<InboundNatRule | undefined>(
      "GET",
      buildPath(`${LB_BASE}/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}`, {
        subscriptionId,
        resourceGroupName,
        loadBalancerName,
        inboundNatRuleName,
      }),
      { $expand: params.expand }
    );
  }

  /** Creates or updates a load balancer inbound nat rule. */
  async createOrUpdateInboundNatRule(params: CreateInboundNatRuleParams): Promise<InboundNatRule | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const loadBalancerName = requireValue("loadBalancerName", params.loadBalancerName);
    const inboundNatRuleName = requireValue("inboundNatRuleName", params.inboundNatRuleName);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<InboundNatRule | undefined>(
      "PUT",
      buildPath(`${LB_BASE}/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}`, {
        subscriptionId,
        resourceGroupName,
        loadBalancerName,
        inboundNatRuleName,
      }),
      {},
      params.body
    );
  }

  /** Gets all the load balancing rules in a load balancer. */
  async listLoadBalancingRules(params: LoadBalancerScope): Promise<LoadBalancingRuleListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const loadBalancerName = requireValue("loadBalancerName", params.loadBalancerName);
    return this.request<LoadBalancingRuleListResult | undefined>(
      "GET",
      buildPath(`${LB_BASE}/{loadBalancerName}/loadBalancingRules`, {
        subscriptionId,
        resourceGroupName,
        loadBalancerName,
      }),
      {}
    );
  }

  /** Gets the specified load balancer load balancing rule. */
  async getLoadBalancingRule(params: LoadBalancerScope & NamedScope): Promise<LoadBalancingRule | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const loadBalancerName = requireValue("loadBalancerName", params.loadBalancerName);
    const loadBalancingRuleName = requireValue("name", params.name);
    return this.request<LoadBalancingRule | undefined>(
      "GET",
      buildPath(`${LB_BASE}/{loadBalancerName}/loadBalancingRules/{loadBalancingRuleName}`, {
        subscriptionId,
        resourceGroupName,
        loadBalancerName,
        loadBalancingRuleName,
      }),
      {}
    );
  }

  /** Gets associated load balancer network interfaces. */
  async listNetworkInterfaces(params: LoadBalancerScope): Promise<NetworkInterfaceListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const loadBalancerName = requireValue("loadBalancerName", params.loadBalancerName);
    return this.request<NetworkInterfaceListResult | undefined>(
      "GET",
      buildPath(`${LB_BASE}/{loadBalancerName}/networkInterfaces`, {
        subscriptionId,
        resourceGroupName,
        loadBalancerName,
      }),
      {}
    );
  }

  /** Gets all the load balancer probes. */
  async listProbes(params: LoadBalancerScope): Promise<ProbeListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const loadBalancerName = requireValue("loadBalancerName", params.loadBalancerName);
    return this.request<ProbeListResult | undefined>(
      "GET",
      buildPath(`${LB_BASE}/{loadBalancerName}/probes`, { subscriptionId, resourceGroupName, loadBalancerName }),
      {}
    );
  }

  /** Gets load balancer probe. */
  async getProbe(params: LoadBalancerScope & NamedScope): Promise<Probe | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const loadBalancerName = requireValue("loadBalancerName", params.loadBalancerName);
    const probeName = requireValue("name", params.name);
    return this.request<Probe | undefined>(
      "GET",
      buildPath(`${LB_BASE}/{loadBalancerName}/probes/{probeName}`, {
        subscriptionId,
        resourceGroupName,
        loadBalancerName,
        probeName,
      }),
      {}
    );
  }
}

export function createClient(options: ClientOptions = {}): LoadBalancerClient {
  return new LoadBalancerClient(options);
}
