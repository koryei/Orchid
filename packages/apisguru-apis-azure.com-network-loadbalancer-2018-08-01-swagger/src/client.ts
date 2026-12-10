/**
 * Zero-dependency TypeScript SDK for the Azure Network LoadBalancer API
 * (`apisguru-apis-azure.com-network-loadbalancer-2018-08-01-swagger`).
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
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}",
    operationId: "LoadBalancers_UpdateTags",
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
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/outboundRules",
    operationId: "LoadBalancerOutboundRules_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/outboundRules/{outboundRuleName}",
    operationId: "LoadBalancerOutboundRules_Get",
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

/** The transport protocol of a load balancer endpoint. */
export type TransportProtocol = "Udp" | "Tcp" | "All";

/** A reference to another Azure subresource. */
export interface SubResource {
  readonly id?: string;
}

/** Common Azure resource representation. */
export interface Resource extends SubResource {
  readonly name?: string;
  readonly type?: string;
  readonly etag?: string;
  readonly location?: string;
  readonly tags?: Record<string, string>;
}

/** SKU of a load balancer. */
export interface LoadBalancerSku {
  readonly name?: "Basic" | "Standard";
}

/** Backend address pool of a load balancer. */
export interface BackendAddressPool extends Resource {
  readonly properties?: {
    readonly backendIPConfigurations?: readonly SubResource[];
    readonly loadBalancingRules?: readonly SubResource[];
    readonly outboundRule?: SubResource;
    readonly outboundRules?: readonly SubResource[];
    readonly provisioningState?: string;
  };
}

/** Frontend IP configuration of a load balancer. */
export interface FrontendIPConfiguration extends Resource {
  readonly zones?: readonly string[];
  readonly properties?: {
    readonly inboundNatPools?: readonly SubResource[];
    readonly inboundNatRules?: readonly SubResource[];
    readonly loadBalancingRules?: readonly SubResource[];
    readonly outboundRules?: readonly SubResource[];
    readonly privateIPAddress?: string;
    readonly privateIPAllocationMethod?: "Static" | "Dynamic";
    readonly provisioningState?: string;
    readonly publicIPAddress?: SubResource;
    readonly publicIPPrefix?: SubResource;
    readonly subnet?: SubResource;
  };
}

/** Inbound NAT pool of a load balancer. */
export interface InboundNatPool extends Resource {
  readonly properties?: {
    readonly backendPort?: number;
    readonly enableFloatingIP?: boolean;
    readonly enableTcpReset?: boolean;
    readonly frontendIPConfiguration?: SubResource;
    readonly frontendPortRangeEnd?: number;
    readonly frontendPortRangeStart?: number;
    readonly idleTimeoutInMinutes?: number;
    readonly protocol?: TransportProtocol;
    readonly provisioningState?: string;
  };
}

/** Inbound NAT rule of a load balancer. */
export interface InboundNatRule extends Resource {
  readonly properties?: {
    readonly backendIPConfiguration?: SubResource;
    readonly backendPort?: number;
    readonly enableFloatingIP?: boolean;
    readonly enableTcpReset?: boolean;
    readonly frontendIPConfiguration?: SubResource;
    readonly frontendPort?: number;
    readonly idleTimeoutInMinutes?: number;
    readonly protocol?: TransportProtocol;
    readonly provisioningState?: string;
  };
}

/** A load balancing rule for a load balancer. */
export interface LoadBalancingRule extends Resource {
  readonly properties?: {
    readonly backendAddressPool?: SubResource;
    readonly backendPort?: number;
    readonly disableOutboundSnat?: boolean;
    readonly enableFloatingIP?: boolean;
    readonly enableTcpReset?: boolean;
    readonly frontendIPConfiguration?: SubResource;
    readonly frontendPort?: number;
    readonly idleTimeoutInMinutes?: number;
    readonly loadDistribution?: "Default" | "SourceIP" | "SourceIPProtocol";
    readonly probe?: SubResource;
    readonly protocol?: TransportProtocol;
    readonly provisioningState?: string;
  };
}

/** Outbound rule of the load balancer. */
export interface OutboundRule extends Resource {
  readonly properties?: {
    readonly allocatedOutboundPorts?: number;
    readonly backendAddressPool?: SubResource;
    readonly enableTcpReset?: boolean;
    readonly frontendIPConfigurations?: readonly SubResource[];
    readonly idleTimeoutInMinutes?: number;
    readonly protocol?: "Tcp" | "Udp" | "All";
    readonly provisioningState?: string;
  };
}

