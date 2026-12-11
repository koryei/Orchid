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
  type PathValue,
} from "./http";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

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
  subscriptionId: string;
}

/** Parameters of the resource group scoped list operation. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Parameters of the load balancer scoped operations. */
export interface LoadBalancerParams extends ResourceGroupParams {
  loadBalancerName: string;
}

/** Parameters of `LoadBalancers_Get`. */
export interface GetLoadBalancerParams extends LoadBalancerParams {
  expand?: string;
}

/** Parameters of `LoadBalancers_UpdateTags`. */
export interface UpdateTagsParams extends LoadBalancerParams {
  body: TagsObject;
}

/** Parameters of `LoadBalancers_CreateOrUpdate`. */
export interface CreateOrUpdateParams extends LoadBalancerParams {
  body: LoadBalancer;
}

/** Parameters of the backend address pool operations. */
export interface BackendAddressPoolParams extends LoadBalancerParams {
  backendAddressPoolName: string;
}

/** Parameters of the frontend IP configuration operations. */
export interface FrontendIPConfigurationParams extends LoadBalancerParams {
  frontendIPConfigurationName: string;
}

/** Parameters of `InboundNatRules_Get` and `InboundNatRules_Delete`. */
export interface GetInboundNatRuleParams extends LoadBalancerParams {
  inboundNatRuleName: string;
  expand?: string;
}

/** Parameters of `InboundNatRules_CreateOrUpdate`. */
export interface CreateInboundNatRuleParams extends LoadBalancerParams {
  inboundNatRuleName: string;
  body: InboundNatRule;
}

/** Parameters of the load balancing rule operations. */
export interface LoadBalancingRuleParams extends LoadBalancerParams {
  loadBalancingRuleName: string;
}

/** Parameters of the outbound rule operations. */
export interface OutboundRuleParams extends LoadBalancerParams {
  outboundRuleName: string;
}

/** Parameters of the probe operations. */
export interface ProbeParams extends LoadBalancerParams {
  probeName: string;
}

/** One `[params, result]` pair of an operation. */
type Op<P, R> = readonly [P, R];

/** Every operation grouped by the SDK namespace that exposes it. */
interface Ops {
  loadBalancers: {
    listAll: Op<SubscriptionParams, LoadBalancerListResult>;
    list: Op<ResourceGroupParams, LoadBalancerListResult>;
    delete: Op<LoadBalancerParams, OperationResult>;
    get: Op<GetLoadBalancerParams, LoadBalancer>;
    updateTags: Op<UpdateTagsParams, LoadBalancer>;
    createOrUpdate: Op<CreateOrUpdateParams, LoadBalancer>;
  };
  backendAddressPools: {
    list: Op<LoadBalancerParams, LoadBalancerBackendAddressPoolListResult>;
    get: Op<BackendAddressPoolParams, BackendAddressPool>;
  };
  frontendIPConfigurations: {
    list: Op<LoadBalancerParams, LoadBalancerFrontendIPConfigurationListResult>;
    get: Op<FrontendIPConfigurationParams, FrontendIPConfiguration>;
  };
  inboundNatRules: {
    list: Op<LoadBalancerParams, InboundNatRuleListResult>;
    delete: Op<GetInboundNatRuleParams, OperationResult>;
    get: Op<GetInboundNatRuleParams, InboundNatRule>;
    createOrUpdate: Op<CreateInboundNatRuleParams, InboundNatRule>;
  };
  loadBalancingRules: {
    list: Op<LoadBalancerParams, LoadBalancerLoadBalancingRuleListResult>;
    get: Op<LoadBalancingRuleParams, LoadBalancingRule>;
  };
  networkInterfaces: {
    list: Op<LoadBalancerParams, NetworkInterfaceListResult>;
  };
  outboundRules: {
    list: Op<LoadBalancerParams, LoadBalancerOutboundRuleListResult>;
    get: Op<OutboundRuleParams, OutboundRule>;
  };
  probes: {
    list: Op<LoadBalancerParams, LoadBalancerProbeListResult>;
    get: Op<ProbeParams, Probe>;
  };
}

/** Callable shape of one SDK namespace. */
type Groups = {
  [G in keyof Ops]: {
    [M in keyof Ops[G]]: Ops[G][M] extends Op<infer P, infer R>
      ? (params: P) => Promise<R>
      : never;
  };
};

/** Every parameter bag accepted by the generic dispatcher. */
type Params = CommonParams & { readonly expand?: string; readonly body?: unknown };

/** Callable handler stored in a namespace. */
type Handler = (params: Params) => Promise<unknown>;

const BASE_URL = "https://management.azure.com";
const API_VERSION = "2019-02-01";
const RETRY = new Set([429, 502, 503, 504]);

const SCOPE = [
  "/subscriptions/{subscriptionId}",
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers",
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}",
];

/**
 * `method scope/tail group.method` for 100% of the OpenAPI document: the
 * scope digit selects a shared path prefix, so no path is repeated.
 */
