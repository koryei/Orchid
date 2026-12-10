/**
 * Zero-dependency TypeScript SDK for the Azure Network Load Balancer API
 * (`apisguru-apis-azure.com-network-loadbalancer-2019-04-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const LB = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers";
const LB_NAME = `${LB}/{loadBalancerName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers",
    operationId: "LoadBalancers_ListAll",
  },
  { method: "GET", path: LB, operationId: "LoadBalancers_List" },
  { method: "DELETE", path: LB_NAME, operationId: "LoadBalancers_Delete" },
  { method: "GET", path: LB_NAME, operationId: "LoadBalancers_Get" },
  { method: "PATCH", path: LB_NAME, operationId: "LoadBalancers_UpdateTags" },
  { method: "PUT", path: LB_NAME, operationId: "LoadBalancers_CreateOrUpdate" },
  {
    method: "GET",
    path: `${LB_NAME}/backendAddressPools`,
    operationId: "LoadBalancerBackendAddressPools_List",
  },
  {
    method: "GET",
    path: `${LB_NAME}/backendAddressPools/{backendAddressPoolName}`,
    operationId: "LoadBalancerBackendAddressPools_Get",
  },
  {
    method: "GET",
    path: `${LB_NAME}/frontendIPConfigurations`,
    operationId: "LoadBalancerFrontendIPConfigurations_List",
  },
  {
    method: "GET",
    path: `${LB_NAME}/frontendIPConfigurations/{frontendIPConfigurationName}`,
    operationId: "LoadBalancerFrontendIPConfigurations_Get",
  },
  { method: "GET", path: `${LB_NAME}/inboundNatRules`, operationId: "InboundNatRules_List" },
  {
    method: "DELETE",
    path: `${LB_NAME}/inboundNatRules/{inboundNatRuleName}`,
    operationId: "InboundNatRules_Delete",
  },
  {
    method: "GET",
    path: `${LB_NAME}/inboundNatRules/{inboundNatRuleName}`,
    operationId: "InboundNatRules_Get",
  },
  {
    method: "PUT",
    path: `${LB_NAME}/inboundNatRules/{inboundNatRuleName}`,
    operationId: "InboundNatRules_CreateOrUpdate",
  },
  {
    method: "GET",
    path: `${LB_NAME}/loadBalancingRules`,
    operationId: "LoadBalancerLoadBalancingRules_List",
  },
  {
    method: "GET",
    path: `${LB_NAME}/loadBalancingRules/{loadBalancingRuleName}`,
    operationId: "LoadBalancerLoadBalancingRules_Get",
  },
  { method: "GET", path: `${LB_NAME}/networkInterfaces`, operationId: "LoadBalancerNetworkInterfaces_List" },
  { method: "GET", path: `${LB_NAME}/outboundRules`, operationId: "LoadBalancerOutboundRules_List" },
  {
    method: "GET",
    path: `${LB_NAME}/outboundRules/{outboundRuleName}`,
    operationId: "LoadBalancerOutboundRules_Get",
  },
  { method: "GET", path: `${LB_NAME}/probes`, operationId: "LoadBalancerProbes_List" },
  { method: "GET", path: `${LB_NAME}/probes/{probeName}`, operationId: "LoadBalancerProbes_Get" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Common Azure resource envelope. */
export interface ResourceBase {
  readonly etag?: string;
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Reference to another subresource. */
export interface SubResource {
  readonly id?: string;
}

/** A list of subresource references. */
export type SubResourceList = readonly SubResource[];

/** Pageable list envelope used by the list operations. */
export interface PagedList<T> {
  readonly nextLink?: string;
  readonly value?: readonly T[];
}

/** Backend address pool properties. */
export interface BackendAddressPoolProperties {
  readonly backendIPConfigurations?: readonly ResourceBase[];
  readonly loadBalancingRules?: SubResourceList;
  readonly outboundRule?: SubResource;
  readonly outboundRules?: SubResourceList;
  readonly provisioningState?: string;
}

/** Pool of backend IP addresses. */
export interface BackendAddressPool extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: BackendAddressPoolProperties;
}

/** Frontend IP configuration properties. */
export interface FrontendIPConfigurationProperties {
  readonly inboundNatPools?: SubResourceList;
  readonly inboundNatRules?: SubResourceList;
  readonly loadBalancingRules?: SubResourceList;
  readonly outboundRules?: SubResourceList;
  readonly privateIPAddress?: string;
  readonly privateIPAddressVersion?: "IPv4" | "IPv6";
  readonly privateIPAllocationMethod?: "Static" | "Dynamic";
  readonly provisioningState?: string;
  readonly publicIPAddress?: ResourceBase;
  readonly publicIPPrefix?: SubResource;
  readonly subnet?: SubResource;
}

