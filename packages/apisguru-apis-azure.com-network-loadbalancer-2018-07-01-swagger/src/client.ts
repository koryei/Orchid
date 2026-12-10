/**
 * Zero-dependency TypeScript SDK for the Azure Network Management API
 * (`apisguru-apis-azure.com-network-loadbalancer-2018-07-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTION = "/subscriptions/{subscriptionId}";
const RESOURCE_GROUP = `${SUBSCRIPTION}/resourceGroups/{resourceGroupName}`;
const LOAD_BALANCERS = `${RESOURCE_GROUP}/providers/Microsoft.Network/loadBalancers`;
const LOAD_BALANCER = `${LOAD_BALANCERS}/{loadBalancerName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: `${SUBSCRIPTION}/providers/Microsoft.Network/loadBalancers`, operationId: "LoadBalancers_ListAll" },
  { method: "GET", path: LOAD_BALANCERS, operationId: "LoadBalancers_List" },
  { method: "DELETE", path: LOAD_BALANCER, operationId: "LoadBalancers_Delete" },
  { method: "GET", path: LOAD_BALANCER, operationId: "LoadBalancers_Get" },
  { method: "PATCH", path: LOAD_BALANCER, operationId: "LoadBalancers_UpdateTags" },
  { method: "PUT", path: LOAD_BALANCER, operationId: "LoadBalancers_CreateOrUpdate" },
  { method: "GET", path: `${LOAD_BALANCER}/backendAddressPools`, operationId: "LoadBalancerBackendAddressPools_List" },
  { method: "GET", path: `${LOAD_BALANCER}/backendAddressPools/{backendAddressPoolName}`, operationId: "LoadBalancerBackendAddressPools_Get" },
  { method: "GET", path: `${LOAD_BALANCER}/frontendIPConfigurations`, operationId: "LoadBalancerFrontendIPConfigurations_List" },
  { method: "GET", path: `${LOAD_BALANCER}/frontendIPConfigurations/{frontendIPConfigurationName}`, operationId: "LoadBalancerFrontendIPConfigurations_Get" },
  { method: "GET", path: `${LOAD_BALANCER}/inboundNatRules`, operationId: "InboundNatRules_List" },
  { method: "DELETE", path: `${LOAD_BALANCER}/inboundNatRules/{inboundNatRuleName}`, operationId: "InboundNatRules_Delete" },
  { method: "GET", path: `${LOAD_BALANCER}/inboundNatRules/{inboundNatRuleName}`, operationId: "InboundNatRules_Get" },
  { method: "PUT", path: `${LOAD_BALANCER}/inboundNatRules/{inboundNatRuleName}`, operationId: "InboundNatRules_CreateOrUpdate" },
  { method: "GET", path: `${LOAD_BALANCER}/loadBalancingRules`, operationId: "LoadBalancerLoadBalancingRules_List" },
  { method: "GET", path: `${LOAD_BALANCER}/loadBalancingRules/{loadBalancingRuleName}`, operationId: "LoadBalancerLoadBalancingRules_Get" },
  { method: "GET", path: `${LOAD_BALANCER}/networkInterfaces`, operationId: "LoadBalancerNetworkInterfaces_List" },
  { method: "GET", path: `${LOAD_BALANCER}/probes`, operationId: "LoadBalancerProbes_List" },
  { method: "GET", path: `${LOAD_BALANCER}/probes/{probeName}`, operationId: "LoadBalancerProbes_Get" },
];

/** Arbitrary JSON object bag used for deeply nested Azure payloads. */
export type JsonObject = Record<string, unknown>;

/** Azure subresource reference. */
export interface ResourceRef {
  id?: string;
}

/** Pageable Azure list envelope. */
export interface ListResult<T> {
  value?: T[];
  nextLink?: string;
}

/** SKU of a load balancer. */
export interface LoadBalancerSku {
  name?: "Basic" | "Standard";
}

