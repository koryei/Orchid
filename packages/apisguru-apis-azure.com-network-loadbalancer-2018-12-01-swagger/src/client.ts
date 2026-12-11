/**
 * Zero-dependency TypeScript SDK for the Azure Network load balancers API.
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const S = "/subscriptions/{subscriptionId}";
const R = `${S}/resourceGroups/{resourceGroupName}`;
const L = `${R}/providers/Microsoft.Network/loadBalancers`;
const O = `${L}/{loadBalancerName}`;
const A = `${S}/providers/Microsoft.Network/loadBalancers`;

const T: readonly (readonly [string, string, string])[] = [
  ["GET", A, "LoadBalancers_ListAll"],
  ["GET", L, "LoadBalancers_List"],
  ["DELETE", O, "LoadBalancers_Delete"],
  ["GET", O, "LoadBalancers_Get"],
  ["PATCH", O, "LoadBalancers_UpdateTags"],
  ["PUT", O, "LoadBalancers_CreateOrUpdate"],
  ["GET", `${O}/backendAddressPools`, "LoadBalancerBackendAddressPools_List"],
  ["GET", `${O}/backendAddressPools/{backendAddressPoolName}`, "LoadBalancerBackendAddressPools_Get"],
  ["GET", `${O}/frontendIPConfigurations`, "LoadBalancerFrontendIPConfigurations_List"],
  ["GET", `${O}/frontendIPConfigurations/{frontendIPConfigurationName}`, "LoadBalancerFrontendIPConfigurations_Get"],
  ["GET", `${O}/inboundNatRules`, "InboundNatRules_List"],
  ["DELETE", `${O}/inboundNatRules/{inboundNatRuleName}`, "InboundNatRules_Delete"],
  ["GET", `${O}/inboundNatRules/{inboundNatRuleName}`, "InboundNatRules_Get"],
  ["PUT", `${O}/inboundNatRules/{inboundNatRuleName}`, "InboundNatRules_CreateOrUpdate"],
  ["GET", `${O}/loadBalancingRules`, "LoadBalancerLoadBalancingRules_List"],
  ["GET", `${O}/loadBalancingRules/{loadBalancingRuleName}`, "LoadBalancerLoadBalancingRules_Get"],
  ["GET", `${O}/networkInterfaces`, "LoadBalancerNetworkInterfaces_List"],
  ["GET", `${O}/outboundRules`, "LoadBalancerOutboundRules_List"],
  ["GET", `${O}/outboundRules/{outboundRuleName}`, "LoadBalancerOutboundRules_Get"],
  ["GET", `${O}/probes`, "LoadBalancerProbes_List"],
  ["GET", `${O}/probes/{probeName}`, "LoadBalancerProbes_Get"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = T.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path and query parameters of an operation. */
export type Params = Readonly<Record<string, string | undefined>>;

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Common Azure resource envelope. */
export interface AzureResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly etag?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly sku?: Readonly<Record<string, unknown>>;
  readonly zones?: readonly string[];
  readonly properties?: Readonly<Record<string, unknown>>;
}

/** A load balancer resource. */
export type LoadBalancer = AzureResource;

/** Pageable list of load balancers. */
export interface LoadBalancerListResult {
  readonly nextLink?: string;
  readonly value?: readonly LoadBalancer[];
}

