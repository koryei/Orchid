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

const S = "/subscriptions/{subscriptionId}";
const G = "/resourceGroups/{resourceGroupName}";
const N = "/providers/Microsoft.Network/loadBalancers";
const L = `${S}${G}${N}/{loadBalancerName}`;

type Route = readonly [method: string, path: string, operationId: string];

/** Collection + item endpoints of one load balancer sub-resource. */
const pair = (segment: string, name: string, op: string): Route[] => [
  ["GET", `${L}/${segment}`, `${op}_List`],
  ["GET", `${L}/${segment}/{${name}}`, `${op}_Get`],
];

const ROUTES: readonly Route[] = [
  ["GET", `${S}${N}`, "LoadBalancers_ListAll"],
  ["GET", `${S}${G}${N}`, "LoadBalancers_List"],
  ["DELETE", L, "LoadBalancers_Delete"],
  ["GET", L, "LoadBalancers_Get"],
  ["PATCH", L, "LoadBalancers_UpdateTags"],
  ["PUT", L, "LoadBalancers_CreateOrUpdate"],
  ...pair("backendAddressPools", "backendAddressPoolName", "LoadBalancerBackendAddressPools"),
  ...pair("frontendIPConfigurations", "frontendIPConfigurationName", "LoadBalancerFrontendIPConfigurations"),
  ["GET", `${L}/inboundNatRules`, "InboundNatRules_List"],
  ["DELETE", `${L}/inboundNatRules/{inboundNatRuleName}`, "InboundNatRules_Delete"],
  ["GET", `${L}/inboundNatRules/{inboundNatRuleName}`, "InboundNatRules_Get"],
  ["PUT", `${L}/inboundNatRules/{inboundNatRuleName}`, "InboundNatRules_CreateOrUpdate"],
  ...pair("loadBalancingRules", "loadBalancingRuleName", "LoadBalancerLoadBalancingRules"),
  ["GET", `${L}/networkInterfaces`, "LoadBalancerNetworkInterfaces_List"],
  ...pair("outboundRules", "outboundRuleName", "LoadBalancerOutboundRules"),
  ...pair("probes", "probeName", "LoadBalancerProbes"),
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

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

const hdr = (value: string): string => {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF in header value");
  }
  return value;
};

const seg = (value: string, label: string): string => {
  if (!value) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return encodeURIComponent(value);
};

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

