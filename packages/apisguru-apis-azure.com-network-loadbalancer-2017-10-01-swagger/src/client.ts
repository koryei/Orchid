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
const FRONTEND_IP_CONFIGURATIONS_PATH = `${ITEM_PATH}/frontendIPConfigurations`;
const INBOUND_NAT_RULES_PATH = `${ITEM_PATH}/inboundNatRules`;
const LOAD_BALANCING_RULES_PATH = `${ITEM_PATH}/loadBalancingRules`;
const PROBES_PATH = `${ITEM_PATH}/probes`;

function route(method: string, path: string, operationId: string): EndpointSpec {
  return { method, path, operationId };
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  route("GET", LIST_ALL_PATH, "LoadBalancers_ListAll"),
  route("GET", LIST_PATH, "LoadBalancers_List"),
  route("DELETE", ITEM_PATH, "LoadBalancers_Delete"),
  route("GET", ITEM_PATH, "LoadBalancers_Get"),
  route("PATCH", ITEM_PATH, "LoadBalancers_UpdateTags"),
  route("PUT", ITEM_PATH, "LoadBalancers_CreateOrUpdate"),
  route("GET", BACKEND_ADDRESS_POOLS_PATH, "LoadBalancerBackendAddressPools_List"),
  route(
    "GET",
    `${BACKEND_ADDRESS_POOLS_PATH}/{backendAddressPoolName}`,
    "LoadBalancerBackendAddressPools_Get"
  ),
  route("GET", FRONTEND_IP_CONFIGURATIONS_PATH, "LoadBalancerFrontendIPConfigurations_List"),
  route(
    "GET",
    `${FRONTEND_IP_CONFIGURATIONS_PATH}/{frontendIPConfigurationName}`,
    "LoadBalancerFrontendIPConfigurations_Get"
  ),
  route("GET", INBOUND_NAT_RULES_PATH, "InboundNatRules_List"),
  route("DELETE", `${INBOUND_NAT_RULES_PATH}/{inboundNatRuleName}`, "InboundNatRules_Delete"),
  route("GET", `${INBOUND_NAT_RULES_PATH}/{inboundNatRuleName}`, "InboundNatRules_Get"),
  route("PUT", `${INBOUND_NAT_RULES_PATH}/{inboundNatRuleName}`, "InboundNatRules_CreateOrUpdate"),
  route("GET", LOAD_BALANCING_RULES_PATH, "LoadBalancerLoadBalancingRules_List"),
  route(
    "GET",
    `${LOAD_BALANCING_RULES_PATH}/{loadBalancingRuleName}`,
    "LoadBalancerLoadBalancingRules_Get"
  ),
  route("GET", `${ITEM_PATH}/networkInterfaces`, "LoadBalancerNetworkInterfaces_List"),
  route("GET", PROBES_PATH, "LoadBalancerProbes_List"),
  route("GET", `${PROBES_PATH}/{probeName}`, "LoadBalancerProbes_Get"),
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

const BASE_URL = "https://management.azure.com";
const API_VERSION = "2017-10-01";

function headerValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function segment(value: string, label: string): string {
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
  private readonly v: string;
  private readonly t: string | undefined;
  private readonly h: Readonly<Record<string, string>>;
  private readonly m: number;
  private readonly r: number;
  private readonly d: number;
  private readonly f: FetchLike;

  constructor(o: ClientOptions = {}) {
    this.baseUrl = o.baseUrl ?? BASE_URL;
    this.v = o.apiVersion ?? API_VERSION;
    this.t = o.accessToken;
    this.h = o.headers ?? {};
    this.m = o.timeoutMs ?? 15_000;
    this.r = o.maxRetries ?? 2;
    this.d = o.baseDelayMs ?? 50;
    this.f = o.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const url = new URL(base + (path.startsWith("/") ? path : `/${path}`));
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, `${value}`);
      }
    }
    return url;
  }

  private sub(p: SubscriptionParams): string {
    return `/subscriptions/${segment(p.subscriptionId, "subscriptionId")}`;
  }

  private group(p: ResourceGroupParams): string {
    return `${this.sub(p)}/resourceGroups/${segment(p.resourceGroupName, "resourceGroupName")}`;
  }

  private lb(p: LoadBalancerParams): string {
    return `${this.group(p)}/providers/Microsoft.Network/loadBalancers/${segment(
      p.loadBalancerName,
      "loadBalancerName"
    )}`;
  }

  private child(p: LoadBalancerParams, child: string, name: string): string {
    return `${this.lb(p)}/${child}/${segment(name, `${child}Name`)}`;
  }

  private send<T>(
    method: string,
    path: string,
    params: CommonParams,
    options: RequestOptions,
    body?: unknown,
    expand?: string
  ): Promise<T> {
    const query: Record<string, QueryValue> = {
      "api-version": params.apiVersion ?? this.v,
    };
    if (expand !== undefined) {
      query.$expand = expand;
    }
    return this.request<T>(method, path, query, body, options);
  }

  /**
   * `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers`
   * — gets all the load balancers in a subscription.
   */
  async loadBalancersListAll(
    p: LoadBalancersListAllParams,
    o: RequestOptions = {}
  ): Promise<LoadBalancerListResult> {
    return this.send("GET", `${this.sub(p)}/providers/Microsoft.Network/loadBalancers`, p, o);
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers`
   * — gets all the load balancers in a resource group.
   */
  async loadBalancersList(
    p: LoadBalancersListParams,
    o: RequestOptions = {}
  ): Promise<LoadBalancerListResult> {
    return this.send("GET", `${this.group(p)}/providers/Microsoft.Network/loadBalancers`, p, o);
  }

  /**
   * `DELETE .../loadBalancers/{loadBalancerName}` — deletes the specified load balancer.
   */
  async loadBalancersDelete(p: LoadBalancersDeleteParams, o: RequestOptions = {}): Promise<void> {
    await this.send<unknown>("DELETE", this.lb(p), p, o);
  }

  /**
   * `GET .../loadBalancers/{loadBalancerName}` — gets the specified load balancer.
   */
  async loadBalancersGet(p: LoadBalancersGetParams, o: RequestOptions = {}): Promise<LoadBalancer> {
    return this.send("GET", this.lb(p), p, o, undefined, p.expand);
  }

  /**
   * `PATCH .../loadBalancers/{loadBalancerName}` — updates a load balancer tags.
   */
  async loadBalancersUpdateTags(
    p: LoadBalancersUpdateTagsParams,
    o: RequestOptions = {}
  ): Promise<LoadBalancer> {
    return this.send("PATCH", this.lb(p), p, o, p.body);
  }

  /**
   * `PUT .../loadBalancers/{loadBalancerName}` — creates or updates a load balancer.
   */
  async loadBalancersCreateOrUpdate(
    p: LoadBalancersCreateOrUpdateParams,
    o: RequestOptions = {}
  ): Promise<LoadBalancer> {
    return this.send("PUT", this.lb(p), p, o, p.body);
  }

  /**
   * `GET .../loadBalancers/{loadBalancerName}/backendAddressPools`
   * — gets all the load balancer backed address pools.
   */
  async loadBalancerBackendAddressPoolsList(
    p: LoadBalancerBackendAddressPoolsListParams,
    o: RequestOptions = {}
  ): Promise<LoadBalancerBackendAddressPoolListResult> {
    return this.send("GET", `${this.lb(p)}/backendAddressPools`, p, o);
  }

  /**
   * `GET .../backendAddressPools/{backendAddressPoolName}` — gets load balancer backend address pool.
   */
  async loadBalancerBackendAddressPoolsGet(
    p: LoadBalancerBackendAddressPoolsGetParams,
    o: RequestOptions = {}
  ): Promise<BackendAddressPool> {
    return this.send("GET", this.child(p, "backendAddressPools", p.backendAddressPoolName), p, o);
  }

  /**
   * `GET .../frontendIPConfigurations` — gets all the load balancer frontend IP configurations.
   */
  async loadBalancerFrontendIPConfigurationsList(
    p: LoadBalancerFrontendIPConfigurationsListParams,
    o: RequestOptions = {}
  ): Promise<LoadBalancerFrontendIPConfigurationListResult> {
    return this.send("GET", `${this.lb(p)}/frontendIPConfigurations`, p, o);
  }

  /**
   * `GET .../frontendIPConfigurations/{frontendIPConfigurationName}`
   * — gets load balancer frontend IP configuration.
   */
  async loadBalancerFrontendIPConfigurationsGet(
    p: LoadBalancerFrontendIPConfigurationsGetParams,
    o: RequestOptions = {}
  ): Promise<FrontendIPConfiguration> {
    return this.send(
      "GET",
      this.child(p, "frontendIPConfigurations", p.frontendIPConfigurationName),
      p,
      o
    );
  }

  /**
   * `GET .../inboundNatRules` — gets all the inbound nat rules in a load balancer.
   */
  async inboundNatRulesList(
    p: InboundNatRulesListParams,
    o: RequestOptions = {}
  ): Promise<InboundNatRuleListResult> {
    return this.send("GET", `${this.lb(p)}/inboundNatRules`, p, o);
  }

  /**
   * `DELETE .../inboundNatRules/{inboundNatRuleName}`
   * — deletes the specified load balancer inbound nat rule.
   */
  async inboundNatRulesDelete(
    p: InboundNatRulesDeleteParams,
    o: RequestOptions = {}
  ): Promise<void> {
    await this.send<unknown>(
      "DELETE",
      this.child(p, "inboundNatRules", p.inboundNatRuleName),
      p,
      o
    );
  }

  /**
   * `GET .../inboundNatRules/{inboundNatRuleName}`
   * — gets the specified load balancer inbound nat rule.
   */
  async inboundNatRulesGet(
    p: InboundNatRulesGetParams,
    o: RequestOptions = {}
  ): Promise<InboundNatRule> {
    return this.send(
      "GET",
      this.child(p, "inboundNatRules", p.inboundNatRuleName),
      p,
      o,
      undefined,
      p.expand
    );
  }

  /**
   * `PUT .../inboundNatRules/{inboundNatRuleName}`
   * — creates or updates a load balancer inbound nat rule.
   */
  async inboundNatRulesCreateOrUpdate(
    p: InboundNatRulesCreateOrUpdateParams,
    o: RequestOptions = {}
  ): Promise<InboundNatRule> {
    return this.send(
      "PUT",
      this.child(p, "inboundNatRules", p.inboundNatRuleName),
      p,
      o,
      p.body
    );
  }

  /**
   * `GET .../loadBalancingRules` — gets all the load balancing rules in a load balancer.
   */
  async loadBalancerLoadBalancingRulesList(
    p: LoadBalancerLoadBalancingRulesListParams,
    o: RequestOptions = {}
  ): Promise<LoadBalancerLoadBalancingRuleListResult> {
    return this.send("GET", `${this.lb(p)}/loadBalancingRules`, p, o);
  }

  /**
   * `GET .../loadBalancingRules/{loadBalancingRuleName}`
   * — gets the specified load balancer load balancing rule.
   */
  async loadBalancerLoadBalancingRulesGet(
    p: LoadBalancerLoadBalancingRulesGetParams,
    o: RequestOptions = {}
  ): Promise<LoadBalancingRule> {
    return this.send("GET", this.child(p, "loadBalancingRules", p.loadBalancingRuleName), p, o);
  }

  /**
   * `GET .../networkInterfaces` — gets associated load balancer network interfaces.
   */
  async loadBalancerNetworkInterfacesList(
    p: LoadBalancerNetworkInterfacesListParams,
    o: RequestOptions = {}
  ): Promise<NetworkInterfaceListResult> {
    return this.send("GET", `${this.lb(p)}/networkInterfaces`, p, o);
  }

  /**
   * `GET .../probes` — gets all the load balancer probes.
   */
  async loadBalancerProbesList(
    p: LoadBalancerProbesListParams,
    o: RequestOptions = {}
  ): Promise<LoadBalancerProbeListResult> {
    return this.send("GET", `${this.lb(p)}/probes`, p, o);
  }

  /**
   * `GET .../probes/{probeName}` — gets load balancer probe.
   */
  async loadBalancerProbesGet(
    p: LoadBalancerProbesGetParams,
    o: RequestOptions = {}
  ): Promise<Probe> {
    return this.send("GET", this.child(p, "probes", p.probeName), p, o);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    for (let n = 0; ; n += 1) {
      const c = new AbortController();
      const timer = setTimeout(() => c.abort(), this.m);
      const forward = (): void => c.abort();
      options.signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.h)) {
          headers.set(key, headerValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.t !== undefined) {
          headers.set("Authorization", `Bearer ${headerValue(this.t)}`);
        }
        const init: RequestInit = { method, headers, signal: c.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const res = await this.f(url, init);
        const parsed = parseBody(await res.text(), res.ok);
        if (res.ok) {
          return parsed as T;
        }
        if (n < this.r && (res.status === 429 || (res.status > 501 && res.status < 505))) {
          const after = Number(res.headers.get("Retry-After") || 0);
          await sleep(after > 0 ? Math.min(after * 1000, 2000) : this.d * (n + 1));
          continue;
        }
        throw new ApiError(`HTTP ${res.status} for ${method} ${path}`, res.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || n >= this.r) {
          throw error;
        }
        await sleep(this.d * (n + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forward);
      }
    }
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
