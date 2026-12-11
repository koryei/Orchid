/**
 * Zero-dependency TypeScript SDK for the Azure Network load balancers API
 * (`apisguru-apis-azure.com-network-loadbalancer-2018-10-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * All untrusted input is funnelled through the hardening primitives of
 * `./security` (path traversal, CRLF/header injection, prototype pollution,
 * oversized payloads and secret redaction).
 */
import {
  SecurityError,
  assertSafePayload,
  encodePathSegment,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const LB = "Microsoft.Network/loadBalancers";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: `/subscriptions/{subscriptionId}/providers/${LB}`, operationId: "LoadBalancers_ListAll" },
  {
    method: "GET",
    path: `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/${LB}`,
    operationId: "LoadBalancers_List",
  },
  {
    method: "DELETE",
    path: `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/${LB}/{loadBalancerName}`,
    operationId: "LoadBalancers_Delete",
  },
  {
    method: "GET",
    path: `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/${LB}/{loadBalancerName}`,
    operationId: "LoadBalancers_Get",
  },
  {
    method: "PATCH",
    path: `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/${LB}/{loadBalancerName}`,
    operationId: "LoadBalancers_UpdateTags",
  },
  {
    method: "PUT",
    path: `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/${LB}/{loadBalancerName}`,
    operationId: "LoadBalancers_CreateOrUpdate",
  },
  {
    method: "GET",
    path: `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/${LB}/{loadBalancerName}/backendAddressPools`,
    operationId: "LoadBalancerBackendAddressPools_List",
  },
  {
    method: "GET",
    path: `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/${LB}/{loadBalancerName}/backendAddressPools/{backendAddressPoolName}`,
    operationId: "LoadBalancerBackendAddressPools_Get",
  },
  {
    method: "GET",
    path: `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/${LB}/{loadBalancerName}/frontendIPConfigurations`,
    operationId: "LoadBalancerFrontendIPConfigurations_List",
  },
  {
    method: "GET",
    path: `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/${LB}/{loadBalancerName}/frontendIPConfigurations/{frontendIPConfigurationName}`,
    operationId: "LoadBalancerFrontendIPConfigurations_Get",
  },
  {
    method: "GET",
    path: `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/${LB}/{loadBalancerName}/inboundNatRules`,
    operationId: "InboundNatRules_List",
  },
  {
    method: "DELETE",
    path: `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/${LB}/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}`,
    operationId: "InboundNatRules_Delete",
  },
  {
    method: "GET",
    path: `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/${LB}/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}`,
    operationId: "InboundNatRules_Get",
  },
  {
    method: "PUT",
    path: `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/${LB}/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}`,
    operationId: "InboundNatRules_CreateOrUpdate",
  },
  {
    method: "GET",
    path: `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/${LB}/{loadBalancerName}/loadBalancingRules`,
    operationId: "LoadBalancerLoadBalancingRules_List",
  },
  {
    method: "GET",
    path: `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/${LB}/{loadBalancerName}/loadBalancingRules/{loadBalancingRuleName}`,
    operationId: "LoadBalancerLoadBalancingRules_Get",
  },
  {
    method: "GET",
    path: `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/${LB}/{loadBalancerName}/networkInterfaces`,
    operationId: "LoadBalancerNetworkInterfaces_List",
  },
  {
    method: "GET",
    path: `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/${LB}/{loadBalancerName}/outboundRules`,
    operationId: "LoadBalancerOutboundRules_List",
  },
  {
    method: "GET",
    path: `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/${LB}/{loadBalancerName}/outboundRules/{outboundRuleName}`,
    operationId: "LoadBalancerOutboundRules_Get",
  },
  {
    method: "GET",
    path: `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/${LB}/{loadBalancerName}/probes`,
    operationId: "LoadBalancerProbes_List",
  },
  {
    method: "GET",
    path: `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/${LB}/{loadBalancerName}/probes/{probeName}`,
    operationId: "LoadBalancerProbes_Get",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Reference to another subresource. */
export interface SubResource {
  readonly id?: string;
}

/** Common Azure resource fields. */
export interface BaseResource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** Pageable list envelope returned by Azure list operations. */
export interface ListResult<T> {
  readonly nextLink?: string;
  readonly value?: readonly T[];
}

/** SKU of a load balancer. */
export interface LoadBalancerSku {
  readonly name?: "Basic" | "Standard";
}

/** Backend address pool of a load balancer. */
export interface BackendAddressPool {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: {
    readonly backendIPConfigurations?: readonly SubResource[];
    readonly loadBalancingRules?: readonly SubResource[];
    readonly outboundRule?: SubResource;
    readonly outboundRules?: readonly SubResource[];
    readonly provisioningState?: string;
  };
}

/** Frontend IP configuration of a load balancer. */
export interface FrontendIPConfiguration {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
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

/** Inbound NAT rule of a load balancer. */
export interface InboundNatRule {
  readonly etag?: string;
  readonly id?: string;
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

/** Load balancing rule of a load balancer. */
export interface LoadBalancingRule {
  readonly etag?: string;
  readonly id?: string;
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

/** Outbound rule of a load balancer. */
export interface OutboundRule {
  readonly etag?: string;
  readonly id?: string;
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

/** Probe of a load balancer. */
export interface Probe {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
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
export interface NetworkInterface extends BaseResource {
  readonly etag?: string;
  readonly properties?: {
    readonly macAddress?: string;
    readonly primary?: boolean;
    readonly provisioningState?: string;
    readonly resourceGuid?: string;
    readonly virtualMachine?: SubResource;
  };
}

/** LoadBalancer resource. */
export interface LoadBalancer extends BaseResource {
  readonly etag?: string;
  readonly sku?: LoadBalancerSku;
  readonly properties?: {
    readonly backendAddressPools?: readonly BackendAddressPool[];
    readonly frontendIPConfigurations?: readonly FrontendIPConfiguration[];
    readonly inboundNatPools?: readonly SubResource[];
    readonly inboundNatRules?: readonly InboundNatRule[];
    readonly loadBalancingRules?: readonly LoadBalancingRule[];
    readonly outboundRules?: readonly OutboundRule[];
    readonly probes?: readonly Probe[];
    readonly provisioningState?: string;
    readonly resourceGuid?: string;
  };
}

/** Tags-only payload accepted by the PATCH operation. */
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
  /** Async access-token supplier (single-flight across concurrent requests). */
  getToken?: () => Promise<string | undefined>;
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

/** Parameters for operations addressed by subscription only. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Parameters for operations addressed by subscription and resource group. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Parameters for operations addressed by a load balancer name. */
export interface LoadBalancerParams extends ResourceGroupParams {
  loadBalancerName: string;
}

/** Optional OData expansion accepted by some GET operations. */
export interface ExpandParams {
  expand?: string;
}

/** Parameters for the load balancer GET operation. */
export interface LoadBalancerGetParams extends LoadBalancerParams, ExpandParams {}

/** Parameters for the load balancer PATCH operation. */
export interface LoadBalancerTagsParams extends LoadBalancerParams {
  body: TagsObject;
}

/** Parameters for the load balancer PUT operation. */
export interface LoadBalancerPutParams extends LoadBalancerParams {
  body: LoadBalancer;
}

/** Parameters for the backend address pool GET operation. */
export interface BackendAddressPoolParams extends LoadBalancerParams {
  backendAddressPoolName: string;
}

/** Parameters for the frontend IP configuration GET operation. */
export interface FrontendIPConfigurationParams extends LoadBalancerParams {
  frontendIPConfigurationName: string;
}

/** Parameters for operations addressed by an inbound NAT rule name. */
export interface InboundNatRuleParams extends LoadBalancerParams {
  inboundNatRuleName: string;
}

/** Parameters for the inbound NAT rule GET operation. */
export interface InboundNatRuleGetParams extends InboundNatRuleParams, ExpandParams {}

/** Parameters for the inbound NAT rule PUT operation. */
export interface InboundNatRulePutParams extends InboundNatRuleParams {
  body: InboundNatRule;
}

/** Parameters for the load balancing rule GET operation. */
export interface LoadBalancingRuleParams extends LoadBalancerParams {
  loadBalancingRuleName: string;
}

/** Parameters for the outbound rule GET operation. */
export interface OutboundRuleParams extends LoadBalancerParams {
  outboundRuleName: string;
}

/** Parameters for the probe GET operation. */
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
const DEFAULT_API_VERSION = "2018-10-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const MAX_RETRY_AFTER_SECONDS = 30;
const MAX_QUERY_VALUE = 1_024;

function pick(entries: Record<string, QueryValue>): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(entries)) {
    if (value !== undefined && value !== null && value !== "") {
      out[key] = value;
    }
  }
  return out;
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
 * const page = await client.loadBalancersList({ subscriptionId: "sub", resourceGroupName: "rg" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly tokenProvider: (() => Promise<string | undefined>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private refresh: Promise<string | undefined> | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.tokenProvider = options.getToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (/[\u0000-\u001f\u007f]/.test(path) || path.includes("\\") || /(^|\/)\.\.(\/|$)/.test(path)) {
      throw new SecurityError("Illegal path rejected (traversal or control characters)");
    }
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new SecurityError("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        const text = String(value);
        if (/[\u0000-\u001f\u007f]/.test(text)) {
          throw new SecurityError(`Illegal control character in query parameter: ${key}`);
        }
        if (text.length > MAX_QUERY_VALUE) {
          throw new SecurityError(`Query parameter is too long: ${key}`);
        }
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  private subscription(subscriptionId: string): string {
    return `/subscriptions/${encodePathSegment(subscriptionId, "subscriptionId")}`;
  }

  private resourceGroup(params: ResourceGroupParams): string {
    return (
      `${this.subscription(params.subscriptionId)}/resourceGroups/` +
      encodePathSegment(params.resourceGroupName, "resourceGroupName")
    );
  }

  private loadBalancer(params: LoadBalancerParams): string {
    return (
      `${this.resourceGroup(params)}/providers/${LB}/` +
      encodePathSegment(params.loadBalancerName, "loadBalancerName")
    );
  }

  private version(params: SubscriptionParams): string {
    return params.apiVersion ?? this.apiVersion;
  }

  /** Single-flight token resolution: concurrent callers share one refresh. */
  private async currentToken(): Promise<string | undefined> {
    if (!this.tokenProvider) {
      return this.accessToken;
    }
    this.refresh ??= this.tokenProvider().finally(() => {
      this.refresh = undefined;
    });
    return this.refresh;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers` */
  async loadBalancersListAll(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ListResult<LoadBalancer>> {
    return this.request<ListResult<LoadBalancer>>(
      "GET",
      `${this.subscription(params.subscriptionId)}/providers/${LB}`,
      pick({ "api-version": this.version(params) }),
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers` */
  async loadBalancersList(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ListResult<LoadBalancer>> {
    return this.request<ListResult<LoadBalancer>>(
      "GET",
      `${this.resourceGroup(params)}/providers/${LB}`,
      pick({ "api-version": this.version(params) }),
      undefined,
      options
    );
  }

  /** `DELETE .../loadBalancers/{loadBalancerName}` */
  async loadBalancersDelete(params: LoadBalancerParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.loadBalancer(params),
      pick({ "api-version": this.version(params) }),
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}` */
  async loadBalancersGet(
    params: LoadBalancerGetParams,
    options: RequestOptions = {}
  ): Promise<LoadBalancer> {
    return this.request<LoadBalancer>(
      "GET",
      this.loadBalancer(params),
      pick({ "api-version": this.version(params), $expand: params.expand }),
      undefined,
      options
    );
  }

  /** `PATCH .../loadBalancers/{loadBalancerName}` */
  async loadBalancersUpdateTags(
    params: LoadBalancerTagsParams,
    options: RequestOptions = {}
  ): Promise<LoadBalancer> {
    return this.request<LoadBalancer>(
      "PATCH",
      this.loadBalancer(params),
      pick({ "api-version": this.version(params) }),
      params.body,
      options
    );
  }

  /** `PUT .../loadBalancers/{loadBalancerName}` */
  async loadBalancersCreateOrUpdate(
    params: LoadBalancerPutParams,
    options: RequestOptions = {}
  ): Promise<LoadBalancer> {
    return this.request<LoadBalancer>(
      "PUT",
      this.loadBalancer(params),
      pick({ "api-version": this.version(params) }),
      params.body,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/backendAddressPools` */
  async backendAddressPoolsList(
    params: LoadBalancerParams,
    options: RequestOptions = {}
  ): Promise<ListResult<BackendAddressPool>> {
    return this.request<ListResult<BackendAddressPool>>(
      "GET",
      `${this.loadBalancer(params)}/backendAddressPools`,
      pick({ "api-version": this.version(params) }),
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/backendAddressPools/{backendAddressPoolName}` */
  async backendAddressPoolsGet(
    params: BackendAddressPoolParams,
    options: RequestOptions = {}
  ): Promise<BackendAddressPool> {
    return this.request<BackendAddressPool>(
      "GET",
      `${this.loadBalancer(params)}/backendAddressPools/` +
        encodePathSegment(params.backendAddressPoolName, "backendAddressPoolName"),
      pick({ "api-version": this.version(params) }),
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/frontendIPConfigurations` */
  async frontendIPConfigurationsList(
    params: LoadBalancerParams,
    options: RequestOptions = {}
  ): Promise<ListResult<FrontendIPConfiguration>> {
    return this.request<ListResult<FrontendIPConfiguration>>(
      "GET",
      `${this.loadBalancer(params)}/frontendIPConfigurations`,
      pick({ "api-version": this.version(params) }),
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/frontendIPConfigurations/{frontendIPConfigurationName}` */
  async frontendIPConfigurationsGet(
    params: FrontendIPConfigurationParams,
    options: RequestOptions = {}
  ): Promise<FrontendIPConfiguration> {
    return this.request<FrontendIPConfiguration>(
      "GET",
      `${this.loadBalancer(params)}/frontendIPConfigurations/` +
        encodePathSegment(params.frontendIPConfigurationName, "frontendIPConfigurationName"),
      pick({ "api-version": this.version(params) }),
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
      `${this.loadBalancer(params)}/inboundNatRules`,
      pick({ "api-version": this.version(params) }),
      undefined,
      options
    );
  }

  /** `DELETE .../loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}` */
  async inboundNatRulesDelete(
    params: InboundNatRuleParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      `${this.loadBalancer(params)}/inboundNatRules/` +
        encodePathSegment(params.inboundNatRuleName, "inboundNatRuleName"),
      pick({ "api-version": this.version(params) }),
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
      `${this.loadBalancer(params)}/inboundNatRules/` +
        encodePathSegment(params.inboundNatRuleName, "inboundNatRuleName"),
      pick({ "api-version": this.version(params), $expand: params.expand }),
      undefined,
      options
    );
  }

  /** `PUT .../loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}` */
  async inboundNatRulesCreateOrUpdate(
    params: InboundNatRulePutParams,
    options: RequestOptions = {}
  ): Promise<InboundNatRule> {
    return this.request<InboundNatRule>(
      "PUT",
      `${this.loadBalancer(params)}/inboundNatRules/` +
        encodePathSegment(params.inboundNatRuleName, "inboundNatRuleName"),
      pick({ "api-version": this.version(params) }),
      params.body,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/loadBalancingRules` */
  async loadBalancingRulesList(
    params: LoadBalancerParams,
    options: RequestOptions = {}
  ): Promise<ListResult<LoadBalancingRule>> {
    return this.request<ListResult<LoadBalancingRule>>(
      "GET",
      `${this.loadBalancer(params)}/loadBalancingRules`,
      pick({ "api-version": this.version(params) }),
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/loadBalancingRules/{loadBalancingRuleName}` */
  async loadBalancingRulesGet(
    params: LoadBalancingRuleParams,
    options: RequestOptions = {}
  ): Promise<LoadBalancingRule> {
    return this.request<LoadBalancingRule>(
      "GET",
      `${this.loadBalancer(params)}/loadBalancingRules/` +
        encodePathSegment(params.loadBalancingRuleName, "loadBalancingRuleName"),
      pick({ "api-version": this.version(params) }),
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/networkInterfaces` */
  async networkInterfacesList(
    params: LoadBalancerParams,
    options: RequestOptions = {}
  ): Promise<ListResult<NetworkInterface>> {
    return this.request<ListResult<NetworkInterface>>(
      "GET",
      `${this.loadBalancer(params)}/networkInterfaces`,
      pick({ "api-version": this.version(params) }),
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/outboundRules` */
  async outboundRulesList(
    params: LoadBalancerParams,
    options: RequestOptions = {}
  ): Promise<ListResult<OutboundRule>> {
    return this.request<ListResult<OutboundRule>>(
      "GET",
      `${this.loadBalancer(params)}/outboundRules`,
      pick({ "api-version": this.version(params) }),
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/outboundRules/{outboundRuleName}` */
  async outboundRulesGet(
    params: OutboundRuleParams,
    options: RequestOptions = {}
  ): Promise<OutboundRule> {
    return this.request<OutboundRule>(
      "GET",
      `${this.loadBalancer(params)}/outboundRules/` +
        encodePathSegment(params.outboundRuleName, "outboundRuleName"),
      pick({ "api-version": this.version(params) }),
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/probes` */
  async probesList(
    params: LoadBalancerParams,
    options: RequestOptions = {}
  ): Promise<ListResult<Probe>> {
    return this.request<ListResult<Probe>>(
      "GET",
      `${this.loadBalancer(params)}/probes`,
      pick({ "api-version": this.version(params) }),
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/probes/{probeName}` */
  async probesGet(params: ProbeParams, options: RequestOptions = {}): Promise<Probe> {
    return this.request<Probe>(
      "GET",
      `${this.loadBalancer(params)}/probes/${encodePathSegment(params.probeName, "probeName")}`,
      pick({ "api-version": this.version(params) }),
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
    const payload = body === undefined ? undefined : JSON.stringify(body);
    if (payload !== undefined) {
      assertSafePayload(body);
    }
    if (options.signal?.aborted) {
      throw new SecurityError(`Request aborted: ${method} ${path}`);
    }

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      const token = await this.currentToken();
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = payload;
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
        throw new ApiError(
          redactSecrets(`HTTP ${response.status} for ${method} ${path}`, [token]),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (options.signal?.aborted) {
          throw new SecurityError(redactSecrets(`Request aborted: ${method} ${path}`, [token]));
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw new SecurityError(
          redactSecrets(
            `Request failed: ${method} ${path}: ${error instanceof Error ? error.message : "unknown error"}`,
            [token]
          )
        );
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
      return Math.min(retryAfter, MAX_RETRY_AFTER_SECONDS) * 1000;
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
