/**
 * Zero-dependency TypeScript SDK for the Microsoft Azure Network Load Balancer
 * management API (`apisguru-apis-azure.com-network-loadbalancer-2017-06-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-06-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers",
    operationId: "LoadBalancers_ListAll",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers",
    operationId: "LoadBalancers_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}",
    operationId: "LoadBalancers_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}",
    operationId: "LoadBalancers_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}",
    operationId: "LoadBalancers_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/backendAddressPools",
    operationId: "LoadBalancerBackendAddressPools_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/backendAddressPools/{backendAddressPoolName}",
    operationId: "LoadBalancerBackendAddressPools_Get",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/frontendIPConfigurations",
    operationId: "LoadBalancerFrontendIPConfigurations_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/frontendIPConfigurations/{frontendIPConfigurationName}",
    operationId: "LoadBalancerFrontendIPConfigurations_Get",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/inboundNatRules",
    operationId: "InboundNatRules_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}",
    operationId: "InboundNatRules_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}",
    operationId: "InboundNatRules_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}",
    operationId: "InboundNatRules_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/loadBalancingRules",
    operationId: "LoadBalancerLoadBalancingRules_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/loadBalancingRules/{loadBalancingRuleName}",
    operationId: "LoadBalancerLoadBalancingRules_Get",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/networkInterfaces",
    operationId: "LoadBalancerNetworkInterfaces_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/probes",
    operationId: "LoadBalancerProbes_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/probes/{probeName}",
    operationId: "LoadBalancerProbes_Get",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Reference to another Azure sub-resource. */
export interface SubResource {
  id?: string;
}

/** Common Azure resource envelope fields. */
export interface AzureResource extends SubResource {
  name?: string;
  type?: string;
  location?: string;
  etag?: string;
  tags?: Record<string, string>;
}

/** Pool of backend IP addresses. */
export interface BackendAddressPool extends AzureResource {
  properties?: {
    backendIPConfigurations?: SubResource[];
    loadBalancingRules?: SubResource[];
    outboundNatRule?: SubResource;
    provisioningState?: string;
  };
}

/** Frontend IP address of the load balancer. */
export interface FrontendIPConfiguration extends AzureResource {
  zones?: string[];
  properties?: {
    inboundNatPools?: SubResource[];
    inboundNatRules?: SubResource[];
    loadBalancingRules?: SubResource[];
    outboundNatRules?: SubResource[];
    privateIPAddress?: string;
    privateIPAllocationMethod?: "Static" | "Dynamic" | string;
    provisioningState?: string;
    publicIPAddress?: SubResource;
    subnet?: SubResource;
  };
}

/** Inbound NAT rule of the load balancer. */
export interface InboundNatRule extends AzureResource {
  properties?: {
    backendIPConfiguration?: SubResource;
    backendPort?: number;
    enableFloatingIP?: boolean;
    frontendIPConfiguration?: SubResource;
    frontendPort?: number;
    idleTimeoutInMinutes?: number;
    protocol?: "Udp" | "Tcp" | string;
    provisioningState?: string;
  };
}

/** Inbound NAT pool of the load balancer. */
export interface InboundNatPool extends AzureResource {
  properties?: {
    backendPort?: number;
    frontendIPConfiguration?: SubResource;
    frontendPortRangeEnd?: number;
    frontendPortRangeStart?: number;
    protocol?: "Udp" | "Tcp" | string;
    provisioningState?: string;
  };
}

/** A load balancing rule of the load balancer. */
export interface LoadBalancingRule extends AzureResource {
  properties?: {
    backendAddressPool?: SubResource;
    backendPort?: number;
    enableFloatingIP?: boolean;
    frontendIPConfiguration?: SubResource;
    frontendPort?: number;
    idleTimeoutInMinutes?: number;
    loadDistribution?: "Default" | "SourceIP" | "SourceIPProtocol" | string;
    probe?: SubResource;
    protocol?: "Udp" | "Tcp" | string;
    provisioningState?: string;
  };
}

