/**
 * Zero-dependency TypeScript SDK for the Azure Network load balancers API
 * (`apisguru-apis-azure.com-network-loadbalancer-2018-06-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import type {
  BackendAddressPool,
  ClientOptions,
  EndpointSpec,
  FetchLike,
  FrontendIPConfiguration,
  InboundNatRule,
  InboundNatRuleListResult,
  InboundNatRulesCreateOrUpdateParams,
  InboundNatRulesDeleteParams,
  InboundNatRulesGetParams,
  InboundNatRulesListParams,
  LoadBalancer,
  LoadBalancerBackendAddressPoolListResult,
  LoadBalancerBackendAddressPoolsGetParams,
  LoadBalancerBackendAddressPoolsListParams,
  LoadBalancerFrontendIPConfigurationListResult,
  LoadBalancerFrontendIPConfigurationsGetParams,
  LoadBalancerFrontendIPConfigurationsListParams,
  LoadBalancerListResult,
  LoadBalancerLoadBalancingRuleListResult,
  LoadBalancerLoadBalancingRulesGetParams,
  LoadBalancerLoadBalancingRulesListParams,
  LoadBalancerNetworkInterfacesListParams,
  LoadBalancerProbeListResult,
  LoadBalancerProbesGetParams,
  LoadBalancerProbesListParams,
  LoadBalancersCreateOrUpdateParams,
  LoadBalancersDeleteParams,
  LoadBalancersGetParams,
  LoadBalancersListAllParams,
  LoadBalancersListParams,
  LoadBalancersUpdateTagsParams,
  LoadBalancingRule,
  NetworkInterfaceListResult,
  Probe,
  QueryValue,
  RequestOptions,
} from "./types";

export type * from "./types";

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
const DEFAULT_API_VERSION = "2018-06-01";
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

function subPath(subscriptionId: string, resourceGroupName: string, loadBalancerName: string): string {
  return (
    `/subscriptions/${encodeSegment(subscriptionId, "subscriptionId")}` +
    `/resourceGroups/${encodeSegment(resourceGroupName, "resourceGroupName")}` +
    `/providers/Microsoft.Network/loadBalancers/${encodeSegment(loadBalancerName, "loadBalancerName")}`
  );
}

/**
 * Typed client for the Azure Network load balancers API.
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

  /**
   * `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers`
   * (`LoadBalancers_ListAll`) — gets all the load balancers in a subscription.
   */
  loadBalancersListAll(
    params: LoadBalancersListAllParams,
    options: RequestOptions = {}
  ): Promise<LoadBalancerListResult> {
    return this.request<LoadBalancerListResult>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.Network/loadBalancers`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers`
   * (`LoadBalancers_List`) — gets all the load balancers in a resource group.
   */
  loadBalancersList(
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
   * `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}`
   * (`LoadBalancers_Delete`) — deletes the specified load balancer.
   */
  loadBalancersDelete(
    params: LoadBalancersDeleteParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      subPath(params.subscriptionId, params.resourceGroupName, params.loadBalancerName),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}`
   * (`LoadBalancers_Get`) — gets the specified load balancer.
   */
  loadBalancersGet(
    params: LoadBalancersGetParams,
    options: RequestOptions = {}
  ): Promise<LoadBalancer> {
    return this.request<LoadBalancer>(
      "GET",
      subPath(params.subscriptionId, params.resourceGroupName, params.loadBalancerName),
      { "api-version": params.apiVersion ?? this.apiVersion, $expand: params.expand },
      undefined,
      options
    );
  }

  /**
   * `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}`
   * (`LoadBalancers_UpdateTags`) — updates a load balancer tags.
   */
  loadBalancersUpdateTags(
    params: LoadBalancersUpdateTagsParams,
    options: RequestOptions = {}
  ): Promise<LoadBalancer> {
    return this.request<LoadBalancer>(
      "PATCH",
      subPath(params.subscriptionId, params.resourceGroupName, params.loadBalancerName),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /**
   * `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}`
   * (`LoadBalancers_CreateOrUpdate`) — creates or updates a load balancer.
   */
  loadBalancersCreateOrUpdate(
    params: LoadBalancersCreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<LoadBalancer> {
    return this.request<LoadBalancer>(
      "PUT",
      subPath(params.subscriptionId, params.resourceGroupName, params.loadBalancerName),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/backendAddressPools`
   * (`LoadBalancerBackendAddressPools_List`) — gets all the load balancer backed address pools.
   */
  loadBalancerBackendAddressPoolsList(
    params: LoadBalancerBackendAddressPoolsListParams,
    options: RequestOptions = {}
  ): Promise<LoadBalancerBackendAddressPoolListResult> {
    return this.request<LoadBalancerBackendAddressPoolListResult>(
      "GET",
      `${subPath(params.subscriptionId, params.resourceGroupName, params.loadBalancerName)}/backendAddressPools`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/backendAddressPools/{backendAddressPoolName}`
   * (`LoadBalancerBackendAddressPools_Get`) — gets load balancer backend address pool.
   */
  loadBalancerBackendAddressPoolsGet(
    params: LoadBalancerBackendAddressPoolsGetParams,
    options: RequestOptions = {}
  ): Promise<BackendAddressPool> {
    const path =
      `${subPath(params.subscriptionId, params.resourceGroupName, params.loadBalancerName)}` +
      `/backendAddressPools/${encodeSegment(params.backendAddressPoolName, "backendAddressPoolName")}`;
    return this.request<BackendAddressPool>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/frontendIPConfigurations`
   * (`LoadBalancerFrontendIPConfigurations_List`) — gets all the load balancer frontend IP configurations.
   */
  loadBalancerFrontendIPConfigurationsList(
    params: LoadBalancerFrontendIPConfigurationsListParams,
    options: RequestOptions = {}
  ): Promise<LoadBalancerFrontendIPConfigurationListResult> {
    return this.request<LoadBalancerFrontendIPConfigurationListResult>(
      "GET",
      `${subPath(params.subscriptionId, params.resourceGroupName, params.loadBalancerName)}/frontendIPConfigurations`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/frontendIPConfigurations/{frontendIPConfigurationName}`
   * (`LoadBalancerFrontendIPConfigurations_Get`) — gets load balancer frontend IP configuration.
   */
  loadBalancerFrontendIPConfigurationsGet(
    params: LoadBalancerFrontendIPConfigurationsGetParams,
    options: RequestOptions = {}
  ): Promise<FrontendIPConfiguration> {
    const path =
      `${subPath(params.subscriptionId, params.resourceGroupName, params.loadBalancerName)}` +
      `/frontendIPConfigurations/${encodeSegment(params.frontendIPConfigurationName, "frontendIPConfigurationName")}`;
    return this.request<FrontendIPConfiguration>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/inboundNatRules`
   * (`InboundNatRules_List`) — gets all the inbound nat rules in a load balancer.
   */
  inboundNatRulesList(
    params: InboundNatRulesListParams,
    options: RequestOptions = {}
  ): Promise<InboundNatRuleListResult> {
    return this.request<InboundNatRuleListResult>(
      "GET",
      `${subPath(params.subscriptionId, params.resourceGroupName, params.loadBalancerName)}/inboundNatRules`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}`
   * (`InboundNatRules_Delete`) — deletes the specified load balancer inbound nat rule.
   */
  inboundNatRulesDelete(
    params: InboundNatRulesDeleteParams,
    options: RequestOptions = {}
  ): Promise<void> {
    const path =
      `${subPath(params.subscriptionId, params.resourceGroupName, params.loadBalancerName)}` +
      `/inboundNatRules/${encodeSegment(params.inboundNatRuleName, "inboundNatRuleName")}`;
    return this.request<void>(
      "DELETE",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}`
   * (`InboundNatRules_Get`) — gets the specified load balancer inbound nat rule.
   */
  inboundNatRulesGet(
    params: InboundNatRulesGetParams,
    options: RequestOptions = {}
  ): Promise<InboundNatRule> {
    const path =
      `${subPath(params.subscriptionId, params.resourceGroupName, params.loadBalancerName)}` +
      `/inboundNatRules/${encodeSegment(params.inboundNatRuleName, "inboundNatRuleName")}`;
    return this.request<InboundNatRule>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion, $expand: params.expand },
      undefined,
      options
    );
  }

  /**
   * `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}`
   * (`InboundNatRules_CreateOrUpdate`) — creates or updates a load balancer inbound nat rule.
   */
  inboundNatRulesCreateOrUpdate(
    params: InboundNatRulesCreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<InboundNatRule> {
    const path =
      `${subPath(params.subscriptionId, params.resourceGroupName, params.loadBalancerName)}` +
      `/inboundNatRules/${encodeSegment(params.inboundNatRuleName, "inboundNatRuleName")}`;
    return this.request<InboundNatRule>(
      "PUT",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/loadBalancingRules`
   * (`LoadBalancerLoadBalancingRules_List`) — gets all the load balancing rules in a load balancer.
   */
  loadBalancerLoadBalancingRulesList(
    params: LoadBalancerLoadBalancingRulesListParams,
    options: RequestOptions = {}
  ): Promise<LoadBalancerLoadBalancingRuleListResult> {
    return this.request<LoadBalancerLoadBalancingRuleListResult>(
      "GET",
      `${subPath(params.subscriptionId, params.resourceGroupName, params.loadBalancerName)}/loadBalancingRules`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/loadBalancingRules/{loadBalancingRuleName}`
   * (`LoadBalancerLoadBalancingRules_Get`) — gets the specified load balancer load balancing rule.
   */
  loadBalancerLoadBalancingRulesGet(
    params: LoadBalancerLoadBalancingRulesGetParams,
    options: RequestOptions = {}
  ): Promise<LoadBalancingRule> {
    const path =
      `${subPath(params.subscriptionId, params.resourceGroupName, params.loadBalancerName)}` +
      `/loadBalancingRules/${encodeSegment(params.loadBalancingRuleName, "loadBalancingRuleName")}`;
    return this.request<LoadBalancingRule>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/networkInterfaces`
   * (`LoadBalancerNetworkInterfaces_List`) — gets associated load balancer network interfaces.
   */
  loadBalancerNetworkInterfacesList(
    params: LoadBalancerNetworkInterfacesListParams,
    options: RequestOptions = {}
  ): Promise<NetworkInterfaceListResult> {
    return this.request<NetworkInterfaceListResult>(
      "GET",
      `${subPath(params.subscriptionId, params.resourceGroupName, params.loadBalancerName)}/networkInterfaces`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/probes`
   * (`LoadBalancerProbes_List`) — gets all the load balancer probes.
   */
  loadBalancerProbesList(
    params: LoadBalancerProbesListParams,
    options: RequestOptions = {}
  ): Promise<LoadBalancerProbeListResult> {
    return this.request<LoadBalancerProbeListResult>(
      "GET",
      `${subPath(params.subscriptionId, params.resourceGroupName, params.loadBalancerName)}/probes`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/probes/{probeName}`
   * (`LoadBalancerProbes_Get`) — gets load balancer probe.
   */
  loadBalancerProbesGet(
    params: LoadBalancerProbesGetParams,
    options: RequestOptions = {}
  ): Promise<Probe> {
    const path =
      `${subPath(params.subscriptionId, params.resourceGroupName, params.loadBalancerName)}` +
      `/probes/${encodeSegment(params.probeName, "probeName")}`;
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
