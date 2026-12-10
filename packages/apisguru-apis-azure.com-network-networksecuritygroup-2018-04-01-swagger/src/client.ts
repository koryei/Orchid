/**
 * Zero-dependency TypeScript SDK for the Azure Network Management API
 * (`apisguru-apis-azure.com-network-networksecuritygroup-2018-04-01-swagger`).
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
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}",
    operationId: "NetworkSecurityGroups_UpdateTags",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}",
    operationId: "NetworkSecurityGroups_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/defaultSecurityRules",
    operationId: "DefaultSecurityRules_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/defaultSecurityRules/{defaultSecurityRuleName}",
    operationId: "DefaultSecurityRules_Get",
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

/** Arbitrary JSON value exchanged with the Azure Resource Manager API. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** A NetworkSecurityGroup resource document. */
export type NetworkSecurityGroupResource = { [key: string]: JsonValue };

/** A SecurityRule (or default SecurityRule) resource document. */
export type SecurityRuleResource = { [key: string]: JsonValue };

/** Paged list envelope returned by the collection operations. */
export interface ListResult<T> {
  readonly value?: readonly T[];
  readonly nextLink?: string;
}

/** Path parameters shared by the resource-group scoped operations. */
export interface ResourceGroupScope {
  subscriptionId: string;
  resourceGroupName: string;
}

/** Path parameters for a single network security group. */
export interface NetworkSecurityGroupScope extends ResourceGroupScope {
  networkSecurityGroupName: string;
}

/** Path parameters for a single security rule. */
export interface SecurityRuleScope extends NetworkSecurityGroupScope {
  securityRuleName: string;
}

/** Path parameters for a single default security rule. */
export interface DefaultSecurityRuleScope extends NetworkSecurityGroupScope {
  defaultSecurityRuleName: string;
}

/** Query parameters accepted by every operation (`api-version` is required). */
export interface ApiVersionParams {
  apiVersion?: string;
}

/** Parameters accepted by the network security group `Get` operation. */
export interface NetworkSecurityGroupGetParams extends ApiVersionParams {
  expand?: string;
}

/** Constructor options for {@link NetworkSecurityGroupsClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure AD bearer token sent as `Authorization`. */
  accessToken?: string;
  /** `api-version` used when a call does not override it. */
  apiVersion?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/500/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 100). */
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

/** Default API version from the OpenAPI document. */
export const DEFAULT_API_VERSION = "2018-04-01";

const DEFAULT_BASE_URL = "https://management.azure.com";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);
const NSG_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups";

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

function requirePathValue(name: string, value: unknown): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  return encodeURIComponent(value);
}

function fillPath(template: string, values: object): string {
  const lookup = values as Record<string, unknown>;
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => requirePathValue(name, lookup[name]));
}

/**
 * Typed client for the Azure Network Management API (network security groups).
 *
 * @example
 * const client = new NetworkSecurityGroupsClient({ accessToken });
 * const nsg = await client.networkSecurityGroups_get({ subscriptionId, resourceGroupName, networkSecurityGroupName });
 */
export class NetworkSecurityGroupsClient {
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
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 100;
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

