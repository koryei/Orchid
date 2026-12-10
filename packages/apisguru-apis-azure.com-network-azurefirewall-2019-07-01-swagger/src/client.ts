/**
 * Zero-dependency TypeScript SDK for Azure Network Management — Azure Firewall
 * (2019-07-01).
 *
 * Built only on Web Standards: fetch, URL, Headers and AbortController. Every
 * operation of the OpenAPI document at
 * `specs/valid/apisguru-apis-azure.com-network-azurefirewall-2019-07-01-swagger.json`
 * is covered by {@link SDK_ENDPOINTS} and by a typed client method.
 */

/** Default management-plane host for Azure Resource Manager. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** Default API version sent as the `api-version` query parameter. */
export const DEFAULT_API_VERSION = "2019-07-01";

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link AzureFirewallClient}. */
export interface AzureFirewallClientConfig {
  baseUrl?: string;
  apiVersion?: string;
  subscriptionId?: string;
  headers?: Record<string, string>;
  token?: string;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class AzureFirewallApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "AzureFirewallApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Reference to another subresource, carrying only its resource id. */
export interface SubResource {
  id?: string;
}

/** Provisioning state of an Azure Firewall child resource. */
export type ProvisioningState = "Succeeded" | "Updating" | "Deleting" | "Failed";

/** Action type of an application or network rule collection. */
export type AzureFirewallRCActionType = "Allow" | "Deny";

/** Action type of a NAT rule collection. */
export type AzureFirewallNatRCActionType = "Snat" | "Dnat";

/** Protocol type of an application rule. */
export type AzureFirewallApplicationRuleProtocolType = "Http" | "Https" | "Mssql";

/** Protocol of a network or NAT rule. */
export type AzureFirewallNetworkRuleProtocol = "TCP" | "UDP" | "Any" | "ICMP";

/** Threat intelligence operation mode. */
export type AzureFirewallThreatIntelMode = "Alert" | "Deny" | "Off";

/** A public IP address associated with an Azure Firewall. */
export interface AzureFirewallPublicIPAddress {
  address?: string;
}

/** IP addresses associated with an Azure Firewall. */
export interface HubIPAddresses {
  privateIPAddress?: string;
  publicIPAddresses?: AzureFirewallPublicIPAddress[];
}

/** Action taken by an application or network rule collection. */
export interface AzureFirewallRCAction {
  type?: AzureFirewallRCActionType;
}

/** Action taken by a NAT rule collection. */
export interface AzureFirewallNatRCAction {
  type?: AzureFirewallNatRCActionType;
}

/** Protocol of an application rule together with the port it targets. */
export interface AzureFirewallApplicationRuleProtocol {
  port?: number;
  protocolType?: AzureFirewallApplicationRuleProtocolType;
}

/** Properties of an application rule. */
export interface AzureFirewallApplicationRule {
  description?: string;
  fqdnTags?: string[];
  name?: string;
  protocols?: AzureFirewallApplicationRuleProtocol[];
  sourceAddresses?: string[];
  targetFqdns?: string[];
}

/** Properties of a NAT rule. */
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

/** Properties of a network rule. */
export interface AzureFirewallNetworkRule {
  description?: string;
  destinationAddresses?: string[];
  destinationPorts?: string[];
  name?: string;
  protocols?: AzureFirewallNetworkRuleProtocol[];
  sourceAddresses?: string[];
}

/** Properties shared by every rule collection. */
export interface AzureFirewallApplicationRuleCollectionPropertiesFormat {
  action?: AzureFirewallRCAction;
  priority?: number;
  provisioningState?: ProvisioningState;
  rules?: AzureFirewallApplicationRule[];
}

/** Properties of a NAT rule collection. */
export interface AzureFirewallNatRuleCollectionProperties {
  action?: AzureFirewallNatRCAction;
  priority?: number;
  provisioningState?: ProvisioningState;
  rules?: AzureFirewallNatRule[];
}

/** Properties of a network rule collection. */
export interface AzureFirewallNetworkRuleCollectionPropertiesFormat {
  action?: AzureFirewallRCAction;
  priority?: number;
  provisioningState?: ProvisioningState;
  rules?: AzureFirewallNetworkRule[];
}

/** Application rule collection resource. */
export interface AzureFirewallApplicationRuleCollection extends SubResource {
  etag?: string;
  name?: string;
  properties?: AzureFirewallApplicationRuleCollectionPropertiesFormat;
}

/** NAT rule collection resource. */
export interface AzureFirewallNatRuleCollection extends SubResource {
  etag?: string;
  name?: string;
  properties?: AzureFirewallNatRuleCollectionProperties;
}

/** Network rule collection resource. */
export interface AzureFirewallNetworkRuleCollection extends SubResource {
  etag?: string;
  name?: string;
  properties?: AzureFirewallNetworkRuleCollectionPropertiesFormat;
}

/** Properties of an IP configuration of an Azure Firewall. */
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
  firewallPolicy?: SubResource;
  hubIpAddresses?: HubIPAddresses;
  ipConfigurations?: AzureFirewallIPConfiguration[];
  natRuleCollections?: AzureFirewallNatRuleCollection[];
  networkRuleCollections?: AzureFirewallNetworkRuleCollection[];
  provisioningState?: ProvisioningState;
  threatIntelMode?: AzureFirewallThreatIntelMode;
  virtualHub?: SubResource;
}