/** Properties of a load balancer resource. */
export interface LoadBalancerProperties {
  provisioningState?: string;
  resourceGuid?: string;
  frontendIPConfigurations?: JsonObject[];
  backendAddressPools?: JsonObject[];
  loadBalancingRules?: JsonObject[];
  probes?: JsonObject[];
  inboundNatRules?: JsonObject[];
  inboundNatPools?: JsonObject[];
  outboundRules?: JsonObject[];
}

/** LoadBalancer resource. */
export interface LoadBalancer {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  etag?: string;
  tags?: Record<string, string>;
  sku?: LoadBalancerSku;
  properties?: LoadBalancerProperties;
}

/** Response for ListLoadBalancers API service call. */
export type LoadBalancerListResult = ListResult<LoadBalancer>;

/** Pool of backend IP addresses. */
export interface BackendAddressPool {
  id?: string;
  name?: string;
  etag?: string;
  properties?: JsonObject;
}

/** Response for ListBackendAddressPool API service call. */
export type LoadBalancerBackendAddressPoolListResult = ListResult<BackendAddressPool>;

/** Frontend IP address of the load balancer. */
export interface FrontendIPConfiguration {
  id?: string;
  name?: string;
  etag?: string;
  zones?: string[];
  properties?: JsonObject;
}

/** Response for ListFrontendIPConfiguration API service call. */
export type LoadBalancerFrontendIPConfigurationListResult = ListResult<FrontendIPConfiguration>;

/** Inbound NAT rule of the load balancer. */
export interface InboundNatRule {
  id?: string;
  name?: string;
  etag?: string;
  properties?: JsonObject;
}

/** Response for ListInboundNatRule API service call. */
export type InboundNatRuleListResult = ListResult<InboundNatRule>;

/** A load balancing rule for a load balancer. */
export interface LoadBalancingRule {
  id?: string;
  name?: string;
  etag?: string;
  properties?: JsonObject;
}

/** Response for ListLoadBalancingRule API service call. */
export type LoadBalancerLoadBalancingRuleListResult = ListResult<LoadBalancingRule>;

/** A load balancer probe. */
export interface Probe {
  id?: string;
  name?: string;
  etag?: string;
  properties?: JsonObject;
}

/** Response for ListProbe API service call. */
export type LoadBalancerProbeListResult = ListResult<Probe>;

/** Response for the ListNetworkInterface API service call. */
export type NetworkInterfaceListResult = ListResult<JsonObject>;

/** Tags object for patch operations. */
export interface TagsObject {
  tags?: Record<string, string>;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the single server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-07-01`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/5xx and network failures (default 2). */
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

/** Options accepted by the `$expand` query parameter of GET operations. */
export interface ExpandParams {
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
const DEFAULT_API_VERSION = "2018-07-01";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeURIComponent(value);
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
 * Typed client for the Azure Network Management load balancer API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.AZURE_TOKEN });
 * const pools = await client.loadBalancerBackendAddressPoolsList("sub", "rg", "lb");
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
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
  loadBalancersListAll(subscriptionId: string, options: RequestOptions = {}): Promise<LoadBalancerListResult> {
    return this.request("GET", `${SUBSCRIPTION}/providers/Microsoft.Network/loadBalancers`, { subscriptionId }, {}, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers` */
  loadBalancersList(subscriptionId: string, resourceGroupName: string, options: RequestOptions = {}): Promise<LoadBalancerListResult> {
    return this.request("GET", LOAD_BALANCERS, { subscriptionId, resourceGroupName }, {}, undefined, options);
  }

  /** `DELETE .../loadBalancers/{loadBalancerName}` */
  loadBalancersDelete(subscriptionId: string, resourceGroupName: string, loadBalancerName: string, options: RequestOptions = {}): Promise<void> {
    return this.request("DELETE", LOAD_BALANCER, { subscriptionId, resourceGroupName, loadBalancerName }, {}, undefined, options);
  }

