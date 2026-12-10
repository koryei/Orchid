/**
 * Zero-dependency TypeScript SDK for the Azure Network management API
 * (`apisguru-apis-azure.com-network-azurefirewall-2019-08-01-swagger`).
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

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Provisioning state of an Azure Firewall resource. */
export type ProvisioningState = "Succeeded" | "Updating" | "Deleting" | "Failed";

/** Reference to another subresource. */
export interface SubResource {
  readonly id?: string;
}

/** Common resource representation. */
export interface ResourceBase extends SubResource {
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Protocol type of an application rule. */
export type AzureFirewallApplicationRuleProtocolType = "Http" | "Https" | "Mssql";

/** Protocol of a network rule. */
export type AzureFirewallNetworkRuleProtocol = "TCP" | "UDP" | "Any" | "ICMP";

/** Action type of a rule collection. */
export type AzureFirewallRCActionType = "Allow" | "Deny";

/** Action type of a NAT rule collection. */
export type AzureFirewallNatRCActionType = "Snat" | "Dnat";

/** Threat intelligence operation mode. */
export type AzureFirewallThreatIntelMode = "Alert" | "Deny" | "Off";

/** Application rule protocol descriptor. */
export interface AzureFirewallApplicationRuleProtocol {
  readonly port?: number;
  readonly protocolType?: AzureFirewallApplicationRuleProtocolType;
}

/** Properties of an application rule. */
export interface AzureFirewallApplicationRule {
  readonly description?: string;
  readonly fqdnTags?: readonly string[];
  readonly name?: string;
  readonly protocols?: readonly AzureFirewallApplicationRuleProtocol[];
  readonly sourceAddresses?: readonly string[];
  readonly targetFqdns?: readonly string[];
}

/** Properties of a network rule. */
export interface AzureFirewallNetworkRule {
  readonly description?: string;
  readonly destinationAddresses?: readonly string[];
  readonly destinationPorts?: readonly string[];
  readonly name?: string;
  readonly protocols?: readonly AzureFirewallNetworkRuleProtocol[];
  readonly sourceAddresses?: readonly string[];
}

/** Properties of a NAT rule. */
export interface AzureFirewallNatRule {
  readonly description?: string;
  readonly destinationAddresses?: readonly string[];
  readonly destinationPorts?: readonly string[];
  readonly name?: string;
  readonly protocols?: readonly AzureFirewallNetworkRuleProtocol[];
  readonly sourceAddresses?: readonly string[];
  readonly translatedAddress?: string;
  readonly translatedPort?: string;
}

/** Action of an application or network rule collection. */
export interface AzureFirewallRCAction {
  readonly type?: AzureFirewallRCActionType;
}

/** Action of a NAT rule collection. */
export interface AzureFirewallNatRCAction {
  readonly type?: AzureFirewallNatRCActionType;
}

/** Application rule collection resource. */
export interface AzureFirewallApplicationRuleCollection extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: {
    readonly action?: AzureFirewallRCAction;
    readonly priority?: number;
    readonly provisioningState?: ProvisioningState;
    readonly rules?: readonly AzureFirewallApplicationRule[];
  };
}

/** Network rule collection resource. */
export interface AzureFirewallNetworkRuleCollection extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: {
    readonly action?: AzureFirewallRCAction;
    readonly priority?: number;
    readonly provisioningState?: ProvisioningState;
    readonly rules?: readonly AzureFirewallNetworkRule[];
  };
}

/** NAT rule collection resource. */
export interface AzureFirewallNatRuleCollection extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: {
    readonly action?: AzureFirewallNatRCAction;
    readonly priority?: number;
    readonly provisioningState?: ProvisioningState;
    readonly rules?: readonly AzureFirewallNatRule[];
  };
}

/** IP configuration of an Azure Firewall. */
export interface AzureFirewallIPConfiguration extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: {
    readonly privateIPAddress?: string;
    readonly provisioningState?: ProvisioningState;
    readonly publicIPAddress?: SubResource;
    readonly subnet?: SubResource;
  };
}

/** Public IP address associated with an Azure firewall. */
export interface AzureFirewallPublicIPAddress {
  readonly address?: string;
}

/** IP addresses associated with an Azure firewall. */
export interface HubIPAddresses {
  readonly privateIPAddress?: string;
  readonly publicIPAddresses?: readonly AzureFirewallPublicIPAddress[];
}

/** SKU of an Azure Firewall. */
export interface AzureFirewallSku {
  readonly name?: "AZFW_VNet" | "AZFW_Hub";
  readonly tier?: "Standard";
}

