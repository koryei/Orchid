/**
 * Zero-dependency TypeScript SDK for the Azure Network Load Balancer service
 * (`apisguru-apis-azure.com-network-loadbalancer-2019-06-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUB = "/subscriptions/{subscriptionId}";
const RG = `${SUB}/resourceGroups/{resourceGroupName}`;
const LB = `${RG}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: `${SUB}/providers/Microsoft.Network/loadBalancers`, operationId: "LoadBalancers_ListAll" },
  { method: "GET", path: `${RG}/providers/Microsoft.Network/loadBalancers`, operationId: "LoadBalancers_List" },
  { method: "DELETE", path: LB, operationId: "LoadBalancers_Delete" },
  { method: "GET", path: LB, operationId: "LoadBalancers_Get" },
  { method: "PATCH", path: LB, operationId: "LoadBalancers_UpdateTags" },
  { method: "PUT", path: LB, operationId: "LoadBalancers_CreateOrUpdate" },
  { method: "GET", path: `${LB}/backendAddressPools`, operationId: "LoadBalancerBackendAddressPools_List" },
  {
    method: "GET",
    path: `${LB}/backendAddressPools/{backendAddressPoolName}`,
    operationId: "LoadBalancerBackendAddressPools_Get",
  },
  { method: "GET", path: `${LB}/frontendIPConfigurations`, operationId: "LoadBalancerFrontendIPConfigurations_List" },
  {
    method: "GET",
    path: `${LB}/frontendIPConfigurations/{frontendIPConfigurationName}`,
    operationId: "LoadBalancerFrontendIPConfigurations_Get",
  },
  { method: "GET", path: `${LB}/inboundNatRules`, operationId: "InboundNatRules_List" },
  { method: "DELETE", path: `${LB}/inboundNatRules/{inboundNatRuleName}`, operationId: "InboundNatRules_Delete" },
  { method: "GET", path: `${LB}/inboundNatRules/{inboundNatRuleName}`, operationId: "InboundNatRules_Get" },
  {
    method: "PUT",
    path: `${LB}/inboundNatRules/{inboundNatRuleName}`,
    operationId: "InboundNatRules_CreateOrUpdate",
  },
  { method: "GET", path: `${LB}/loadBalancingRules`, operationId: "LoadBalancerLoadBalancingRules_List" },
  {
    method: "GET",
    path: `${LB}/loadBalancingRules/{loadBalancingRuleName}`,
    operationId: "LoadBalancerLoadBalancingRules_Get",
  },
  { method: "GET", path: `${LB}/networkInterfaces`, operationId: "LoadBalancerNetworkInterfaces_List" },
  { method: "GET", path: `${LB}/outboundRules`, operationId: "LoadBalancerOutboundRules_List" },
  { method: "GET", path: `${LB}/outboundRules/{outboundRuleName}`, operationId: "LoadBalancerOutboundRules_Get" },
  { method: "GET", path: `${LB}/probes`, operationId: "LoadBalancerProbes_List" },
  { method: "GET", path: `${LB}/probes/{probeName}`, operationId: "LoadBalancerProbes_Get" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Reference to another subresource. */
export interface SubResource {
  readonly id?: string;
}