/** A load balancer probe. */
export interface Probe extends Resource {
  readonly properties?: {
    readonly intervalInSeconds?: number;
    readonly loadBalancingRules?: readonly SubResource[];
    readonly numberOfProbes?: number;
    readonly port?: number;
    readonly protocol?: "Http" | "Tcp" | "Https";
    readonly provisioningState?: string;
    readonly requestPath?: string;
  };
}

/** Properties of a load balancer. */
export interface LoadBalancerProperties {
  readonly backendAddressPools?: readonly BackendAddressPool[];
  readonly frontendIPConfigurations?: readonly FrontendIPConfiguration[];
  readonly inboundNatPools?: readonly InboundNatPool[];
  readonly inboundNatRules?: readonly InboundNatRule[];
  readonly loadBalancingRules?: readonly LoadBalancingRule[];
  readonly outboundRules?: readonly OutboundRule[];
  readonly probes?: readonly Probe[];
  readonly provisioningState?: string;
  readonly resourceGuid?: string;
}

/** LoadBalancer resource. */
export interface LoadBalancer extends Resource {
  readonly properties?: LoadBalancerProperties;
  readonly sku?: LoadBalancerSku;
}

/** A paged list of load balancers. */
export interface LoadBalancerListResult {
  readonly value?: readonly LoadBalancer[];
  readonly nextLink?: string;
}

/** A paged list of backend address pools. */
export interface LoadBalancerBackendAddressPoolListResult {
  readonly value?: readonly BackendAddressPool[];
  readonly nextLink?: string;
}

/** A paged list of frontend IP configurations. */
export interface LoadBalancerFrontendIPConfigurationListResult {
  readonly value?: readonly FrontendIPConfiguration[];
  readonly nextLink?: string;
}

/** A paged list of inbound NAT rules. */
export interface InboundNatRuleListResult {
  readonly value?: readonly InboundNatRule[];
  readonly nextLink?: string;
}

/** A paged list of load balancing rules. */
export interface LoadBalancerLoadBalancingRuleListResult {
  readonly value?: readonly LoadBalancingRule[];
  readonly nextLink?: string;
}

/** A paged list of outbound rules. */
export interface LoadBalancerOutboundRuleListResult {
  readonly value?: readonly OutboundRule[];
  readonly nextLink?: string;
}

/** A paged list of probes. */
export interface LoadBalancerProbeListResult {
  readonly value?: readonly Probe[];
  readonly nextLink?: string;
}

/** A network interface attached to a load balancer. */
export interface NetworkInterface extends Resource {
  readonly properties?: {
    readonly ipConfigurations?: readonly {
      readonly id?: string;
      readonly name?: string;
      readonly etag?: string;
      readonly properties?: {
        readonly privateIPAddress?: string;
        readonly privateIPAllocationMethod?: string;
        readonly provisioningState?: string;
        readonly subnet?: SubResource;
        readonly loadBalancerBackendAddressPools?: readonly SubResource[];
        readonly loadBalancerInboundNatRules?: readonly SubResource[];
      };
    }[];
    readonly macAddress?: string;
    readonly primary?: boolean;
    readonly provisioningState?: string;
    readonly resourceGuid?: string;
    readonly virtualMachine?: SubResource;
  };
}

/** Response for the ListNetworkInterface API service call. */
export interface NetworkInterfaceListResult {
  readonly value?: readonly NetworkInterface[];
  readonly nextLink?: string;
}

/** Tags object for patch operations. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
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
  signal?: AbortSignal;
}

/** Path parameters for subscription-scoped operations. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Path parameters for resource-group-scoped operations. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Path parameters for load-balancer-scoped operations. */
export interface LoadBalancerParams extends ResourceGroupParams {
  loadBalancerName: string;
}

/** Path parameters plus the `$expand` query parameter. */
export interface LoadBalancerExpandParams extends LoadBalancerParams {
  expand?: string;
}

/** Path parameters for backend address pool operations. */
export interface BackendAddressPoolParams extends LoadBalancerParams {
  backendAddressPoolName: string;
}

/** Path parameters for frontend IP configuration operations. */
export interface FrontendIPConfigurationParams extends LoadBalancerParams {
  frontendIPConfigurationName: string;
}

/** Path parameters for inbound NAT rule operations. */
export interface InboundNatRuleParams extends LoadBalancerParams {
  inboundNatRuleName: string;
}

/** Path parameters for load balancing rule operations. */
export interface LoadBalancingRuleParams extends LoadBalancerParams {
  loadBalancingRuleName: string;
}

/** Path parameters for outbound rule operations. */
export interface OutboundRuleParams extends LoadBalancerParams {
  outboundRuleName: string;
}

