/**
 * Zero-dependency TypeScript SDK for the Azure Network Load Balancer
 * management plane (`apisguru-apis-azure.com-network-loadbalancer-2019-02-01-swagger`).
 *
 * Every OpenAPI operation is one row of {@link SDK_ENDPOINTS}. A single
 * dispatcher fills the `{param}` placeholders of that row, validates every
 * caller supplied value and sends the request with Web Standards only:
 * `fetch`, `URL`, `Headers` and `AbortController`.
 */
import {
  ApiError,
  decode,
  encodeBody,
  fillPath,
  normalizePath,
  redactSecrets,
  safeHeaderName,
  safeHeaderValue,
  safeQueryKey,
  sleep,
} from "./http";

export {
  ApiError,
  TokenCache,
  encodeBody,
  encodeSegment,
  redactSecrets,
  safeHeaderName,
  safeHeaderValue,
  safeQueryKey,
  sanitizePayload,
} from "./http";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUB = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers";
const RG =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers";
const LB = `${RG}/{loadBalancerName}`;

/** `[method, path template, operationId]` for 100% of the OpenAPI document. */
const ROWS: readonly (readonly [string, string, string])[] = [
  ["GET", SUB, "LoadBalancers_ListAll"],
  ["GET", RG, "LoadBalancers_List"],
  ["DELETE", LB, "LoadBalancers_Delete"],
  ["GET", LB, "LoadBalancers_Get"],
  ["PATCH", LB, "LoadBalancers_UpdateTags"],
  ["PUT", LB, "LoadBalancers_CreateOrUpdate"],
  ["GET", `${LB}/backendAddressPools`, "LoadBalancerBackendAddressPools_List"],
  ["GET", `${LB}/backendAddressPools/{backendAddressPoolName}`, "LoadBalancerBackendAddressPools_Get"],
  ["GET", `${LB}/frontendIPConfigurations`, "LoadBalancerFrontendIPConfigurations_List"],
  ["GET", `${LB}/frontendIPConfigurations/{frontendIPConfigurationName}`, "LoadBalancerFrontendIPConfigurations_Get"],
  ["GET", `${LB}/inboundNatRules`, "InboundNatRules_List"],
  ["DELETE", `${LB}/inboundNatRules/{inboundNatRuleName}`, "InboundNatRules_Delete"],
  ["GET", `${LB}/inboundNatRules/{inboundNatRuleName}`, "InboundNatRules_Get"],
  ["PUT", `${LB}/inboundNatRules/{inboundNatRuleName}`, "InboundNatRules_CreateOrUpdate"],
  ["GET", `${LB}/loadBalancingRules`, "LoadBalancerLoadBalancingRules_List"],
  ["GET", `${LB}/loadBalancingRules/{loadBalancingRuleName}`, "LoadBalancerLoadBalancingRules_Get"],
  ["GET", `${LB}/networkInterfaces`, "LoadBalancerNetworkInterfaces_List"],
  ["GET", `${LB}/outboundRules`, "LoadBalancerOutboundRules_List"],
  ["GET", `${LB}/outboundRules/{outboundRuleName}`, "LoadBalancerOutboundRules_Get"],
  ["GET", `${LB}/probes`, "LoadBalancerProbes_List"],
  ["GET", `${LB}/probes/{probeName}`, "LoadBalancerProbes_Get"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(
  ([method, path, operationId]) => ({ method, path, operationId })
);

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

/** Every parameter bag accepted by the generic dispatcher. */
type Params = CommonParams & { readonly expand?: string; readonly body?: unknown };

const BASE_URL = "https://management.azure.com";
const API_VERSION = "2019-02-01";
const RETRY_STATUS = new Set<number>([429, 502, 503, 504]);

/**
 * Typed client for the Azure Network Load Balancer management plane.
 *
 * Every operation is served by the same `call` dispatcher: the table row
 * supplies the method and path template, the parameter bag supplies the
 * values, and one shared `send` handles auth, retries and timeouts.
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
    this.baseUrl = options.baseUrl ?? BASE_URL;
    this.apiVersion = options.apiVersion ?? API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/$/, "");
    const baseUrl = new URL(base);
    if (baseUrl.protocol !== "https:" && baseUrl.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${baseUrl.protocol}`);
    }
    const url = new URL(`${base}${normalizePath(path)}`);
    if (url.origin !== baseUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      const safeKey = safeQueryKey(key);
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(safeKey, String(value));
      }
    }
    return url;
  }

  /** Operations of the `LoadBalancers` tag. */
  readonly loadBalancers = {
    listAll: (params: SubscriptionParams): Promise<LoadBalancerListResult> => this.call(0, params),
    list: (params: ResourceGroupParams): Promise<LoadBalancerListResult> => this.call(1, params),
    get: (params: GetLoadBalancerParams): Promise<LoadBalancer> => this.call(3, params),
    createOrUpdate: (params: CreateOrUpdateParams): Promise<LoadBalancer> =>
      this.call(5, params),
    updateTags: (params: UpdateTagsParams): Promise<LoadBalancer> => this.call(4, params),
    delete: (params: LoadBalancerParams): Promise<OperationResult> => this.call(2, params),
  };

  /** Operations of the `LoadBalancerBackendAddressPools` tag. */
  readonly backendAddressPools = {
    list: (params: LoadBalancerParams): Promise<LoadBalancerBackendAddressPoolListResult> =>
      this.call(6, params),
    get: (params: BackendAddressPoolParams): Promise<BackendAddressPool> => this.call(7, params),
  };

  /** Operations of the `LoadBalancerFrontendIPConfigurations` tag. */
  readonly frontendIPConfigurations = {
    list: (params: LoadBalancerParams): Promise<LoadBalancerFrontendIPConfigurationListResult> =>
      this.call(8, params),
    get: (params: FrontendIPConfigurationParams): Promise<FrontendIPConfiguration> =>
      this.call(9, params),
  };

  /** Operations of the `InboundNatRules` tag. */
  readonly inboundNatRules = {
    list: (params: LoadBalancerParams): Promise<InboundNatRuleListResult> => this.call(10, params),
    get: (params: GetInboundNatRuleParams): Promise<InboundNatRule> => this.call(12, params),
    createOrUpdate: (params: CreateInboundNatRuleParams): Promise<InboundNatRule> =>
      this.call(13, params),
    delete: (params: GetInboundNatRuleParams): Promise<OperationResult> => this.call(11, params),
  };

  /** Operations of the `LoadBalancerLoadBalancingRules` tag. */
  readonly loadBalancingRules = {
    list: (params: LoadBalancerParams): Promise<LoadBalancerLoadBalancingRuleListResult> =>
      this.call(14, params),
    get: (params: LoadBalancingRuleParams): Promise<LoadBalancingRule> => this.call(15, params),
  };

  /** Operations of the `LoadBalancerNetworkInterfaces` tag. */
  readonly networkInterfaces = {
    list: (params: LoadBalancerParams): Promise<NetworkInterfaceListResult> =>
      this.call(16, params),
  };

  /** Operations of the `LoadBalancerOutboundRules` tag. */
  readonly outboundRules = {
    list: (params: LoadBalancerParams): Promise<LoadBalancerOutboundRuleListResult> =>
      this.call(17, params),
    get: (params: OutboundRuleParams): Promise<OutboundRule> => this.call(18, params),
  };

  /** Operations of the `LoadBalancerProbes` tag. */
  readonly probes = {
    list: (params: LoadBalancerParams): Promise<LoadBalancerProbeListResult> =>
      this.call(19, params),
    get: (params: ProbeParams): Promise<Probe> => this.call(20, params),
  };

  /** Dispatch one table row: build path, query and body, then send. */
  private async call<T>(name: number, params: Params): Promise<T> {
    const [method = "GET", template = ""] = ROWS[name] ?? [];
    const query: Record<string, QueryValue> = {
      "api-version": params.apiVersion ?? this.apiVersion,
    };
    if (params.expand !== undefined) {
      query.$expand = params.expand;
    }
    const response = await this.send(
      method,
      fillPath(template, params),
      query,
      params.signal,
      params.body
    );
    const text = await response.text();
    if (method !== "DELETE") {
      return decode<T>(text);
    }
    const headers: Record<string, string> = {};
    response.headers.forEach((value, key) => {
      headers[key.toLowerCase()] = value;
    });
    const result: OperationResult = { status: response.status, headers };
    return (text.length === 0 ? result : { ...result, body: decode<unknown>(text) }) as T;
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    signal: AbortSignal | undefined,
    body: unknown
  ): Promise<Response> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : encodeBody(body);

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(safeHeaderName(key), safeHeaderValue(key, value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          const token = safeHeaderValue("Authorization", this.accessToken);
          headers.set("Authorization", `Bearer ${token}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = payload;
        }

        const response = await this.fetchFn(url, init);
        if (response.ok) {
          return response;
        }
        const text = await response.text();
        let parsed: unknown = redactSecrets(text);
        if (text.length > 0) {
          try {
            parsed = JSON.parse(redactSecrets(text)) as unknown;
          } catch {
            parsed = redactSecrets(text);
          }
        }
        const retriesLeft = attempt < this.maxRetries;
        if (RETRY_STATUS.has(response.status) && retriesLeft) {
          const after = Number(response.headers.get("Retry-After") ?? 0);
          const delay = after > 0 ? Math.min(after * 1_000, 2_000) : this.baseDelayMs * (attempt + 1);
          await sleep(delay);
          continue;
        }
        const reason = typeof parsed === "string" ? parsed : JSON.stringify(parsed ?? "");
        const detail = reason ? `: ${reason}` : "";
        throw new ApiError(
          redactSecrets(`HTTP ${response.status} for ${method} ${path}`) + detail,
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (!signal?.aborted && attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        const message = error instanceof Error ? error.message : String(error);
        throw new Error(redactSecrets(message));
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
