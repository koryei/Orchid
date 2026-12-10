/**
 * Zero-dependency TypeScript SDK for the Azure Network load balancers API
 * (`apisguru-apis-azure.com-network-loadbalancer-2017-10-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const LIST_ALL_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers";
const LIST_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers";
const ITEM_PATH = `${LIST_PATH}/{loadBalancerName}`;
const BACKEND_ADDRESS_POOLS_PATH = `${ITEM_PATH}/backendAddressPools`;
const BACKEND_ADDRESS_POOL_PATH = `${BACKEND_ADDRESS_POOLS_PATH}/{backendAddressPoolName}`;
const FRONTEND_IP_CONFIGURATIONS_PATH = `${ITEM_PATH}/frontendIPConfigurations`;
const FRONTEND_IP_CONFIGURATION_PATH = `${FRONTEND_IP_CONFIGURATIONS_PATH}/{frontendIPConfigurationName}`;
const INBOUND_NAT_RULES_PATH = `${ITEM_PATH}/inboundNatRules`;
const INBOUND_NAT_RULE_PATH = `${INBOUND_NAT_RULES_PATH}/{inboundNatRuleName}`;
const LOAD_BALANCING_RULES_PATH = `${ITEM_PATH}/loadBalancingRules`;
const LOAD_BALANCING_RULE_PATH = `${LOAD_BALANCING_RULES_PATH}/{loadBalancingRuleName}`;
const NETWORK_INTERFACES_PATH = `${ITEM_PATH}/networkInterfaces`;
const PROBES_PATH = `${ITEM_PATH}/probes`;
const PROBE_PATH = `${PROBES_PATH}/{probeName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: LIST_ALL_PATH, operationId: "LoadBalancers_ListAll" },
  { method: "GET", path: LIST_PATH, operationId: "LoadBalancers_List" },
  { method: "DELETE", path: ITEM_PATH, operationId: "LoadBalancers_Delete" },
  { method: "GET", path: ITEM_PATH, operationId: "LoadBalancers_Get" },
  { method: "PATCH", path: ITEM_PATH, operationId: "LoadBalancers_UpdateTags" },
  { method: "PUT", path: ITEM_PATH, operationId: "LoadBalancers_CreateOrUpdate" },
  { method: "GET", path: BACKEND_ADDRESS_POOLS_PATH, operationId: "LoadBalancerBackendAddressPools_List" },
  { method: "GET", path: BACKEND_ADDRESS_POOL_PATH, operationId: "LoadBalancerBackendAddressPools_Get" },
  {
    method: "GET",
    path: FRONTEND_IP_CONFIGURATIONS_PATH,
    operationId: "LoadBalancerFrontendIPConfigurations_List",
  },
  {
    method: "GET",
    path: FRONTEND_IP_CONFIGURATION_PATH,
    operationId: "LoadBalancerFrontendIPConfigurations_Get",
  },
  { method: "GET", path: INBOUND_NAT_RULES_PATH, operationId: "InboundNatRules_List" },
  { method: "DELETE", path: INBOUND_NAT_RULE_PATH, operationId: "InboundNatRules_Delete" },
  { method: "GET", path: INBOUND_NAT_RULE_PATH, operationId: "InboundNatRules_Get" },
  { method: "PUT", path: INBOUND_NAT_RULE_PATH, operationId: "InboundNatRules_CreateOrUpdate" },
  { method: "GET", path: LOAD_BALANCING_RULES_PATH, operationId: "LoadBalancerLoadBalancingRules_List" },
  { method: "GET", path: LOAD_BALANCING_RULE_PATH, operationId: "LoadBalancerLoadBalancingRules_Get" },
  { method: "GET", path: NETWORK_INTERFACES_PATH, operationId: "LoadBalancerNetworkInterfaces_List" },
  { method: "GET", path: PROBES_PATH, operationId: "LoadBalancerProbes_List" },
  { method: "GET", path: PROBE_PATH, operationId: "LoadBalancerProbes_Get" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Any JSON value returned by Azure. */
export type JsonValue = string | number | boolean | null | JsonObject | readonly JsonValue[];

/** Free-form JSON object returned by Azure for loosely typed payloads. */
export interface JsonObject {
  readonly [key: string]: unknown;
}

/** Reference to another sub-resource. */
export interface SubResource {
  readonly id?: string;
}

