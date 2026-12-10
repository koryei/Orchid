/**
 * Zero-dependency TypeScript SDK for the Azure Firewall management API
 * (`apisguru-apis-azure.com-network-azurefirewall-2018-11-01-swagger`).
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

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** The current provisioning state of a resource. */
export type ProvisioningState = "Succeeded" | "Updating" | "Deleting" | "Failed";

/** The action type of a filter rule collection. */
export type AzureFirewallRCActionType = "Allow" | "Deny";

/** The action type of a NAT rule collection. */
export type AzureFirewallNatRCActionType = "Snat" | "Dnat";

/** The protocol of a network rule. */
export type AzureFirewallNetworkRuleProtocol = "TCP" | "UDP" | "Any" | "ICMP";

/** The protocol type of an application rule. */
export type AzureFirewallApplicationRuleProtocolType = "Http" | "Https";

/** Reference to another sub-resource. */
export interface SubResource {
  readonly id?: string;
}

/** Properties of an application rule protocol. */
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

/** Properties of the application rule collection action. */
export interface AzureFirewallRCAction {
  readonly type?: AzureFirewallRCActionType;
}

/** Properties of an application rule collection. */
export interface AzureFirewallApplicationRuleCollectionPropertiesFormat {
  readonly action?: AzureFirewallRCAction;
  readonly priority?: number;
  readonly provisioningState?: ProvisioningState;
  readonly rules?: readonly AzureFirewallApplicationRule[];
}

/** Application rule collection resource. */
export interface AzureFirewallApplicationRuleCollection extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: AzureFirewallApplicationRuleCollectionPropertiesFormat;
}

/** Properties of a NAT rule collection action. */
export interface AzureFirewallNatRCAction {
  readonly type?: AzureFirewallNatRCActionType;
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

/** Properties of the NAT rule collection. */
export interface AzureFirewallNatRuleCollectionProperties {
  readonly action?: AzureFirewallNatRCAction;
  readonly priority?: number;
  readonly provisioningState?: ProvisioningState;
  readonly rules?: readonly AzureFirewallNatRule[];
}

/** NAT rule collection resource. */
export interface AzureFirewallNatRuleCollection extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: AzureFirewallNatRuleCollectionProperties;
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

/** Properties of the network rule collection. */
export interface AzureFirewallNetworkRuleCollectionPropertiesFormat {
  readonly action?: AzureFirewallRCAction;
  readonly priority?: number;
  readonly provisioningState?: ProvisioningState;
  readonly rules?: readonly AzureFirewallNetworkRule[];
}

/** Network rule collection resource. */
export interface AzureFirewallNetworkRuleCollection extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: AzureFirewallNetworkRuleCollectionPropertiesFormat;
}

/** Properties of an IP configuration of an Azure Firewall. */
export interface AzureFirewallIPConfigurationPropertiesFormat {
  readonly privateIPAddress?: string;
  readonly provisioningState?: ProvisioningState;
  readonly publicIPAddress?: SubResource;
  readonly subnet?: SubResource;
}

/** IP configuration of an Azure Firewall. */
export interface AzureFirewallIPConfiguration extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: AzureFirewallIPConfigurationPropertiesFormat;
}

/** Properties of the Azure Firewall. */
export interface AzureFirewallPropertiesFormat {
  readonly applicationRuleCollections?: readonly AzureFirewallApplicationRuleCollection[];
  readonly ipConfigurations?: readonly AzureFirewallIPConfiguration[];
  readonly natRuleCollections?: readonly AzureFirewallNatRuleCollection[];
  readonly networkRuleCollections?: readonly AzureFirewallNetworkRuleCollection[];
  readonly provisioningState?: ProvisioningState;
}

/** Common Azure resource envelope. */
export interface Resource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Azure Firewall resource. */
export interface AzureFirewall extends Resource {
  readonly etag?: string;
  readonly properties?: AzureFirewallPropertiesFormat;
}

/** Response for the ListAzureFirewalls API service call. */
export interface AzureFirewallListResult {
  readonly nextLink?: string;
  readonly value?: readonly AzureFirewall[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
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
  readonly signal?: AbortSignal;
  readonly apiVersion?: string;
}

/** Parameters identifying one Azure Firewall. */
export interface FirewallParams {
  readonly resourceGroupName: string;
  readonly azureFirewallName: string;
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
const DEFAULT_API_VERSION = "2018-11-01";
const SUBSCRIPTION_COLLECTION = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/azureFirewalls";
const RESOURCE_GROUP_COLLECTION =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls";
const FIREWALL_PATH = `${RESOURCE_GROUP_COLLECTION}/{azureFirewallName}`;
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Firewall management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken, subscriptionId });
 * const firewalls = await client.listAll();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions & { subscriptionId?: string } = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = key === "subscriptionId" && pathParams[key] === undefined ? this.subscriptionId : pathParams[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/azureFirewalls` — list all firewalls in a subscription. */
  async listAll(options: RequestOptions = {}): Promise<AzureFirewallListResult> {
    return this.request<AzureFirewallListResult>("GET", SUBSCRIPTION_COLLECTION, {}, undefined, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls` — list firewalls in a resource group. */
  async list(resourceGroupName: string, options: RequestOptions = {}): Promise<AzureFirewallListResult> {
    return this.request<AzureFirewallListResult>(
      "GET",
      RESOURCE_GROUP_COLLECTION,
      { resourceGroupName },
      undefined,
      options
    );
  }

  /** `GET .../azureFirewalls/{azureFirewallName}` — get one Azure Firewall. */
  async get(params: FirewallParams, options: RequestOptions = {}): Promise<AzureFirewall> {
    return this.request<AzureFirewall>("GET", FIREWALL_PATH, { ...params }, undefined, options);
  }

  /** `PUT .../azureFirewalls/{azureFirewallName}` — create or update one Azure Firewall (long running). */
  async createOrUpdate(
    params: FirewallParams,
    body: AzureFirewall,
    options: RequestOptions = {}
  ): Promise<AzureFirewall> {
    return this.request<AzureFirewall>("PUT", FIREWALL_PATH, { ...params }, body, options);
  }

  /** `DELETE .../azureFirewalls/{azureFirewallName}` — delete one Azure Firewall (long running). */
  async delete(params: FirewallParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", FIREWALL_PATH, { ...params }, undefined, options);
  }

  /** Follow `nextLink` paging of a listing response until the last page. */
  async collectAll(
    first: AzureFirewallListResult,
    options: RequestOptions = {}
  ): Promise<readonly AzureFirewall[]> {
    const items: AzureFirewall[] = [...(first.value ?? [])];
    let nextLink = first.nextLink;
    let guard = 0;
    while (nextLink !== undefined && nextLink !== "" && guard < 1000) {
      guard += 1;
      const page = await this.requestAbsolute<AzureFirewallListResult>("GET", nextLink, undefined, options);
      items.push(...(page.value ?? []));
      nextLink = page.nextLink;
    }
    return items;
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    return this.send<T>(method, url, pathTemplate, body, options);
  }

  private async requestAbsolute<T>(
    method: string,
    absoluteUrl: string,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const base = new URL(this.baseUrl);
    const url = new URL(absoluteUrl, base.origin);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    return this.send<T>(method, url, url.pathname, body, options);
  }

  private async send<T>(
    method: string,
    url: URL,
    label: string,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const payload = body === undefined ? undefined : JSON.stringify(body);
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
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${label}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${label}`);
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
export function createClient(options: ClientOptions & { subscriptionId?: string } = {}): OrchidClient {
  return new OrchidClient(options);
}
