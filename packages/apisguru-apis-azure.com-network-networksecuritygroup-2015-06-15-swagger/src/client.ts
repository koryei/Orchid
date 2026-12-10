/**
 * Zero-dependency TypeScript SDK for the Azure Network Security Group API
 * (`apisguru-apis-azure.com-network-networksecuritygroup-2015-06-15-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Network Security Group OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkSecurityGroups",
    operationId: "NetworkSecurityGroups_ListAll",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups",
    operationId: "NetworkSecurityGroups_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}",
    operationId: "NetworkSecurityGroups_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}",
    operationId: "NetworkSecurityGroups_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}",
    operationId: "NetworkSecurityGroups_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules",
    operationId: "SecurityRules_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}",
    operationId: "SecurityRules_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}",
    operationId: "SecurityRules_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}",
    operationId: "SecurityRules_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Azure Resource Manager resource envelope. */
export interface AzureResource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** The network traffic is allowed or denied. */
export type SecurityRuleAccess = "Allow" | "Deny";

/** The direction of the rule. */
export type SecurityRuleDirection = "Inbound" | "Outbound";

/** Network protocol a rule applies to. */
export type SecurityRuleProtocol = "Tcp" | "Udp" | "*";

/** Properties of a security rule. */
export interface SecurityRulePropertiesFormat {
  readonly access?: SecurityRuleAccess;
  readonly description?: string;
  readonly destinationAddressPrefix?: string;
  readonly destinationPortRange?: string;
  readonly direction?: SecurityRuleDirection;
  readonly priority?: number;
  readonly protocol?: SecurityRuleProtocol;
  readonly provisioningState?: string;
  readonly sourceAddressPrefix?: string;
  readonly sourcePortRange?: string;
}

/** Network security rule. */
export interface SecurityRule extends AzureResource {
  readonly etag?: string;
  readonly properties?: SecurityRulePropertiesFormat;
}

/** Response for the ListSecurityRule API service call. */
export interface SecurityRuleListResult {
  readonly nextLink?: string;
  readonly value?: readonly SecurityRule[];
}

/** Properties of a network security group. */
export interface NetworkSecurityGroupPropertiesFormat {
  readonly defaultSecurityRules?: readonly SecurityRule[];
  readonly provisioningState?: string;
  readonly resourceGuid?: string;
  readonly securityRules?: readonly SecurityRule[];
}

/** Network Security Group resource. */
export interface NetworkSecurityGroup extends AzureResource {
  readonly etag?: string;
  readonly properties?: NetworkSecurityGroupPropertiesFormat;
}

/** Response for the ListNetworkSecurityGroups API service call. */
export interface NetworkSecurityGroupListResult {
  readonly nextLink?: string;
  readonly value?: readonly NetworkSecurityGroup[];
}

/** Constructor options for {@link NetworkSecurityGroupClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2015-06-15`. */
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

/** Query parameters accepted by {@link NetworkSecurityGroupClient.getNetworkSecurityGroup}. */
export interface GetNetworkSecurityGroupParams {
  /** Expands referenced resources. */
  readonly expand?: string;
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
const DEFAULT_API_VERSION = "2015-06-15";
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

/** Path parameters of the network security group collection routes. */
interface GroupScope {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
}

/** Path parameters of the single network security group routes. */
interface GroupRef extends GroupScope {
  readonly networkSecurityGroupName: string;
}

/** Path parameters of the single security rule routes. */
interface RuleRef extends GroupRef {
  readonly securityRuleName: string;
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
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  const encoded = encodeURIComponent(value);
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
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
 * Typed client for the Azure Network Security Group management API.
 *
 * @example
 * const client = new NetworkSecurityGroupClient({ token: process.env.AZURE_TOKEN });
 * const groups = await client.listAllNetworkSecurityGroups(subscriptionId);
 */
export class NetworkSecurityGroupClient {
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkSecurityGroups`. */
  async listAllNetworkSecurityGroups(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<NetworkSecurityGroupListResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkSecurityGroups", {
      subscriptionId,
    });
    return this.send<NetworkSecurityGroupListResult>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups`. */
  async listNetworkSecurityGroups(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<NetworkSecurityGroupListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups",
      { subscriptionId, resourceGroupName }
    );
    return this.send<NetworkSecurityGroupListResult>("GET", path, { signal: options.signal });
  }

