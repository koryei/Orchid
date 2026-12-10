/**
 * Zero-dependency TypeScript SDK for the Azure Network load balancer API
 * (`apisguru-apis-azure.com-network-loadbalancer-2018-04-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const LB_COLLECTION = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers";
const LB_GROUP_COLLECTION =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers";
const LB_ITEM = `${LB_GROUP_COLLECTION}/{loadBalancerName}`;
const BACKEND_POOLS = `${LB_ITEM}/backendAddressPools`;
const FRONTEND_IPS = `${LB_ITEM}/frontendIPConfigurations`;
const INBOUND_NAT_RULES = `${LB_ITEM}/inboundNatRules`;
const LOAD_BALANCING_RULES = `${LB_ITEM}/loadBalancingRules`;
const NETWORK_INTERFACES = `${LB_ITEM}/networkInterfaces`;
const PROBES = `${LB_ITEM}/probes`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: LB_COLLECTION, operationId: "LoadBalancers_ListAll" },
  { method: "GET", path: LB_GROUP_COLLECTION, operationId: "LoadBalancers_List" },
  { method: "DELETE", path: LB_ITEM, operationId: "LoadBalancers_Delete" },
  { method: "GET", path: LB_ITEM, operationId: "LoadBalancers_Get" },
  { method: "PATCH", path: LB_ITEM, operationId: "LoadBalancers_UpdateTags" },
  { method: "PUT", path: LB_ITEM, operationId: "LoadBalancers_CreateOrUpdate" },
  { method: "GET", path: BACKEND_POOLS, operationId: "LoadBalancerBackendAddressPools_List" },
  { method: "GET", path: `${BACKEND_POOLS}/{backendAddressPoolName}`, operationId: "LoadBalancerBackendAddressPools_Get" },
  { method: "GET", path: FRONTEND_IPS, operationId: "LoadBalancerFrontendIPConfigurations_List" },
  { method: "GET", path: `${FRONTEND_IPS}/{frontendIPConfigurationName}`, operationId: "LoadBalancerFrontendIPConfigurations_Get" },
  { method: "GET", path: INBOUND_NAT_RULES, operationId: "InboundNatRules_List" },
  { method: "DELETE", path: `${INBOUND_NAT_RULES}/{inboundNatRuleName}`, operationId: "InboundNatRules_Delete" },
  { method: "GET", path: `${INBOUND_NAT_RULES}/{inboundNatRuleName}`, operationId: "InboundNatRules_Get" },
  { method: "PUT", path: `${INBOUND_NAT_RULES}/{inboundNatRuleName}`, operationId: "InboundNatRules_CreateOrUpdate" },
  { method: "GET", path: LOAD_BALANCING_RULES, operationId: "LoadBalancerLoadBalancingRules_List" },
  { method: "GET", path: `${LOAD_BALANCING_RULES}/{loadBalancingRuleName}`, operationId: "LoadBalancerLoadBalancingRules_Get" },
  { method: "GET", path: NETWORK_INTERFACES, operationId: "LoadBalancerNetworkInterfaces_List" },
  { method: "GET", path: PROBES, operationId: "LoadBalancerProbes_List" },
  { method: "GET", path: `${PROBES}/{probeName}`, operationId: "LoadBalancerProbes_Get" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Common ARM resource envelope shared by every load balancer sub-resource. */
export interface AzureResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly etag?: string;
  readonly location?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly properties?: Readonly<Record<string, unknown>>;
}

/** SKU of a load balancer. */
export interface LoadBalancerSku {
  readonly name?: "Basic" | "Standard";
}

/** LoadBalancer resource. */
export interface LoadBalancer extends AzureResource {
  readonly sku?: LoadBalancerSku;
}

/** Tags-only payload accepted by `PATCH` on a load balancer. */
export interface TagsObject {
  readonly tags?: Readonly<Record<string, string>>;
}

/** Generic ARM paged list response. */
export interface ResourceListResult<T> {
  readonly value?: readonly T[];
  readonly nextLink?: string;
}

export type LoadBalancerListResult = ResourceListResult<LoadBalancer>;
export type BackendAddressPool = AzureResource;
export type LoadBalancerBackendAddressPoolListResult = ResourceListResult<BackendAddressPool>;
export type FrontendIPConfiguration = AzureResource;
export type LoadBalancerFrontendIPConfigurationListResult = ResourceListResult<FrontendIPConfiguration>;
export type InboundNatRule = AzureResource;
export type InboundNatRuleListResult = ResourceListResult<InboundNatRule>;
export type LoadBalancingRule = AzureResource;
export type LoadBalancerLoadBalancingRuleListResult = ResourceListResult<LoadBalancingRule>;
export type NetworkInterface = AzureResource;
export type NetworkInterfaceListResult = ResourceListResult<NetworkInterface>;
export type Probe = AzureResource;
export type LoadBalancerProbeListResult = ResourceListResult<Probe>;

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

/** Path parameters shared by every load balancer scoped operation. */
export interface LoadBalancerParams {
  subscriptionId: string;
  resourceGroupName: string;
  loadBalancerName: string;
  apiVersion?: string;
}

/** Path parameters for the subscription-wide collection. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Path parameters for the resource-group scoped collection. */
export interface ResourceGroupParams {
  subscriptionId: string;
  resourceGroupName: string;
  apiVersion?: string;
}

/** Path parameters for a named load balancer child resource. */
export interface ChildResourceParams extends LoadBalancerParams {
  resourceName: string;
}