/** Common resource representation of an Azure resource. */
export interface Resource {
  id?: string;
  location?: string;
  name?: string;
  tags?: Record<string, string>;
  type?: string;
}

/** Azure Firewall resource. */
export interface AzureFirewall extends Resource {
  etag?: string;
  properties?: AzureFirewallPropertiesFormat;
  zones?: string[];
}

/** Response for the List Azure Firewalls API call. */
export interface AzureFirewallListResult {
  nextLink?: string;
  value?: AzureFirewall[];
}

/** Path parameters shared by every Azure Firewall operation. */
export interface SubscriptionScope {
  subscriptionId: string;
}

/** Path parameters of the resource-group scoped operations. */
export interface ResourceGroupScope extends SubscriptionScope {
  resourceGroupName: string;
}

/** Path parameters of the single-firewall operations. */
export interface FirewallScope extends ResourceGroupScope {
  azureFirewallName: string;
}

/** Optional query parameters accepted by every operation. */
export interface ApiVersionOptions {
  apiVersion?: string;
}

/** Every (method, path) pair defined by the OpenAPI document. */
export const SDK_ENDPOINTS: EndpointSpec[] = [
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
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls/{azureFirewallName}",
    operationId: "AzureFirewalls_UpdateTags",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls/{azureFirewallName}",
    operationId: "AzureFirewalls_CreateOrUpdate",
  },
];

const OPERATIONS_BY_ID = new Map<string, EndpointSpec>(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint])
);

/** Looks up the endpoint metadata registered under `operationId`. */
export function getEndpoint(operationId: string): EndpointSpec | undefined {
  return OPERATIONS_BY_ID.get(operationId);
}

