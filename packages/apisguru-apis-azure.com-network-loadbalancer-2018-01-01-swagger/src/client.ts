/**
 * Zero-dependency TypeScript SDK for the Azure Network load balancer API
 * (`apisguru-apis-azure.com-network-loadbalancer-2018-01-01-swagger`).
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

/** JSON value accepted in request bodies. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Arbitrary JSON object payload. */
export interface JsonObject {
  [key: string]: JsonValue;
}

/** Common Azure resource envelope shared by every load balancer sub-resource. */
export interface AzureResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly etag?: string;
  readonly tags?: Record<string, string>;
  readonly properties?: JsonObject;
  readonly sku?: JsonObject;
  readonly zones?: string[];
}

/** Load balancer resource. */
export type LoadBalancer = AzureResource;

/** Backend address pool of a load balancer. */
export type BackendAddressPool = AzureResource;

/** Frontend IP configuration of a load balancer. */
export type FrontendIPConfiguration = AzureResource;

/** Inbound NAT rule of a load balancer. */
export type InboundNatRule = AzureResource;

/** Load balancing rule of a load balancer. */
export type LoadBalancingRule = AzureResource;

/** Health probe of a load balancer. */
export type Probe = AzureResource;

/** Network interface attached to a load balancer backend pool. */
export type NetworkInterface = AzureResource;

/** Pageable list envelope returned by Azure network list operations. */
export interface ListResult<T> {
  readonly value?: T[];
  readonly nextLink?: string;
}

/** List of load balancers. */
export type LoadBalancerListResult = ListResult<LoadBalancer>;

/** List of backend address pools. */
export type BackendAddressPoolListResult = ListResult<BackendAddressPool>;

/** List of frontend IP configurations. */
export type FrontendIPConfigurationListResult = ListResult<FrontendIPConfiguration>;

/** List of inbound NAT rules. */
export type InboundNatRuleListResult = ListResult<InboundNatRule>;

/** List of load balancing rules. */
export type LoadBalancingRuleListResult = ListResult<LoadBalancingRule>;

/** List of probes. */
export type ProbeListResult = ListResult<Probe>;

/** List of network interfaces. */
export type NetworkInterfaceListResult = ListResult<NetworkInterface>;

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

/** Parameters addressing a subscription. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Parameters addressing a resource group. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Parameters addressing one load balancer. */
export interface LoadBalancerParams extends ResourceGroupParams {
  loadBalancerName: string;
}

/** Parameters addressing one named load balancer sub-resource. */
export interface SubResourceParams extends LoadBalancerParams {
  name: string;
}

/** Parameters of `LoadBalancers_Get` and `InboundNatRules_Get`. */
export interface ExpandableParams extends LoadBalancerParams {
  expand?: string;
}

/** Parameters of `LoadBalancers_UpdateTags`. */
export interface UpdateTagsParams extends LoadBalancerParams {
  tags: Record<string, string>;
}

/** Parameters of `LoadBalancers_CreateOrUpdate`. */
export interface CreateOrUpdateParams extends LoadBalancerParams {
  body: LoadBalancer;
}