const ROWS: readonly string[] = [
  "GET 0/providers/Microsoft.Network/loadBalancers loadBalancers.listAll",
  "GET 1 loadBalancers.list",
  "DELETE 2 loadBalancers.delete",
  "GET 2 loadBalancers.get",
  "PATCH 2 loadBalancers.updateTags",
  "PUT 2 loadBalancers.createOrUpdate",
  "GET 2/backendAddressPools backendAddressPools.list",
  "GET 2/backendAddressPools/{backendAddressPoolName} backendAddressPools.get",
  "GET 2/frontendIPConfigurations frontendIPConfigurations.list",
  "GET 2/frontendIPConfigurations/{frontendIPConfigurationName} frontendIPConfigurations.get",
  "GET 2/inboundNatRules inboundNatRules.list",
  "DELETE 2/inboundNatRules/{inboundNatRuleName} inboundNatRules.delete",
  "GET 2/inboundNatRules/{inboundNatRuleName} inboundNatRules.get",
  "PUT 2/inboundNatRules/{inboundNatRuleName} inboundNatRules.createOrUpdate",
  "GET 2/loadBalancingRules loadBalancingRules.list",
  "GET 2/loadBalancingRules/{loadBalancingRuleName} loadBalancingRules.get",
  "GET 2/networkInterfaces networkInterfaces.list",
  "GET 2/outboundRules outboundRules.list",
  "GET 2/outboundRules/{outboundRuleName} outboundRules.get",
  "GET 2/probes probes.list",
  "GET 2/probes/{probeName} probes.get",
];

/** Split a row into method, absolute path template and operation id. */
function parts(text: string): readonly [string, string, string] {
  const [method = "", route = "", operationId = ""] = text.split(" ");
  return [method, (SCOPE[Number(route[0] ?? 0)] ?? "") + route.slice(1), operationId];
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map((text) => {
  const [method, path, operationId] = parts(text);
  return { method, path, operationId };
});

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
  declare readonly loadBalancers: Groups["loadBalancers"];
  declare readonly backendAddressPools: Groups["backendAddressPools"];
  declare readonly frontendIPConfigurations: Groups["frontendIPConfigurations"];
  declare readonly inboundNatRules: Groups["inboundNatRules"];
  declare readonly loadBalancingRules: Groups["loadBalancingRules"];
  declare readonly networkInterfaces: Groups["networkInterfaces"];
  declare readonly outboundRules: Groups["outboundRules"];
  declare readonly probes: Groups["probes"];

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
    Object.assign(this, this.build());
  }

  /** Bind every table row to a callable `group.method(params)` function. */
  private build(): Record<string, Record<string, Handler>> {
    const groups: Record<string, Record<string, Handler>> = {};
    ROWS.forEach((text, index) => {
      const name = parts(text)[2].split(".");
      const group = (groups[name[0] ?? ""] ??= {});
      group[name[1] ?? ""] = (params) => this.call(index, params);
    });
    return groups;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/$/, "");
    const baseUrl = new URL(base);
    if (baseUrl.protocol !== "https:" && baseUrl.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${baseUrl.protocol}`);
    }
    const url = new URL(`${base}${normalizePath(path)}`);
    if (url.origin !== baseUrl.origin) throw new Error("URL origin mismatch (SSRF blocked)");
    for (const [key, value] of Object.entries(query ?? {})) {
      const safeKey = safeQueryKey(key);
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(safeKey, String(value));
      }
    }
    return url;
  }

  /** Dispatch one table row: build path, query and body, then send. */
  private async call<T>(index: number, params: Params): Promise<T> {
    const [method, template] = parts(ROWS[index] ?? "");
    const query: Record<string, QueryValue> = {
      "api-version": params.apiVersion ?? this.apiVersion,
    };
    if (params.expand !== undefined) query.$expand = params.expand;
    const response = await this.send(
      method,
      fillPath(template, params),
      query,
      params.signal,
      params.body
    );
    const text = await response.text();
    if (method !== "DELETE") return decode<T>(text);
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
      const forward = (): void => controller.abort();
      signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(safeHeaderName(key), safeHeaderValue(key, value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set(
            "Authorization",
            `Bearer ${safeHeaderValue("Authorization", this.accessToken)}`
          );
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = payload;
        }

        const response = await this.fetchFn(url, init);
        if (response.ok) return response;
        const text = redactSecrets(await response.text());
        let parsed: unknown = text;
        try {
          parsed = JSON.parse(text) as unknown;
        } catch {
          parsed = text;
        }
        if (RETRY.has(response.status) && attempt < this.maxRetries) {
          const after = Number(response.headers.get("Retry-After") ?? 0);
          await sleep(after > 0 ? Math.min(after * 1000, 2000) : this.baseDelayMs * (attempt + 1));
          continue;
        }
        const reason = typeof parsed === "string" ? parsed : JSON.stringify(parsed ?? "");
        throw new ApiError(
          redactSecrets(`HTTP ${response.status} for ${method} ${path}`) +
            (reason ? `: ${reason}` : ""),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) throw error;
        if (!signal?.aborted && attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw new Error(redactSecrets(error instanceof Error ? error.message : String(error)));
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
