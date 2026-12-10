/**
 * Zero-dependency TypeScript SDK for the Azure Network Load Balancer
 * management plane (`apisguru-apis-azure.com-network-loadbalancer-2019-02-01-swagger`).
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

/** A value accepted as a path parameter. */
export type PathValue = string | number;

/** Azure error payload. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
  readonly details?: readonly ErrorResponse[];
}

/** A subresource reference. */
export interface SubResource {
  readonly id?: string;
}

/** Common Azure resource representation. */
export interface Resource extends SubResource {
  readonly location?: string;
  readonly name?: string;
  readonly type?: string;
  readonly tags?: Record<string, string>;
}

/** Tags object for patch operations. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** SKU of a load balancer. */
export interface LoadBalancerSku {
  readonly name?: "Basic" | "Standard";
}

/** A backend address pool. */
export interface BackendAddressPool extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: {
    readonly provisioningState?: string;
    readonly outboundRule?: SubResource;
  };
}

/** A frontend IP configuration. */
export interface FrontendIPConfiguration extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly zones?: readonly string[];
  readonly properties?: {
    readonly privateIPAddress?: string;
    readonly privateIPAllocationMethod?: "Static" | "Dynamic";
    readonly provisioningState?: string;
    readonly subnet?: SubResource;
    readonly publicIPAddress?: SubResource;
    readonly publicIPPrefix?: SubResource;
  };
}

/** An inbound NAT rule. */
export interface InboundNatRule extends SubResource {
  readonly etag?: string;
  readonly name?: string;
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

/** An inbound NAT pool. */
export interface InboundNatPool extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: {
    readonly backendPort?: number;
    readonly frontendPortRangeStart?: number;
    readonly frontendPortRangeEnd?: number;
    readonly protocol?: "Udp" | "Tcp" | "All";
  };
}