/** Percent-encodes one path segment so it can never escape its position. */
function segment(value: string): string {
  return encodeURIComponent(value);
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Client for the Azure Firewall management API.
 *
 * Transport concerns (origin locking, timeouts, abort signals, retry with
 * backoff) live in one place so each endpoint method stays a thin, typed
 * wrapper. Subscription, resource group and firewall names are always
 * percent-encoded into the path, never concatenated verbatim.
 */
export class AzureFirewallClient {
  private readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: AzureFirewallClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.apiVersion = config.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = config.subscriptionId;
    this.defaultHeaders = {
      Accept: "application/json",
      ...(config.token === undefined ? {} : { Authorization: `Bearer ${config.token}` }),
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 30_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves `path` against the configured base URL, refusing foreign origins. */
  buildUrl(path: string): string {
    const base = new URL(this.baseUrl);
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.startsWith("//") || relative.includes("\\")) {
      throw new Error("Refusing to send a request to a foreign origin");
    }
    const url = new URL(`${base.origin}${relative}`);
    if (url.origin !== base.origin || url.protocol !== base.protocol) {
      throw new Error("Refusing to send a request to a foreign origin");
    }
    return url.toString();
  }

  private subscription(scope: SubscriptionScope): string {
    const id = scope.subscriptionId || this.subscriptionId;
    if (id === undefined || id === "") {
      throw new Error("subscriptionId is required");
    }
    return id;
  }

  private firewallPath(scope: FirewallScope): string {
    return (
      `/subscriptions/${segment(this.subscription(scope))}` +
      `/resourceGroups/${segment(scope.resourceGroupName)}` +
      `/providers/Microsoft.Network/azureFirewalls/${segment(scope.azureFirewallName)}`
    );
  }

  private async request<T>(
    operationId: string,
    path: string,
    init: { method: string; body?: JsonObject; apiVersion?: string },
    options?: RequestOptions
  ): Promise<T> {
    const url = new URL(this.buildUrl(path));
    if (!url.searchParams.has("api-version")) {
      url.searchParams.set("api-version", init.apiVersion ?? this.apiVersion);
    }
    const payload = init.body === undefined ? undefined : JSON.stringify(init.body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url.toString(), {
          method: init.method,
          headers,
          ...(payload === undefined ? {} : { body: payload }),
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new AzureFirewallApiError(`HTTP ${response.status} for ${operationId}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof AzureFirewallApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /** Gets all the Azure Firewalls in a subscription. */
  listAll(
    scope: SubscriptionScope,
    options?: RequestOptions & ApiVersionOptions
  ): Promise<AzureFirewallListResult> {
    return this.request<AzureFirewallListResult>(
      "AzureFirewalls_ListAll",
      `/subscriptions/${segment(this.subscription(scope))}/providers/Microsoft.Network/azureFirewalls`,
      { method: "GET", apiVersion: options?.apiVersion },
      options
    );
  }

  /** Lists all Azure Firewalls in a resource group. */
  list(
    scope: ResourceGroupScope,
    options?: RequestOptions & ApiVersionOptions
  ): Promise<AzureFirewallListResult> {
    return this.request<AzureFirewallListResult>(
      "AzureFirewalls_List",
      `/subscriptions/${segment(this.subscription(scope))}/resourceGroups/${segment(
        scope.resourceGroupName
      )}/providers/Microsoft.Network/azureFirewalls`,
      { method: "GET", apiVersion: options?.apiVersion },
      options
    );
  }

  /** Deletes the specified Azure Firewall. */
  delete(scope: FirewallScope, options?: RequestOptions & ApiVersionOptions): Promise<unknown> {
    return this.request<unknown>(
      "AzureFirewalls_Delete",
      this.firewallPath(scope),
      { method: "DELETE", apiVersion: options?.apiVersion },
      options
    );
  }

  /** Gets the specified Azure Firewall. */
  get(scope: FirewallScope, options?: RequestOptions & ApiVersionOptions): Promise<AzureFirewall> {
    return this.request<AzureFirewall>(
      "AzureFirewalls_Get",
      this.firewallPath(scope),
      { method: "GET", apiVersion: options?.apiVersion },
      options
    );
  }

  /** Updates tags for an Azure Firewall resource. */
  updateTags(
    scope: FirewallScope,
    body: AzureFirewall,
    options?: RequestOptions & ApiVersionOptions
  ): Promise<AzureFirewall> {
    return this.request<AzureFirewall>(
      "AzureFirewalls_UpdateTags",
      this.firewallPath(scope),
      { method: "PATCH", body: body as JsonObject, apiVersion: options?.apiVersion },
      options
    );
  }

  /** Creates or updates the specified Azure Firewall. */
  createOrUpdate(
    scope: FirewallScope,
    body: AzureFirewall,
    options?: RequestOptions & ApiVersionOptions
  ): Promise<AzureFirewall> {
    return this.request<AzureFirewall>(
      "AzureFirewalls_CreateOrUpdate",
      this.firewallPath(scope),
      { method: "PUT", body: body as JsonObject, apiVersion: options?.apiVersion },
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: AzureFirewallClientConfig = {}): AzureFirewallClient {
  return new AzureFirewallClient(config);
}
