/**
 * Zero-dependency TypeScript SDK for the Azure Firewall management API
 * (`apisguru-apis-azure.com-network-azurefirewall-2018-07-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const FIREWALLS_COLLECTION = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/azureFirewalls";
const FIREWALLS_GROUP =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls";
const FIREWALL_ITEM = `${FIREWALLS_GROUP}/{azureFirewallName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: FIREWALLS_COLLECTION, operationId: "AzureFirewalls_ListAll" },
  { method: "GET", path: FIREWALLS_GROUP, operationId: "AzureFirewalls_List" },
  { method: "DELETE", path: FIREWALL_ITEM, operationId: "AzureFirewalls_Delete" },
  { method: "GET", path: FIREWALL_ITEM, operationId: "AzureFirewalls_Get" },
  { method: "PUT", path: FIREWALL_ITEM, operationId: "AzureFirewalls_CreateOrUpdate" },
];

/** Default API version sent as the `api-version` query parameter. */
export const DEFAULT_API_VERSION = "2018-07-01";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Protocol accepted by an application rule. */
export type AzureFirewallApplicationRuleProtocolType = "Http" | "Https";

/** Protocol accepted by a network rule. */
export type AzureFirewallNetworkRuleProtocol = "TCP" | "UDP" | "Any" | "ICMP";

/** Action type of a rule collection. */
export type AzureFirewallRCActionType = "Allow" | "Deny";

/** Lifecycle state of a firewall resource. */
export type ProvisioningState = "Succeeded" | "Updating" | "Deleting" | "Failed";

/** Generic sub-resource reference. */
export interface SubResource {
  id?: string;
}

/** Common Azure resource envelope. */
export interface AzureResource extends SubResource {
  location?: string;
  readonly name?: string;
  tags?: Record<string, string>;
  readonly type?: string;
}

/** Action applied by a rule collection. */
export interface AzureFirewallRCAction {
  type?: AzureFirewallRCActionType;
}

/** Protocol descriptor of an application rule. */
export interface AzureFirewallApplicationRuleProtocol {
  port?: number;
  protocolType?: AzureFirewallApplicationRuleProtocolType;
}

/** A single application rule. */
export interface AzureFirewallApplicationRule {
  description?: string;
  name?: string;
  protocols?: readonly AzureFirewallApplicationRuleProtocol[];
  sourceAddresses?: readonly string[];
  targetUrls?: readonly string[];
}

/** Properties of an application rule collection. */
export interface AzureFirewallApplicationRuleCollectionPropertiesFormat {
  action?: AzureFirewallRCAction;
  priority?: number;
  readonly provisioningState?: ProvisioningState;
  rules?: readonly AzureFirewallApplicationRule[];
}

/** Application rule collection resource. */
export interface AzureFirewallApplicationRuleCollection extends SubResource {
  readonly etag?: string;
  name?: string;
  properties?: AzureFirewallApplicationRuleCollectionPropertiesFormat;
}

/** IP configuration of a firewall. */
export interface AzureFirewallIPConfigurationPropertiesFormat {
  internalPublicIpAddress?: SubResource;
  privateIPAddress?: string;
  readonly provisioningState?: ProvisioningState;
  publicIPAddress?: SubResource;
  subnet?: SubResource;
}

/** IP configuration resource of a firewall. */
export interface AzureFirewallIPConfiguration extends SubResource {
  etag?: string;
  name?: string;
  properties?: AzureFirewallIPConfigurationPropertiesFormat;
}

/** A single network rule. */
export interface AzureFirewallNetworkRule {
  description?: string;
  destinationAddresses?: readonly string[];
  destinationPorts?: readonly string[];
  name?: string;
  protocols?: readonly AzureFirewallNetworkRuleProtocol[];
  sourceAddresses?: readonly string[];
}

/** Properties of a network rule collection. */
export interface AzureFirewallNetworkRuleCollectionPropertiesFormat {
  action?: AzureFirewallRCAction;
  priority?: number;
  readonly provisioningState?: ProvisioningState;
  rules?: readonly AzureFirewallNetworkRule[];
}

/** Network rule collection resource. */
export interface AzureFirewallNetworkRuleCollection extends SubResource {
  readonly etag?: string;
  name?: string;
  properties?: AzureFirewallNetworkRuleCollectionPropertiesFormat;
}

/** Properties of an Azure Firewall. */
export interface AzureFirewallPropertiesFormat {
  applicationRuleCollections?: readonly AzureFirewallApplicationRuleCollection[];
  ipConfigurations?: readonly AzureFirewallIPConfiguration[];
  networkRuleCollections?: readonly AzureFirewallNetworkRuleCollection[];
  readonly provisioningState?: ProvisioningState;
}

/** Azure Firewall resource. */
export interface AzureFirewall extends AzureResource {
  readonly etag?: string;
  properties?: AzureFirewallPropertiesFormat;
}

/** Paged response for list operations. */
export interface AzureFirewallListResult {
  nextLink?: string;
  value?: readonly AzureFirewall[];
}

/** Shared path parameters. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Path parameters for resource-group scoped operations. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Path parameters for a single named firewall. */
export interface FirewallParams extends ResourceGroupParams {
  azureFirewallName: string;
}

/** Parameters for creating or updating a firewall. */
export interface CreateOrUpdateParams extends FirewallParams {
  body: AzureFirewall;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query value. */
  apiVersion?: string;
  /** Bearer token sent as the `Authorization` header. */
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
  signal?: AbortSignal;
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

function required(params: Record<string, string>, key: string): string {
  const value = params[key];
  if (value === undefined || value.length === 0) {
    throw new Error(`Missing required path parameter: ${key}`);
  }
  return encodeURIComponent(value);
}

function expand(template: string, params: Record<string, string>): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match, name: string) => required(params, name));
}

/**
 * Typed client for the Azure Firewall management API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.AZURE_TOKEN });
 * const firewalls = await client.listAllAzureFirewalls({ subscriptionId: "subid" });
 */
export class OrchidClient {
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
    if (
      relative.startsWith("//") ||
      relative.includes("\\") ||
      /^[A-Za-z][A-Za-z0-9+.-]*:/.test(relative) ||
      relative.split("/").some((segment) => segment === ".." || segment === ".")
    ) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/azureFirewalls`. */
  async listAllAzureFirewalls(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<AzureFirewallListResult> {
    const path = expand(FIREWALLS_COLLECTION, { subscriptionId: params.subscriptionId });
    return this.request<AzureFirewallListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls`. */
  async listAzureFirewalls(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<AzureFirewallListResult> {
    const path = expand(FIREWALLS_GROUP, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
    });
    return this.request<AzureFirewallListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../azureFirewalls/{azureFirewallName}`. */
  async getAzureFirewall(params: FirewallParams, options: RequestOptions = {}): Promise<AzureFirewall> {
    const path = expand(FIREWALL_ITEM, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      azureFirewallName: params.azureFirewallName,
    });
    return this.request<AzureFirewall>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../azureFirewalls/{azureFirewallName}`. */
  async createOrUpdateAzureFirewall(
    params: CreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<AzureFirewall> {
    const path = expand(FIREWALL_ITEM, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      azureFirewallName: params.azureFirewallName,
    });
    return this.request<AzureFirewall>(
      "PUT",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `DELETE .../azureFirewalls/{azureFirewallName}`. */
  async deleteAzureFirewall(params: FirewallParams, options: RequestOptions = {}): Promise<void> {
    const path = expand(FIREWALL_ITEM, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      azureFirewallName: params.azureFirewallName,
    });
    await this.request<unknown>(
      "DELETE",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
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
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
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