/** Outbound NAT pool of the load balancer. */
export interface OutboundNatRule extends AzureResource {
  properties?: {
    allocatedOutboundPorts?: number;
    backendAddressPool?: SubResource;
    frontendIPConfigurations?: SubResource[];
    provisioningState?: string;
  };
}

/** A load balancer health probe. */
export interface Probe extends AzureResource {
  properties?: {
    intervalInSeconds?: number;
    loadBalancingRules?: SubResource[];
    numberOfProbes?: number;
    port?: number;
    protocol?: "Http" | "Tcp" | string;
    provisioningState?: string;
    requestPath?: string;
  };
}

/** Properties of a load balancer resource. */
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

/** Load balancer resource. */
export interface LoadBalancer extends AzureResource {
  properties?: LoadBalancerProperties;
}

/** A network interface attached to a load balancer. */
export interface NetworkInterface extends AzureResource {
  properties?: {
    dnsSettings?: Record<string, unknown>;
    enableAcceleratedNetworking?: boolean;
    enableIPForwarding?: boolean;
    ipConfigurations?: { id?: string; name?: string; etag?: string; properties?: Record<string, unknown> }[];
    macAddress?: string;
    primary?: boolean;
    provisioningState?: string;
    resourceGuid?: string;
    virtualMachine?: SubResource;
  };
}

/** Response for `LoadBalancers_ListAll` and `LoadBalancers_List`. */
export interface LoadBalancerListResult {
  value?: LoadBalancer[];
  nextLink?: string;
}

/** Response for `LoadBalancerBackendAddressPools_List`. */
export interface LoadBalancerBackendAddressPoolListResult {
  value?: BackendAddressPool[];
  nextLink?: string;
}

/** Response for `LoadBalancerFrontendIPConfigurations_List`. */
export interface LoadBalancerFrontendIPConfigurationListResult {
  value?: FrontendIPConfiguration[];
  nextLink?: string;
}

/** Response for `InboundNatRules_List`. */
export interface InboundNatRuleListResult {
  value?: InboundNatRule[];
  nextLink?: string;
}

/** Response for `LoadBalancerLoadBalancingRules_List`. */
export interface LoadBalancerLoadBalancingRuleListResult {
  value?: LoadBalancingRule[];
  nextLink?: string;
}

/** Response for `LoadBalancerProbes_List`. */
export interface LoadBalancerProbeListResult {
  value?: Probe[];
  nextLink?: string;
}

