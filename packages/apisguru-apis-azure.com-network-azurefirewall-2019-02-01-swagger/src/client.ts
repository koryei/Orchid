/**
 * Zero-dependency TypeScript SDK for the Azure Network Management API
 * (`apisguru-apis-azure.com-network-azurefirewall-2019-02-01-swagger`).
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/azureFirewalls",
    operationId: "AzureFirewalls_ListAll",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls",
    operationId: "AzureFirewalls_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls/{azureFirewallName}",
    operationId: "AzureFirewalls_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls/{azureFirewallName}",
    operationId: "AzureFirewalls_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls/{azureFirewallName}",
    operationId: "AzureFirewalls_CreateOrUpdate",
  },
];

/** The API version this SDK was generated for. */
export const DEFAULT_API_VERSION = "2019-02-01";

/** The default service root taken from the OpenAPI `servers` block. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Provisioning state of an Azure Firewall resource. */
export type ProvisioningState = "Succeeded" | "Updating" | "Deleting" | "Failed";

/** Threat intelligence operation mode. */
export type AzureFirewallThreatIntelMode = "Alert" | "Deny" | "Off";

/** Rule collection action type. */
export type AzureFirewallRCActionType = "Allow" | "Deny";

/** NAT rule collection action type. */
export type AzureFirewallNatRCActionType = "Snat" | "Dnat";

/** Network rule protocol. */
export type AzureFirewallNetworkRuleProtocol = "TCP" | "UDP" | "Any" | "ICMP";

/** Application rule protocol type. */
export type AzureFirewallApplicationRuleProtocolType = "Http" | "Https";

/** Reference to another subresource. */
export interface SubResource {
  id?: string;
}

/** Action of a firewall rule collection. */
export interface AzureFirewallRCAction {
  type?: AzureFirewallRCActionType;
}

/** Action of a firewall NAT rule collection. */
export interface AzureFirewallNatRCAction {
  type?: AzureFirewallNatRCActionType;
}

/** Protocol of an application rule. */
export interface AzureFirewallApplicationRuleProtocol {
  port?: number;
  protocolType?: AzureFirewallApplicationRuleProtocolType;
}

/** A single application rule. */
export interface AzureFirewallApplicationRule {
  description?: string;
  fqdnTags?: string[];
  name?: string;
  protocols?: AzureFirewallApplicationRuleProtocol[];
  sourceAddresses?: string[];
  targetFqdns?: string[];
}

/** A single NAT rule. */
export interface AzureFirewallNatRule {
  description?: string;
  destinationAddresses?: string[];
  destinationPorts?: string[];
  name?: string;
  protocols?: AzureFirewallNetworkRuleProtocol[];
  sourceAddresses?: string[];
  translatedAddress?: string;
  translatedPort?: string;
}

/** A single network rule. */
export interface AzureFirewallNetworkRule {
  description?: string;
  destinationAddresses?: string[];
  destinationPorts?: string[];
  name?: string;
  protocols?: AzureFirewallNetworkRuleProtocol[];
  sourceAddresses?: string[];
}

/** Application rule collection properties. */
export interface AzureFirewallApplicationRuleCollectionPropertiesFormat {
  action?: AzureFirewallRCAction;
  priority?: number;
  provisioningState?: ProvisioningState;
  rules?: AzureFirewallApplicationRule[];
}

/** Application rule collection resource. */
export interface AzureFirewallApplicationRuleCollection extends SubResource {
  etag?: string;
  name?: string;
  properties?: AzureFirewallApplicationRuleCollectionPropertiesFormat;
}

/** NAT rule collection properties. */
export interface AzureFirewallNatRuleCollectionProperties {
  action?: AzureFirewallNatRCAction;
  priority?: number;
  provisioningState?: ProvisioningState;
  rules?: AzureFirewallNatRule[];
}

/** NAT rule collection resource. */
export interface AzureFirewallNatRuleCollection extends SubResource {
  etag?: string;
  name?: string;
  properties?: AzureFirewallNatRuleCollectionProperties;
}

/** Network rule collection properties. */
export interface AzureFirewallNetworkRuleCollectionPropertiesFormat {
  action?: AzureFirewallRCAction;
  priority?: number;
  provisioningState?: ProvisioningState;
  rules?: AzureFirewallNetworkRule[];
}

/** Network rule collection resource. */
export interface AzureFirewallNetworkRuleCollection extends SubResource {
  etag?: string;
  name?: string;
  properties?: AzureFirewallNetworkRuleCollectionPropertiesFormat;
}

/** IP configuration properties of an Azure Firewall. */
export interface AzureFirewallIPConfigurationPropertiesFormat {
  privateIPAddress?: string;
  provisioningState?: ProvisioningState;
  publicIPAddress?: SubResource;
  subnet?: SubResource;
}

/** IP configuration of an Azure Firewall. */
export interface AzureFirewallIPConfiguration extends SubResource {
  etag?: string;
  name?: string;
  properties?: AzureFirewallIPConfigurationPropertiesFormat;
}

/** Properties of the Azure Firewall resource. */
export interface AzureFirewallPropertiesFormat {
  applicationRuleCollections?: AzureFirewallApplicationRuleCollection[];
  ipConfigurations?: AzureFirewallIPConfiguration[];
  natRuleCollections?: AzureFirewallNatRuleCollection[];
  networkRuleCollections?: AzureFirewallNetworkRuleCollection[];
  provisioningState?: ProvisioningState;
  threatIntelMode?: AzureFirewallThreatIntelMode;
}

