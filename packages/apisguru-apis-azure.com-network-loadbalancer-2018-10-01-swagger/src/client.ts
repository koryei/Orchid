/**
 * Zero-dependency TypeScript SDK for the Azure Network load balancers API.
 * Web Standards only: `fetch`, `URL`, `Headers`, `AbortController`.
 * Every endpoint is one short row of {@link ROWS}; the client methods and the
 * exported manifest are derived from that table.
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
const S = `/subscriptions/{subscriptionId}/providers/${LB}`;
const R = `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/${LB}`;
const L = `${R}/{loadBalancerName}`;
const BE = `${L}/backendAddressPools`;
const FE = `${L}/frontendIPConfigurations`;
const NAT = `${L}/inboundNatRules`;
const RULE = `${L}/loadBalancingRules`;
const NIC = `${L}/networkInterfaces`;
const OUT = `${L}/outboundRules`;
const PROBE = `${L}/probes`;

const ROWS: readonly (readonly [string, string, string])[] = [
  ["GET", S, "LoadBalancers_ListAll"],
  ["GET", R, "LoadBalancers_List"],
  ["DELETE", L, "LoadBalancers_Delete"],
  ["GET", L, "LoadBalancers_Get"],
  ["PATCH", L, "LoadBalancers_UpdateTags"],
  ["PUT", L, "LoadBalancers_CreateOrUpdate"],
  ["GET", BE, "LoadBalancerBackendAddressPools_List"],
  ["GET", `${BE}/{backendAddressPoolName}`, "LoadBalancerBackendAddressPools_Get"],
  ["GET", FE, "LoadBalancerFrontendIPConfigurations_List"],
  ["GET", `${FE}/{frontendIPConfigurationName}`, "LoadBalancerFrontendIPConfigurations_Get"],
  ["GET", NAT, "InboundNatRules_List"],
  ["DELETE", `${NAT}/{inboundNatRuleName}`, "InboundNatRules_Delete"],
  ["GET", `${NAT}/{inboundNatRuleName}`, "InboundNatRules_Get"],
  ["PUT", `${NAT}/{inboundNatRuleName}`, "InboundNatRules_CreateOrUpdate"],
  ["GET", RULE, "LoadBalancerLoadBalancingRules_List"],
  ["GET", `${RULE}/{loadBalancingRuleName}`, "LoadBalancerLoadBalancingRules_Get"],
  ["GET", NIC, "LoadBalancerNetworkInterfaces_List"],
  ["GET", OUT, "LoadBalancerOutboundRules_List"],
  ["GET", `${OUT}/{outboundRuleName}`, "LoadBalancerOutboundRules_Get"],
  ["GET", PROBE, "LoadBalancerProbes_List"],
  ["GET", `${PROBE}/{probeName}`, "LoadBalancerProbes_Get"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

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
  baseUrl?: string;
  apiVersion?: string;
  accessToken?: string;
  getToken?: () => Promise<string | undefined>;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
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
const RETRYABLE = [429, 502, 503, 504];
const MAX_QUERY_VALUE = 1_024;
const CONTROL = /[\u0000-\u001f\u007f]/;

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
  private readonly version: string;
  private readonly token: string | undefined;
  private readonly provider: (() => Promise<string | undefined>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private refresh: Promise<string | undefined> | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.version = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.accessToken;
    this.provider = options.getToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (CONTROL.test(path) || path.includes("\\") || /(^|\/)\.\.(\/|$)/.test(path)) {
      throw new SecurityError("Illegal path rejected");
    }
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new SecurityError("URL origin mismatch");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        const text = String(value);
        if (CONTROL.test(text)) {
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

  private q(params: SubscriptionParams, extra: Record<string, QueryValue> = {}): Record<string, QueryValue> {
    return { "api-version": params.apiVersion ?? this.version, ...extra };
  }

  /** Single-flight token resolution: concurrent callers share one refresh. */
  private async currentToken(): Promise<string | undefined> {
    if (!this.provider) {
      return this.token;
    }
    this.refresh ??= this.provider().finally(() => {
      this.refresh = undefined;
    });
    return this.refresh;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers` */
  loadBalancersListAll(params: SubscriptionParams, options?: RequestOptions) {
    return this.call<ListResult<LoadBalancer>>("GET", S, params, this.q(params), undefined, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers` */
  loadBalancersList(params: ResourceGroupParams, options?: RequestOptions) {
    return this.call<ListResult<LoadBalancer>>("GET", R, params, this.q(params), undefined, options);
  }

  /** `DELETE .../loadBalancers/{loadBalancerName}` */
  async loadBalancersDelete(params: LoadBalancerParams, options?: RequestOptions): Promise<void> {
    await this.call<unknown>("DELETE", L, params, this.q(params), undefined, options);
  }

  /** `GET .../loadBalancers/{loadBalancerName}` */
  loadBalancersGet(params: LoadBalancerGetParams, options?: RequestOptions) {
    return this.call<LoadBalancer>("GET", L, params, this.q(params, { $expand: params.expand }), undefined, options);
  }

  /** `PATCH .../loadBalancers/{loadBalancerName}` */
  loadBalancersUpdateTags(params: LoadBalancerTagsParams, options?: RequestOptions) {
    return this.call<LoadBalancer>("PATCH", L, params, this.q(params), params.body, options);
  }

  /** `PUT .../loadBalancers/{loadBalancerName}` */
  loadBalancersCreateOrUpdate(params: LoadBalancerPutParams, options?: RequestOptions) {
    return this.call<LoadBalancer>("PUT", L, params, this.q(params), params.body, options);
  }

  /** `GET .../loadBalancers/{loadBalancerName}/backendAddressPools` */
  backendAddressPoolsList(params: LoadBalancerParams, options?: RequestOptions) {
    return this.call<ListResult<BackendAddressPool>>("GET", BE, params, this.q(params), undefined, options);
  }

  /** `GET .../backendAddressPools/{backendAddressPoolName}` */
  backendAddressPoolsGet(params: BackendAddressPoolParams, options?: RequestOptions) {
    return this.call<BackendAddressPool>("GET", `${BE}/{backendAddressPoolName}`, params, this.q(params), undefined, options);
  }

  /** `GET .../loadBalancers/{loadBalancerName}/frontendIPConfigurations` */
  frontendIPConfigurationsList(params: LoadBalancerParams, options?: RequestOptions) {
    return this.call<ListResult<FrontendIPConfiguration>>("GET", FE, params, this.q(params), undefined, options);
  }

  /** `GET .../frontendIPConfigurations/{frontendIPConfigurationName}` */
  frontendIPConfigurationsGet(params: FrontendIPConfigurationParams, options?: RequestOptions) {
    return this.call<FrontendIPConfiguration>(
      "GET",
      `${FE}/{frontendIPConfigurationName}`,
      params,
      this.q(params),
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/inboundNatRules` */
  inboundNatRulesList(params: LoadBalancerParams, options?: RequestOptions) {
    return this.call<ListResult<InboundNatRule>>("GET", NAT, params, this.q(params), undefined, options);
  }

  /** `DELETE .../inboundNatRules/{inboundNatRuleName}` */
  async inboundNatRulesDelete(params: InboundNatRuleParams, options?: RequestOptions): Promise<void> {
    await this.call<unknown>("DELETE", `${NAT}/{inboundNatRuleName}`, params, this.q(params), undefined, options);
  }

  /** `GET .../inboundNatRules/{inboundNatRuleName}` */
  inboundNatRulesGet(params: InboundNatRuleGetParams, options?: RequestOptions) {
    return this.call<InboundNatRule>(
      "GET",
      `${NAT}/{inboundNatRuleName}`,
      params,
      this.q(params, { $expand: params.expand }),
      undefined,
      options
    );
  }

  /** `PUT .../inboundNatRules/{inboundNatRuleName}` */
  inboundNatRulesCreateOrUpdate(params: InboundNatRulePutParams, options?: RequestOptions) {
    return this.call<InboundNatRule>(
      "PUT",
      `${NAT}/{inboundNatRuleName}`,
      params,
      this.q(params),
      params.body,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/loadBalancingRules` */
  loadBalancingRulesList(params: LoadBalancerParams, options?: RequestOptions) {
    return this.call<ListResult<LoadBalancingRule>>("GET", RULE, params, this.q(params), undefined, options);
  }

  /** `GET .../loadBalancingRules/{loadBalancingRuleName}` */
  loadBalancingRulesGet(params: LoadBalancingRuleParams, options?: RequestOptions) {
    return this.call<LoadBalancingRule>(
      "GET",
      `${RULE}/{loadBalancingRuleName}`,
      params,
      this.q(params),
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/networkInterfaces` */
  networkInterfacesList(params: LoadBalancerParams, options?: RequestOptions) {
    return this.call<ListResult<NetworkInterface>>("GET", NIC, params, this.q(params), undefined, options);
  }

  /** `GET .../loadBalancers/{loadBalancerName}/outboundRules` */
  outboundRulesList(params: LoadBalancerParams, options?: RequestOptions) {
    return this.call<ListResult<OutboundRule>>("GET", OUT, params, this.q(params), undefined, options);
  }

  /** `GET .../outboundRules/{outboundRuleName}` */
  outboundRulesGet(params: OutboundRuleParams, options?: RequestOptions) {
    return this.call<OutboundRule>("GET", `${OUT}/{outboundRuleName}`, params, this.q(params), undefined, options);
  }

  /** `GET .../loadBalancers/{loadBalancerName}/probes` */
  probesList(params: LoadBalancerParams, options?: RequestOptions) {
    return this.call<ListResult<Probe>>("GET", PROBE, params, this.q(params), undefined, options);
  }

  /** `GET .../probes/{probeName}` */
  probesGet(params: ProbeParams, options?: RequestOptions) {
    return this.call<Probe>("GET", `${PROBE}/{probeName}`, params, this.q(params), undefined, options);
  }

  private async call<T>(
    method: string,
    template: string,
    params: object,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions = {}
  ): Promise<T> {
    const values = params as Record<string, unknown>;
    const path = template.replace(/\{(\w+)\}/g, (match, key: string) =>
      key in values ? encodePathSegment(String(values[key]), key) : match
    );
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    if (payload !== undefined) {
      assertSafePayload(body);
    }
    const signal = options.signal;
    if (signal?.aborted) {
      throw new SecurityError(`Request aborted: ${method} ${path}`);
    }

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      signal?.addEventListener("abort", forward, { once: true });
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
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
          const after = Number(response.headers.get("Retry-After") ?? "0");
          await sleep(after > 0 ? Math.min(after, 30) * 1000 : this.baseDelayMs * (attempt + 1));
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
        if (signal?.aborted) {
          throw new SecurityError(`Request aborted: ${method} ${path}`);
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
        signal?.removeEventListener("abort", forward);
      }
    }
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