/** Response for `LoadBalancerNetworkInterfaces_List`. */
export interface NetworkInterfaceListResult {
  value?: NetworkInterface[];
  nextLink?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** Default subscription id used by every operation. */
  subscriptionId?: string;
  /** Default `api-version` query value (2017-06-01). */
  apiVersion?: string;
  /** Static OAuth2 bearer token. */
  token?: string;
  /** Async bearer-token provider (refresh aware). */
  getAuthHeader?: () => Promise<string | undefined> | string | undefined;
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

/** Per-call options shared by every operation. */
export interface RequestOptions {
  signal?: AbortSignal;
  subscriptionId?: string;
  apiVersion?: string;
}

/** Per-call options for operations exposing `$expand`. */
export interface GetOptions extends RequestOptions {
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

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string): string {
  if (value.length === 0 || value.includes("/") || value.includes("\\") || value.includes("..")) {
    throw new Error(`Unsafe path segment: ${value}`);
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
 * Typed client for the Azure Network Load Balancer management API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, token });
 * const { value } = await client.listLoadBalancers("rg1");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly subscriptionId: string | undefined;
  private readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly getAuthHeader: ClientOptions["getAuthHeader"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.getAuthHeader = options.getAuthHeader;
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers`. */
  async listAllLoadBalancers(options: RequestOptions = {}): Promise<LoadBalancerListResult> {
    return this.request<LoadBalancerListResult>(
      "GET",
      `/subscriptions/${this.sub(options)}/providers/Microsoft.Network/loadBalancers`,
      this.query(options),
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers`. */
  async listLoadBalancers(resourceGroupName: string, options: RequestOptions = {}): Promise<LoadBalancerListResult> {
    return this.request<LoadBalancerListResult>(
      "GET",
      this.rgPath(resourceGroupName, options),
      this.query(options),
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}`. */
  async getLoadBalancer(
    resourceGroupName: string,
    loadBalancerName: string,
    options: GetOptions = {}
  ): Promise<LoadBalancer> {
    return this.request<LoadBalancer>(
      "GET",
      this.lbPath(resourceGroupName, loadBalancerName, options),
      this.query(options, options.expand),
      options
    );
  }

  /** `PUT .../loadBalancers/{loadBalancerName}`. */
  async createOrUpdateLoadBalancer(
    resourceGroupName: string,
    loadBalancerName: string,
    body: LoadBalancer,
    options: RequestOptions = {}
  ): Promise<LoadBalancer> {
    return this.request<LoadBalancer>(
      "PUT",
      this.lbPath(resourceGroupName, loadBalancerName, options),
      this.query(options),
      options,
      body
    );
  }

  /** `DELETE .../loadBalancers/{loadBalancerName}`. */
  async deleteLoadBalancer(
    resourceGroupName: string,
    loadBalancerName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.lbPath(resourceGroupName, loadBalancerName, options),
      this.query(options),
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/backendAddressPools`. */
  async listBackendAddressPools(
    resourceGroupName: string,
    loadBalancerName: string,
    options: RequestOptions = {}
  ): Promise<LoadBalancerBackendAddressPoolListResult> {
    return this.request<LoadBalancerBackendAddressPoolListResult>(
      "GET",
      this.lbPath(resourceGroupName, loadBalancerName, options, "backendAddressPools"),
      this.query(options),
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/backendAddressPools/{backendAddressPoolName}`. */
  async getBackendAddressPool(
    resourceGroupName: string,
    loadBalancerName: string,
    backendAddressPoolName: string,
    options: RequestOptions = {}
  ): Promise<BackendAddressPool> {
    return this.request<BackendAddressPool>(
      "GET",
      this.lbPath(resourceGroupName, loadBalancerName, options, `backendAddressPools/${encodeSegment(backendAddressPoolName)}`),
      this.query(options),
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/frontendIPConfigurations`. */
  async listFrontendIPConfigurations(
    resourceGroupName: string,
    loadBalancerName: string,
    options: RequestOptions = {}
  ): Promise<LoadBalancerFrontendIPConfigurationListResult> {
    return this.request<LoadBalancerFrontendIPConfigurationListResult>(
      "GET",
      this.lbPath(resourceGroupName, loadBalancerName, options, "frontendIPConfigurations"),
      this.query(options),
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/frontendIPConfigurations/{frontendIPConfigurationName}`. */
  async getFrontendIPConfiguration(
    resourceGroupName: string,
    loadBalancerName: string,
    frontendIPConfigurationName: string,
    options: RequestOptions = {}
  ): Promise<FrontendIPConfiguration> {
    return this.request<FrontendIPConfiguration>(
      "GET",
      this.lbPath(
        resourceGroupName,
        loadBalancerName,
        options,
        `frontendIPConfigurations/${encodeSegment(frontendIPConfigurationName)}`
      ),
      this.query(options),
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/inboundNatRules`. */
  async listInboundNatRules(
    resourceGroupName: string,
    loadBalancerName: string,
    options: RequestOptions = {}
  ): Promise<InboundNatRuleListResult> {
    return this.request<InboundNatRuleListResult>(
      "GET",
      this.lbPath(resourceGroupName, loadBalancerName, options, "inboundNatRules"),
      this.query(options),
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}`. */
  async getInboundNatRule(
    resourceGroupName: string,
    loadBalancerName: string,
    inboundNatRuleName: string,
    options: GetOptions = {}
  ): Promise<InboundNatRule> {
    return this.request<InboundNatRule>(
      "GET",
      this.lbPath(resourceGroupName, loadBalancerName, options, `inboundNatRules/${encodeSegment(inboundNatRuleName)}`),
      this.query(options, options.expand),
      options
    );
  }

  /** `PUT .../loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}`. */
  async createOrUpdateInboundNatRule(
    resourceGroupName: string,
    loadBalancerName: string,
    inboundNatRuleName: string,
    body: InboundNatRule,
    options: RequestOptions = {}
  ): Promise<InboundNatRule> {
    return this.request<InboundNatRule>(
      "PUT",
      this.lbPath(resourceGroupName, loadBalancerName, options, `inboundNatRules/${encodeSegment(inboundNatRuleName)}`),
      this.query(options),
      options,
      body
    );
  }

  /** `DELETE .../loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}`. */
  async deleteInboundNatRule(
    resourceGroupName: string,
    loadBalancerName: string,
    inboundNatRuleName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.lbPath(resourceGroupName, loadBalancerName, options, `inboundNatRules/${encodeSegment(inboundNatRuleName)}`),
      this.query(options),
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/loadBalancingRules`. */
  async listLoadBalancingRules(
    resourceGroupName: string,
    loadBalancerName: string,
    options: RequestOptions = {}
  ): Promise<LoadBalancerLoadBalancingRuleListResult> {
    return this.request<LoadBalancerLoadBalancingRuleListResult>(
      "GET",
      this.lbPath(resourceGroupName, loadBalancerName, options, "loadBalancingRules"),
      this.query(options),
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/loadBalancingRules/{loadBalancingRuleName}`. */
  async getLoadBalancingRule(
    resourceGroupName: string,
    loadBalancerName: string,
    loadBalancingRuleName: string,
    options: RequestOptions = {}
  ): Promise<LoadBalancingRule> {
    return this.request<LoadBalancingRule>(
      "GET",
      this.lbPath(resourceGroupName, loadBalancerName, options, `loadBalancingRules/${encodeSegment(loadBalancingRuleName)}`),
      this.query(options),
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/networkInterfaces`. */
  async listLoadBalancerNetworkInterfaces(
    resourceGroupName: string,
    loadBalancerName: string,
    options: RequestOptions = {}
  ): Promise<NetworkInterfaceListResult> {
    return this.request<NetworkInterfaceListResult>(
      "GET",
      this.lbPath(resourceGroupName, loadBalancerName, options, "networkInterfaces"),
      this.query(options),
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/probes`. */
  async listProbes(
    resourceGroupName: string,
    loadBalancerName: string,
    options: RequestOptions = {}
  ): Promise<LoadBalancerProbeListResult> {
    return this.request<LoadBalancerProbeListResult>(
      "GET",
      this.lbPath(resourceGroupName, loadBalancerName, options, "probes"),
      this.query(options),
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/probes/{probeName}`. */
  async getProbe(
    resourceGroupName: string,
    loadBalancerName: string,
    probeName: string,
    options: RequestOptions = {}
  ): Promise<Probe> {
    return this.request<Probe>(
      "GET",
      this.lbPath(resourceGroupName, loadBalancerName, options, `probes/${encodeSegment(probeName)}`),
      this.query(options),
      options
    );
  }

  private sub(options: RequestOptions): string {
    const value = options.subscriptionId ?? this.subscriptionId;
    if (!value) {
      throw new Error("subscriptionId is required (client option or per-call option)");
    }
    return encodeSegment(value);
  }

  private rgPath(resourceGroupName: string, options: RequestOptions): string {
    return `/subscriptions/${this.sub(options)}/resourceGroups/${encodeSegment(resourceGroupName)}/providers/Microsoft.Network/loadBalancers`;
  }

  private lbPath(
    resourceGroupName: string,
    loadBalancerName: string,
    options: RequestOptions,
    rest?: string
  ): string {
    const base = `${this.rgPath(resourceGroupName, options)}/${encodeSegment(loadBalancerName)}`;
    return rest ? `${base}/${rest}` : base;
  }

  private query(options: RequestOptions, expand?: string): Record<string, QueryValue> {
    return {
      "api-version": options.apiVersion ?? this.apiVersion,
      $expand: expand,
    };
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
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
        const auth = this.getAuthHeader ? await this.getAuthHeader() : this.token ? `Bearer ${this.token}` : undefined;
        if (auth) {
          headers.set("Authorization", sanitizeHeaderValue(auth));
        }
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