  /** `GET` list-all: network security groups in a subscription. */
  async networkSecurityGroups_listAll(
    params: { subscriptionId: string } & ApiVersionParams,
    options: RequestOptions = {}
  ): Promise<ListResult<NetworkSecurityGroupResource>> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkSecurityGroups", params);
    return this.request("GET", path, { "api-version": params.apiVersion ?? this.apiVersion }, undefined, options);
  }

  /** `GET` list: network security groups in a resource group. */
  async networkSecurityGroups_list(
    params: ResourceGroupScope & ApiVersionParams,
    options: RequestOptions = {}
  ): Promise<ListResult<NetworkSecurityGroupResource>> {
    const path = fillPath(NSG_BASE, params);
    return this.request("GET", path, { "api-version": params.apiVersion ?? this.apiVersion }, undefined, options);
  }

  /** `DELETE` a network security group. */
  async networkSecurityGroups_delete(
    params: NetworkSecurityGroupScope & ApiVersionParams,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(`${NSG_BASE}/{networkSecurityGroupName}`, params);
    await this.request("DELETE", path, { "api-version": params.apiVersion ?? this.apiVersion }, undefined, options);
  }

  /** `GET` one network security group. */
  async networkSecurityGroups_get(
    params: NetworkSecurityGroupScope & NetworkSecurityGroupGetParams,
    options: RequestOptions = {}
  ): Promise<NetworkSecurityGroupResource> {
    const path = fillPath(`${NSG_BASE}/{networkSecurityGroupName}`, params);
    return this.request(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion, $expand: params.expand },
      undefined,
      options
    );
  }

  /** `PATCH` network security group tags. */
  async networkSecurityGroups_updateTags(
    params: NetworkSecurityGroupScope & ApiVersionParams & { body: { tags?: Record<string, string> } },
    options: RequestOptions = {}
  ): Promise<NetworkSecurityGroupResource> {
    const path = fillPath(`${NSG_BASE}/{networkSecurityGroupName}`, params);
    const tags: Record<string, string> = params.body.tags ?? {};
    return this.request("PATCH", path, { "api-version": params.apiVersion ?? this.apiVersion }, { tags }, options);
  }

  /** `PUT` create or update a network security group. */
  async networkSecurityGroups_createOrUpdate(
    params: NetworkSecurityGroupScope & ApiVersionParams & { body: NetworkSecurityGroupResource },
    options: RequestOptions = {}
  ): Promise<NetworkSecurityGroupResource> {
    const path = fillPath(`${NSG_BASE}/{networkSecurityGroupName}`, params);
    return this.request("PUT", path, { "api-version": params.apiVersion ?? this.apiVersion }, params.body, options);
  }

  /** `GET` default security rules of a network security group. */
  async defaultSecurityRules_list(
    params: NetworkSecurityGroupScope & ApiVersionParams,
    options: RequestOptions = {}
  ): Promise<ListResult<SecurityRuleResource>> {
    const path = fillPath(`${NSG_BASE}/{networkSecurityGroupName}/defaultSecurityRules`, params);
    return this.request("GET", path, { "api-version": params.apiVersion ?? this.apiVersion }, undefined, options);
  }

  /** `GET` one default security rule. */
  async defaultSecurityRules_get(
    params: DefaultSecurityRuleScope & ApiVersionParams,
    options: RequestOptions = {}
  ): Promise<SecurityRuleResource> {
    const path = fillPath(
      `${NSG_BASE}/{networkSecurityGroupName}/defaultSecurityRules/{defaultSecurityRuleName}`,
      params
    );
    return this.request("GET", path, { "api-version": params.apiVersion ?? this.apiVersion }, undefined, options);
  }

  /** `GET` security rules of a network security group. */
  async securityRules_list(
    params: NetworkSecurityGroupScope & ApiVersionParams,
    options: RequestOptions = {}
  ): Promise<ListResult<SecurityRuleResource>> {
    const path = fillPath(`${NSG_BASE}/{networkSecurityGroupName}/securityRules`, params);
    return this.request("GET", path, { "api-version": params.apiVersion ?? this.apiVersion }, undefined, options);
  }

  /** `DELETE` a security rule. */
  async securityRules_delete(
    params: SecurityRuleScope & ApiVersionParams,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(`${NSG_BASE}/{networkSecurityGroupName}/securityRules/{securityRuleName}`, params);
    await this.request("DELETE", path, { "api-version": params.apiVersion ?? this.apiVersion }, undefined, options);
  }

  /** `GET` one security rule. */
  async securityRules_get(
    params: SecurityRuleScope & ApiVersionParams,
    options: RequestOptions = {}
  ): Promise<SecurityRuleResource> {
    const path = fillPath(`${NSG_BASE}/{networkSecurityGroupName}/securityRules/{securityRuleName}`, params);
    return this.request("GET", path, { "api-version": params.apiVersion ?? this.apiVersion }, undefined, options);
  }

  /** `PUT` create or update a security rule. */
  async securityRules_createOrUpdate(
    params: SecurityRuleScope & ApiVersionParams & { body: SecurityRuleResource },
    options: RequestOptions = {}
  ): Promise<SecurityRuleResource> {
    const path = fillPath(`${NSG_BASE}/{networkSecurityGroupName}/securityRules/{securityRuleName}`, params);
    return this.request("PUT", path, { "api-version": params.apiVersion ?? this.apiVersion }, params.body, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: JsonValue | undefined,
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
        if (this.accessToken) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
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
    const header = response.headers.get("Retry-After") ?? "0";
    const seconds = Number(header);
    if (Number.isFinite(seconds) && seconds > 0) {
      return Math.min(seconds * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new NetworkSecurityGroupsClient(options)`. */
export function createClient(options: ClientOptions = {}): NetworkSecurityGroupsClient {
  return new NetworkSecurityGroupsClient(options);
}