/** Tags payload accepted by the PATCH operations. */
export interface TagsObject {
  readonly tags?: Readonly<Record<string, string>>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  baseUrl?: string;
  apiVersion?: string;
  accessToken?: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  fetch?: FetchLike;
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

const BASE = "https://management.azure.com";
const VERSION = "2018-12-01";
const RETRY = new Set<number>([429, 502, 503, 504]);

function clean(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function parse(text: string, ok: boolean): unknown {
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

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Typed client for the Azure Network load balancers API. */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly version: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeout: number;
  private readonly retries: number;
  private readonly delayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE;
    this.version = options.apiVersion ?? VERSION;
    this.token = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeout = options.timeoutMs ?? 30_000;
    this.retries = options.maxRetries ?? 2;
    this.delayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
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

  loadBalancersListAll(p: Params, o?: RequestOptions) {
    return this.req<LoadBalancerListResult>("GET", A, p, undefined, o);
  }
  loadBalancersList(p: Params, o?: RequestOptions) {
    return this.req<LoadBalancerListResult>("GET", L, p, undefined, o);
  }
  loadBalancersDelete(p: Params, o?: RequestOptions) {
    return this.req<void>("DELETE", O, p, undefined, o);
  }
  loadBalancersGet(p: Params, o?: RequestOptions) {
    return this.req<AzureResource>("GET", O, p, undefined, o);
  }
  loadBalancersUpdateTags(p: Params, b: TagsObject, o?: RequestOptions) {
    return this.req<AzureResource>("PATCH", O, p, b, o);
  }
  loadBalancersCreateOrUpdate(p: Params, b: LoadBalancer, o?: RequestOptions) {
    return this.req<AzureResource>("PUT", O, p, b, o);
  }
  loadBalancerBackendAddressPoolsList(p: Params, o?: RequestOptions) {
    return this.req<LoadBalancerListResult>("GET", `${O}/backendAddressPools`, p, undefined, o);
  }
  loadBalancerBackendAddressPoolsGet(p: Params, o?: RequestOptions) {
    return this.req<AzureResource>("GET", `${O}/backendAddressPools/{backendAddressPoolName}`, p, undefined, o);
  }
  loadBalancerFrontendIPConfigurationsList(p: Params, o?: RequestOptions) {
    return this.req<LoadBalancerListResult>("GET", `${O}/frontendIPConfigurations`, p, undefined, o);
  }
  loadBalancerFrontendIPConfigurationsGet(p: Params, o?: RequestOptions) {
    return this.req<AzureResource>("GET", `${O}/frontendIPConfigurations/{frontendIPConfigurationName}`, p, undefined, o);
  }
  inboundNatRulesList(p: Params, o?: RequestOptions) {
    return this.req<LoadBalancerListResult>("GET", `${O}/inboundNatRules`, p, undefined, o);
  }
  inboundNatRulesDelete(p: Params, o?: RequestOptions) {
    return this.req<void>("DELETE", `${O}/inboundNatRules/{inboundNatRuleName}`, p, undefined, o);
  }
  inboundNatRulesGet(p: Params, o?: RequestOptions) {
    return this.req<AzureResource>("GET", `${O}/inboundNatRules/{inboundNatRuleName}`, p, undefined, o);
  }
  inboundNatRulesCreateOrUpdate(p: Params, b: AzureResource, o?: RequestOptions) {
    return this.req<AzureResource>("PUT", `${O}/inboundNatRules/{inboundNatRuleName}`, p, b, o);
  }
  loadBalancerLoadBalancingRulesList(p: Params, o?: RequestOptions) {
    return this.req<LoadBalancerListResult>("GET", `${O}/loadBalancingRules`, p, undefined, o);
  }
  loadBalancerLoadBalancingRulesGet(p: Params, o?: RequestOptions) {
    return this.req<AzureResource>("GET", `${O}/loadBalancingRules/{loadBalancingRuleName}`, p, undefined, o);
  }
  loadBalancerNetworkInterfacesList(p: Params, o?: RequestOptions) {
    return this.req<LoadBalancerListResult>("GET", `${O}/networkInterfaces`, p, undefined, o);
  }
  loadBalancerOutboundRulesList(p: Params, o?: RequestOptions) {
    return this.req<LoadBalancerListResult>("GET", `${O}/outboundRules`, p, undefined, o);
  }
  loadBalancerOutboundRulesGet(p: Params, o?: RequestOptions) {
    return this.req<AzureResource>("GET", `${O}/outboundRules/{outboundRuleName}`, p, undefined, o);
  }
  loadBalancerProbesList(p: Params, o?: RequestOptions) {
    return this.req<LoadBalancerListResult>("GET", `${O}/probes`, p, undefined, o);
  }
  loadBalancerProbesGet(p: Params, o?: RequestOptions) {
    return this.req<AzureResource>("GET", `${O}/probes/{probeName}`, p, undefined, o);
  }

  private async req<T>(method: string, template: string, p: Params, body?: unknown, options?: RequestOptions): Promise<T> {
    const path = template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match, name: string) => {
      const value = p[name];
      if (value === undefined || value.length === 0) {
        throw new Error(`Missing required path parameter: ${name}`);
      }
      return encodeURIComponent(value);
    });
    const url = this.buildUrl(path, { "api-version": p.apiVersion ?? this.version, $expand: p.expand });

    for (let attempt = 0; attempt <= this.retries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeout);
      const forwardAbort = (): void => controller.abort();
      options?.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, clean(value));
        }
        headers.set("Accept", "application/json");
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${clean(this.token)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }
        const response = await this.fetchFn(url, init);
        const data = parse(await response.text(), response.ok);
        if (response.ok) {
          return data as T;
        }
        if (RETRY.has(response.status) && attempt < this.retries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, data);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt < this.retries) {
          await sleep(this.delayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options?.signal?.removeEventListener("abort", forwardAbort);
      }
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    return retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.delayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