/** Common Azure resource representation. */
export interface ResourceBase extends SubResource {
  readonly etag?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Tags object for patch operations. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** SKU of a load balancer. */
export interface LoadBalancerSku {
  readonly name?: "Basic" | "Standard";
}

/** Pool of backend IP addresses. */
export interface BackendAddressPool extends ResourceBase {
  readonly properties?: {
    readonly backendIPConfigurations?: readonly SubResource[];
    readonly loadBalancingRules?: readonly SubResource[];
    readonly outboundRule?: SubResource;
    readonly outboundRules?: readonly SubResource[];
    readonly provisioningState?: string;
  };
}

/** Frontend IP address of the load balancer. */
export interface FrontendIPConfiguration extends ResourceBase {
  readonly properties?: {
    readonly inboundNatPools?: readonly SubResource[];
    readonly inboundNatRules?: readonly SubResource[];
    readonly loadBalancingRules?: readonly SubResource[];
    readonly outboundRules?: readonly SubResource[];
    readonly privateIPAddress?: string;
    readonly privateIPAddressVersion?: "IPv4" | "IPv6";
    readonly privateIPAllocationMethod?: "Static" | "Dynamic";
    readonly provisioningState?: string;
    readonly publicIPAddress?: SubResource;
    readonly publicIPPrefix?: SubResource;
    readonly subnet?: SubResource;
  };
  readonly zones?: readonly string[];
}

/** Inbound NAT rule of the load balancer. */
export interface InboundNatRule extends ResourceBase {
  readonly properties?: {
    readonly backendIPConfiguration?: SubResource;
    readonly backendPort?: number;
    readonly enableFloatingIP?: boolean;
    readonly enableTcpReset?: boolean;
    readonly frontendIPConfiguration?: SubResource;
    readonly frontendPort?: number;
    readonly idleTimeoutInMinutes?: number;
    readonly protocol?: "Udp" | "Tcp" | "All";
    readonly provisioningState?: string;
  };
}

/** A load balancing rule for a load balancer. */
export interface LoadBalancingRule extends ResourceBase {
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
    readonly protocol?: "Udp" | "Tcp" | "All";
    readonly provisioningState?: string;
  };
}