/** Common resource representation shared by every Azure resource. */
export interface Resource extends SubResource {
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** Tags payload accepted by the PATCH operation. */
export interface TagsObject {
  readonly tags?: Readonly<Record<string, string>>;
}

/** Properties of a backend address pool. */
export interface BackendAddressPoolPropertiesFormat {
  readonly backendIPConfigurations?: readonly SubResource[];
  readonly loadBalancingRules?: readonly SubResource[];
  readonly outboundNatRule?: SubResource;
  readonly provisioningState?: string;
}

/** Pool of backend IP addresses. */
export interface BackendAddressPool extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: BackendAddressPoolPropertiesFormat;
}

/** Pageable list of backend address pools. */
export interface LoadBalancerBackendAddressPoolListResult {
  readonly nextLink?: string;
  readonly value?: readonly BackendAddressPool[];
}

/** Properties of a frontend IP configuration. */
export interface FrontendIPConfigurationPropertiesFormat {
  readonly inboundNatPools?: readonly SubResource[];
  readonly inboundNatRules?: readonly SubResource[];
  readonly loadBalancingRules?: readonly SubResource[];
  readonly outboundNatRules?: readonly SubResource[];
  readonly privateIPAddress?: string;
  readonly privateIPAllocationMethod?: string;
  readonly provisioningState?: string;
  readonly publicIPAddress?: JsonObject;
  readonly subnet?: JsonObject;
}

/** Frontend IP address of the load balancer. */
export interface FrontendIPConfiguration extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: FrontendIPConfigurationPropertiesFormat;
  readonly zones?: readonly string[];
}

/** Pageable list of frontend IP configurations. */
export interface LoadBalancerFrontendIPConfigurationListResult {
  readonly nextLink?: string;
  readonly value?: readonly FrontendIPConfiguration[];
}

/** Properties of an inbound NAT rule. */
export interface InboundNatRulePropertiesFormat {
  readonly backendIPConfiguration?: JsonObject;
  readonly backendPort?: number;
  readonly enableFloatingIP?: boolean;
  readonly frontendIPConfiguration?: SubResource;
  readonly frontendPort?: number;
  readonly idleTimeoutInMinutes?: number;
  readonly protocol?: string;
  readonly provisioningState?: string;
}

/** Inbound NAT rule of the load balancer. */
export interface InboundNatRule extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: InboundNatRulePropertiesFormat;
}

/** Pageable list of inbound NAT rules. */
export interface InboundNatRuleListResult {
  readonly nextLink?: string;
  readonly value?: readonly InboundNatRule[];
}

/** Properties of a load balancing rule. */
export interface LoadBalancingRulePropertiesFormat {
  readonly backendAddressPool?: SubResource;
  readonly backendPort?: number;
  readonly disableOutboundSnat?: boolean;
  readonly enableFloatingIP?: boolean;
  readonly frontendIPConfiguration?: SubResource;
  readonly frontendPort?: number;
  readonly idleTimeoutInMinutes?: number;
  readonly loadDistribution?: string;
  readonly probe?: SubResource;
  readonly protocol?: string;
  readonly provisioningState?: string;
}

/** A load balancing rule for a load balancer. */
export interface LoadBalancingRule extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: LoadBalancingRulePropertiesFormat;
}

/** Pageable list of load balancing rules. */
export interface LoadBalancerLoadBalancingRuleListResult {
  readonly nextLink?: string;
  readonly value?: readonly LoadBalancingRule[];
}

/** Properties of a probe. */
export interface ProbePropertiesFormat {
  readonly intervalInSeconds?: number;
  readonly loadBalancingRules?: readonly SubResource[];
  readonly numberOfProbes?: number;
  readonly port?: number;
  readonly protocol?: string;
  readonly provisioningState?: string;
  readonly requestPath?: string;
}

/** A load balancer probe. */
export interface Probe extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: ProbePropertiesFormat;
}

/** Pageable list of probes. */
export interface LoadBalancerProbeListResult {
  readonly nextLink?: string;
  readonly value?: readonly Probe[];
}

/** SKU of a load balancer. */
export interface LoadBalancerSku {
  readonly name?: string;
}

/** Properties of a load balancer. */
export interface LoadBalancerPropertiesFormat {
  readonly backendAddressPools?: readonly BackendAddressPool[];
  readonly frontendIPConfigurations?: readonly FrontendIPConfiguration[];
  readonly inboundNatPools?: readonly JsonObject[];
  readonly inboundNatRules?: readonly InboundNatRule[];
  readonly loadBalancingRules?: readonly LoadBalancingRule[];
  readonly outboundNatRules?: readonly JsonObject[];
  readonly probes?: readonly Probe[];
  readonly provisioningState?: string;
  readonly resourceGuid?: string;
}