/** Azure Firewall resource. */
export interface AzureFirewall {
  etag?: string;
  id?: string;
  location?: string;
  name?: string;
  properties?: AzureFirewallPropertiesFormat;
  tags?: Record<string, string>;
  type?: string;
}

/** Response of a list operation. */
export interface AzureFirewallListResult {
  nextLink?: string;
  value?: AzureFirewall[];
}

/** Constructor options for {@link AzureFirewallClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** OAuth2 bearer token sent in the `Authorization` header. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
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

/** Parameters shared by every operation of this API. */
export interface SubscriptionParams {
  /** The subscription credentials which uniquely identify the Microsoft Azure subscription. */
  subscriptionId: string;
  /** Client API version. Defaults to `2019-02-01`. */
  apiVersion?: string;
}

/** Parameters for operations scoped to a resource group. */
export interface ResourceGroupParams extends SubscriptionParams {
  /** The name of the resource group. */
  resourceGroupName: string;
}

/** Parameters for operations scoped to a single Azure Firewall. */
export interface FirewallParams extends ResourceGroupParams {
  /** The name of the Azure Firewall. */
  azureFirewallName: string;
}

/** Parameters for the create-or-update operation. */
export interface CreateOrUpdateParams extends FirewallParams {
  /** Parameters supplied to the create or update Azure Firewall operation. */
  body: AzureFirewall;
}

/** A raw response surfaced by long-running operations. */
export interface OperationResult<T> {
  readonly status: number;
  readonly body: T | undefined;
  /** Polling URL returned by Azure for asynchronous operations. */
  readonly location: string | undefined;
  /** Server requested delay in milliseconds, when present. */
  readonly retryAfterMs: number | undefined;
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

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function segment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (value === "." || value === "..") {
    throw new Error(`Invalid path parameter ${label}: ${value}`);
  }
  return encodeURIComponent(value);
}

/**
 * Typed client for Azure Firewall management operations.
 *
 * @example
 * const client = new AzureFirewallClient({ accessToken: token });
 * const firewalls = await client.listAll({ subscriptionId: "subid" });
 */
export class AzureFirewallClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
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

  /** `GET` on a subscription: gets all the Azure Firewalls in a subscription. */
  async listAll(params: SubscriptionParams, options: RequestOptions = {}): Promise<AzureFirewallListResult> {
    const path = `/subscriptions/${segment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.Network/azureFirewalls`;
    return this.request<AzureFirewallListResult>("GET", path, this.versionQuery(params), undefined, options);
  }

  /** `GET` on a resource group: lists all Azure Firewalls in a resource group. */
  async list(params: ResourceGroupParams, options: RequestOptions = {}): Promise<AzureFirewallListResult> {
    const path = `/subscriptions/${segment(params.subscriptionId, "subscriptionId")}/resourceGroups/${segment(
      params.resourceGroupName,
      "resourceGroupName"
    )}/providers/Microsoft.Network/azureFirewalls`;
    return this.request<AzureFirewallListResult>("GET", path, this.versionQuery(params), undefined, options);
  }

  /** `GET` on a firewall: gets the specified Azure Firewall. */
  async get(params: FirewallParams, options: RequestOptions = {}): Promise<AzureFirewall> {
    return this.request<AzureFirewall>(
      "GET",
      this.firewallPath(params),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `PUT` on a firewall: creates or updates the specified Azure Firewall. */
  async createOrUpdate(params: CreateOrUpdateParams, options: RequestOptions = {}): Promise<OperationResult<AzureFirewall>> {
    return this.requestOperation<AzureFirewall>(
      "PUT",
      this.firewallPath(params),
      this.versionQuery(params),
      params.body,
      options
    );
  }

  /** `DELETE` on a firewall: deletes the specified Azure Firewall. */
  async remove(params: FirewallParams, options: RequestOptions = {}): Promise<OperationResult<undefined>> {
    return this.requestOperation<undefined>(
      "DELETE",
      this.firewallPath(params),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  private firewallPath(params: FirewallParams): string {
    return `/subscriptions/${segment(params.subscriptionId, "subscriptionId")}/resourceGroups/${segment(
      params.resourceGroupName,
      "resourceGroupName"
    )}/providers/Microsoft.Network/azureFirewalls/${segment(params.azureFirewallName, "azureFirewallName")}`;
  }

  private versionQuery(params: SubscriptionParams): Record<string, QueryValue> {
    return { "api-version": params.apiVersion ?? DEFAULT_API_VERSION };
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const result = await this.send(method, path, query, body, options);
    return result.body as T;
  }

  private async requestOperation<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<OperationResult<T>> {
    const result = await this.send(method, path, query, body, options);
    const retryAfter = Number(result.headers.get("Retry-After") ?? "0");
    return {
      status: result.status,
      body: result.body as T | undefined,
      location: result.headers.get("Location") ?? result.headers.get("Azure-AsyncOperation") ?? undefined,
      retryAfterMs: Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : undefined,
    };
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<{ status: number; body: unknown; headers: Headers }> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);

    for (let attempt = 0; ; attempt += 1) {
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
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);
        const responseHeaders = response.headers;

        if (response.ok) {
          return { status: response.status, body: parsed, headers: responseHeaders };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(responseHeaders, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  private retryDelay(headers: Headers, attempt: number): number {
    const retryAfter = Number(headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new AzureFirewallClient(options)`. */
export function createClient(options: ClientOptions = {}): AzureFirewallClient {
  return new AzureFirewallClient(options);
}