  /** `GET .../networkSecurityGroups/{networkSecurityGroupName}` - supports `$expand`. */
  async getNetworkSecurityGroup(
    subscriptionId: string,
    resourceGroupName: string,
    networkSecurityGroupName: string,
    params: GetNetworkSecurityGroupParams = {},
    options: RequestOptions = {}
  ): Promise<NetworkSecurityGroup> {
    const path = this.groupPath({ subscriptionId, resourceGroupName, networkSecurityGroupName });
    return this.send<NetworkSecurityGroup>("GET", path, {
      query: { "$expand": params.expand },
      signal: options.signal,
    });
  }

  /** `PUT .../networkSecurityGroups/{networkSecurityGroupName}` - create or update. */
  async createOrUpdateNetworkSecurityGroup(
    subscriptionId: string,
    resourceGroupName: string,
    networkSecurityGroupName: string,
    body: NetworkSecurityGroup,
    options: RequestOptions = {}
  ): Promise<NetworkSecurityGroup> {
    const path = this.groupPath({ subscriptionId, resourceGroupName, networkSecurityGroupName });
    return this.send<NetworkSecurityGroup>("PUT", path, { body, signal: options.signal });
  }

  /** `DELETE .../networkSecurityGroups/{networkSecurityGroupName}`. */
  async deleteNetworkSecurityGroup(
    subscriptionId: string,
    resourceGroupName: string,
    networkSecurityGroupName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = this.groupPath({ subscriptionId, resourceGroupName, networkSecurityGroupName });
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET .../networkSecurityGroups/{networkSecurityGroupName}/securityRules`. */
  async listSecurityRules(
    subscriptionId: string,
    resourceGroupName: string,
    networkSecurityGroupName: string,
    options: RequestOptions = {}
  ): Promise<SecurityRuleListResult> {
    const path = `${this.groupPath({ subscriptionId, resourceGroupName, networkSecurityGroupName })}/securityRules`;
    return this.send<SecurityRuleListResult>("GET", path, { signal: options.signal });
  }

  /** `GET .../securityRules/{securityRuleName}`. */
  async getSecurityRule(
    subscriptionId: string,
    resourceGroupName: string,
    networkSecurityGroupName: string,
    securityRuleName: string,
    options: RequestOptions = {}
  ): Promise<SecurityRule> {
    const path = this.rulePath({
      subscriptionId,
      resourceGroupName,
      networkSecurityGroupName,
      securityRuleName,
    });
    return this.send<SecurityRule>("GET", path, { signal: options.signal });
  }

  /** `PUT .../securityRules/{securityRuleName}` - create or update. */
  async createOrUpdateSecurityRule(
    subscriptionId: string,
    resourceGroupName: string,
    networkSecurityGroupName: string,
    securityRuleName: string,
    body: SecurityRule,
    options: RequestOptions = {}
  ): Promise<SecurityRule> {
    const path = this.rulePath({
      subscriptionId,
      resourceGroupName,
      networkSecurityGroupName,
      securityRuleName,
    });
    return this.send<SecurityRule>("PUT", path, { body, signal: options.signal });
  }

  /** `DELETE .../securityRules/{securityRuleName}`. */
  async deleteSecurityRule(
    subscriptionId: string,
    resourceGroupName: string,
    networkSecurityGroupName: string,
    securityRuleName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = this.rulePath({
      subscriptionId,
      resourceGroupName,
      networkSecurityGroupName,
      securityRuleName,
    });
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  private groupPath(ref: GroupRef): string {
    return fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}",
      {
        subscriptionId: ref.subscriptionId,
        resourceGroupName: ref.resourceGroupName,
        networkSecurityGroupName: ref.networkSecurityGroupName,
      }
    );
  }

  private rulePath(ref: RuleRef): string {
    const base = `${this.groupPath(ref)}/securityRules/{securityRuleName}`;
    return fillPath(base, { securityRuleName: ref.securityRuleName });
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

/** Convenience factory mirroring `new NetworkSecurityGroupClient(options)`. */
export function createClient(options: ClientOptions = {}): NetworkSecurityGroupClient {
  return new NetworkSecurityGroupClient(options);
}
