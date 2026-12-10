/**
 * Zero-dependency TypeScript SDK for the Azure Network Management load
 * balancer API
 * (`apisguru-apis-azure.com-network-loadbalancer-2019-07-01-swagger`).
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

/** Any JSON-compatible value returned by the API. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** A JSON object payload. */
export type JsonObject = { [key: string]: JsonValue };

/** The current provisioning state of an Azure resource. */
export type ProvisioningState = "Succeeded" | "Updating" | "Deleting" | "Failed";

/** Reference to another subresource. */
export interface ResourceReference {
  readonly id?: string;
}

/** Common resource representation shared by Azure subresources. */
export interface AzureResource extends ResourceReference {
  readonly name?: string;
  readonly type?: string;
  readonly etag?: string;
  readonly location?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly properties?: JsonObject;
}

/** SKU of a load balancer. */
export interface LoadBalancerSku {
  readonly name?: string;
}

/** LoadBalancer resource. */
export interface LoadBalancer extends AzureResource {
  readonly sku?: LoadBalancerSku;
}

/** Tags object for patch operations. */
export interface TagsObject {
  readonly tags?: Readonly<Record<string, string>>;
}

/** Pool of backend IP addresses. */
export type BackendAddressPool = AzureResource;

/** Frontend IP address of the load balancer. */
export type FrontendIPConfiguration = AzureResource;

/** Inbound NAT rule of the load balancer. */
export type InboundNatRule = AzureResource;

/** A load balancing rule for a load balancer. */
export type LoadBalancingRule = AzureResource;

/** Outbound rule of the load balancer. */
export type OutboundRule = AzureResource;

/** A load balancer probe. */
export type Probe = AzureResource;

/** A network interface attached to a load balancer. */
export type NetworkInterface = AzureResource;