  /** `GET .../loadBalancers/{loadBalancerName}` */
  loadBalancersGet(subscriptionId: string, resourceGroupName: string, loadBalancerName: string, params: ExpandParams = {}, options: RequestOptions = {}): Promise<LoadBalancer> {
    return this.request("GET", LOAD_BALANCER, { subscriptionId, resourceGroupName, loadBalancerName }, { "$expand": params.expand }, undefined, options);
  }

  /** `PATCH .../loadBalancers/{loadBalancerName}` */
  loadBalancersUpdateTags(subscriptionId: string, resourceGroupName: string, loadBalancerName: string, body: TagsObject, options: RequestOptions = {}): Promise<LoadBalancer> {
    return this.request("PATCH", LOAD_BALANCER, { subscriptionId, resourceGroupName, loadBalancerName }, {}, body, options);
  }

  /** `PUT .../loadBalancers/{loadBalancerName}` */
  loadBalancersCreateOrUpdate(subscriptionId: string, resourceGroupName: string, loadBalancerName: string, body: LoadBalancer, options: RequestOptions = {}): Promise<LoadBalancer> {
    return this.request("PUT", LOAD_BALANCER, { subscriptionId, resourceGroupName, loadBalancerName }, {}, body, options);
  }

  /** `GET .../loadBalancers/{loadBalancerName}/backendAddressPools` */
  loadBalancerBackendAddressPoolsList(subscriptionId: string, resourceGroupName: string, loadBalancerName: string, options: RequestOptions = {}): Promise<LoadBalancerBackendAddressPoolListResult> {
    return this.request("GET", `${LOAD_BALANCER}/backendAddressPools`, { subscriptionId, resourceGroupName, loadBalancerName }, {}, undefined, options);
  }

  /** `GET .../loadBalancers/{loadBalancerName}/backendAddressPools/{backendAddressPoolName}` */
  loadBalancerBackendAddressPoolsGet(subscriptionId: string, resourceGroupName: string, loadBalancerName: string, backendAddressPoolName: string, options: RequestOptions = {}): Promise<BackendAddressPool> {
    return this.request("GET", `${LOAD_BALANCER}/backendAddressPools/{backendAddressPoolName}`, { subscriptionId, resourceGroupName, loadBalancerName, backendAddressPoolName }, {}, undefined, options);
  }

  /** `GET .../loadBalancers/{loadBalancerName}/frontendIPConfigurations` */
  loadBalancerFrontendIPConfigurationsList(subscriptionId: string, resourceGroupName: string, loadBalancerName: string, options: RequestOptions = {}): Promise<LoadBalancerFrontendIPConfigurationListResult> {
    return this.request("GET", `${LOAD_BALANCER}/frontendIPConfigurations`, { subscriptionId, resourceGroupName, loadBalancerName }, {}, undefined, options);
  }

  /** `GET .../loadBalancers/{loadBalancerName}/frontendIPConfigurations/{frontendIPConfigurationName}` */
  loadBalancerFrontendIPConfigurationsGet(subscriptionId: string, resourceGroupName: string, loadBalancerName: string, frontendIPConfigurationName: string, options: RequestOptions = {}): Promise<FrontendIPConfiguration> {
    return this.request("GET", `${LOAD_BALANCER}/frontendIPConfigurations/{frontendIPConfigurationName}`, { subscriptionId, resourceGroupName, loadBalancerName, frontendIPConfigurationName }, {}, undefined, options);
  }

  /** `GET .../loadBalancers/{loadBalancerName}/inboundNatRules` */
  inboundNatRulesList(subscriptionId: string, resourceGroupName: string, loadBalancerName: string, options: RequestOptions = {}): Promise<InboundNatRuleListResult> {
    return this.request("GET", `${LOAD_BALANCER}/inboundNatRules`, { subscriptionId, resourceGroupName, loadBalancerName }, {}, undefined, options);
  }