/** A load balancing rule. */
export interface LoadBalancingRule extends SubResource {
  readonly etag?: string;
  readonly name?: string;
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

/** An outbound rule. */
export interface OutboundRule extends SubResource {
  readonly etag?: string;
  readonly name?: string;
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
export interface Probe extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: {
    readonly intervalInSeconds?: number;
    readonly numberOfProbes?: number;
    readonly port?: number;
    readonly protocol?: "Http" | "Tcp" | "Https";
    readonly provisioningState?: string;
    readonly requestPath?: string;
  };
}

/** LoadBalancer resource. */
export interface LoadBalancer extends Resource {
  readonly etag?: string;
  readonly sku?: LoadBalancerSku;
  readonly properties?: {
    readonly backendAddressPools?: readonly BackendAddressPool[];
    readonly frontendIPConfigurations?: readonly FrontendIPConfiguration[];
    readonly inboundNatPools?: readonly InboundNatPool[];
    readonly inboundNatRules?: readonly InboundNatRule[];
    readonly loadBalancingRules?: readonly LoadBalancingRule[];
    readonly outboundRules?: readonly OutboundRule[];
    readonly probes?: readonly Probe[];
    readonly provisioningState?: string;
    readonly resourceGuid?: string;
  };
}

/** Paged envelope shared by every list operation. */
export interface PagedResult<T> {
  readonly nextLink?: string;
  readonly value?: readonly T[];
}

/** Response of the load balancer list operations. */
export type LoadBalancerListResult = PagedResult<LoadBalancer>;

/** Response of the backend address pool list operation. */
export type LoadBalancerBackendAddressPoolListResult = PagedResult<BackendAddressPool>;

/** Response of the frontend IP configuration list operation. */
export type LoadBalancerFrontendIPConfigurationListResult = PagedResult<FrontendIPConfiguration>;

/** Response of the inbound NAT rule list operation. */
export type InboundNatRuleListResult = PagedResult<InboundNatRule>;

/** Response of the load balancing rule list operation. */
export type LoadBalancerLoadBalancingRuleListResult = PagedResult<LoadBalancingRule>;

/** Response of the outbound rule list operation. */
export type LoadBalancerOutboundRuleListResult = PagedResult<OutboundRule>;

/** Response of the probe list operation. */
export type LoadBalancerProbeListResult = PagedResult<Probe>;

/** Response of the load balancer network interface list operation. */
export type NetworkInterfaceListResult = PagedResult<{
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly location?: string;
  readonly type?: string;
}>;

/** Status, headers and optional body returned by a bodyless operation. */
export interface OperationResult {
  readonly status: number;
  readonly headers: Readonly<Record<string, string>>;
  readonly body?: unknown;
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

/** Parameters shared by every operation. */
export interface CommonParams {
  /** Overrides the client `api-version`. */
  apiVersion?: string;
  /** Aborts the in-flight request. */
  signal?: AbortSignal;
}

/** Parameters of the subscription scoped list operation. */
export interface SubscriptionParams extends CommonParams {
  /** The subscription credentials which uniquely identify the subscription. */
  subscriptionId: string;
}

/** Parameters of the resource group scoped list operation. */
export interface ResourceGroupParams extends SubscriptionParams {
  /** The name of the resource group. */
  resourceGroupName: string;
}

/** Parameters of the load balancer scoped operations. */
export interface LoadBalancerParams extends ResourceGroupParams {
  /** The name of the load balancer. */
  loadBalancerName: string;
}

/** Parameters of `LoadBalancers_Get`. */
export interface GetLoadBalancerParams extends LoadBalancerParams {
  /** Expands referenced resources. */
  expand?: string;
}

/** Parameters of `LoadBalancers_UpdateTags`. */
export interface UpdateTagsParams extends LoadBalancerParams {
  /** Tags object for patch operations. */
  body: TagsObject;
}

/** Parameters of `LoadBalancers_CreateOrUpdate`. */
export interface CreateOrUpdateParams extends LoadBalancerParams {
  /** Parameters supplied to the create or update load balancer operation. */
  body: LoadBalancer;
}

/** Parameters of the backend address pool operations. */
export interface BackendAddressPoolParams extends LoadBalancerParams {
  /** The name of the backend address pool. */
  backendAddressPoolName: string;
}

/** Parameters of the frontend IP configuration operations. */
export interface FrontendIPConfigurationParams extends LoadBalancerParams {
  /** The name of the frontend IP configuration. */
  frontendIPConfigurationName: string;
}

/** Parameters of `InboundNatRules_Get` and `InboundNatRules_Delete`. */
export interface GetInboundNatRuleParams extends LoadBalancerParams {
  /** The name of the inbound nat rule. */
  inboundNatRuleName: string;
  /** Expands referenced resources. */
  expand?: string;
}

/** Parameters of `InboundNatRules_CreateOrUpdate`. */
export interface CreateInboundNatRuleParams extends LoadBalancerParams {
  /** The name of the inbound nat rule. */
  inboundNatRuleName: string;
  /** Parameters supplied to the create or update inbound nat rule operation. */
  body: InboundNatRule;
}

/** Parameters of the load balancing rule operations. */
export interface LoadBalancingRuleParams extends LoadBalancerParams {
  /** The name of the load balancing rule. */
  loadBalancingRuleName: string;
}

/** Parameters of the outbound rule operations. */
export interface OutboundRuleParams extends LoadBalancerParams {
  /** The name of the outbound rule. */
  outboundRuleName: string;
}

/** Parameters of the probe operations. */
export interface ProbeParams extends LoadBalancerParams {
  /** The name of the probe. */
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
const DEFAULT_API_VERSION = "2019-02-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PROVIDERS_PREFIX = "/providers/Microsoft.Network/loadBalancers";

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: PathValue, label: string): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${label}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function decode<T>(text: string): T {
  if (text.length === 0) {
    return undefined as T;
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ApiError("Malformed JSON response", 200, text);
  }
}

function headerRecord(headers: Headers): Record<string, string> {
  const out: Record<string, string> = {};
  headers.forEach((value, key) => {
    out[key.toLowerCase()] = value;
  });
  return out;
}

/**
 * Typed client for the Azure Network Load Balancer management plane.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const balancers = await client.loadBalancers.list({ subscriptionId, resourceGroupName });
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

  /** Operations of the `LoadBalancers` tag. */
  readonly loadBalancers = {
    listAll: (params: SubscriptionParams): Promise<LoadBalancerListResult> =>
      this.json<LoadBalancerListResult>(
        "GET",
        `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}${PROVIDERS_PREFIX}`,
        this.query(params),
        params.signal
      ),

    list: (params: ResourceGroupParams): Promise<LoadBalancerListResult> =>
      this.json<LoadBalancerListResult>(
        "GET",
        `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}${PROVIDERS_PREFIX}`,
        this.query(params),
        params.signal
      ),

    get: (params: GetLoadBalancerParams): Promise<LoadBalancer> =>
      this.json<LoadBalancer>(
        "GET",
        this.loadBalancerPath(params),
        this.query(params, { $expand: params.expand }),
        params.signal
      ),

    createOrUpdate: (params: CreateOrUpdateParams): Promise<LoadBalancer> =>
      this.json<LoadBalancer>(
        "PUT",
        this.loadBalancerPath(params),
        this.query(params),
        params.signal,
        params.body
      ),

    updateTags: (params: UpdateTagsParams): Promise<LoadBalancer> =>
      this.json<LoadBalancer>(
        "PATCH",
        this.loadBalancerPath(params),
        this.query(params),
        params.signal,
        params.body
      ),

    delete: (params: LoadBalancerParams): Promise<OperationResult> =>
      this.operation("DELETE", this.loadBalancerPath(params), this.query(params), params.signal),
  };