/** Load balancer resource. */
export interface LoadBalancer extends Resource {
  readonly etag?: string;
  readonly properties?: LoadBalancerPropertiesFormat;
  readonly sku?: LoadBalancerSku;
}

/** Pageable list of load balancers. */
export interface LoadBalancerListResult {
  readonly nextLink?: string;
  readonly value?: readonly LoadBalancer[];
}

/** Response of the network interface listing operation. */
export interface NetworkInterfaceListResult {
  readonly nextLink?: string;
  readonly value?: readonly JsonObject[];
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

/** Query parameters shared by every operation of this API. */
export interface CommonParams {
  apiVersion?: string;
}

/** Parameters scoped to a subscription. */
export interface SubscriptionParams extends CommonParams {
  subscriptionId: string;
}

/** Parameters scoped to a resource group. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Parameters scoped to a single load balancer. */
export interface LoadBalancerParams extends ResourceGroupParams {
  loadBalancerName: string;
}

/** Options accepted by `loadBalancersListAll`. */
export type LoadBalancersListAllParams = SubscriptionParams;

/** Options accepted by `loadBalancersList`. */
export type LoadBalancersListParams = ResourceGroupParams;

/** Options accepted by `loadBalancersDelete`. */
export type LoadBalancersDeleteParams = LoadBalancerParams;

/** Options accepted by `loadBalancersGet`. */
export interface LoadBalancersGetParams extends LoadBalancerParams {
  /** Expands referenced resources ($expand). */
  expand?: string;
}

/** Options accepted by `loadBalancersUpdateTags`. */
export interface LoadBalancersUpdateTagsParams extends LoadBalancerParams {
  body: TagsObject;
}

/** Options accepted by `loadBalancersCreateOrUpdate`. */
export interface LoadBalancersCreateOrUpdateParams extends LoadBalancerParams {
  body: LoadBalancer;
}

/** Options accepted by `loadBalancerBackendAddressPoolsList`. */
export type LoadBalancerBackendAddressPoolsListParams = LoadBalancerParams;

/** Options accepted by `loadBalancerBackendAddressPoolsGet`. */
export interface LoadBalancerBackendAddressPoolsGetParams extends LoadBalancerParams {
  backendAddressPoolName: string;
}

/** Options accepted by `loadBalancerFrontendIPConfigurationsList`. */
export type LoadBalancerFrontendIPConfigurationsListParams = LoadBalancerParams;

/** Options accepted by `loadBalancerFrontendIPConfigurationsGet`. */
export interface LoadBalancerFrontendIPConfigurationsGetParams extends LoadBalancerParams {
  frontendIPConfigurationName: string;
}

/** Options accepted by `inboundNatRulesList`. */
export type InboundNatRulesListParams = LoadBalancerParams;

/** Options accepted by `inboundNatRulesDelete`. */
export interface InboundNatRulesDeleteParams extends LoadBalancerParams {
  inboundNatRuleName: string;
}

/** Options accepted by `inboundNatRulesGet`. */
export interface InboundNatRulesGetParams extends InboundNatRulesDeleteParams {
  /** Expands referenced resources ($expand). */
  expand?: string;
}

/** Options accepted by `inboundNatRulesCreateOrUpdate`. */
export interface InboundNatRulesCreateOrUpdateParams extends InboundNatRulesDeleteParams {
  body: InboundNatRule;
}

/** Options accepted by `loadBalancerLoadBalancingRulesList`. */
export type LoadBalancerLoadBalancingRulesListParams = LoadBalancerParams;

/** Options accepted by `loadBalancerLoadBalancingRulesGet`. */
export interface LoadBalancerLoadBalancingRulesGetParams extends LoadBalancerParams {
  loadBalancingRuleName: string;
}

/** Options accepted by `loadBalancerNetworkInterfacesList`. */
export type LoadBalancerNetworkInterfacesListParams = LoadBalancerParams;

/** Options accepted by `loadBalancerProbesList`. */
export type LoadBalancerProbesListParams = LoadBalancerParams;

/** Options accepted by `loadBalancerProbesGet`. */
export interface LoadBalancerProbesGetParams extends LoadBalancerParams {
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
const DEFAULT_API_VERSION = "2017-10-01";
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
 * Typed client for the Azure Network load balancers API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const page = await client.loadBalancersList({ subscriptionId: "sub", resourceGroupName: "rg1" });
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