/** Outbound rule of the load balancer. */
export interface OutboundRule extends ResourceBase {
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
export interface Probe extends ResourceBase {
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

/** Network interface attached to a load balancer backend pool. */
export interface NetworkInterface extends ResourceBase {
  readonly properties?: {
    readonly macAddress?: string;
    readonly primary?: boolean;
    readonly provisioningState?: string;
    readonly resourceGuid?: string;
    readonly virtualMachine?: SubResource;
  };
}

/** LoadBalancer resource. */
export interface LoadBalancer extends ResourceBase {
  readonly properties?: {
    readonly backendAddressPools?: readonly BackendAddressPool[];
    readonly frontendIPConfigurations?: readonly FrontendIPConfiguration[];
    readonly inboundNatPools?: readonly ResourceBase[];
    readonly inboundNatRules?: readonly InboundNatRule[];
    readonly loadBalancingRules?: readonly LoadBalancingRule[];
    readonly outboundRules?: readonly OutboundRule[];
    readonly probes?: readonly Probe[];
    readonly provisioningState?: string;
    readonly resourceGuid?: string;
  };
  readonly sku?: LoadBalancerSku;
}

/** Response for ListLoadBalancers API service call. */
export interface LoadBalancerListResult {
  readonly nextLink?: string;
  readonly value?: readonly LoadBalancer[];
}

/** Response for ListBackendAddressPool API service call. */
export interface LoadBalancerBackendAddressPoolListResult {
  readonly nextLink?: string;
  readonly value?: readonly BackendAddressPool[];
}

/** Response for ListFrontendIPConfiguration API service call. */
export interface LoadBalancerFrontendIPConfigurationListResult {
  readonly nextLink?: string;
  readonly value?: readonly FrontendIPConfiguration[];
}

/** Response for ListInboundNatRule API service call. */
export interface InboundNatRuleListResult {
  readonly nextLink?: string;
  readonly value?: readonly InboundNatRule[];
}

/** Response for ListLoadBalancingRule API service call. */
export interface LoadBalancerLoadBalancingRuleListResult {
  readonly nextLink?: string;
  readonly value?: readonly LoadBalancingRule[];
}

/** Response for ListOutboundRule API service call. */
export interface LoadBalancerOutboundRuleListResult {
  readonly nextLink?: string;
  readonly value?: readonly OutboundRule[];
}

/** Response for ListProbe API service call. */
export interface LoadBalancerProbeListResult {
  readonly nextLink?: string;
  readonly value?: readonly Probe[];
}

/** Response for the ListNetworkInterface API service call. */
export interface NetworkInterfaceListResult {
  readonly nextLink?: string;
  readonly value?: readonly NetworkInterface[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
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

/** Options addressing a whole subscription. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options addressing a resource group inside a subscription. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Options addressing one load balancer. */
export interface LoadBalancerParams extends ResourceGroupParams {
  loadBalancerName: string;
}

/** Options for `LoadBalancers_Get` (adds the `$expand` query parameter). */
export interface LoadBalancerGetParams extends LoadBalancerParams {
  expand?: string;
}

/** Options addressing one named child resource of a load balancer. */
export interface LoadBalancerChildParams extends LoadBalancerParams {
  name: string;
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
const DEFAULT_API_VERSION = "2019-06-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const LB_ROOT = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}";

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
 * const balancers = await client.loadBalancersListAll({ subscriptionId: "sub" });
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers` */
  async loadBalancersListAll(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<LoadBalancerListResult> {
    const path = `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.Network/loadBalancers`;
    return this.request<LoadBalancerListResult>("GET", path, this.version(params.apiVersion), undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers` */
  async loadBalancersList(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<LoadBalancerListResult> {
    const path = this.collectionPath("/providers/Microsoft.Network/loadBalancers", params);
    return this.request<LoadBalancerListResult>("GET", path, this.version(params.apiVersion), undefined, options);
  }

  /** `DELETE .../loadBalancers/{loadBalancerName}` */
  async loadBalancersDelete(params: LoadBalancerParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", this.itemPath("", params), this.version(params.apiVersion), undefined, options);
  }

  /** `GET .../loadBalancers/{loadBalancerName}` */
  async loadBalancersGet(
    params: LoadBalancerGetParams,
    options: RequestOptions = {}
  ): Promise<LoadBalancer> {
    return this.request<LoadBalancer>(
      "GET",
      this.itemPath("", params),
      this.version(params.apiVersion, { $expand: params.expand }),
      undefined,
      options
    );
  }

  /** `PUT .../loadBalancers/{loadBalancerName}` */
  async loadBalancersCreateOrUpdate(
    params: LoadBalancerParams,
    body: LoadBalancer,
    options: RequestOptions = {}
  ): Promise<LoadBalancer> {
    return this.request<LoadBalancer>("PUT", this.itemPath("", params), this.version(params.apiVersion), body, options);
  }

  /** `PATCH .../loadBalancers/{loadBalancerName}` */
  async loadBalancersUpdateTags(
    params: LoadBalancerParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<LoadBalancer> {
    return this.request<LoadBalancer>("PATCH", this.itemPath("", params), this.version(params.apiVersion), body, options);
  }

  /** `GET .../loadBalancers/{loadBalancerName}/backendAddressPools` */
  async loadBalancerBackendAddressPoolsList(
    params: LoadBalancerParams,
    options: RequestOptions = {}
  ): Promise<LoadBalancerBackendAddressPoolListResult> {
    return this.request<LoadBalancerBackendAddressPoolListResult>(
      "GET",
      this.itemPath("/backendAddressPools", params),
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../backendAddressPools/{backendAddressPoolName}` */
  async loadBalancerBackendAddressPoolsGet(
    params: LoadBalancerChildParams,
    options: RequestOptions = {}
  ): Promise<BackendAddressPool> {
    return this.request<BackendAddressPool>(
      "GET",
      this.childPath("/backendAddressPools", params),
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/frontendIPConfigurations` */
  async loadBalancerFrontendIPConfigurationsList(
    params: LoadBalancerParams,
    options: RequestOptions = {}
  ): Promise<LoadBalancerFrontendIPConfigurationListResult> {
    return this.request<LoadBalancerFrontendIPConfigurationListResult>(
      "GET",
      this.itemPath("/frontendIPConfigurations", params),
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../frontendIPConfigurations/{frontendIPConfigurationName}` */
  async loadBalancerFrontendIPConfigurationsGet(
    params: LoadBalancerChildParams,
    options: RequestOptions = {}
  ): Promise<FrontendIPConfiguration> {
    return this.request<FrontendIPConfiguration>(
      "GET",
      this.childPath("/frontendIPConfigurations", params),
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/inboundNatRules` */
  async inboundNatRulesList(
    params: LoadBalancerParams,
    options: RequestOptions = {}
  ): Promise<InboundNatRuleListResult> {
    return this.request<InboundNatRuleListResult>(
      "GET",
      this.itemPath("/inboundNatRules", params),
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `DELETE .../inboundNatRules/{inboundNatRuleName}` */
  async inboundNatRulesDelete(params: LoadBalancerChildParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.childPath("/inboundNatRules", params),
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../inboundNatRules/{inboundNatRuleName}` */
  async inboundNatRulesGet(
    params: LoadBalancerChildParams,
    options: RequestOptions = {}
  ): Promise<InboundNatRule> {
    return this.request<InboundNatRule>(
      "GET",
      this.childPath("/inboundNatRules", params),
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `PUT .../inboundNatRules/{inboundNatRuleName}` */
  async inboundNatRulesCreateOrUpdate(
    params: LoadBalancerChildParams,
    body: InboundNatRule,
    options: RequestOptions = {}
  ): Promise<InboundNatRule> {
    return this.request<InboundNatRule>(
      "PUT",
      this.childPath("/inboundNatRules", params),
      this.version(params.apiVersion),
      body,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/loadBalancingRules` */
  async loadBalancerLoadBalancingRulesList(
    params: LoadBalancerParams,
    options: RequestOptions = {}
  ): Promise<LoadBalancerLoadBalancingRuleListResult> {
    return this.request<LoadBalancerLoadBalancingRuleListResult>(
      "GET",
      this.itemPath("/loadBalancingRules", params),
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../loadBalancingRules/{loadBalancingRuleName}` */
  async loadBalancerLoadBalancingRulesGet(
    params: LoadBalancerChildParams,
    options: RequestOptions = {}
  ): Promise<LoadBalancingRule> {
    return this.request<LoadBalancingRule>(
      "GET",
      this.childPath("/loadBalancingRules", params),
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/networkInterfaces` */
  async loadBalancerNetworkInterfacesList(
    params: LoadBalancerParams,
    options: RequestOptions = {}
  ): Promise<NetworkInterfaceListResult> {
    return this.request<NetworkInterfaceListResult>(
      "GET",
      this.itemPath("/networkInterfaces", params),
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/outboundRules` */
  async loadBalancerOutboundRulesList(
    params: LoadBalancerParams,
    options: RequestOptions = {}
  ): Promise<LoadBalancerOutboundRuleListResult> {
    return this.request<LoadBalancerOutboundRuleListResult>(
      "GET",
      this.itemPath("/outboundRules", params),
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../outboundRules/{outboundRuleName}` */
  async loadBalancerOutboundRulesGet(
    params: LoadBalancerChildParams,
    options: RequestOptions = {}
  ): Promise<OutboundRule> {
    return this.request<OutboundRule>(
      "GET",
      this.childPath("/outboundRules", params),
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/probes` */
  async loadBalancerProbesList(
    params: LoadBalancerParams,
    options: RequestOptions = {}
  ): Promise<LoadBalancerProbeListResult> {
    return this.request<LoadBalancerProbeListResult>(
      "GET",
      this.itemPath("/probes", params),
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../probes/{probeName}` */
  async loadBalancerProbesGet(
    params: LoadBalancerChildParams,
    options: RequestOptions = {}
  ): Promise<Probe> {
    return this.request<Probe>(
      "GET",
      this.childPath("/probes", params),
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  private version(apiVersion?: string, extra?: Record<string, QueryValue>): Record<string, QueryValue> {
    return { "api-version": apiVersion ?? this.apiVersion, ...extra };
  }

  private collectionPath(suffix: string, params: ResourceGroupParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      suffix
    );
  }

  private itemPath(suffix: string, params: LoadBalancerParams): string {
    return (
      this.collectionPath("/providers/Microsoft.Network/loadBalancers", params) +
      `/${encodeSegment(params.loadBalancerName, "loadBalancerName")}` +
      suffix
    );
  }

  private childPath(suffix: string, params: LoadBalancerChildParams): string {
    return `${this.itemPath(suffix, params)}/${encodeSegment(params.name, `name for ${suffix}`)}`;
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