  /** Operations of the `LoadBalancerBackendAddressPools` tag. */
  readonly backendAddressPools = {
    list: (params: LoadBalancerParams): Promise<LoadBalancerBackendAddressPoolListResult> =>
      this.json<LoadBalancerBackendAddressPoolListResult>(
        "GET",
        `${this.loadBalancerPath(params)}/backendAddressPools`,
        this.query(params),
        params.signal
      ),

    get: (params: BackendAddressPoolParams): Promise<BackendAddressPool> =>
      this.json<BackendAddressPool>(
        "GET",
        `${this.loadBalancerPath(params)}/backendAddressPools/${encodeSegment(params.backendAddressPoolName, "backendAddressPoolName")}`,
        this.query(params),
        params.signal
      ),
  };

  /** Operations of the `LoadBalancerFrontendIPConfigurations` tag. */
  readonly frontendIPConfigurations = {
    list: (params: LoadBalancerParams): Promise<LoadBalancerFrontendIPConfigurationListResult> =>
      this.json<LoadBalancerFrontendIPConfigurationListResult>(
        "GET",
        `${this.loadBalancerPath(params)}/frontendIPConfigurations`,
        this.query(params),
        params.signal
      ),

    get: (params: FrontendIPConfigurationParams): Promise<FrontendIPConfiguration> =>
      this.json<FrontendIPConfiguration>(
        "GET",
        `${this.loadBalancerPath(params)}/frontendIPConfigurations/${encodeSegment(params.frontendIPConfigurationName, "frontendIPConfigurationName")}`,
        this.query(params),
        params.signal
      ),
  };

  /** Operations of the `InboundNatRules` tag. */
  readonly inboundNatRules = {
    list: (params: LoadBalancerParams): Promise<InboundNatRuleListResult> =>
      this.json<InboundNatRuleListResult>(
        "GET",
        `${this.loadBalancerPath(params)}/inboundNatRules`,
        this.query(params),
        params.signal
      ),

    get: (params: GetInboundNatRuleParams): Promise<InboundNatRule> =>
      this.json<InboundNatRule>(
        "GET",
        this.inboundNatRulePath(params),
        this.query(params, { $expand: params.expand }),
        params.signal
      ),

    createOrUpdate: (params: CreateInboundNatRuleParams): Promise<InboundNatRule> =>
      this.json<InboundNatRule>(
        "PUT",
        this.inboundNatRulePath(params),
        this.query(params),
        params.signal,
        params.body
      ),

    delete: (params: GetInboundNatRuleParams): Promise<OperationResult> =>
      this.operation(
        "DELETE",
        this.inboundNatRulePath(params),
        this.query(params),
        params.signal
      ),
  };