  private subscriptionPath(subscriptionId: string): string {
    return `/subscriptions/${encodeSegment(subscriptionId, "subscriptionId")}`;
  }

  private resourceGroupPath(subscriptionId: string, resourceGroupName: string): string {
    return `${this.subscriptionPath(subscriptionId)}/resourceGroups/${encodeSegment(
      resourceGroupName,
      "resourceGroupName"
    )}`;
  }

  private loadBalancersPath(subscriptionId: string, resourceGroupName: string): string {
    return `${this.resourceGroupPath(
      subscriptionId,
      resourceGroupName
    )}/providers/Microsoft.Network/loadBalancers`;
  }

  private loadBalancerPath(params: LoadBalancerParams): string {
    return `${this.loadBalancersPath(
      params.subscriptionId,
      params.resourceGroupName
    )}/${encodeSegment(params.loadBalancerName, "loadBalancerName")}`;
  }

  private childPath(params: LoadBalancerParams, child: string, name: string, label: string): string {
    return `${this.loadBalancerPath(params)}/${child}/${encodeSegment(name, label)}`;
  }

  /**
   * `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers`
   * — gets all the load balancers in a subscription.
   */
  async loadBalancersListAll(
    params: LoadBalancersListAllParams,
    options: RequestOptions = {}
  ): Promise<LoadBalancerListResult> {
    return this.request<LoadBalancerListResult>(
      "GET",
      `${this.subscriptionPath(params.subscriptionId)}/providers/Microsoft.Network/loadBalancers`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers`
   * — gets all the load balancers in a resource group.
   */
  async loadBalancersList(
    params: LoadBalancersListParams,
    options: RequestOptions = {}
  ): Promise<LoadBalancerListResult> {
    return this.request<LoadBalancerListResult>(
      "GET",
      this.loadBalancersPath(params.subscriptionId, params.resourceGroupName),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}`
   * — deletes the specified load balancer.
   */
  async loadBalancersDelete(
    params: LoadBalancersDeleteParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.loadBalancerPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}`
   * — gets the specified load balancer.
   */
  async loadBalancersGet(
    params: LoadBalancersGetParams,
    options: RequestOptions = {}
  ): Promise<LoadBalancer> {
    return this.request<LoadBalancer>(
      "GET",
      this.loadBalancerPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion, $expand: params.expand },
      undefined,
      options
    );
  }

  /**
   * `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}`
   * — updates a load balancer tags.
   */
  async loadBalancersUpdateTags(
    params: LoadBalancersUpdateTagsParams,
    options: RequestOptions = {}
  ): Promise<LoadBalancer> {
    return this.request<LoadBalancer>(
      "PATCH",
      this.loadBalancerPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /**
   * `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}`
   * — creates or updates a load balancer.
   */
  async loadBalancersCreateOrUpdate(
    params: LoadBalancersCreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<LoadBalancer> {
    return this.request<LoadBalancer>(
      "PUT",
      this.loadBalancerPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/backendAddressPools`
   * — gets all the load balancer backed address pools.
   */
  async loadBalancerBackendAddressPoolsList(
    params: LoadBalancerBackendAddressPoolsListParams,
    options: RequestOptions = {}
  ): Promise<LoadBalancerBackendAddressPoolListResult> {
    return this.request<LoadBalancerBackendAddressPoolListResult>(
      "GET",
      `${this.loadBalancerPath(params)}/backendAddressPools`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/backendAddressPools/{backendAddressPoolName}`
   * — gets load balancer backend address pool.
   */
  async loadBalancerBackendAddressPoolsGet(
    params: LoadBalancerBackendAddressPoolsGetParams,
    options: RequestOptions = {}
  ): Promise<BackendAddressPool> {
    return this.request<BackendAddressPool>(
      "GET",
      this.childPath(
        params,
        "backendAddressPools",
        params.backendAddressPoolName,
        "backendAddressPoolName"
      ),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/frontendIPConfigurations`
   * — gets all the load balancer frontend IP configurations.
   */
  async loadBalancerFrontendIPConfigurationsList(
    params: LoadBalancerFrontendIPConfigurationsListParams,
    options: RequestOptions = {}
  ): Promise<LoadBalancerFrontendIPConfigurationListResult> {
    return this.request<LoadBalancerFrontendIPConfigurationListResult>(
      "GET",
      `${this.loadBalancerPath(params)}/frontendIPConfigurations`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/frontendIPConfigurations/{frontendIPConfigurationName}`
   * — gets load balancer frontend IP configuration.
   */
  async loadBalancerFrontendIPConfigurationsGet(
    params: LoadBalancerFrontendIPConfigurationsGetParams,
    options: RequestOptions = {}
  ): Promise<FrontendIPConfiguration> {
    return this.request<FrontendIPConfiguration>(
      "GET",
      this.childPath(
        params,
        "frontendIPConfigurations",
        params.frontendIPConfigurationName,
        "frontendIPConfigurationName"
      ),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/inboundNatRules`
   * — gets all the inbound nat rules in a load balancer.
   */
  async inboundNatRulesList(
    params: InboundNatRulesListParams,
    options: RequestOptions = {}
  ): Promise<InboundNatRuleListResult> {
    return this.request<InboundNatRuleListResult>(
      "GET",
      `${this.loadBalancerPath(params)}/inboundNatRules`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}`
   * — deletes the specified load balancer inbound nat rule.
   */
  async inboundNatRulesDelete(
    params: InboundNatRulesDeleteParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.childPath(params, "inboundNatRules", params.inboundNatRuleName, "inboundNatRuleName"),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}`
   * — gets the specified load balancer inbound nat rule.
   */
  async inboundNatRulesGet(
    params: InboundNatRulesGetParams,
    options: RequestOptions = {}
  ): Promise<InboundNatRule> {
    return this.request<InboundNatRule>(
      "GET",
      this.childPath(params, "inboundNatRules", params.inboundNatRuleName, "inboundNatRuleName"),
      { "api-version": params.apiVersion ?? this.apiVersion, $expand: params.expand },
      undefined,
      options
    );
  }

  /**
   * `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}`
   * — creates or updates a load balancer inbound nat rule.
   */
  async inboundNatRulesCreateOrUpdate(
    params: InboundNatRulesCreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<InboundNatRule> {
    return this.request<InboundNatRule>(
      "PUT",
      this.childPath(params, "inboundNatRules", params.inboundNatRuleName, "inboundNatRuleName"),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/loadBalancingRules`
   * — gets all the load balancing rules in a load balancer.
   */
  async loadBalancerLoadBalancingRulesList(
    params: LoadBalancerLoadBalancingRulesListParams,
    options: RequestOptions = {}
  ): Promise<LoadBalancerLoadBalancingRuleListResult> {
    return this.request<LoadBalancerLoadBalancingRuleListResult>(
      "GET",
      `${this.loadBalancerPath(params)}/loadBalancingRules`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/loadBalancingRules/{loadBalancingRuleName}`
   * — gets the specified load balancer load balancing rule.
   */
  async loadBalancerLoadBalancingRulesGet(
    params: LoadBalancerLoadBalancingRulesGetParams,
    options: RequestOptions = {}
  ): Promise<LoadBalancingRule> {
    return this.request<LoadBalancingRule>(
      "GET",
      this.childPath(params, "loadBalancingRules", params.loadBalancingRuleName, "loadBalancingRuleName"),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/networkInterfaces`
   * — gets associated load balancer network interfaces.
   */
  async loadBalancerNetworkInterfacesList(
    params: LoadBalancerNetworkInterfacesListParams,
    options: RequestOptions = {}
  ): Promise<NetworkInterfaceListResult> {
    return this.request<NetworkInterfaceListResult>(
      "GET",
      `${this.loadBalancerPath(params)}/networkInterfaces`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/probes`
   * — gets all the load balancer probes.
   */
  async loadBalancerProbesList(
    params: LoadBalancerProbesListParams,
    options: RequestOptions = {}
  ): Promise<LoadBalancerProbeListResult> {
    return this.request<LoadBalancerProbeListResult>(
      "GET",
      `${this.loadBalancerPath(params)}/probes`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/probes/{probeName}`
   * — gets load balancer probe.
   */
  async loadBalancerProbesGet(
    params: LoadBalancerProbesGetParams,
    options: RequestOptions = {}
  ): Promise<Probe> {
    return this.request<Probe>(
      "GET",
      this.childPath(params, "probes", params.probeName, "probeName"),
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
