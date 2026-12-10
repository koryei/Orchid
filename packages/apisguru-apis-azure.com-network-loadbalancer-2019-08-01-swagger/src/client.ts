/**
 * Zero-dependency TypeScript SDK for the Azure Network LoadBalancer API
 * (`apisguru-apis-azure.com-network-loadbalancer-2019-08-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

import {
  ApiError,
  RETRYABLE_STATUS,
  buildUrl,
  fillPath,
  parseBody,
  sanitizeHeaderValue,
  sleep,
  type FetchLike,
  type JsonObject,
  type QueryValue,
  type RequestOptions,
} from "./http";
import { toTagsPatch, type TagsObject } from "./patch-body";
import { collectAllPages, type ListResult } from "./resolve";

export {
  ApiError,
  type FetchLike,
  type JsonObject,
  type JsonValue,
  type QueryValue,
  type RequestOptions,
} from "./http";
export { type TagsObject } from "./patch-body";
export { collectAllPages, hasMorePages, type ListResult, type PageFetcher } from "./resolve";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUB = "/subscriptions/{subscriptionId}";
const SUB_LB = `${SUB}/providers/Microsoft.Network/loadBalancers`;
const RG = `${SUB}/resourceGroups/{resourceGroupName}`;
const RG_LB = `${RG}/providers/Microsoft.Network/loadBalancers`;
const LB = `${RG_LB}/{loadBalancerName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SUB_LB, operationId: "LoadBalancers_ListAll" },
  { method: "GET", path: RG_LB, operationId: "LoadBalancers_List" },
  { method: "DELETE", path: LB, operationId: "LoadBalancers_Delete" },
  { method: "GET", path: LB, operationId: "LoadBalancers_Get" },
  { method: "PATCH", path: LB, operationId: "LoadBalancers_UpdateTags" },
  { method: "PUT", path: LB, operationId: "LoadBalancers_CreateOrUpdate" },
  { method: "GET", path: `${LB}/backendAddressPools`, operationId: "LoadBalancerBackendAddressPools_List" },
  {
    method: "GET",
    path: `${LB}/backendAddressPools/{backendAddressPoolName}`,
    operationId: "LoadBalancerBackendAddressPools_Get",
  },
  { method: "GET", path: `${LB}/frontendIPConfigurations`, operationId: "LoadBalancerFrontendIPConfigurations_List" },
  {
    method: "GET",
    path: `${LB}/frontendIPConfigurations/{frontendIPConfigurationName}`,
    operationId: "LoadBalancerFrontendIPConfigurations_Get",
  },
  { method: "GET", path: `${LB}/inboundNatRules`, operationId: "InboundNatRules_List" },
  { method: "DELETE", path: `${LB}/inboundNatRules/{inboundNatRuleName}`, operationId: "InboundNatRules_Delete" },
  { method: "GET", path: `${LB}/inboundNatRules/{inboundNatRuleName}`, operationId: "InboundNatRules_Get" },
  { method: "PUT", path: `${LB}/inboundNatRules/{inboundNatRuleName}`, operationId: "InboundNatRules_CreateOrUpdate" },
  { method: "GET", path: `${LB}/loadBalancingRules`, operationId: "LoadBalancerLoadBalancingRules_List" },
  {
    method: "GET",
    path: `${LB}/loadBalancingRules/{loadBalancingRuleName}`,
    operationId: "LoadBalancerLoadBalancingRules_Get",
  },
  { method: "GET", path: `${LB}/networkInterfaces`, operationId: "LoadBalancerNetworkInterfaces_List" },
  { method: "GET", path: `${LB}/outboundRules`, operationId: "LoadBalancerOutboundRules_List" },
  { method: "GET", path: `${LB}/outboundRules/{outboundRuleName}`, operationId: "LoadBalancerOutboundRules_Get" },
  { method: "GET", path: `${LB}/probes`, operationId: "LoadBalancerProbes_List" },
  { method: "GET", path: `${LB}/probes/{probeName}`, operationId: "LoadBalancerProbes_Get" },
];

/** Generic Azure resource payload. */
export type JsonResource = JsonObject;