  /** Operations of the `LoadBalancerLoadBalancingRules` tag. */
  readonly loadBalancingRules = {
    list: (params: LoadBalancerParams): Promise<LoadBalancerLoadBalancingRuleListResult> =>
      this.json<LoadBalancerLoadBalancingRuleListResult>(
        "GET",
        `${this.loadBalancerPath(params)}/loadBalancingRules`,
        this.query(params),
        params.signal
      ),

    get: (params: LoadBalancingRuleParams): Promise<LoadBalancingRule> =>
      this.json<LoadBalancingRule>(
        "GET",
        `${this.loadBalancerPath(params)}/loadBalancingRules/${encodeSegment(params.loadBalancingRuleName, "loadBalancingRuleName")}`,
        this.query(params),
        params.signal
      ),
  };

  /** Operations of the `LoadBalancerNetworkInterfaces` tag. */
  readonly networkInterfaces = {
    list: (params: LoadBalancerParams): Promise<NetworkInterfaceListResult> =>
      this.json<NetworkInterfaceListResult>(
        "GET",
        `${this.loadBalancerPath(params)}/networkInterfaces`,
        this.query(params),
        params.signal
      ),
  };

  /** Operations of the `LoadBalancerOutboundRules` tag. */
  readonly outboundRules = {
    list: (params: LoadBalancerParams): Promise<LoadBalancerOutboundRuleListResult> =>
      this.json<LoadBalancerOutboundRuleListResult>(
        "GET",
        `${this.loadBalancerPath(params)}/outboundRules`,
        this.query(params),
        params.signal
      ),

    get: (params: OutboundRuleParams): Promise<OutboundRule> =>
      this.json<OutboundRule>(
        "GET",
        `${this.loadBalancerPath(params)}/outboundRules/${encodeSegment(params.outboundRuleName, "outboundRuleName")}`,
        this.query(params),
        params.signal
      ),
  };

  /** Operations of the `LoadBalancerProbes` tag. */
  readonly probes = {
    list: (params: LoadBalancerParams): Promise<LoadBalancerProbeListResult> =>
      this.json<LoadBalancerProbeListResult>(
        "GET",
        `${this.loadBalancerPath(params)}/probes`,
        this.query(params),
        params.signal
      ),

    get: (params: ProbeParams): Promise<Probe> =>
      this.json<Probe>(
        "GET",
        `${this.loadBalancerPath(params)}/probes/${encodeSegment(params.probeName, "probeName")}`,
        this.query(params),
        params.signal
      ),
  };

  private loadBalancerPath(params: LoadBalancerParams): string {
    return `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}${PROVIDERS_PREFIX}/${encodeSegment(params.loadBalancerName, "loadBalancerName")}`;
  }

  private inboundNatRulePath(params: GetInboundNatRuleParams): string {
    return `${this.loadBalancerPath(params)}/inboundNatRules/${encodeSegment(params.inboundNatRuleName, "inboundNatRuleName")}`;
  }

  private query(
    params: CommonParams,
    extra?: Record<string, QueryValue>
  ): Record<string, QueryValue> {
    return { "api-version": params.apiVersion ?? this.apiVersion, ...extra };
  }

  private async json<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    signal: AbortSignal | undefined,
    body?: unknown
  ): Promise<T> {
    const response = await this.send(method, path, query, signal, body);
    return decode<T>(await response.text());
  }

  private async operation(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    signal: AbortSignal | undefined
  ): Promise<OperationResult> {
    const response = await this.send(method, path, query, signal, undefined);
    const text = await response.text();
    const result: OperationResult = {
      status: response.status,
      headers: headerRecord(response.headers),
    };
    if (text.length === 0) {
      return result;
    }
    return { ...result, body: decode<unknown>(text) };
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    signal: AbortSignal | undefined,
    body: unknown
  ): Promise<Response> {
    const url = this.buildUrl(path, query);

    for (let attempt = 0; ; attempt += 1) {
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        if (response.ok) {
          return response;
        }
        const text = await response.text();
        let parsed: unknown = text;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text) as unknown;
          } catch {
            parsed = text;
          }
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          parsed
        );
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
        signal?.removeEventListener("abort", forwardAbort);
      }
    }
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