/** Pageable list result envelope used by every list operation. */
export interface ListResult<T> {
  readonly value?: readonly T[];
  readonly nextLink?: string;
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

/** Parameters shared by subscription-scoped operations. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Parameters shared by resource-group-scoped operations. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Parameters shared by load-balancer-scoped operations. */
export interface LoadBalancerParams extends ResourceGroupParams {
  loadBalancerName: string;
}

/** Parameters of `LoadBalancerBackendAddressPools_Get`. */
export interface BackendAddressPoolParams extends LoadBalancerParams {
  backendAddressPoolName: string;
}

/** Parameters of `LoadBalancerFrontendIPConfigurations_Get`. */
export interface FrontendIPConfigurationParams extends LoadBalancerParams {
  frontendIPConfigurationName: string;
}

/** Parameters of the inbound NAT rule operations. */
export interface InboundNatRuleParams extends LoadBalancerParams {
  inboundNatRuleName: string;
}

/** Parameters of `LoadBalancerLoadBalancingRules_Get`. */
export interface LoadBalancingRuleParams extends LoadBalancerParams {
  loadBalancingRuleName: string;
}

/** Parameters of `LoadBalancerOutboundRules_Get`. */
export interface OutboundRuleParams extends LoadBalancerParams {
  outboundRuleName: string;
}

/** Parameters of `LoadBalancerProbes_Get`. */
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
const DEFAULT_API_VERSION = "2019-07-01";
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

function subscriptionPath(params: SubscriptionParams): string {
  return `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}`;
}

function loadBalancerPath(params: LoadBalancerParams): string {
  const group = encodeSegment(params.resourceGroupName, "resourceGroupName");
  const name = encodeSegment(params.loadBalancerName, "loadBalancerName");
  return `${subscriptionPath(params)}/resourceGroups/${group}/providers/Microsoft.Network/loadBalancers/${name}`;
}

/**
 * Typed client for the Azure Network Management load balancer API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const page = await client.loadBalancersList({ subscriptionId: "subid", resourceGroupName: "rg1" });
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
  ): Promise<ListResult<LoadBalancer>> {
    const path = `${subscriptionPath(params)}/providers/Microsoft.Network/loadBalancers`;
    return this.request<ListResult<LoadBalancer>>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers` */
  async loadBalancersList(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ListResult<LoadBalancer>> {
    const path = `${subscriptionPath(params)}/resourceGroups/${encodeSegment(
      params.resourceGroupName,
      "resourceGroupName"
    )}/providers/Microsoft.Network/loadBalancers`;
    return this.request<ListResult<LoadBalancer>>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE .../loadBalancers/{loadBalancerName}` */
  async loadBalancersDelete(params: LoadBalancerParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      loadBalancerPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}` */
  async loadBalancersGet(
    params: LoadBalancerParams & { expand?: string },
    options: RequestOptions = {}
  ): Promise<LoadBalancer> {
    return this.request<LoadBalancer>(
      "GET",
      loadBalancerPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion, $expand: params.expand },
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
    return this.request<LoadBalancer>(
      "PATCH",
      loadBalancerPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `PUT .../loadBalancers/{loadBalancerName}` */
  async loadBalancersCreateOrUpdate(
    params: LoadBalancerParams,
    body: LoadBalancer,
    options: RequestOptions = {}
  ): Promise<LoadBalancer> {
    return this.request<LoadBalancer>(
      "PUT",
      loadBalancerPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/backendAddressPools` */
  async loadBalancerBackendAddressPoolsList(
    params: LoadBalancerParams,
    options: RequestOptions = {}
  ): Promise<ListResult<BackendAddressPool>> {
    return this.request<ListResult<BackendAddressPool>>(
      "GET",
      `${loadBalancerPath(params)}/backendAddressPools`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/backendAddressPools/{backendAddressPoolName}` */
  async loadBalancerBackendAddressPoolsGet(
    params: BackendAddressPoolParams,
    options: RequestOptions = {}
  ): Promise<BackendAddressPool> {
    const path = `${loadBalancerPath(params)}/backendAddressPools/${encodeSegment(
      params.backendAddressPoolName,
      "backendAddressPoolName"
    )}`;
    return this.request<BackendAddressPool>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/frontendIPConfigurations` */
  async loadBalancerFrontendIPConfigurationsList(
    params: LoadBalancerParams,
    options: RequestOptions = {}
  ): Promise<ListResult<FrontendIPConfiguration>> {
    return this.request<ListResult<FrontendIPConfiguration>>(
      "GET",
      `${loadBalancerPath(params)}/frontendIPConfigurations`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/frontendIPConfigurations/{frontendIPConfigurationName}` */
  async loadBalancerFrontendIPConfigurationsGet(
    params: FrontendIPConfigurationParams,
    options: RequestOptions = {}
  ): Promise<FrontendIPConfiguration> {
    const path = `${loadBalancerPath(params)}/frontendIPConfigurations/${encodeSegment(
      params.frontendIPConfigurationName,
      "frontendIPConfigurationName"
    )}`;
    return this.request<FrontendIPConfiguration>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/inboundNatRules` */
  async inboundNatRulesList(
    params: LoadBalancerParams,
    options: RequestOptions = {}
  ): Promise<ListResult<InboundNatRule>> {
    return this.request<ListResult<InboundNatRule>>(
      "GET",
      `${loadBalancerPath(params)}/inboundNatRules`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE .../loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}` */
  async inboundNatRulesDelete(params: InboundNatRuleParams, options: RequestOptions = {}): Promise<void> {
    const path = `${loadBalancerPath(params)}/inboundNatRules/${encodeSegment(
      params.inboundNatRuleName,
      "inboundNatRuleName"
    )}`;
    return this.request<void>(
      "DELETE",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}` */
  async inboundNatRulesGet(
    params: InboundNatRuleParams & { expand?: string },
    options: RequestOptions = {}
  ): Promise<InboundNatRule> {
    const path = `${loadBalancerPath(params)}/inboundNatRules/${encodeSegment(
      params.inboundNatRuleName,
      "inboundNatRuleName"
    )}`;
    return this.request<InboundNatRule>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion, $expand: params.expand },
      undefined,
      options
    );
  }

  /** `PUT .../loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}` */
  async inboundNatRulesCreateOrUpdate(
    params: InboundNatRuleParams,
    body: InboundNatRule,
    options: RequestOptions = {}
  ): Promise<InboundNatRule> {
    const path = `${loadBalancerPath(params)}/inboundNatRules/${encodeSegment(
      params.inboundNatRuleName,
      "inboundNatRuleName"
    )}`;
    return this.request<InboundNatRule>(
      "PUT",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/loadBalancingRules` */
  async loadBalancerLoadBalancingRulesList(
    params: LoadBalancerParams,
    options: RequestOptions = {}
  ): Promise<ListResult<LoadBalancingRule>> {
    return this.request<ListResult<LoadBalancingRule>>(
      "GET",
      `${loadBalancerPath(params)}/loadBalancingRules`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/loadBalancingRules/{loadBalancingRuleName}` */
  async loadBalancerLoadBalancingRulesGet(
    params: LoadBalancingRuleParams,
    options: RequestOptions = {}
  ): Promise<LoadBalancingRule> {
    const path = `${loadBalancerPath(params)}/loadBalancingRules/${encodeSegment(
      params.loadBalancingRuleName,
      "loadBalancingRuleName"
    )}`;
    return this.request<LoadBalancingRule>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/networkInterfaces` */
  async loadBalancerNetworkInterfacesList(
    params: LoadBalancerParams,
    options: RequestOptions = {}
  ): Promise<ListResult<NetworkInterface>> {
    return this.request<ListResult<NetworkInterface>>(
      "GET",
      `${loadBalancerPath(params)}/networkInterfaces`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/outboundRules` */
  async loadBalancerOutboundRulesList(
    params: LoadBalancerParams,
    options: RequestOptions = {}
  ): Promise<ListResult<OutboundRule>> {
    return this.request<ListResult<OutboundRule>>(
      "GET",
      `${loadBalancerPath(params)}/outboundRules`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/outboundRules/{outboundRuleName}` */
  async loadBalancerOutboundRulesGet(
    params: OutboundRuleParams,
    options: RequestOptions = {}
  ): Promise<OutboundRule> {
    const path = `${loadBalancerPath(params)}/outboundRules/${encodeSegment(
      params.outboundRuleName,
      "outboundRuleName"
    )}`;
    return this.request<OutboundRule>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/probes` */
  async loadBalancerProbesList(
    params: LoadBalancerParams,
    options: RequestOptions = {}
  ): Promise<ListResult<Probe>> {
    return this.request<ListResult<Probe>>(
      "GET",
      `${loadBalancerPath(params)}/probes`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/probes/{probeName}` */
  async loadBalancerProbesGet(params: ProbeParams, options: RequestOptions = {}): Promise<Probe> {
    const path = `${loadBalancerPath(params)}/probes/${encodeSegment(params.probeName, "probeName")}`;
    return this.request<Probe>(
      "GET",
      path,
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