/** Path parameters for probe operations. */
export interface ProbeParams extends LoadBalancerParams {
  probeName: string;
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
const DEFAULT_API_VERSION = "2018-08-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const LB_PREFIX = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}";

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function seg(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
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
 * Typed client for the Azure Network LoadBalancer API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const loadBalancers = await client.loadBalancersListAll({ subscriptionId: "sub" });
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers` — get all load balancers in a subscription. */
  async loadBalancersListAll(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<LoadBalancerListResult> {
    const path = `/subscriptions/${seg(params.subscriptionId, "subscriptionId")}/providers/Microsoft.Network/loadBalancers`;
    return this.request<LoadBalancerListResult>("GET", path, this.versionQuery(params.apiVersion), undefined, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers` — get all load balancers in a resource group. */
  async loadBalancersList(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<LoadBalancerListResult> {
    return this.request<LoadBalancerListResult>(
      "GET",
      this.lbCollectionPath(params),
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `DELETE .../loadBalancers/{loadBalancerName}` — delete the specified load balancer. */
  async loadBalancersDelete(params: LoadBalancerParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.lbPath(params),
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}` — get the specified load balancer. */
  async loadBalancersGet(
    params: LoadBalancerExpandParams,
    options: RequestOptions = {}
  ): Promise<LoadBalancer> {
    return this.request<LoadBalancer>(
      "GET",
      this.lbPath(params),
      { ...this.versionQuery(params.apiVersion), $expand: params.expand },
      undefined,
      options
    );
  }

  /** `PATCH .../loadBalancers/{loadBalancerName}` — update load balancer tags. */
  async loadBalancersUpdateTags(
    params: LoadBalancerParams & { body: TagsObject },
    options: RequestOptions = {}
  ): Promise<LoadBalancer> {
    return this.request<LoadBalancer>(
      "PATCH",
      this.lbPath(params),
      this.versionQuery(params.apiVersion),
      params.body,
      options
    );
  }

  /** `PUT .../loadBalancers/{loadBalancerName}` — create or update a load balancer. */
  async loadBalancersCreateOrUpdate(
    params: LoadBalancerParams & { body: LoadBalancer },
    options: RequestOptions = {}
  ): Promise<LoadBalancer> {
    return this.request<LoadBalancer>(
      "PUT",
      this.lbPath(params),
      this.versionQuery(params.apiVersion),
      params.body,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/backendAddressPools` — get all backend address pools. */
  async loadBalancerBackendAddressPoolsList(
    params: LoadBalancerParams,
    options: RequestOptions = {}
  ): Promise<LoadBalancerBackendAddressPoolListResult> {
    return this.request<LoadBalancerBackendAddressPoolListResult>(
      "GET",
      `${this.lbPath(params)}/backendAddressPools`,
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../backendAddressPools/{backendAddressPoolName}` — get a backend address pool. */
  async loadBalancerBackendAddressPoolsGet(
    params: BackendAddressPoolParams,
    options: RequestOptions = {}
  ): Promise<BackendAddressPool> {
    const path = `${this.lbPath(params)}/backendAddressPools/${seg(params.backendAddressPoolName, "backendAddressPoolName")}`;
    return this.request<BackendAddressPool>("GET", path, this.versionQuery(params.apiVersion), undefined, options);
  }

  /** `GET .../loadBalancers/{loadBalancerName}/frontendIPConfigurations` — get all frontend IP configurations. */
  async loadBalancerFrontendIPConfigurationsList(
    params: LoadBalancerParams,
    options: RequestOptions = {}
  ): Promise<LoadBalancerFrontendIPConfigurationListResult> {
    return this.request<LoadBalancerFrontendIPConfigurationListResult>(
      "GET",
      `${this.lbPath(params)}/frontendIPConfigurations`,
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../frontendIPConfigurations/{frontendIPConfigurationName}` — get a frontend IP configuration. */
  async loadBalancerFrontendIPConfigurationsGet(
    params: FrontendIPConfigurationParams,
    options: RequestOptions = {}
  ): Promise<FrontendIPConfiguration> {
    const path = `${this.lbPath(params)}/frontendIPConfigurations/${seg(params.frontendIPConfigurationName, "frontendIPConfigurationName")}`;
    return this.request<FrontendIPConfiguration>("GET", path, this.versionQuery(params.apiVersion), undefined, options);
  }

  /** `GET .../loadBalancers/{loadBalancerName}/inboundNatRules` — get all inbound NAT rules. */
  async inboundNatRulesList(
    params: LoadBalancerParams,
    options: RequestOptions = {}
  ): Promise<InboundNatRuleListResult> {
    return this.request<InboundNatRuleListResult>(
      "GET",
      `${this.lbPath(params)}/inboundNatRules`,
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `DELETE .../inboundNatRules/{inboundNatRuleName}` — delete an inbound NAT rule. */
  async inboundNatRulesDelete(params: InboundNatRuleParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.inboundNatRulePath(params),
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../inboundNatRules/{inboundNatRuleName}` — get an inbound NAT rule. */
  async inboundNatRulesGet(
    params: InboundNatRuleParams & { expand?: string },
    options: RequestOptions = {}
  ): Promise<InboundNatRule> {
    return this.request<InboundNatRule>(
      "GET",
      this.inboundNatRulePath(params),
      { ...this.versionQuery(params.apiVersion), $expand: params.expand },
      undefined,
      options
    );
  }

  /** `PUT .../inboundNatRules/{inboundNatRuleName}` — create or update an inbound NAT rule. */
  async inboundNatRulesCreateOrUpdate(
    params: InboundNatRuleParams & { body: InboundNatRule },
    options: RequestOptions = {}
  ): Promise<InboundNatRule> {
    return this.request<InboundNatRule>(
      "PUT",
      this.inboundNatRulePath(params),
      this.versionQuery(params.apiVersion),
      params.body,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/loadBalancingRules` — get all load balancing rules. */
  async loadBalancerLoadBalancingRulesList(
    params: LoadBalancerParams,
    options: RequestOptions = {}
  ): Promise<LoadBalancerLoadBalancingRuleListResult> {
    return this.request<LoadBalancerLoadBalancingRuleListResult>(
      "GET",
      `${this.lbPath(params)}/loadBalancingRules`,
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../loadBalancingRules/{loadBalancingRuleName}` — get a load balancing rule. */
  async loadBalancerLoadBalancingRulesGet(
    params: LoadBalancingRuleParams,
    options: RequestOptions = {}
  ): Promise<LoadBalancingRule> {
    const path = `${this.lbPath(params)}/loadBalancingRules/${seg(params.loadBalancingRuleName, "loadBalancingRuleName")}`;
    return this.request<LoadBalancingRule>("GET", path, this.versionQuery(params.apiVersion), undefined, options);
  }

  /** `GET .../loadBalancers/{loadBalancerName}/networkInterfaces` — get associated network interfaces. */
  async loadBalancerNetworkInterfacesList(
    params: LoadBalancerParams,
    options: RequestOptions = {}
  ): Promise<NetworkInterfaceListResult> {
    return this.request<NetworkInterfaceListResult>(
      "GET",
      `${this.lbPath(params)}/networkInterfaces`,
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/outboundRules` — get all outbound rules. */
  async loadBalancerOutboundRulesList(
    params: LoadBalancerParams,
    options: RequestOptions = {}
  ): Promise<LoadBalancerOutboundRuleListResult> {
    return this.request<LoadBalancerOutboundRuleListResult>(
      "GET",
      `${this.lbPath(params)}/outboundRules`,
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../outboundRules/{outboundRuleName}` — get an outbound rule. */
  async loadBalancerOutboundRulesGet(
    params: OutboundRuleParams,
    options: RequestOptions = {}
  ): Promise<OutboundRule> {
    const path = `${this.lbPath(params)}/outboundRules/${seg(params.outboundRuleName, "outboundRuleName")}`;
    return this.request<OutboundRule>("GET", path, this.versionQuery(params.apiVersion), undefined, options);
  }

  /** `GET .../loadBalancers/{loadBalancerName}/probes` — get all probes. */
  async loadBalancerProbesList(
    params: LoadBalancerParams,
    options: RequestOptions = {}
  ): Promise<LoadBalancerProbeListResult> {
    return this.request<LoadBalancerProbeListResult>(
      "GET",
      `${this.lbPath(params)}/probes`,
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../probes/{probeName}` — get a probe. */
  async loadBalancerProbesGet(params: ProbeParams, options: RequestOptions = {}): Promise<Probe> {
    const path = `${this.lbPath(params)}/probes/${seg(params.probeName, "probeName")}`;
    return this.request<Probe>("GET", path, this.versionQuery(params.apiVersion), undefined, options);
  }

  private versionQuery(apiVersion?: string): Record<string, QueryValue> {
    return { "api-version": apiVersion ?? this.apiVersion };
  }

  private lbCollectionPath(params: ResourceGroupParams): string {
    return (
      `/subscriptions/${seg(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${seg(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Network/loadBalancers"
    );
  }

  private lbPath(params: LoadBalancerParams): string {
    return `${this.lbCollectionPath(params)}/${seg(params.loadBalancerName, "loadBalancerName")}`;
  }

  private inboundNatRulePath(params: InboundNatRuleParams): string {
    return `${this.lbPath(params)}/inboundNatRules/${seg(params.inboundNatRuleName, "inboundNatRuleName")}`;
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