/** Parameters accepted by `LoadBalancers_Get`. */
export interface LoadBalancerGetParams extends LoadBalancerParams {
  expand?: string;
}

/** Parameters accepted by `InboundNatRules_Get`. */
export interface InboundNatRuleGetParams extends ChildResourceParams {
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-04-01";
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
 * Typed client for the Azure Network load balancer API.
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
    this.fetchFn = options.fetch ?? ((input, init) => globalThis.fetch(input, init));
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
    return this.request<LoadBalancerListResult>("GET", path, this.versionQuery(params.apiVersion), undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers` */
  async loadBalancersList(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<LoadBalancerListResult> {
    return this.request<LoadBalancerListResult>(
      "GET",
      this.groupCollection(params),
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `DELETE .../loadBalancers/{loadBalancerName}` */
  async loadBalancersDelete(params: LoadBalancerParams, options: RequestOptions = {}): Promise<void> {
    await this.request<void>("DELETE", this.lbPath(params), this.versionQuery(params.apiVersion), undefined, options);
  }

  /** `GET .../loadBalancers/{loadBalancerName}` */
  async loadBalancersGet(
    params: LoadBalancerGetParams,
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

  /** `PATCH .../loadBalancers/{loadBalancerName}` */
  async loadBalancersUpdateTags(
    params: LoadBalancerParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<LoadBalancer> {
    return this.request<LoadBalancer>("PATCH", this.lbPath(params), this.versionQuery(params.apiVersion), body, options);
  }

  /** `PUT .../loadBalancers/{loadBalancerName}` */
  async loadBalancersCreateOrUpdate(
    params: LoadBalancerParams,
    body: LoadBalancer,
    options: RequestOptions = {}
  ): Promise<LoadBalancer> {
    return this.request<LoadBalancer>("PUT", this.lbPath(params), this.versionQuery(params.apiVersion), body, options);
  }

  /** `GET .../loadBalancers/{loadBalancerName}/backendAddressPools` */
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

  /** `GET .../loadBalancers/{loadBalancerName}/backendAddressPools/{backendAddressPoolName}` */
  async loadBalancerBackendAddressPoolsGet(
    params: ChildResourceParams,
    options: RequestOptions = {}
  ): Promise<BackendAddressPool> {
    return this.request<BackendAddressPool>(
      "GET",
      this.childPath(params, "backendAddressPools"),
      this.versionQuery(params.apiVersion),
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
      `${this.lbPath(params)}/frontendIPConfigurations`,
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/frontendIPConfigurations/{frontendIPConfigurationName}` */
  async loadBalancerFrontendIPConfigurationsGet(
    params: ChildResourceParams,
    options: RequestOptions = {}
  ): Promise<FrontendIPConfiguration> {
    return this.request<FrontendIPConfiguration>(
      "GET",
      this.childPath(params, "frontendIPConfigurations"),
      this.versionQuery(params.apiVersion),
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
      `${this.lbPath(params)}/inboundNatRules`,
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `DELETE .../loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}` */
  async inboundNatRulesDelete(params: ChildResourceParams, options: RequestOptions = {}): Promise<void> {
    await this.request<void>(
      "DELETE",
      this.childPath(params, "inboundNatRules"),
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}` */
  async inboundNatRulesGet(
    params: InboundNatRuleGetParams,
    options: RequestOptions = {}
  ): Promise<InboundNatRule> {
    return this.request<InboundNatRule>(
      "GET",
      this.childPath(params, "inboundNatRules"),
      { ...this.versionQuery(params.apiVersion), $expand: params.expand },
      undefined,
      options
    );
  }

  /** `PUT .../loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}` */
  async inboundNatRulesCreateOrUpdate(
    params: ChildResourceParams,
    body: InboundNatRule,
    options: RequestOptions = {}
  ): Promise<InboundNatRule> {
    return this.request<InboundNatRule>(
      "PUT",
      this.childPath(params, "inboundNatRules"),
      this.versionQuery(params.apiVersion),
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
      `${this.lbPath(params)}/loadBalancingRules`,
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/loadBalancingRules/{loadBalancingRuleName}` */
  async loadBalancerLoadBalancingRulesGet(
    params: ChildResourceParams,
    options: RequestOptions = {}
  ): Promise<LoadBalancingRule> {
    return this.request<LoadBalancingRule>(
      "GET",
      this.childPath(params, "loadBalancingRules"),
      this.versionQuery(params.apiVersion),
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
      `${this.lbPath(params)}/networkInterfaces`,
      this.versionQuery(params.apiVersion),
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
      `${this.lbPath(params)}/probes`,
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/probes/{probeName}` */
  async loadBalancerProbesGet(params: ChildResourceParams, options: RequestOptions = {}): Promise<Probe> {
    return this.request<Probe>(
      "GET",
      this.childPath(params, "probes"),
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  private versionQuery(apiVersion?: string): Record<string, QueryValue> {
    return { "api-version": apiVersion ?? this.apiVersion };
  }

  private groupCollection(params: ResourceGroupParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Network/loadBalancers"
    );
  }

  private lbPath(params: LoadBalancerParams): string {
    return `${this.groupCollection(params)}/${encodeSegment(params.loadBalancerName, "loadBalancerName")}`;
  }

  private childPath(params: ChildResourceParams, collection: string): string {
    return `${this.lbPath(params)}/${collection}/${encodeSegment(params.resourceName, "resourceName")}`;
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