/** Frontend IP address of the load balancer. */
export interface FrontendIPConfiguration extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: FrontendIPConfigurationProperties;
  readonly zones?: readonly string[];
}

/** Transport protocol accepted by the load balancer endpoints. */
export type TransportProtocol = "Udp" | "Tcp" | "All";

/** Inbound NAT pool properties. */
export interface InboundNatPoolProperties {
  readonly backendPort?: number;
  readonly enableFloatingIP?: boolean;
  readonly enableTcpReset?: boolean;
  readonly frontendIPConfiguration?: SubResource;
  readonly frontendPortRangeEnd?: number;
  readonly frontendPortRangeStart?: number;
  readonly idleTimeoutInMinutes?: number;
  readonly protocol?: TransportProtocol;
  readonly provisioningState?: string;
}

/** Inbound NAT pool of the load balancer. */
export interface InboundNatPool extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: InboundNatPoolProperties;
}

/** Inbound NAT rule properties. */
export interface InboundNatRuleProperties {
  readonly backendIPConfiguration?: ResourceBase;
  readonly backendPort?: number;
  readonly enableFloatingIP?: boolean;
  readonly enableTcpReset?: boolean;
  readonly frontendIPConfiguration?: SubResource;
  readonly frontendPort?: number;
  readonly idleTimeoutInMinutes?: number;
  readonly protocol?: TransportProtocol;
  readonly provisioningState?: string;
}

/** Inbound NAT rule of the load balancer. */
export interface InboundNatRule extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: InboundNatRuleProperties;
}

/** Load balancing rule properties. */
export interface LoadBalancingRuleProperties {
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
}

/** A load balancing rule for a load balancer. */
export interface LoadBalancingRule extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: LoadBalancingRuleProperties;
}

/** Outbound rule properties. */
export interface OutboundRuleProperties {
  readonly allocatedOutboundPorts?: number;
  readonly backendAddressPool?: SubResource;
  readonly enableTcpReset?: boolean;
  readonly frontendIPConfigurations?: SubResourceList;
  readonly idleTimeoutInMinutes?: number;
  readonly protocol?: "Tcp" | "Udp" | "All";
  readonly provisioningState?: string;
}

/** Outbound rule of the load balancer. */
export interface OutboundRule extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: OutboundRuleProperties;
}

/** Probe properties. */
export interface ProbeProperties {
  readonly intervalInSeconds?: number;
  readonly loadBalancingRules?: SubResourceList;
  readonly numberOfProbes?: number;
  readonly port?: number;
  readonly protocol?: "Http" | "Tcp" | "Https";
  readonly provisioningState?: string;
  readonly requestPath?: string;
}

/** A load balancer probe. */
export interface Probe extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: ProbeProperties;
}

/** SKU of a load balancer. */
export interface LoadBalancerSku {
  readonly name?: "Basic" | "Standard";
}

/** Properties of the load balancer. */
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
export interface LoadBalancer extends ResourceBase {
  readonly properties?: LoadBalancerProperties;
  readonly sku?: LoadBalancerSku;
}

/** Tags object accepted by the PATCH operation. */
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
  readonly signal?: AbortSignal;
}

/** Subscription-scoped parameters. */
export interface SubscriptionParams {
  readonly subscriptionId: string;
  readonly apiVersion?: string;
}

/** Resource-group-scoped parameters. */
export interface ResourceGroupParams extends SubscriptionParams {
  readonly resourceGroupName: string;
}

/** Load-balancer-scoped parameters. */
export interface LoadBalancerParams extends ResourceGroupParams {
  readonly loadBalancerName: string;
}

/** A child-resource operation of a load balancer. */
export interface LoadBalancerChildParams extends LoadBalancerParams {
  readonly expand?: string;
}

