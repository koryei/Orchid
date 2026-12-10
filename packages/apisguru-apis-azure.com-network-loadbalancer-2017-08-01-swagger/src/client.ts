/**
 * Zero-dependency TypeScript SDK for the Azure Network LoadBalancer management API
 * (`apisguru-apis-azure.com-network-loadbalancer-2017-08-01-swagger`).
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

/** A value supplied for one `{placeholder}` of an OpenAPI path template. */
export type PathValue = string | number;

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API version sent as the `api-version` query parameter (default `2017-08-01`). */
  apiVersion?: string;
  /** Subscription id used when a call does not provide one. */
  subscriptionId?: string;
  /** Bearer token for the `azure_auth` OAuth2 security scheme. */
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

/** A sub-resource reference (`{ id?: string }`) used across the load balancer schemas. */
export interface SubResource {
  readonly id?: string;
}

/** Common Azure resource envelope. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly etag?: string;
}

/** SKU of a load balancer. */
export interface LoadBalancerSku {
  readonly name?: "Basic" | "Standard" | string;
}

/** Pool of backend IP addresses. */
export interface BackendAddressPool extends SubResource {
  readonly name?: string;
  readonly etag?: string;
  readonly properties?: {
    readonly backendIPConfigurations?: readonly SubResource[];
    readonly loadBalancingRules?: readonly SubResource[];
    readonly outboundNatRule?: SubResource;
    readonly provisioningState?: string;
  };
}

/** Frontend IP address of the load balancer. */
export interface FrontendIPConfiguration extends SubResource {
  readonly name?: string;
  readonly etag?: string;
  readonly zones?: readonly string[];
  readonly properties?: {
    readonly privateIPAddress?: string;
    readonly privateIPAllocationMethod?: "Static" | "Dynamic" | string;
    readonly provisioningState?: string;
    readonly inboundNatPools?: readonly SubResource[];
    readonly inboundNatRules?: readonly SubResource[];
    readonly loadBalancingRules?: readonly SubResource[];
    readonly outboundNatRules?: readonly SubResource[];
    readonly publicIPAddress?: SubResource;
    readonly subnet?: SubResource;
  };
}

/** Inbound NAT pool of the load balancer. */
export interface InboundNatPool extends SubResource {
  readonly name?: string;
  readonly etag?: string;
  readonly properties?: {
    readonly protocol?: "Udp" | "Tcp" | string;
    readonly frontendPortRangeStart?: number;
    readonly frontendPortRangeEnd?: number;
    readonly backendPort?: number;
    readonly frontendIPConfiguration?: SubResource;
    readonly provisioningState?: string;
  };
}

/** Inbound NAT rule of the load balancer. */
export interface InboundNatRule extends SubResource {
  readonly name?: string;
  readonly etag?: string;
  readonly properties?: {
    readonly frontendIPConfiguration?: SubResource;
    readonly backendIPConfiguration?: SubResource;
    readonly protocol?: "Udp" | "Tcp" | string;
    readonly frontendPort?: number;
    readonly backendPort?: number;
    readonly idleTimeoutInMinutes?: number;
    readonly enableFloatingIP?: boolean;
    readonly provisioningState?: string;
  };
}

/** A load balancing rule for a load balancer. */
export interface LoadBalancingRule extends SubResource {
  readonly name?: string;
  readonly etag?: string;
  readonly properties?: {
    readonly frontendIPConfiguration?: SubResource;
    readonly backendAddressPool?: SubResource;
    readonly probe?: SubResource;
    readonly protocol?: "Udp" | "Tcp" | string;
    readonly loadDistribution?: "Default" | "SourceIP" | "SourceIPProtocol" | string;
    readonly frontendPort?: number;
    readonly backendPort?: number;
    readonly idleTimeoutInMinutes?: number;
    readonly enableFloatingIP?: boolean;
    readonly disableOutboundSnat?: boolean;
    readonly provisioningState?: string;
  };
}

/** Outbound NAT pool of the load balancer. */
export interface OutboundNatRule extends SubResource {
  readonly name?: string;
  readonly etag?: string;
  readonly properties?: {
    readonly allocatedOutboundPorts?: number;
    readonly frontendIPConfigurations?: readonly SubResource[];
    readonly backendAddressPool?: SubResource;
    readonly provisioningState?: string;
  };
}

/** A load balancer probe. */
export interface Probe extends SubResource {
  readonly name?: string;
  readonly etag?: string;
  readonly properties?: {
    readonly protocol?: "Http" | "Tcp" | string;
    readonly port?: number;
    readonly intervalInSeconds?: number;
    readonly numberOfProbes?: number;
    readonly requestPath?: string;
    readonly loadBalancingRules?: readonly SubResource[];
    readonly provisioningState?: string;
  };
}

