/**
 * Zero-dependency TypeScript SDK for the Azure Network Load Balancers API
 * (`apisguru-apis-azure.com-network-loadbalancer-2017-03-01-swagger`).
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

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Transport protocol of a load balancer endpoint. */
export type TransportProtocol = "Udp" | "Tcp";

/** Load distribution policy of a load balancing rule. */
export type LoadDistribution = "Default" | "SourceIP" | "SourceIPProtocol";

/** Probe protocol. */
export type ProbeProtocol = "Http" | "Tcp";

/** Private IP allocation method. */
export type IPAllocationMethod = "Static" | "Dynamic";

/** Reference to another Azure resource. */
export interface SubResource {
  readonly id?: string;
}

/** Properties shared by every Azure resource envelope. */
export interface ResourceBase extends SubResource {
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Pool of backend IP addresses. */
export interface BackendAddressPool extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: BackendAddressPoolPropertiesFormat;
}

/** Properties of the backend address pool. */
export interface BackendAddressPoolPropertiesFormat {
  readonly backendIPConfigurations?: readonly SubResource[];
  readonly loadBalancingRules?: readonly SubResource[];
  readonly outboundNatRule?: SubResource;
  readonly provisioningState?: string;
}

/** Frontend IP address of the load balancer. */
export interface FrontendIPConfiguration extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: FrontendIPConfigurationPropertiesFormat;
}

/** Properties of a frontend IP configuration. */
export interface FrontendIPConfigurationPropertiesFormat {
  readonly inboundNatPools?: readonly SubResource[];
  readonly inboundNatRules?: readonly SubResource[];
  readonly loadBalancingRules?: readonly SubResource[];
  readonly outboundNatRules?: readonly SubResource[];
  readonly privateIPAddress?: string;
  readonly privateIPAllocationMethod?: IPAllocationMethod;
  readonly provisioningState?: string;
  readonly publicIPAddress?: SubResource & ResourceBase;
  readonly subnet?: SubResource & { readonly etag?: string; readonly name?: string };
}

/** Inbound NAT pool of the load balancer. */
export interface InboundNatPool extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: InboundNatPoolPropertiesFormat;
}

/** Properties of an inbound NAT pool. */
export interface InboundNatPoolPropertiesFormat {
  readonly protocol: TransportProtocol;
  readonly frontendPortRangeStart: number;
  readonly frontendPortRangeEnd: number;
  readonly backendPort: number;
  readonly frontendIPConfiguration?: SubResource;
  readonly provisioningState?: string;
}

/** Inbound NAT rule of the load balancer. */
export interface InboundNatRule extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: InboundNatRulePropertiesFormat;
}

/** Properties of an inbound NAT rule. */
export interface InboundNatRulePropertiesFormat {
  readonly backendIPConfiguration?: SubResource;
  readonly backendPort?: number;
  readonly enableFloatingIP?: boolean;
  readonly frontendIPConfiguration?: SubResource;
  readonly frontendPort?: number;
  readonly idleTimeoutInMinutes?: number;
  readonly protocol?: TransportProtocol;
  readonly provisioningState?: string;
}

/** A load balancing rule for a load balancer. */
export interface LoadBalancingRule extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: LoadBalancingRulePropertiesFormat;
}

/** Properties of a load balancing rule. */
export interface LoadBalancingRulePropertiesFormat {
  readonly protocol: TransportProtocol;
  readonly frontendPort: number;
  readonly backendAddressPool?: SubResource;
  readonly backendPort?: number;
  readonly enableFloatingIP?: boolean;
  readonly frontendIPConfiguration?: SubResource;
  readonly idleTimeoutInMinutes?: number;
  readonly loadDistribution?: LoadDistribution;
  readonly probe?: SubResource;
  readonly provisioningState?: string;
}

/** Outbound NAT pool of the load balancer. */
export interface OutboundNatRule extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: OutboundNatRulePropertiesFormat;
}