/** Properties of the Azure Firewall. */
export interface AzureFirewallPropertiesFormat {
  readonly applicationRuleCollections?: readonly AzureFirewallApplicationRuleCollection[];
  readonly firewallPolicy?: SubResource;
  readonly hubIpAddresses?: HubIPAddresses;
  readonly ipConfigurations?: readonly AzureFirewallIPConfiguration[];
  readonly natRuleCollections?: readonly AzureFirewallNatRuleCollection[];
  readonly networkRuleCollections?: readonly AzureFirewallNetworkRuleCollection[];
  readonly provisioningState?: ProvisioningState;
  readonly sku?: AzureFirewallSku;
  readonly threatIntelMode?: AzureFirewallThreatIntelMode;
  readonly virtualHub?: SubResource;
}

/** Azure Firewall resource. */
export interface AzureFirewall extends ResourceBase {
  readonly etag?: string;
  readonly properties?: AzureFirewallPropertiesFormat;
  readonly zones?: readonly string[];
}

/** Response for the ListAzureFirewalls API service call. */
export interface AzureFirewallListResult {
  readonly nextLink?: string;
  readonly value?: readonly AzureFirewall[];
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

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Options accepted by `AzureFirewalls_ListAll`. */
export interface ListAllParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by `AzureFirewalls_List`. */
export interface ListParams {
  subscriptionId: string;
  resourceGroupName: string;
  apiVersion?: string;
}

/** Options accepted by the per-firewall operations. */
export interface FirewallParams {
  subscriptionId: string;
  resourceGroupName: string;
  azureFirewallName: string;
  apiVersion?: string;
}

/** Options accepted by `AzureFirewalls_UpdateTags`. */
export interface UpdateTagsParams extends FirewallParams {
  parameters: AzureFirewall;
}

/** Options accepted by `AzureFirewalls_CreateOrUpdate`. */
export interface CreateOrUpdateParams extends FirewallParams {
  parameters: AzureFirewall;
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
const DEFAULT_API_VERSION = "2019-08-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const SUBSCRIPTION_PREFIX = "/subscriptions";
const PROVIDER_SUFFIX = "/providers/Microsoft.Network/azureFirewalls";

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
  if (value.includes("..") || value.includes("/") || value.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${label}`);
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

/**
 * Typed client for the Azure Firewall resource provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const firewalls = await client.azureFirewallsListAll({ subscriptionId: "sub" });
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/azureFirewalls` — list all firewalls in a subscription. */
  async azureFirewallsListAll(
    params: ListAllParams,
    options: RequestOptions = {}
  ): Promise<AzureFirewallListResult> {
    const path = `${SUBSCRIPTION_PREFIX}/${encodeSegment(params.subscriptionId, "subscriptionId")}${PROVIDER_SUFFIX}`;
    return this.request<AzureFirewallListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls` — list firewalls in a resource group. */
  async azureFirewallsList(params: ListParams, options: RequestOptions = {}): Promise<AzureFirewallListResult> {
    return this.request<AzureFirewallListResult>(
      "GET",
      this.collectionPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../azureFirewalls/{azureFirewallName}` — get one Azure Firewall. */
  async azureFirewallsGet(params: FirewallParams, options: RequestOptions = {}): Promise<AzureFirewall> {
    return this.request<AzureFirewall>(
      "GET",
      this.itemPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../azureFirewalls/{azureFirewallName}` — create or update an Azure Firewall. */
  async azureFirewallsCreateOrUpdate(
    params: CreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<AzureFirewall> {
    return this.request<AzureFirewall>(
      "PUT",
      this.itemPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.parameters,
      options
    );
  }

  /** `PATCH .../azureFirewalls/{azureFirewallName}` — update tags of an Azure Firewall. */
  async azureFirewallsUpdateTags(
    params: UpdateTagsParams,
    options: RequestOptions = {}
  ): Promise<AzureFirewall> {
    return this.request<AzureFirewall>(
      "PATCH",
      this.itemPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.parameters,
      options
    );
  }

  /** `DELETE .../azureFirewalls/{azureFirewallName}` — delete an Azure Firewall. */
  async azureFirewallsDelete(params: FirewallParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.itemPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private collectionPath(params: ListParams): string {
    return (
      `${SUBSCRIPTION_PREFIX}/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}${PROVIDER_SUFFIX}`
    );
  }

  private itemPath(params: FirewallParams): string {
    return `${this.collectionPath(params)}/${encodeSegment(params.azureFirewallName, "azureFirewallName")}`;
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