/** LoadBalancer resource. */
export interface LoadBalancer extends Resource {
  readonly sku?: LoadBalancerSku;
  readonly properties?: {
    readonly frontendIPConfigurations?: readonly FrontendIPConfiguration[];
    readonly backendAddressPools?: readonly BackendAddressPool[];
    readonly loadBalancingRules?: readonly LoadBalancingRule[];
    readonly probes?: readonly Probe[];
    readonly inboundNatRules?: readonly InboundNatRule[];
    readonly inboundNatPools?: readonly InboundNatPool[];
    readonly outboundNatRules?: readonly OutboundNatRule[];
    readonly resourceGuid?: string;
    readonly provisioningState?: string;
  };
}

/** Response for ListLoadBalancers API service call. */
export interface LoadBalancerListResult {
  readonly value?: readonly LoadBalancer[];
  readonly nextLink?: string;
}

/** Response for ListBackendAddressPool API service call. */
export interface LoadBalancerBackendAddressPoolListResult {
  readonly value?: readonly BackendAddressPool[];
  readonly nextLink?: string;
}

/** Response for ListFrontendIPConfiguration API service call. */
export interface LoadBalancerFrontendIPConfigurationListResult {
  readonly value?: readonly FrontendIPConfiguration[];
  readonly nextLink?: string;
}

/** Response for ListInboundNatRule API service call. */
export interface InboundNatRuleListResult {
  readonly value?: readonly InboundNatRule[];
  readonly nextLink?: string;
}

/** Response for ListLoadBalancingRule API service call. */
export interface LoadBalancerLoadBalancingRuleListResult {
  readonly value?: readonly LoadBalancingRule[];
  readonly nextLink?: string;
}

/** Response for ListNetworkInterface API service call. */
export interface NetworkInterfaceListResult {
  readonly value?: readonly Resource[];
  readonly nextLink?: string;
}

/** Response for ListProbe API service call. */
export interface LoadBalancerProbeListResult {
  readonly value?: readonly Probe[];
  readonly nextLink?: string;
}

/** A network interface attached to a load balancer. */
export type NetworkInterface = Resource;

/** Parameters shared by every operation of the API. */
export interface SubscriptionOptions {
  /** Azure subscription id (falls back to the client one). */
  subscriptionId?: string;
  /** Client API version (falls back to the client one). */
  apiVersion?: string;
  signal?: AbortSignal;
}

/** Parameters accepted by resource-group scoped operations. */
export interface ResourceGroupOptions extends SubscriptionOptions {
  resourceGroupName: string;
}

/** Parameters accepted by load balancer scoped operations. */
export interface LoadBalancerOptions extends ResourceGroupOptions {
  loadBalancerName: string;
}

/** Parameters accepted by child-resource scoped operations. */
export interface ChildResourceOptions extends LoadBalancerOptions {
  /** Name of the child resource (backend pool, probe, rule, ...). */
  childResourceName: string;
}

/** Parameters accepted by `LoadBalancers_Get`. */
export interface GetLoadBalancerOptions extends LoadBalancerOptions {
  /** Expands referenced resources. */
  expand?: string;
}

/** Parameters accepted by `InboundNatRules_Get`. */
export interface GetInboundNatRuleOptions extends ChildResourceOptions {
  /** Expands referenced resources. */
  expand?: string;
}

/** Parameters accepted by `LoadBalancers_CreateOrUpdate`. */
export interface CreateLoadBalancerOptions extends LoadBalancerOptions {
  body: LoadBalancer;
}

/** Parameters accepted by `InboundNatRules_CreateOrUpdate`. */
export interface CreateInboundNatRuleOptions extends ChildResourceOptions {
  body: InboundNatRule;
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
const DEFAULT_API_VERSION = "2017-08-01";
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

function encodeSegment(value: PathValue): string {
  const text = String(value);
  if (text.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  return encodeURIComponent(text);
}

/**
 * Typed client for the Azure Network LoadBalancer management API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: "subid", accessToken: token });
 * const { value } = await client.listAllLoadBalancers();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Expand a path template such as `/subscriptions/{subscriptionId}` with concrete values. */
  expandPath(template: string, values: Readonly<Record<string, PathValue>>): string {
    const expanded = template.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
      const value = values[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeSegment(value);
    });
    if (/\{[^}]+\}/.test(expanded)) {
      throw new Error(`Unresolved path parameter in ${expanded}`);
    }
    return expanded;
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