/** Properties of an outbound NAT rule. */
export interface OutboundNatRulePropertiesFormat {
  readonly backendAddressPool: SubResource;
  readonly allocatedOutboundPorts?: number;
  readonly frontendIPConfigurations?: readonly SubResource[];
  readonly provisioningState?: string;
}

/** A load balancer probe. */
export interface Probe extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: ProbePropertiesFormat;
}

/** Properties of a load balancer probe. */
export interface ProbePropertiesFormat {
  readonly protocol: ProbeProtocol;
  readonly port: number;
  readonly intervalInSeconds?: number;
  readonly loadBalancingRules?: readonly SubResource[];
  readonly numberOfProbes?: number;
  readonly provisioningState?: string;
  readonly requestPath?: string;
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
export interface LoadBalancer extends ResourceBase {
  readonly etag?: string;
  readonly properties?: LoadBalancerPropertiesFormat;
}

/** Response for the ListLoadBalancers API service call. */
export interface LoadBalancerListResult {
  readonly value?: readonly LoadBalancer[];
  readonly nextLink?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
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
  readonly apiVersion?: string;
}

/** Parameters identifying one load balancer. */
export interface LoadBalancerParams {
  readonly resourceGroupName: string;
  readonly loadBalancerName: string;
}

/** Parameters of the `LoadBalancers_Get` operation. */
export interface GetLoadBalancerParams extends LoadBalancerParams {
  /** Expands referenced resources. */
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
const DEFAULT_API_VERSION = "2017-03-01";
const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers";
const RESOURCE_GROUP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers";
const LOAD_BALANCER_PATH = `${RESOURCE_GROUP_PATH}/{loadBalancerName}`;
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Network Load Balancers API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token, subscriptionId });
 * const all = await client.listAllLoadBalancers();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions & { subscriptionId?: string } = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value =
        key === "subscriptionId" && pathParams[key] === undefined ? this.subscriptionId : pathParams[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers` — list all load balancers. */
  async listAllLoadBalancers(options: RequestOptions = {}): Promise<LoadBalancerListResult> {
    return this.request<LoadBalancerListResult>("GET", SUBSCRIPTION_PATH, {}, undefined, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers` — list one group. */
  async listLoadBalancers(
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<LoadBalancerListResult> {
    return this.request<LoadBalancerListResult>("GET", RESOURCE_GROUP_PATH, { resourceGroupName }, undefined, options);
  }

  /** `GET .../loadBalancers/{loadBalancerName}` — get one load balancer. */
  async getLoadBalancer(params: GetLoadBalancerParams, options: RequestOptions = {}): Promise<LoadBalancer> {
    return this.request<LoadBalancer>(
      "GET",
      LOAD_BALANCER_PATH,
      { resourceGroupName: params.resourceGroupName, loadBalancerName: params.loadBalancerName },
      undefined,
      { ...options },
      { $expand: params.expand }
    );
  }

  /** `PUT .../loadBalancers/{loadBalancerName}` — create or update (long running). */
  async createOrUpdateLoadBalancer(
    params: LoadBalancerParams,
    body: LoadBalancer,
    options: RequestOptions = {}
  ): Promise<LoadBalancer> {
    return this.request<LoadBalancer>("PUT", LOAD_BALANCER_PATH, { ...params }, body, options);
  }

  /** `DELETE .../loadBalancers/{loadBalancerName}` — delete (long running). */
  async deleteLoadBalancer(params: LoadBalancerParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", LOAD_BALANCER_PATH, { ...params }, undefined, options);
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    body: unknown,
    options: RequestOptions,
    extraQuery: Record<string, QueryValue> = {}
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      ...extraQuery,
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    const payload = body === undefined ? undefined : JSON.stringify(body);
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
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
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
export function createClient(options: ClientOptions & { subscriptionId?: string } = {}): OrchidClient {
  return new OrchidClient(options);
}