/** Parameters of `InboundNatRules_CreateOrUpdate`. */
export interface InboundNatRuleCreateOrUpdateParams extends SubResourceParams {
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
const DEFAULT_API_VERSION = "2018-01-01";
const PROVIDER_PATH = "/providers/Microsoft.Network/loadBalancers";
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
    return JSON.parse(text) as unknown;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function loadBalancerBase(subscriptionId: string, resourceGroupName: string): string {
  return (
    `/subscriptions/${encodeSegment(subscriptionId, "subscriptionId")}` +
    `/resourceGroups/${encodeSegment(resourceGroupName, "resourceGroupName")}${PROVIDER_PATH}`
  );
}

function loadBalancerPath(subscriptionId: string, resourceGroupName: string, name: string): string {
  return `${loadBalancerBase(subscriptionId, resourceGroupName)}/${encodeSegment(name, "loadBalancerName")}`;
}

/**
 * Typed client for the Azure Network load balancer API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const page = await client.loadBalancersListAll({ subscriptionId: "subid" });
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers`. */
  async loadBalancersListAll(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<LoadBalancerListResult> {
    const path = `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}${PROVIDER_PATH}`;
    return this.request<LoadBalancerListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers`. */
  async loadBalancersList(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<LoadBalancerListResult> {
    return this.request<LoadBalancerListResult>(
      "GET",
      loadBalancerBase(params.subscriptionId, params.resourceGroupName),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE .../loadBalancers/{loadBalancerName}`. */
  async loadBalancersDelete(params: LoadBalancerParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      loadBalancerPath(params.subscriptionId, params.resourceGroupName, params.loadBalancerName),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}`. */
  async loadBalancersGet(
    params: ExpandableParams,
    options: RequestOptions = {}
  ): Promise<LoadBalancer> {
    return this.request<LoadBalancer>(
      "GET",
      loadBalancerPath(params.subscriptionId, params.resourceGroupName, params.loadBalancerName),
      { "api-version": params.apiVersion ?? this.apiVersion, $expand: params.expand },
      undefined,
      options
    );
  }

  /** `PATCH .../loadBalancers/{loadBalancerName}` (tag update). */
  async loadBalancersUpdateTags(
    params: UpdateTagsParams,
    options: RequestOptions = {}
  ): Promise<LoadBalancer> {
    return this.request<LoadBalancer>(
      "PATCH",
      loadBalancerPath(params.subscriptionId, params.resourceGroupName, params.loadBalancerName),
      { "api-version": params.apiVersion ?? this.apiVersion },
      { tags: params.tags },
      options
    );
  }

  /** `PUT .../loadBalancers/{loadBalancerName}`. */
  async loadBalancersCreateOrUpdate(
    params: CreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<LoadBalancer> {
    return this.request<LoadBalancer>(
      "PUT",
      loadBalancerPath(params.subscriptionId, params.resourceGroupName, params.loadBalancerName),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/backendAddressPools`. */
  async loadBalancerBackendAddressPoolsList(
    params: LoadBalancerParams,
    options: RequestOptions = {}
  ): Promise<BackendAddressPoolListResult> {
    return this.request<BackendAddressPoolListResult>(
      "GET",
      `${loadBalancerPath(params.subscriptionId, params.resourceGroupName, params.loadBalancerName)}/backendAddressPools`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/backendAddressPools/{backendAddressPoolName}`. */
  async loadBalancerBackendAddressPoolsGet(
    params: SubResourceParams,
    options: RequestOptions = {}
  ): Promise<BackendAddressPool> {
    return this.request<BackendAddressPool>(
      "GET",
      `${loadBalancerPath(params.subscriptionId, params.resourceGroupName, params.loadBalancerName)}` +
        `/backendAddressPools/${encodeSegment(params.name, "backendAddressPoolName")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/frontendIPConfigurations`. */
  async loadBalancerFrontendIPConfigurationsList(
    params: LoadBalancerParams,
    options: RequestOptions = {}
  ): Promise<FrontendIPConfigurationListResult> {
    return this.request<FrontendIPConfigurationListResult>(
      "GET",
      `${loadBalancerPath(params.subscriptionId, params.resourceGroupName, params.loadBalancerName)}/frontendIPConfigurations`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/frontendIPConfigurations/{frontendIPConfigurationName}`. */
  async loadBalancerFrontendIPConfigurationsGet(
    params: SubResourceParams,
    options: RequestOptions = {}
  ): Promise<FrontendIPConfiguration> {
    return this.request<FrontendIPConfiguration>(
      "GET",
      `${loadBalancerPath(params.subscriptionId, params.resourceGroupName, params.loadBalancerName)}` +
        `/frontendIPConfigurations/${encodeSegment(params.name, "frontendIPConfigurationName")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/inboundNatRules`. */
  async inboundNatRulesList(
    params: LoadBalancerParams,
    options: RequestOptions = {}
  ): Promise<InboundNatRuleListResult> {
    return this.request<InboundNatRuleListResult>(
      "GET",
      `${loadBalancerPath(params.subscriptionId, params.resourceGroupName, params.loadBalancerName)}/inboundNatRules`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE .../loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}`. */
  async inboundNatRulesDelete(params: SubResourceParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      `${loadBalancerPath(params.subscriptionId, params.resourceGroupName, params.loadBalancerName)}` +
        `/inboundNatRules/${encodeSegment(params.name, "inboundNatRuleName")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}`. */
  async inboundNatRulesGet(
    params: SubResourceParams & { expand?: string },
    options: RequestOptions = {}
  ): Promise<InboundNatRule> {
    return this.request<InboundNatRule>(
      "GET",
      `${loadBalancerPath(params.subscriptionId, params.resourceGroupName, params.loadBalancerName)}` +
        `/inboundNatRules/${encodeSegment(params.name, "inboundNatRuleName")}`,
      { "api-version": params.apiVersion ?? this.apiVersion, $expand: params.expand },
      undefined,
      options
    );
  }

  /** `PUT .../loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}`. */
  async inboundNatRulesCreateOrUpdate(
    params: InboundNatRuleCreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<InboundNatRule> {
    return this.request<InboundNatRule>(
      "PUT",
      `${loadBalancerPath(params.subscriptionId, params.resourceGroupName, params.loadBalancerName)}` +
        `/inboundNatRules/${encodeSegment(params.name, "inboundNatRuleName")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/loadBalancingRules`. */
  async loadBalancerLoadBalancingRulesList(
    params: LoadBalancerParams,
    options: RequestOptions = {}
  ): Promise<LoadBalancingRuleListResult> {
    return this.request<LoadBalancingRuleListResult>(
      "GET",
      `${loadBalancerPath(params.subscriptionId, params.resourceGroupName, params.loadBalancerName)}/loadBalancingRules`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/loadBalancingRules/{loadBalancingRuleName}`. */
  async loadBalancerLoadBalancingRulesGet(
    params: SubResourceParams,
    options: RequestOptions = {}
  ): Promise<LoadBalancingRule> {
    return this.request<LoadBalancingRule>(
      "GET",
      `${loadBalancerPath(params.subscriptionId, params.resourceGroupName, params.loadBalancerName)}` +
        `/loadBalancingRules/${encodeSegment(params.name, "loadBalancingRuleName")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/networkInterfaces`. */
  async loadBalancerNetworkInterfacesList(
    params: LoadBalancerParams,
    options: RequestOptions = {}
  ): Promise<NetworkInterfaceListResult> {
    return this.request<NetworkInterfaceListResult>(
      "GET",
      `${loadBalancerPath(params.subscriptionId, params.resourceGroupName, params.loadBalancerName)}/networkInterfaces`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/probes`. */
  async loadBalancerProbesList(
    params: LoadBalancerParams,
    options: RequestOptions = {}
  ): Promise<ProbeListResult> {
    return this.request<ProbeListResult>(
      "GET",
      `${loadBalancerPath(params.subscriptionId, params.resourceGroupName, params.loadBalancerName)}/probes`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/probes/{probeName}`. */
  async loadBalancerProbesGet(
    params: SubResourceParams,
    options: RequestOptions = {}
  ): Promise<Probe> {
    return this.request<Probe>(
      "GET",
      `${loadBalancerPath(params.subscriptionId, params.resourceGroupName, params.loadBalancerName)}` +
        `/probes/${encodeSegment(params.name, "probeName")}`,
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