/** Expand option accepted by the GET operations that declare `$expand`. */
export interface ExpandParams {
  readonly expand?: string;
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
const DEFAULT_API_VERSION = "2019-04-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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
 * Typed client for the Azure Network Load Balancer API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const balancers = await client.loadBalancersList({ subscriptionId, resourceGroupName });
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers` — list all load balancers in a subscription. */
  async loadBalancersListAll(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<PagedList<LoadBalancer>> {
    return this.request<PagedList<LoadBalancer>>(
      "GET",
      this.subPath(params.subscriptionId),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers` — list load balancers in a resource group. */
  async loadBalancersList(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<PagedList<LoadBalancer>> {
    return this.request<PagedList<LoadBalancer>>(
      "GET",
      this.groupPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}` — get the specified load balancer. */
  async loadBalancersGet(
    params: LoadBalancerParams & ExpandParams,
    options: RequestOptions = {}
  ): Promise<LoadBalancer> {
    return this.request<LoadBalancer>(
      "GET",
      this.lbPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion, $expand: params.expand },
      undefined,
      options
    );
  }

  /** `PUT .../loadBalancers/{loadBalancerName}` — create or update a load balancer. */
  async loadBalancersCreateOrUpdate(
    params: LoadBalancerParams,
    body: LoadBalancer,
    options: RequestOptions = {}
  ): Promise<LoadBalancer> {
    return this.request<LoadBalancer>(
      "PUT",
      this.lbPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `PATCH .../loadBalancers/{loadBalancerName}` — update load balancer tags. */
  async loadBalancersUpdateTags(
    params: LoadBalancerParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<LoadBalancer> {
    return this.request<LoadBalancer>(
      "PATCH",
      this.lbPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../loadBalancers/{loadBalancerName}` — delete the specified load balancer. */
  async loadBalancersDelete(
    params: LoadBalancerParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      this.lbPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/backendAddressPools` — list backend address pools. */
  async loadBalancerBackendAddressPoolsList(
    params: LoadBalancerChildParams,
    options: RequestOptions = {}
  ): Promise<PagedList<BackendAddressPool>> {
    return this.listChild<PagedList<BackendAddressPool>>(
      params,
      "backendAddressPools",
      options
    ) as Promise<PagedList<BackendAddressPool>>;
  }

  /** `GET .../backendAddressPools/{backendAddressPoolName}` — get one backend address pool. */
  async loadBalancerBackendAddressPoolsGet(
    params: LoadBalancerChildParams & { readonly backendAddressPoolName: string },
    options: RequestOptions = {}
  ): Promise<BackendAddressPool> {
    return this.getChild<BackendAddressPool>(
      params,
      "backendAddressPools",
      params.backendAddressPoolName,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/frontendIPConfigurations` — list frontend IP configurations. */
  async loadBalancerFrontendIPConfigurationsList(
    params: LoadBalancerChildParams,
    options: RequestOptions = {}
  ): Promise<PagedList<FrontendIPConfiguration>> {
    return this.listChild<PagedList<FrontendIPConfiguration>>(
      params,
      "frontendIPConfigurations",
      options
    ) as Promise<PagedList<FrontendIPConfiguration>>;
  }

  /** `GET .../frontendIPConfigurations/{frontendIPConfigurationName}` — get one frontend IP configuration. */
  async loadBalancerFrontendIPConfigurationsGet(
    params: LoadBalancerChildParams & { readonly frontendIPConfigurationName: string },
    options: RequestOptions = {}
  ): Promise<FrontendIPConfiguration> {
    return this.getChild<FrontendIPConfiguration>(
      params,
      "frontendIPConfigurations",
      params.frontendIPConfigurationName,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/inboundNatRules` — list inbound NAT rules. */
  async inboundNatRulesList(
    params: LoadBalancerChildParams,
    options: RequestOptions = {}
  ): Promise<PagedList<InboundNatRule>> {
    return this.listChild<PagedList<InboundNatRule>>(
      params,
      "inboundNatRules",
      options
    ) as Promise<PagedList<InboundNatRule>>;
  }

  /** `GET .../inboundNatRules/{inboundNatRuleName}` — get one inbound NAT rule. */
  async inboundNatRulesGet(
    params: LoadBalancerChildParams & { readonly inboundNatRuleName: string },
    options: RequestOptions = {}
  ): Promise<InboundNatRule> {
    return this.request<InboundNatRule>(
      "GET",
      this.childPath(params, "inboundNatRules", params.inboundNatRuleName),
      { "api-version": params.apiVersion ?? this.apiVersion, $expand: params.expand },
      undefined,
      options
    );
  }

  /** `PUT .../inboundNatRules/{inboundNatRuleName}` — create or update an inbound NAT rule. */
  async inboundNatRulesCreateOrUpdate(
    params: LoadBalancerChildParams & { readonly inboundNatRuleName: string },
    body: InboundNatRule,
    options: RequestOptions = {}
  ): Promise<InboundNatRule> {
    return this.request<InboundNatRule>(
      "PUT",
      this.childPath(params, "inboundNatRules", params.inboundNatRuleName),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../inboundNatRules/{inboundNatRuleName}` — delete an inbound NAT rule. */
  async inboundNatRulesDelete(
    params: LoadBalancerChildParams & { readonly inboundNatRuleName: string },
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      this.childPath(params, "inboundNatRules", params.inboundNatRuleName),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/loadBalancingRules` — list load balancing rules. */
  async loadBalancerLoadBalancingRulesList(
    params: LoadBalancerChildParams,
    options: RequestOptions = {}
  ): Promise<PagedList<LoadBalancingRule>> {
    return this.listChild<PagedList<LoadBalancingRule>>(
      params,
      "loadBalancingRules",
      options
    ) as Promise<PagedList<LoadBalancingRule>>;
  }

  /** `GET .../loadBalancingRules/{loadBalancingRuleName}` — get one load balancing rule. */
  async loadBalancerLoadBalancingRulesGet(
    params: LoadBalancerChildParams & { readonly loadBalancingRuleName: string },
    options: RequestOptions = {}
  ): Promise<LoadBalancingRule> {
    return this.getChild<LoadBalancingRule>(
      params,
      "loadBalancingRules",
      params.loadBalancingRuleName,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/networkInterfaces` — list associated network interfaces. */
  async loadBalancerNetworkInterfacesList(
    params: LoadBalancerChildParams,
    options: RequestOptions = {}
  ): Promise<PagedList<ResourceBase>> {
    return this.listChild<PagedList<ResourceBase>>(
      params,
      "networkInterfaces",
      options
    ) as Promise<PagedList<ResourceBase>>;
  }

  /** `GET .../loadBalancers/{loadBalancerName}/outboundRules` — list outbound rules. */
  async loadBalancerOutboundRulesList(
    params: LoadBalancerChildParams,
    options: RequestOptions = {}
  ): Promise<PagedList<OutboundRule>> {
    return this.listChild<PagedList<OutboundRule>>(
      params,
      "outboundRules",
      options
    ) as Promise<PagedList<OutboundRule>>;
  }

  /** `GET .../outboundRules/{outboundRuleName}` — get one outbound rule. */
  async loadBalancerOutboundRulesGet(
    params: LoadBalancerChildParams & { readonly outboundRuleName: string },
    options: RequestOptions = {}
  ): Promise<OutboundRule> {
    return this.getChild<OutboundRule>(params, "outboundRules", params.outboundRuleName, options);
  }

  /** `GET .../loadBalancers/{loadBalancerName}/probes` — list load balancer probes. */
  async loadBalancerProbesList(
    params: LoadBalancerChildParams,
    options: RequestOptions = {}
  ): Promise<PagedList<Probe>> {
    return this.listChild<PagedList<Probe>>(params, "probes", options) as Promise<PagedList<Probe>>;
  }

  /** `GET .../probes/{probeName}` — get one load balancer probe. */
  async loadBalancerProbesGet(
    params: LoadBalancerChildParams & { readonly probeName: string },
    options: RequestOptions = {}
  ): Promise<Probe> {
    return this.getChild<Probe>(params, "probes", params.probeName, options);
  }

  private subPath(subscriptionId: string): string {
    return (
      `/subscriptions/${encodeSegment(subscriptionId, "subscriptionId")}` +
      "/providers/Microsoft.Network/loadBalancers"
    );
  }

  private groupPath(params: ResourceGroupParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Network/loadBalancers"
    );
  }

  private lbPath(params: LoadBalancerParams): string {
    return `${this.groupPath(params)}/${encodeSegment(params.loadBalancerName, "loadBalancerName")}`;
  }

  private childPath(
    params: LoadBalancerParams,
    collection: string,
    name?: string
  ): string {
    const base = `${this.lbPath(params)}/${collection}`;
    return name === undefined ? base : `${base}/${encodeSegment(name, collection)}`;
  }

  private listChild<T>(
    params: LoadBalancerChildParams,
    collection: string,
    options: RequestOptions
  ): Promise<T> {
    return this.request<T>(
      "GET",
      this.childPath(params, collection),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private getChild<T>(
    params: LoadBalancerChildParams,
    collection: string,
    name: string,
    options: RequestOptions
  ): Promise<T> {
    return this.request<T>(
      "GET",
      this.childPath(params, collection, name),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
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