  /** `DELETE .../loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}` */
  inboundNatRulesDelete(subscriptionId: string, resourceGroupName: string, loadBalancerName: string, inboundNatRuleName: string, options: RequestOptions = {}): Promise<void> {
    return this.request("DELETE", `${LOAD_BALANCER}/inboundNatRules/{inboundNatRuleName}`, { subscriptionId, resourceGroupName, loadBalancerName, inboundNatRuleName }, {}, undefined, options);
  }

  /** `GET .../loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}` */
  inboundNatRulesGet(subscriptionId: string, resourceGroupName: string, loadBalancerName: string, inboundNatRuleName: string, params: ExpandParams = {}, options: RequestOptions = {}): Promise<InboundNatRule> {
    return this.request("GET", `${LOAD_BALANCER}/inboundNatRules/{inboundNatRuleName}`, { subscriptionId, resourceGroupName, loadBalancerName, inboundNatRuleName }, { "$expand": params.expand }, undefined, options);
  }

  /** `PUT .../loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}` */
  inboundNatRulesCreateOrUpdate(subscriptionId: string, resourceGroupName: string, loadBalancerName: string, inboundNatRuleName: string, body: InboundNatRule, options: RequestOptions = {}): Promise<InboundNatRule> {
    return this.request("PUT", `${LOAD_BALANCER}/inboundNatRules/{inboundNatRuleName}`, { subscriptionId, resourceGroupName, loadBalancerName, inboundNatRuleName }, {}, body, options);
  }

  /** `GET .../loadBalancers/{loadBalancerName}/loadBalancingRules` */
  loadBalancerLoadBalancingRulesList(subscriptionId: string, resourceGroupName: string, loadBalancerName: string, options: RequestOptions = {}): Promise<LoadBalancerLoadBalancingRuleListResult> {
    return this.request("GET", `${LOAD_BALANCER}/loadBalancingRules`, { subscriptionId, resourceGroupName, loadBalancerName }, {}, undefined, options);
  }

  /** `GET .../loadBalancers/{loadBalancerName}/loadBalancingRules/{loadBalancingRuleName}` */
  loadBalancerLoadBalancingRulesGet(subscriptionId: string, resourceGroupName: string, loadBalancerName: string, loadBalancingRuleName: string, options: RequestOptions = {}): Promise<LoadBalancingRule> {
    return this.request("GET", `${LOAD_BALANCER}/loadBalancingRules/{loadBalancingRuleName}`, { subscriptionId, resourceGroupName, loadBalancerName, loadBalancingRuleName }, {}, undefined, options);
  }

  /** `GET .../loadBalancers/{loadBalancerName}/networkInterfaces` */
  loadBalancerNetworkInterfacesList(subscriptionId: string, resourceGroupName: string, loadBalancerName: string, options: RequestOptions = {}): Promise<NetworkInterfaceListResult> {
    return this.request("GET", `${LOAD_BALANCER}/networkInterfaces`, { subscriptionId, resourceGroupName, loadBalancerName }, {}, undefined, options);
  }

  /** `GET .../loadBalancers/{loadBalancerName}/probes` */
  loadBalancerProbesList(subscriptionId: string, resourceGroupName: string, loadBalancerName: string, options: RequestOptions = {}): Promise<LoadBalancerProbeListResult> {
    return this.request("GET", `${LOAD_BALANCER}/probes`, { subscriptionId, resourceGroupName, loadBalancerName }, {}, undefined, options);
  }

  /** `GET .../loadBalancers/{loadBalancerName}/probes/{probeName}` */
  loadBalancerProbesGet(subscriptionId: string, resourceGroupName: string, loadBalancerName: string, probeName: string, options: RequestOptions = {}): Promise<Probe> {
    return this.request("GET", `${LOAD_BALANCER}/probes/{probeName}`, { subscriptionId, resourceGroupName, loadBalancerName, probeName }, {}, undefined, options);
  }

  /** Low-level request used by every typed method. */
  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const path = fillPath(pathTemplate, pathParams);
    const url = this.buildUrl(path, { "api-version": this.apiVersion, ...query });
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
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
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
