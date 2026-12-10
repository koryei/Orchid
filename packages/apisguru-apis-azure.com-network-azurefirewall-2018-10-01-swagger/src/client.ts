/**
 * Zero-dependency TypeScript SDK for the Azure Firewall management API
 * (`apisguru-apis-azure.com-network-azurefirewall-2018-10-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Azure Firewall OpenAPI document. */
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

/** Subresource reference. */
export interface SubResource {
  readonly id?: string;
}

/** Common Azure resource envelope. */
export interface Resource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** The current provisioning state. */
export type ProvisioningState = "Succeeded" | "Updating" | "Deleting" | "Failed";

/** The action type of a rule collection. */
export type AzureFirewallRCActionType = "Allow" | "Deny";

/** Properties of the AzureFirewallRCAction. */
export interface AzureFirewallRCAction {
  readonly type?: AzureFirewallRCActionType;
}

/** The action type of a NAT rule collection. */
export type AzureFirewallNatRCActionType = "Snat" | "Dnat";

/** AzureFirewall NAT Rule Collection Action. */
export interface AzureFirewallNatRCAction {
  readonly type?: AzureFirewallNatRCActionType;
}

/** The protocol of a Network Rule resource. */
export type AzureFirewallNetworkRuleProtocol = "TCP" | "UDP" | "Any" | "ICMP";

/** The protocol type of a Application Rule resource. */
export type AzureFirewallApplicationRuleProtocolType = "Http" | "Https";

/** Properties of the application rule protocol. */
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

/** Properties of the application rule collection. */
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

/** Properties of IP configuration of an Azure Firewall. */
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

/** Properties of the network rule. */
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

/** Properties of the Azure Firewall. */
export interface AzureFirewallPropertiesFormat {
  readonly applicationRuleCollections?: readonly AzureFirewallApplicationRuleCollection[];
  readonly ipConfigurations?: readonly AzureFirewallIPConfiguration[];
  readonly natRuleCollections?: readonly AzureFirewallNatRuleCollection[];
  readonly networkRuleCollections?: readonly AzureFirewallNetworkRuleCollection[];
  readonly provisioningState?: ProvisioningState;
}

/** Azure Firewall resource. */
export interface AzureFirewall extends Resource {
  readonly etag?: string;
  readonly properties?: AzureFirewallPropertiesFormat;
}

/** Response for ListAzureFirewalls API service call. */
export interface AzureFirewallListResult {
  readonly nextLink?: string;
  readonly value?: readonly AzureFirewall[];
}

/** Constructor options for {@link AzureFirewallClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-10-01`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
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
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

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

function encodeSegment(key: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  if (value === "." || value === ".." || /[\\/]/.test(value)) {
    throw new Error("Path traversal segment rejected");
  }
  return encodeURIComponent(value);
}

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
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
 * Typed client for the Azure Firewall management API.
 *
 * @example
 * const client = new AzureFirewallClient({ token: process.env.AZURE_TOKEN });
 * const firewalls = await client.listAllAzureFirewalls("sub-id");
 */
export class AzureFirewallClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/azureFirewalls` - gets all Azure Firewalls in a subscription. */
  async listAllAzureFirewalls(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<AzureFirewallListResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Network/azureFirewalls", {
      subscriptionId,
    });
    return this.send<AzureFirewallListResult>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls` - lists all Azure Firewalls in a resource group. */
  async listAzureFirewalls(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<AzureFirewallListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls",
      { subscriptionId, resourceGroupName }
    );
    return this.send<AzureFirewallListResult>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls/{azureFirewallName}` - gets the specified Azure Firewall. */
  async getAzureFirewall(
    subscriptionId: string,
    resourceGroupName: string,
    azureFirewallName: string,
    options: RequestOptions = {}
  ): Promise<AzureFirewall> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls/{azureFirewallName}",
      { subscriptionId, resourceGroupName, azureFirewallName }
    );
    return this.send<AzureFirewall>("GET", path, { signal: options.signal });
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls/{azureFirewallName}` - creates or updates the specified Azure Firewall. */
  async createOrUpdateAzureFirewall(
    subscriptionId: string,
    resourceGroupName: string,
    azureFirewallName: string,
    body: AzureFirewall,
    options: RequestOptions = {}
  ): Promise<AzureFirewall> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls/{azureFirewallName}",
      { subscriptionId, resourceGroupName, azureFirewallName }
    );
    return this.send<AzureFirewall>("PUT", path, { body, signal: options.signal });
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls/{azureFirewallName}` - deletes the specified Azure Firewall. */
  async deleteAzureFirewall(
    subscriptionId: string,
    resourceGroupName: string,
    azureFirewallName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls/{azureFirewallName}",
      { subscriptionId, resourceGroupName, azureFirewallName }
    );
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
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
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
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

/** Convenience factory mirroring `new AzureFirewallClient(options)`. */
export function createClient(options: ClientOptions = {}): AzureFirewallClient {
  return new AzureFirewallClient(options);
}