  private subscription(options: SubscriptionOptions): string {
    const id = options.subscriptionId ?? this.subscriptionId;
    if (id === undefined || id.length === 0) {
      throw new Error("subscriptionId is required");
    }
    return id;
  }

  private commonQuery(options: SubscriptionOptions): Record<string, QueryValue> {
    return { "api-version": options.apiVersion ?? this.apiVersion };
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers` */
  async listAllLoadBalancers(
    options: SubscriptionOptions = {}
  ): Promise<LoadBalancerListResult> {
    return this.request<LoadBalancerListResult>(
      "GET",
      this.expandPath("/subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers", {
        subscriptionId: this.subscription(options),
      }),
      this.commonQuery(options),
      undefined,
      options.signal
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers` */
  async listLoadBalancers(options: ResourceGroupOptions): Promise<LoadBalancerListResult> {
    return this.request<LoadBalancerListResult>(
      "GET",
      this.expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers",
        { subscriptionId: this.subscription(options), resourceGroupName: options.resourceGroupName }
      ),
      this.commonQuery(options),
      undefined,
      options.signal
    );
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}` */
  async deleteLoadBalancer(options: LoadBalancerOptions): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}",
        {
          subscriptionId: this.subscription(options),
          resourceGroupName: options.resourceGroupName,
          loadBalancerName: options.loadBalancerName,
        }
      ),
      this.commonQuery(options),
      undefined,
      options.signal
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}` */
  async getLoadBalancer(options: GetLoadBalancerOptions): Promise<LoadBalancer> {
    return this.request<LoadBalancer>(
      "GET",
      this.expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}",
        {
          subscriptionId: this.subscription(options),
          resourceGroupName: options.resourceGroupName,
          loadBalancerName: options.loadBalancerName,
        }
      ),
      { ...this.commonQuery(options), $expand: options.expand },
      undefined,
      options.signal
    );
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}` */
  async createOrUpdateLoadBalancer(options: CreateLoadBalancerOptions): Promise<LoadBalancer> {
    return this.request<LoadBalancer>(
      "PUT",
      this.expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}",
        {
          subscriptionId: this.subscription(options),
          resourceGroupName: options.resourceGroupName,
          loadBalancerName: options.loadBalancerName,
        }
      ),
      this.commonQuery(options),
      options.body,
      options.signal
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/backendAddressPools` */
  async listBackendAddressPools(
    options: LoadBalancerOptions
  ): Promise<LoadBalancerBackendAddressPoolListResult> {
    return this.request<LoadBalancerBackendAddressPoolListResult>(
      "GET",
      this.expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/backendAddressPools",
        {
          subscriptionId: this.subscription(options),
          resourceGroupName: options.resourceGroupName,
          loadBalancerName: options.loadBalancerName,
        }
      ),
      this.commonQuery(options),
      undefined,
      options.signal
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/backendAddressPools/{backendAddressPoolName}` */
  async getBackendAddressPool(options: ChildResourceOptions): Promise<BackendAddressPool> {
    return this.request<BackendAddressPool>(
      "GET",
      this.expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/backendAddressPools/{backendAddressPoolName}",
        {
          subscriptionId: this.subscription(options),
          resourceGroupName: options.resourceGroupName,
          loadBalancerName: options.loadBalancerName,
          backendAddressPoolName: options.childResourceName,
        }
      ),
      this.commonQuery(options),
      undefined,
      options.signal
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/frontendIPConfigurations` */
  async listFrontendIPConfigurations(
    options: LoadBalancerOptions
  ): Promise<LoadBalancerFrontendIPConfigurationListResult> {
    return this.request<LoadBalancerFrontendIPConfigurationListResult>(
      "GET",
      this.expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/frontendIPConfigurations",
        {
          subscriptionId: this.subscription(options),
          resourceGroupName: options.resourceGroupName,
          loadBalancerName: options.loadBalancerName,
        }
      ),
      this.commonQuery(options),
      undefined,
      options.signal
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/frontendIPConfigurations/{frontendIPConfigurationName}` */
  async getFrontendIPConfiguration(options: ChildResourceOptions): Promise<FrontendIPConfiguration> {
    return this.request<FrontendIPConfiguration>(
      "GET",
      this.expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/frontendIPConfigurations/{frontendIPConfigurationName}",
        {
          subscriptionId: this.subscription(options),
          resourceGroupName: options.resourceGroupName,
          loadBalancerName: options.loadBalancerName,
          frontendIPConfigurationName: options.childResourceName,
        }
      ),
      this.commonQuery(options),
      undefined,
      options.signal
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/inboundNatRules` */
  async listInboundNatRules(options: LoadBalancerOptions): Promise<InboundNatRuleListResult> {
    return this.request<InboundNatRuleListResult>(
      "GET",
      this.expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/inboundNatRules",
        {
          subscriptionId: this.subscription(options),
          resourceGroupName: options.resourceGroupName,
          loadBalancerName: options.loadBalancerName,
        }
      ),
      this.commonQuery(options),
      undefined,
      options.signal
    );
  }

  /** `DELETE .../loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}` */
  async deleteInboundNatRule(options: ChildResourceOptions): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}",
        {
          subscriptionId: this.subscription(options),
          resourceGroupName: options.resourceGroupName,
          loadBalancerName: options.loadBalancerName,
          inboundNatRuleName: options.childResourceName,
        }
      ),
      this.commonQuery(options),
      undefined,
      options.signal
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}` */
  async getInboundNatRule(options: GetInboundNatRuleOptions): Promise<InboundNatRule> {
    return this.request<InboundNatRule>(
      "GET",
      this.expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}",
        {
          subscriptionId: this.subscription(options),
          resourceGroupName: options.resourceGroupName,
          loadBalancerName: options.loadBalancerName,
          inboundNatRuleName: options.childResourceName,
        }
      ),
      { ...this.commonQuery(options), $expand: options.expand },
      undefined,
      options.signal
    );
  }

  /** `PUT .../loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}` */
  async createOrUpdateInboundNatRule(
    options: CreateInboundNatRuleOptions
  ): Promise<InboundNatRule> {
    return this.request<InboundNatRule>(
      "PUT",
      this.expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}",
        {
          subscriptionId: this.subscription(options),
          resourceGroupName: options.resourceGroupName,
          loadBalancerName: options.loadBalancerName,
          inboundNatRuleName: options.childResourceName,
        }
      ),
      this.commonQuery(options),
      options.body,
      options.signal
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/loadBalancingRules` */
  async listLoadBalancingRules(
    options: LoadBalancerOptions
  ): Promise<LoadBalancerLoadBalancingRuleListResult> {
    return this.request<LoadBalancerLoadBalancingRuleListResult>(
      "GET",
      this.expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/loadBalancingRules",
        {
          subscriptionId: this.subscription(options),
          resourceGroupName: options.resourceGroupName,
          loadBalancerName: options.loadBalancerName,
        }
      ),
      this.commonQuery(options),
      undefined,
      options.signal
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/loadBalancingRules/{loadBalancingRuleName}` */
  async getLoadBalancingRule(options: ChildResourceOptions): Promise<LoadBalancingRule> {
    return this.request<LoadBalancingRule>(
      "GET",
      this.expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/loadBalancingRules/{loadBalancingRuleName}",
        {
          subscriptionId: this.subscription(options),
          resourceGroupName: options.resourceGroupName,
          loadBalancerName: options.loadBalancerName,
          loadBalancingRuleName: options.childResourceName,
        }
      ),
      this.commonQuery(options),
      undefined,
      options.signal
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/networkInterfaces` */
  async listLoadBalancerNetworkInterfaces(
    options: LoadBalancerOptions
  ): Promise<NetworkInterfaceListResult> {
    return this.request<NetworkInterfaceListResult>(
      "GET",
      this.expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/networkInterfaces",
        {
          subscriptionId: this.subscription(options),
          resourceGroupName: options.resourceGroupName,
          loadBalancerName: options.loadBalancerName,
        }
      ),
      this.commonQuery(options),
      undefined,
      options.signal
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/probes` */
  async listLoadBalancerProbes(options: LoadBalancerOptions): Promise<LoadBalancerProbeListResult> {
    return this.request<LoadBalancerProbeListResult>(
      "GET",
      this.expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/probes",
        {
          subscriptionId: this.subscription(options),
          resourceGroupName: options.resourceGroupName,
          loadBalancerName: options.loadBalancerName,
        }
      ),
      this.commonQuery(options),
      undefined,
      options.signal
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/probes/{probeName}` */
  async getLoadBalancerProbe(options: ChildResourceOptions): Promise<Probe> {
    return this.request<Probe>(
      "GET",
      this.expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/probes/{probeName}",
        {
          subscriptionId: this.subscription(options),
          resourceGroupName: options.resourceGroupName,
          loadBalancerName: options.loadBalancerName,
          probeName: options.childResourceName,
        }
      ),
      this.commonQuery(options),
      undefined,
      options.signal
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    signal: AbortSignal | undefined
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined && this.accessToken.length > 0) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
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
        signal?.removeEventListener("abort", forwardAbort);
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