const parseBody = (text: string, ok: boolean): unknown => {
  if (!text) {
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
};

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
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeout: number;
  private readonly retries: number;
  private readonly delayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeout = options.timeoutMs ?? 15_000;
    this.retries = options.maxRetries ?? 2;
    this.delayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/$/, "");
    const url = new URL(base + (path[0] === "/" ? path : `/${path}`));
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value != null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers` — get all load balancers in a subscription. */
  loadBalancersListAll(p: SubscriptionParams, o?: RequestOptions): Promise<LoadBalancerListResult> {
    return this.call("GET", this.sub(p) + N, p, o);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers` — get all load balancers in a resource group. */
  loadBalancersList(p: ResourceGroupParams, o?: RequestOptions): Promise<LoadBalancerListResult> {
    return this.call("GET", this.rg(p) + N, p, o);
  }

  /** `DELETE .../loadBalancers/{loadBalancerName}` — delete the specified load balancer. */
  loadBalancersDelete(p: LoadBalancerParams, o?: RequestOptions): Promise<void> {
    return this.call<void>("DELETE", this.lb(p), p, o);
  }

  /** `GET .../loadBalancers/{loadBalancerName}` — get the specified load balancer. */
  loadBalancersGet(p: LoadBalancerExpandParams, o?: RequestOptions): Promise<LoadBalancer> {
    return this.call("GET", this.lb(p), p, o, undefined, { $expand: p.expand });
  }

  /** `PATCH .../loadBalancers/{loadBalancerName}` — update load balancer tags. */
  loadBalancersUpdateTags(p: LoadBalancerParams & { body: TagsObject }, o?: RequestOptions): Promise<LoadBalancer> {
    return this.call("PATCH", this.lb(p), p, o, p.body);
  }

  /** `PUT .../loadBalancers/{loadBalancerName}` — create or update a load balancer. */
  loadBalancersCreateOrUpdate(
    p: LoadBalancerParams & { body: LoadBalancer },
    o?: RequestOptions
  ): Promise<LoadBalancer> {
    return this.call("PUT", this.lb(p), p, o, p.body);
  }

  /** `GET .../loadBalancers/{loadBalancerName}/backendAddressPools` — get all backend address pools. */
  loadBalancerBackendAddressPoolsList(
    p: LoadBalancerParams,
    o?: RequestOptions
  ): Promise<LoadBalancerBackendAddressPoolListResult> {
    return this.call("GET", this.lb(p) + "/backendAddressPools", p, o);
  }

  /** `GET .../backendAddressPools/{backendAddressPoolName}` — get a backend address pool. */
  loadBalancerBackendAddressPoolsGet(
    p: BackendAddressPoolParams,
    o?: RequestOptions
  ): Promise<BackendAddressPool> {
    return this.call(
      "GET",
      this.item(p, "backendAddressPools", p.backendAddressPoolName, "backendAddressPoolName"),
      p,
      o
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/frontendIPConfigurations` — get all frontend IP configurations. */
  loadBalancerFrontendIPConfigurationsList(
    p: LoadBalancerParams,
    o?: RequestOptions
  ): Promise<LoadBalancerFrontendIPConfigurationListResult> {
    return this.call("GET", this.lb(p) + "/frontendIPConfigurations", p, o);
  }

  /** `GET .../frontendIPConfigurations/{frontendIPConfigurationName}` — get a frontend IP configuration. */
  loadBalancerFrontendIPConfigurationsGet(
    p: FrontendIPConfigurationParams,
    o?: RequestOptions
  ): Promise<FrontendIPConfiguration> {
    return this.call(
      "GET",
      this.item(p, "frontendIPConfigurations", p.frontendIPConfigurationName, "frontendIPConfigurationName"),
      p,
      o
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/inboundNatRules` — get all inbound NAT rules. */
  inboundNatRulesList(p: LoadBalancerParams, o?: RequestOptions): Promise<InboundNatRuleListResult> {
    return this.call("GET", this.lb(p) + "/inboundNatRules", p, o);
  }

  /** `DELETE .../inboundNatRules/{inboundNatRuleName}` — delete an inbound NAT rule. */
  inboundNatRulesDelete(p: InboundNatRuleParams, o?: RequestOptions): Promise<void> {
    return this.call<void>("DELETE", this.item(p, "inboundNatRules", p.inboundNatRuleName, "inboundNatRuleName"), p, o);
  }

  /** `GET .../inboundNatRules/{inboundNatRuleName}` — get an inbound NAT rule. */
  inboundNatRulesGet(
    p: InboundNatRuleParams & { expand?: string },
    o?: RequestOptions
  ): Promise<InboundNatRule> {
    return this.call(
      "GET",
      this.item(p, "inboundNatRules", p.inboundNatRuleName, "inboundNatRuleName"),
      p,
      o,
      undefined,
      { $expand: p.expand }
    );
  }

  /** `PUT .../inboundNatRules/{inboundNatRuleName}` — create or update an inbound NAT rule. */
  inboundNatRulesCreateOrUpdate(
    p: InboundNatRuleParams & { body: InboundNatRule },
    o?: RequestOptions
  ): Promise<InboundNatRule> {
    return this.call("PUT", this.item(p, "inboundNatRules", p.inboundNatRuleName, "inboundNatRuleName"), p, o, p.body);
  }

  /** `GET .../loadBalancers/{loadBalancerName}/loadBalancingRules` — get all load balancing rules. */
  loadBalancerLoadBalancingRulesList(
    p: LoadBalancerParams,
    o?: RequestOptions
  ): Promise<LoadBalancerLoadBalancingRuleListResult> {
    return this.call("GET", this.lb(p) + "/loadBalancingRules", p, o);
  }

  /** `GET .../loadBalancingRules/{loadBalancingRuleName}` — get a load balancing rule. */
  loadBalancerLoadBalancingRulesGet(
    p: LoadBalancingRuleParams,
    o?: RequestOptions
  ): Promise<LoadBalancingRule> {
    return this.call("GET", this.item(p, "loadBalancingRules", p.loadBalancingRuleName, "loadBalancingRuleName"), p, o);
  }

  /** `GET .../loadBalancers/{loadBalancerName}/networkInterfaces` — get associated network interfaces. */
  loadBalancerNetworkInterfacesList(
    p: LoadBalancerParams,
    o?: RequestOptions
  ): Promise<NetworkInterfaceListResult> {
    return this.call("GET", this.lb(p) + "/networkInterfaces", p, o);
  }

  /** `GET .../loadBalancers/{loadBalancerName}/outboundRules` — get all outbound rules. */
  loadBalancerOutboundRulesList(
    p: LoadBalancerParams,
    o?: RequestOptions
  ): Promise<LoadBalancerOutboundRuleListResult> {
    return this.call("GET", this.lb(p) + "/outboundRules", p, o);
  }

  /** `GET .../outboundRules/{outboundRuleName}` — get an outbound rule. */
  loadBalancerOutboundRulesGet(p: OutboundRuleParams, o?: RequestOptions): Promise<OutboundRule> {
    return this.call("GET", this.item(p, "outboundRules", p.outboundRuleName, "outboundRuleName"), p, o);
  }

  /** `GET .../loadBalancers/{loadBalancerName}/probes` — get all probes. */
  loadBalancerProbesList(p: LoadBalancerParams, o?: RequestOptions): Promise<LoadBalancerProbeListResult> {
    return this.call("GET", this.lb(p) + "/probes", p, o);
  }

  /** `GET .../probes/{probeName}` — get a probe. */
  loadBalancerProbesGet(p: ProbeParams, o?: RequestOptions): Promise<Probe> {
    return this.call("GET", this.item(p, "probes", p.probeName, "probeName"), p, o);
  }

  private sub(p: SubscriptionParams): string {
    return `/subscriptions/${seg(p.subscriptionId, "subscriptionId")}`;
  }

  private rg(p: ResourceGroupParams): string {
    return `${this.sub(p)}/resourceGroups/${seg(p.resourceGroupName, "resourceGroupName")}`;
  }

  private lb(p: LoadBalancerParams): string {
    return `${this.rg(p)}${N}/${seg(p.loadBalancerName, "loadBalancerName")}`;
  }

  private item(p: LoadBalancerParams, segment: string, value: string, label: string): string {
    return `${this.lb(p)}/${segment}/${seg(value, label)}`;
  }

  private call<T>(
    method: string,
    path: string,
    p: { apiVersion?: string },
    options?: RequestOptions,
    body?: unknown,
    extra?: Record<string, QueryValue>
  ): Promise<T> {
    return this.send<T>(
      method,
      path,
      { "api-version": p.apiVersion ?? this.apiVersion, ...extra },
      body,
      options ?? {}
    );
  }

  private async send<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeout);
      const forward = (): void => controller.abort();
      const outer = options.signal;
      outer?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, hdr(value));
        }
        headers.set("Accept", "application/json");
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${hdr(this.token)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }
        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return parsed as T;
        }
        const status = response.status;
        if ((status === 429 || (status > 501 && status < 505)) && attempt < this.retries) {
          const after = Number(response.headers.get("Retry-After"));
          await sleep(after > 0 ? Math.min(after * 1e3, 2e3) : this.delayMs * (attempt + 1));
          continue;
        }
        throw new ApiError(`HTTP ${status} for ${method} ${path}`, status, parsed);
      } catch (error) {
        if (error instanceof ApiError || attempt >= this.retries) {
          throw error;
        }
        await sleep(this.delayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        outer?.removeEventListener("abort", forward);
      }
    }
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
