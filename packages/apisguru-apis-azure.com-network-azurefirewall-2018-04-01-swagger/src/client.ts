/**
 * Zero-dependency TypeScript SDK for the Azure Network Management API
 * (Azure Firewall, `2018-04-01`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const FIREWALL_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls/{azureFirewallName}";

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
  { method: "DELETE", path: FIREWALL_PATH, operationId: "AzureFirewalls_Delete" },
  { method: "GET", path: FIREWALL_PATH, operationId: "AzureFirewalls_Get" },
  { method: "PUT", path: FIREWALL_PATH, operationId: "AzureFirewalls_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Provisioning state of a firewall resource. */
export type ProvisioningState = "Succeeded" | "Updating" | "Deleting" | "Failed";

/** Properties of an Azure Firewall resource. */
export interface AzureFirewallPropertiesFormat {
  readonly applicationRuleCollections?: readonly AzureFirewallApplicationRuleCollection[];
  readonly ipConfigurations?: readonly AzureFirewallIPConfiguration[];
  readonly networkRuleCollections?: readonly AzureFirewallNetworkRuleCollection[];
  readonly provisioningState?: ProvisioningState;
}

/** Azure Firewall resource returned by the service. */
export interface AzureFirewall {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
  readonly etag?: string;
  readonly properties?: AzureFirewallPropertiesFormat;
}

/** Application rule collection of an Azure Firewall. */
export interface AzureFirewallApplicationRuleCollection {
  readonly id?: string;
  readonly name?: string;
  readonly etag?: string;
  readonly properties?: {
    readonly action?: { readonly type?: "Allow" | "Deny" };
    readonly priority?: number;
    readonly provisioningState?: ProvisioningState;
    readonly rules?: readonly {
      readonly name?: string;
      readonly description?: string;
      readonly sourceAddresses?: readonly string[];
      readonly targetUrls?: readonly string[];
      readonly protocols?: readonly { readonly protocolType?: "Http" | "Https"; readonly port?: number }[];
    }[];
  };
}

/** Network rule collection of an Azure Firewall. */
export interface AzureFirewallNetworkRuleCollection {
  readonly id?: string;
  readonly name?: string;
  readonly etag?: string;
  readonly properties?: {
    readonly action?: { readonly type?: "Allow" | "Deny" };
    readonly priority?: number;
    readonly provisioningState?: ProvisioningState;
    readonly rules?: readonly {
      readonly name?: string;
      readonly description?: string;
      readonly sourceAddresses?: readonly string[];
      readonly destinationAddresses?: readonly string[];
      readonly destinationPorts?: readonly string[];
      readonly protocols?: readonly ("TCP" | "UDP" | "Any" | "ICMP")[];
    }[];
  };
}

/** IP configuration of an Azure Firewall. */
export interface AzureFirewallIPConfiguration {
  readonly id?: string;
  readonly name?: string;
  readonly etag?: string;
  readonly properties?: {
    readonly privateIPAddress?: string;
    readonly provisioningState?: ProvisioningState;
    readonly publicIPAddress?: { readonly id?: string };
    readonly subnet?: { readonly id?: string };
  };
}

/** Response of a firewall list call. */
export interface AzureFirewallListResult {
  readonly value?: readonly AzureFirewall[];
  readonly nextLink?: string;
}

/** Request payload accepted by the create-or-update operation. */
export interface AzureFirewallInput {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
  readonly etag?: string;
  readonly properties?: {
    readonly applicationRuleCollections?: readonly unknown[];
    readonly ipConfigurations?: readonly unknown[];
    readonly networkRuleCollections?: readonly unknown[];
    readonly provisioningState?: string;
  };
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure management API version, defaults to `2018-04-01`. */
  apiVersion?: string;
  /** Access token sent as an `Authorization: Bearer` header. */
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

/** Parameters shared by every subscription-scoped call. */
export interface SubscriptionParams {
  readonly subscriptionId: string;
  readonly apiVersion?: string;
}

/** Parameters shared by every resource-group-scoped call. */
export interface ResourceGroupParams extends SubscriptionParams {
  readonly resourceGroupName: string;
}

/** Parameters of a single-firewall call. */
export interface FirewallParams extends ResourceGroupParams {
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
const DEFAULT_API_VERSION = "2018-04-01";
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

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^{}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure Firewall management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const firewalls = await client.listAllAzureFirewalls("subid");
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
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET` all Azure Firewalls in a subscription. */
  async listAllAzureFirewalls(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<AzureFirewallListResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Network/azureFirewalls", {
      subscriptionId: params.subscriptionId,
    });
    return this.request<AzureFirewallListResult>("GET", path, params.apiVersion, undefined, options);
  }

  /** `GET` all Azure Firewalls in a resource group. */
  async listAzureFirewalls(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<AzureFirewallListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls",
      { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName }
    );
    return this.request<AzureFirewallListResult>("GET", path, params.apiVersion, undefined, options);
  }

  /** `GET` one Azure Firewall by name. */
  async getAzureFirewall(params: FirewallParams, options: RequestOptions = {}): Promise<AzureFirewall> {
    const path = fillPath(FIREWALL_PATH, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      azureFirewallName: params.azureFirewallName,
    });
    return this.request<AzureFirewall>("GET", path, params.apiVersion, undefined, options);
  }

  /** `PUT` create or update one Azure Firewall. */
  async createOrUpdateAzureFirewall(
    params: FirewallParams,
    body: AzureFirewallInput,
    options: RequestOptions = {}
  ): Promise<AzureFirewall> {
    const path = fillPath(FIREWALL_PATH, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      azureFirewallName: params.azureFirewallName,
    });
    return this.request<AzureFirewall>("PUT", path, params.apiVersion, body, options);
  }

  /** `DELETE` one Azure Firewall. */
  async deleteAzureFirewall(params: FirewallParams, options: RequestOptions = {}): Promise<void> {
    const path = fillPath(FIREWALL_PATH, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      azureFirewallName: params.azureFirewallName,
    });
    await this.request<void>("DELETE", path, params.apiVersion, undefined, options);
  }

  private async request<T>(
    method: string,
    path: string,
    apiVersion: string | undefined,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { "api-version": apiVersion ?? this.apiVersion });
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