/** Load balancer resource. */
export type LoadBalancer = JsonResource;

/** Backend address pool resource. */
export type BackendAddressPool = JsonResource;

/** Frontend IP configuration resource. */
export type FrontendIPConfiguration = JsonResource;

/** Inbound NAT rule resource. */
export type InboundNatRule = JsonResource;

/** Load balancing rule resource. */
export type LoadBalancingRule = JsonResource;

/** Outbound rule resource. */
export type OutboundRule = JsonResource;

/** Probe resource. */
export type Probe = JsonResource;

/** Network interface resource. */
export type NetworkInterface = JsonResource;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure AD OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Client API version, defaults to `2019-08-01`. */
  apiVersion?: string;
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

/** Per-call options for GET operations supporting `$expand`. */
export interface GetOptions extends RequestOptions {
  /** Expands referenced resources. */
  expand?: string;
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-08-01";

/**
 * Typed client for the Azure Network LoadBalancer API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const pools = await client.listBackendAddressPools("subid", "rg1", "lb");
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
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
    return buildUrl(this.baseUrl, path, query);
  }

  /** Drain a paged list response through `nextLink`, returning every item. */
  async collectPages<T>(firstPage: ListResult<T>): Promise<T[]> {
    return collectAllPages(firstPage, async (nextUrl) => {
      const page = await this.request<ListResult<T>>("GET", nextUrl, {}, undefined, {});
      return page;
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers`. */
  async listAllLoadBalancers(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<ListResult<LoadBalancer>> {
    return this.request<ListResult<LoadBalancer>>(
      "GET",
      fillPath(SUB_LB, { subscriptionId }),
      this.versionQuery(options),
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers`. */
  async listLoadBalancers(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ListResult<LoadBalancer>> {
    return this.request<ListResult<LoadBalancer>>(
      "GET",
      fillPath(RG_LB, { subscriptionId, resourceGroupName }),
      this.versionQuery(options),
      undefined,
      options
    );
  }

  /** `DELETE .../loadBalancers/{loadBalancerName}`. */
  async deleteLoadBalancer(
    subscriptionId: string,
    resourceGroupName: string,
    loadBalancerName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      fillPath(LB, { subscriptionId, resourceGroupName, loadBalancerName }),
      this.versionQuery(options),
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}`. */
  async getLoadBalancer(
    subscriptionId: string,
    resourceGroupName: string,
    loadBalancerName: string,
    options: GetOptions = {}
  ): Promise<LoadBalancer> {
    return this.request<LoadBalancer>(
      "GET",
      fillPath(LB, { subscriptionId, resourceGroupName, loadBalancerName }),
      this.expandQuery(options),
      undefined,
      options
    );
  }

  /** `PATCH .../loadBalancers/{loadBalancerName}`. */
  async updateLoadBalancerTags(
    subscriptionId: string,
    resourceGroupName: string,
    loadBalancerName: string,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<LoadBalancer> {
    return this.request<LoadBalancer>(
      "PATCH",
      fillPath(LB, { subscriptionId, resourceGroupName, loadBalancerName }),
      this.versionQuery(options),
      toTagsPatch(body),
      options
    );
  }

  /** `PUT .../loadBalancers/{loadBalancerName}`. */
  async createOrUpdateLoadBalancer(
    subscriptionId: string,
    resourceGroupName: string,
    loadBalancerName: string,
    body: LoadBalancer,
    options: RequestOptions = {}
  ): Promise<LoadBalancer> {
    return this.request<LoadBalancer>(
      "PUT",
      fillPath(LB, { subscriptionId, resourceGroupName, loadBalancerName }),
      this.versionQuery(options),
      body,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/backendAddressPools`. */
  async listBackendAddressPools(
    subscriptionId: string,
    resourceGroupName: string,
    loadBalancerName: string,
    options: RequestOptions = {}
  ): Promise<ListResult<BackendAddressPool>> {
    return this.request<ListResult<BackendAddressPool>>(
      "GET",
      fillPath(`${LB}/backendAddressPools`, { subscriptionId, resourceGroupName, loadBalancerName }),
      this.versionQuery(options),
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/backendAddressPools/{backendAddressPoolName}`. */
  async getBackendAddressPool(
    subscriptionId: string,
    resourceGroupName: string,
    loadBalancerName: string,
    backendAddressPoolName: string,
    options: RequestOptions = {}
  ): Promise<BackendAddressPool> {
    return this.request<BackendAddressPool>(
      "GET",
      fillPath(`${LB}/backendAddressPools/{backendAddressPoolName}`, {
        subscriptionId,
        resourceGroupName,
        loadBalancerName,
        backendAddressPoolName,
      }),
      this.versionQuery(options),
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/frontendIPConfigurations`. */
  async listFrontendIPConfigurations(
    subscriptionId: string,
    resourceGroupName: string,
    loadBalancerName: string,
    options: RequestOptions = {}
  ): Promise<ListResult<FrontendIPConfiguration>> {
    return this.request<ListResult<FrontendIPConfiguration>>(
      "GET",
      fillPath(`${LB}/frontendIPConfigurations`, { subscriptionId, resourceGroupName, loadBalancerName }),
      this.versionQuery(options),
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/frontendIPConfigurations/{frontendIPConfigurationName}`. */
  async getFrontendIPConfiguration(
    subscriptionId: string,
    resourceGroupName: string,
    loadBalancerName: string,
    frontendIPConfigurationName: string,
    options: RequestOptions = {}
  ): Promise<FrontendIPConfiguration> {
    return this.request<FrontendIPConfiguration>(
      "GET",
      fillPath(`${LB}/frontendIPConfigurations/{frontendIPConfigurationName}`, {
        subscriptionId,
        resourceGroupName,
        loadBalancerName,
        frontendIPConfigurationName,
      }),
      this.versionQuery(options),
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/inboundNatRules`. */
  async listInboundNatRules(
    subscriptionId: string,
    resourceGroupName: string,
    loadBalancerName: string,
    options: RequestOptions = {}
  ): Promise<ListResult<InboundNatRule>> {
    return this.request<ListResult<InboundNatRule>>(
      "GET",
      fillPath(`${LB}/inboundNatRules`, { subscriptionId, resourceGroupName, loadBalancerName }),
      this.versionQuery(options),
      undefined,
      options
    );
  }

  /** `DELETE .../loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}`. */
  async deleteInboundNatRule(
    subscriptionId: string,
    resourceGroupName: string,
    loadBalancerName: string,
    inboundNatRuleName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      fillPath(`${LB}/inboundNatRules/{inboundNatRuleName}`, {
        subscriptionId,
        resourceGroupName,
        loadBalancerName,
        inboundNatRuleName,
      }),
      this.versionQuery(options),
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}`. */
  async getInboundNatRule(
    subscriptionId: string,
    resourceGroupName: string,
    loadBalancerName: string,
    inboundNatRuleName: string,
    options: GetOptions = {}
  ): Promise<InboundNatRule> {
    return this.request<InboundNatRule>(
      "GET",
      fillPath(`${LB}/inboundNatRules/{inboundNatRuleName}`, {
        subscriptionId,
        resourceGroupName,
        loadBalancerName,
        inboundNatRuleName,
      }),
      this.expandQuery(options),
      undefined,
      options
    );
  }

  /** `PUT .../loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}`. */
  async createOrUpdateInboundNatRule(
    subscriptionId: string,
    resourceGroupName: string,
    loadBalancerName: string,
    inboundNatRuleName: string,
    body: InboundNatRule,
    options: RequestOptions = {}
  ): Promise<InboundNatRule> {
    return this.request<InboundNatRule>(
      "PUT",
      fillPath(`${LB}/inboundNatRules/{inboundNatRuleName}`, {
        subscriptionId,
        resourceGroupName,
        loadBalancerName,
        inboundNatRuleName,
      }),
      this.versionQuery(options),
      body,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/loadBalancingRules`. */
  async listLoadBalancingRules(
    subscriptionId: string,
    resourceGroupName: string,
    loadBalancerName: string,
    options: RequestOptions = {}
  ): Promise<ListResult<LoadBalancingRule>> {
    return this.request<ListResult<LoadBalancingRule>>(
      "GET",
      fillPath(`${LB}/loadBalancingRules`, { subscriptionId, resourceGroupName, loadBalancerName }),
      this.versionQuery(options),
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/loadBalancingRules/{loadBalancingRuleName}`. */
  async getLoadBalancingRule(
    subscriptionId: string,
    resourceGroupName: string,
    loadBalancerName: string,
    loadBalancingRuleName: string,
    options: RequestOptions = {}
  ): Promise<LoadBalancingRule> {
    return this.request<LoadBalancingRule>(
      "GET",
      fillPath(`${LB}/loadBalancingRules/{loadBalancingRuleName}`, {
        subscriptionId,
        resourceGroupName,
        loadBalancerName,
        loadBalancingRuleName,
      }),
      this.versionQuery(options),
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/networkInterfaces`. */
  async listNetworkInterfaces(
    subscriptionId: string,
    resourceGroupName: string,
    loadBalancerName: string,
    options: RequestOptions = {}
  ): Promise<ListResult<NetworkInterface>> {
    return this.request<ListResult<NetworkInterface>>(
      "GET",
      fillPath(`${LB}/networkInterfaces`, { subscriptionId, resourceGroupName, loadBalancerName }),
      this.versionQuery(options),
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/outboundRules`. */
  async listOutboundRules(
    subscriptionId: string,
    resourceGroupName: string,
    loadBalancerName: string,
    options: RequestOptions = {}
  ): Promise<ListResult<OutboundRule>> {
    return this.request<ListResult<OutboundRule>>(
      "GET",
      fillPath(`${LB}/outboundRules`, { subscriptionId, resourceGroupName, loadBalancerName }),
      this.versionQuery(options),
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/outboundRules/{outboundRuleName}`. */
  async getOutboundRule(
    subscriptionId: string,
    resourceGroupName: string,
    loadBalancerName: string,
    outboundRuleName: string,
    options: RequestOptions = {}
  ): Promise<OutboundRule> {
    return this.request<OutboundRule>(
      "GET",
      fillPath(`${LB}/outboundRules/{outboundRuleName}`, {
        subscriptionId,
        resourceGroupName,
        loadBalancerName,
        outboundRuleName,
      }),
      this.versionQuery(options),
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/probes`. */
  async listProbes(
    subscriptionId: string,
    resourceGroupName: string,
    loadBalancerName: string,
    options: RequestOptions = {}
  ): Promise<ListResult<Probe>> {
    return this.request<ListResult<Probe>>(
      "GET",
      fillPath(`${LB}/probes`, { subscriptionId, resourceGroupName, loadBalancerName }),
      this.versionQuery(options),
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/probes/{probeName}`. */
  async getProbe(
    subscriptionId: string,
    resourceGroupName: string,
    loadBalancerName: string,
    probeName: string,
    options: RequestOptions = {}
  ): Promise<Probe> {
    return this.request<Probe>(
      "GET",
      fillPath(`${LB}/probes/{probeName}`, { subscriptionId, resourceGroupName, loadBalancerName, probeName }),
      this.versionQuery(options),
      undefined,
      options
    );
  }

  private versionQuery(options: RequestOptions): Record<string, QueryValue> {
    return { "api-version": options.apiVersion ?? this.apiVersion };
  }

  private expandQuery(options: GetOptions): Record<string, QueryValue> {
    return { "api-version": options.apiVersion ?? this.apiVersion, $expand: options.expand };
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        headers.set("Accept", "application/json");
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
