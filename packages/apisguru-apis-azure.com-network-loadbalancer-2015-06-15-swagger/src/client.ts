/**
 * Zero-dependency TypeScript SDK for the Azure Network load balancers API
 * (`apisguru-apis-azure.com-network-loadbalancer-2015-06-15-swagger`).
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
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}",
    operationId: "LoadBalancers_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Base resource fields shared by every Azure resource. */
export interface BaseResource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** A reference to another Azure resource. */
export interface SubResource {
  readonly id?: string;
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

/** Properties of the frontend IP configuration of a load balancer. */
export interface FrontendIPConfigurationPropertiesFormat {
  readonly inboundNatPools?: readonly SubResource[];
  readonly inboundNatRules?: readonly SubResource[];
  readonly loadBalancingRules?: readonly SubResource[];
  readonly outboundNatRules?: readonly SubResource[];
  readonly privateIPAddress?: string;
  readonly privateIPAllocationMethod?: "Static" | "Dynamic";
  readonly provisioningState?: string;
  readonly publicIPAddress?: BaseResource & {
    readonly etag?: string;
    readonly properties?: Record<string, unknown>;
  };
  readonly subnet?: BaseResource & {
    readonly etag?: string;
    readonly properties?: Record<string, unknown>;
  };
}

/** Frontend IP address of the load balancer. */
export interface FrontendIPConfiguration extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: FrontendIPConfigurationPropertiesFormat;
}

/** Properties of an inbound NAT pool. */
export interface InboundNatPoolPropertiesFormat {
  readonly backendPort: number;
  readonly frontendIPConfiguration?: SubResource;
  readonly frontendPortRangeEnd: number;
  readonly frontendPortRangeStart: number;
  readonly protocol: "Udp" | "Tcp";
  readonly provisioningState?: string;
}

/** Inbound NAT pool of the load balancer. */
export interface InboundNatPool extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: InboundNatPoolPropertiesFormat;
}

/** Properties of an inbound NAT rule. */
export interface InboundNatRulePropertiesFormat {
  readonly backendIPConfiguration?: Record<string, unknown>;
  readonly backendPort?: number;
  readonly enableFloatingIP?: boolean;
  readonly frontendIPConfiguration?: SubResource;
  readonly frontendPort?: number;
  readonly idleTimeoutInMinutes?: number;
  readonly protocol?: "Udp" | "Tcp";
  readonly provisioningState?: string;
}

/** Inbound NAT rule of the load balancer. */
export interface InboundNatRule extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: InboundNatRulePropertiesFormat;
}

/** Properties of a load balancing rule. */
export interface LoadBalancingRulePropertiesFormat {
  readonly backendAddressPool?: SubResource;
  readonly backendPort?: number;
  readonly enableFloatingIP?: boolean;
  readonly frontendIPConfiguration?: SubResource;
  readonly frontendPort?: number;
  readonly idleTimeoutInMinutes?: number;
  readonly loadDistribution?: "Default" | "SourceIP" | "SourceIPProtocol";
  readonly probe?: SubResource;
  readonly protocol: "Udp" | "Tcp";
  readonly provisioningState?: string;
}

/** A load balancing rule for a load balancer. */
export interface LoadBalancingRule extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: LoadBalancingRulePropertiesFormat;
}

/** Properties of an outbound NAT rule. */
export interface OutboundNatRulePropertiesFormat {
  readonly allocatedOutboundPorts?: number;
  readonly backendAddressPool: SubResource;
  readonly frontendIPConfigurations?: readonly SubResource[];
  readonly provisioningState?: string;
}

/** Outbound NAT pool of the load balancer. */
export interface OutboundNatRule extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: OutboundNatRulePropertiesFormat;
}

/** Properties of a load balancer probe. */
export interface ProbePropertiesFormat {
  readonly intervalInSeconds?: number;
  readonly loadBalancingRules?: readonly SubResource[];
  readonly numberOfProbes?: number;
  readonly port: number;
  readonly protocol: "Http" | "Tcp";
  readonly provisioningState?: string;
  readonly requestPath?: string;
}

/** A load balancer probe. */
export interface Probe extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: ProbePropertiesFormat;
}

/** Properties of the load balancer. */
export interface LoadBalancerPropertiesFormat {
  readonly backendAddressPools?: readonly BackendAddressPool[];
  readonly frontendIPConfigurations?: readonly FrontendIPConfiguration[];
  readonly inboundNatPools?: readonly InboundNatPool[];
  readonly inboundNatRules?: readonly InboundNatRule[];
  readonly loadBalancingRules?: readonly LoadBalancingRule[];
  readonly outboundNatRules?: readonly OutboundNatRule[];
  readonly probes?: readonly Probe[];
  readonly provisioningState?: string;
  readonly resourceGuid?: string;
}

/** LoadBalancer resource. */
export interface LoadBalancer extends BaseResource {
  readonly etag?: string;
  readonly properties?: LoadBalancerPropertiesFormat;
}

/** Response for the ListLoadBalancers API service call. */
export interface LoadBalancerListResult {
  readonly nextLink?: string;
  readonly value?: readonly LoadBalancer[];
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

/** Options accepted by `LoadBalancers_ListAll`. */
export interface LoadBalancersListAllParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by `LoadBalancers_List`. */
export interface LoadBalancersListParams {
  subscriptionId: string;
  resourceGroupName: string;
  apiVersion?: string;
}

/** Options accepted by `LoadBalancers_Get`. */
export interface LoadBalancersGetParams {
  subscriptionId: string;
  resourceGroupName: string;
  loadBalancerName: string;
  apiVersion?: string;
  expand?: string;
}

/** Options accepted by `LoadBalancers_Delete`. */
export interface LoadBalancersDeleteParams {
  subscriptionId: string;
  resourceGroupName: string;
  loadBalancerName: string;
  apiVersion?: string;
}

/** Options accepted by `LoadBalancers_CreateOrUpdate`. */
export interface LoadBalancersCreateOrUpdateParams {
  subscriptionId: string;
  resourceGroupName: string;
  loadBalancerName: string;
  apiVersion?: string;
  body: LoadBalancer;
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
const DEFAULT_API_VERSION = "2015-06-15";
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
 * const page = await client.loadBalancersListAll({ subscriptionId: "00000000-0000-0000-0000-000000000000" });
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

  /**
   * `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers`
   * — gets all the load balancers in a subscription.
   */
  async loadBalancersListAll(
    params: LoadBalancersListAllParams,
    options: RequestOptions = {}
  ): Promise<LoadBalancerListResult> {
    const path =
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      "/providers/Microsoft.Network/loadBalancers";
    return this.request<LoadBalancerListResult>(
      "GET",
      path,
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
    const path =
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Network/loadBalancers";
    return this.request<LoadBalancerListResult>(
      "GET",
      path,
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
    const path = this.loadBalancerPath(params);
    return this.request<LoadBalancer>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion, $expand: params.expand },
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
    const path = this.loadBalancerPath(params);
    await this.request<void>(
      "DELETE",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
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
    const path = this.loadBalancerPath(params);
    return this.request<LoadBalancer>(
      "PUT",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  private loadBalancerPath(params: {
    subscriptionId: string;
    resourceGroupName: string;
    loadBalancerName: string;
  }): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      `/providers/Microsoft.Network/loadBalancers/${encodeSegment(params.loadBalancerName, "loadBalancerName")}`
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
