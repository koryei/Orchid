/**
 * Zero-dependency TypeScript SDK for the Azure Network Security Groups API
 * (`apisguru-apis-azure.com-network-networksecuritygroup-2019-04-01-swagger`).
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

/** Arbitrary JSON payload accepted by request bodies. */
export type JsonObject = Record<string, unknown>;

/** Common Azure resource envelope. */
export interface ResourceBase {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Record<string, string>;
  readonly etag?: string;
  readonly properties?: JsonObject;
}

/** A network security group resource. */
export interface NetworkSecurityGroup extends ResourceBase {}

/** A security rule resource (custom or default). */
export interface SecurityRule extends ResourceBase {}

/** A page of network security groups. */
export interface NetworkSecurityGroupListResult {
  readonly value?: readonly NetworkSecurityGroup[];
  readonly nextLink?: string;
}

/** A page of security rules. */
export interface SecurityRuleListResult {
  readonly value?: readonly SecurityRule[];
  readonly nextLink?: string;
}

/** Parameters accepted by {@link OrchidClient.getNetworkSecurityGroup}. */
export interface NetworkSecurityGroupGetParams {
  /** Expands referenced resources. */
  expand?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default API version sent as the `api-version` query parameter. */
  apiVersion?: string;
  /** Bearer token sent as the `Authorization` header. */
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
const DEFAULT_API_VERSION = "2019-04-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const MAX_CACHED_URLS = 1024;
const SLASH = 47;
const PATH_UNSAFE = /[/\\?#\s]/;
const LINE_BREAK = /[\r\n]/;

function sanitizeHeaderValue(value: string): string {
  if (LINE_BREAK.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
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

/** Encode a path template parameter, refusing traversal and injection sequences. */
function pathParam(value: string, name: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  if (PATH_UNSAFE.test(value) || value === "." || value === ".." || LINE_BREAK.test(value)) {
    throw new Error(`Invalid path parameter ${name}: ${value}`);
  }
  return encodeURIComponent(value);
}

/**
 * Typed client for the Azure Network Security Groups API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const groups = await client.listAllNetworkSecurityGroups("subid");
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headerEntries: readonly (readonly [string, string])[];
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly urlCache = new Map<string, URL>();
  private readonly prefix: string;
  private readonly origin: string;

  constructor(options: ClientOptions = {}) {
    const base = options.baseUrl ?? DEFAULT_BASE_URL;
    this.baseUrl = base;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    const entries: [string, string][] = [];
    for (const [key, value] of Object.entries(options.headers ?? {})) {
      entries.push([key, sanitizeHeaderValue(value)]);
    }
    entries.push(["Accept", "application/json"]);
    this.headerEntries = entries;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.prefix = base.endsWith("/") ? base.slice(0, -1) : base;
    this.origin = new URL(this.prefix).origin;
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * URLs built with the default query are cached and the cached instance is
   * returned as-is, so callers must not mutate the result.
   */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const relative = path.length > 0 && path.charCodeAt(0) === SLASH ? path : `/${path}`;
    const cacheable = query === undefined || this.isDefaultQuery(query);
    if (cacheable) {
      const cached = this.urlCache.get(relative);
      if (cached !== undefined) {
        return cached;
      }
    }
    const url = new URL(`${this.prefix}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== this.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (query !== undefined) {
      for (const queryKey in query) {
        const value = query[queryKey];
        if (value !== undefined && value !== null && value !== "") {
          url.searchParams.set(queryKey, typeof value === "string" ? value : String(value));
        }
      }
    }
    if (cacheable) {
      if (this.urlCache.size >= MAX_CACHED_URLS) {
        this.urlCache.clear();
      }
      this.urlCache.set(relative, url);
    }
    return url;
  }

  private isDefaultQuery(query: Record<string, QueryValue>): boolean {
    const keys = Object.keys(query);
    return keys.length === 1 && keys[0] === "api-version" && query["api-version"] === this.apiVersion;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkSecurityGroups` */
  async listAllNetworkSecurityGroups(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<NetworkSecurityGroupListResult> {
    const path = `/subscriptions/${pathParam(subscriptionId, "subscriptionId")}/providers/Microsoft.Network/networkSecurityGroups`;
    return this.request<NetworkSecurityGroupListResult>("GET", path, {}, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups` */
  async listNetworkSecurityGroups(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<NetworkSecurityGroupListResult> {
    const path = `/subscriptions/${pathParam(subscriptionId, "subscriptionId")}/resourceGroups/${pathParam(resourceGroupName, "resourceGroupName")}/providers/Microsoft.Network/networkSecurityGroups`;
    return this.request<NetworkSecurityGroupListResult>("GET", path, {}, undefined, options);
  }

  /** `DELETE .../networkSecurityGroups/{networkSecurityGroupName}` */
  async deleteNetworkSecurityGroup(
    subscriptionId: string,
    resourceGroupName: string,
    networkSecurityGroupName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = this.networkSecurityGroupPath(subscriptionId, resourceGroupName, networkSecurityGroupName);
    await this.request<unknown>("DELETE", path, {}, undefined, options);
  }

  /** `GET .../networkSecurityGroups/{networkSecurityGroupName}` */
  async getNetworkSecurityGroup(
    subscriptionId: string,
    resourceGroupName: string,
    networkSecurityGroupName: string,
    params: NetworkSecurityGroupGetParams = {},
    options: RequestOptions = {}
  ): Promise<NetworkSecurityGroup> {
    const path = this.networkSecurityGroupPath(subscriptionId, resourceGroupName, networkSecurityGroupName);
    return this.request<NetworkSecurityGroup>("GET", path, { $expand: params.expand }, undefined, options);
  }

  /** `PATCH .../networkSecurityGroups/{networkSecurityGroupName}` */
  async updateNetworkSecurityGroupTags(
    subscriptionId: string,
    resourceGroupName: string,
    networkSecurityGroupName: string,
    body: { tags?: Record<string, string> },
    options: RequestOptions = {}
  ): Promise<NetworkSecurityGroup> {
    const path = this.networkSecurityGroupPath(subscriptionId, resourceGroupName, networkSecurityGroupName);
    return this.request<NetworkSecurityGroup>("PATCH", path, {}, body, options);
  }

  /** `PUT .../networkSecurityGroups/{networkSecurityGroupName}` */
  async createOrUpdateNetworkSecurityGroup(
    subscriptionId: string,
    resourceGroupName: string,
    networkSecurityGroupName: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<NetworkSecurityGroup> {
    const path = this.networkSecurityGroupPath(subscriptionId, resourceGroupName, networkSecurityGroupName);
    return this.request<NetworkSecurityGroup>("PUT", path, {}, body, options);
  }

  /** `GET .../networkSecurityGroups/{networkSecurityGroupName}/defaultSecurityRules` */
  async listDefaultSecurityRules(
    subscriptionId: string,
    resourceGroupName: string,
    networkSecurityGroupName: string,
    options: RequestOptions = {}
  ): Promise<SecurityRuleListResult> {
    const path = `${this.networkSecurityGroupPath(subscriptionId, resourceGroupName, networkSecurityGroupName)}/defaultSecurityRules`;
    return this.request<SecurityRuleListResult>("GET", path, {}, undefined, options);
  }

  /** `GET .../networkSecurityGroups/{networkSecurityGroupName}/defaultSecurityRules/{defaultSecurityRuleName}` */
  async getDefaultSecurityRule(
    subscriptionId: string,
    resourceGroupName: string,
    networkSecurityGroupName: string,
    defaultSecurityRuleName: string,
    options: RequestOptions = {}
  ): Promise<SecurityRule> {
    const path = `${this.networkSecurityGroupPath(subscriptionId, resourceGroupName, networkSecurityGroupName)}/defaultSecurityRules/${pathParam(defaultSecurityRuleName, "defaultSecurityRuleName")}`;
    return this.request<SecurityRule>("GET", path, {}, undefined, options);
  }

  /** `GET .../networkSecurityGroups/{networkSecurityGroupName}/securityRules` */
  async listSecurityRules(
    subscriptionId: string,
    resourceGroupName: string,
    networkSecurityGroupName: string,
    options: RequestOptions = {}
  ): Promise<SecurityRuleListResult> {
    const path = `${this.networkSecurityGroupPath(subscriptionId, resourceGroupName, networkSecurityGroupName)}/securityRules`;
    return this.request<SecurityRuleListResult>("GET", path, {}, undefined, options);
  }

  /** `DELETE .../networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}` */
  async deleteSecurityRule(
    subscriptionId: string,
    resourceGroupName: string,
    networkSecurityGroupName: string,
    securityRuleName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = `${this.networkSecurityGroupPath(subscriptionId, resourceGroupName, networkSecurityGroupName)}/securityRules/${pathParam(securityRuleName, "securityRuleName")}`;
    await this.request<unknown>("DELETE", path, {}, undefined, options);
  }

  /** `GET .../networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}` */
  async getSecurityRule(
    subscriptionId: string,
    resourceGroupName: string,
    networkSecurityGroupName: string,
    securityRuleName: string,
    options: RequestOptions = {}
  ): Promise<SecurityRule> {
    const path = `${this.networkSecurityGroupPath(subscriptionId, resourceGroupName, networkSecurityGroupName)}/securityRules/${pathParam(securityRuleName, "securityRuleName")}`;
    return this.request<SecurityRule>("GET", path, {}, undefined, options);
  }

  /** `PUT .../networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}` */
  async createOrUpdateSecurityRule(
    subscriptionId: string,
    resourceGroupName: string,
    networkSecurityGroupName: string,
    securityRuleName: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<SecurityRule> {
    const path = `${this.networkSecurityGroupPath(subscriptionId, resourceGroupName, networkSecurityGroupName)}/securityRules/${pathParam(securityRuleName, "securityRuleName")}`;
    return this.request<SecurityRule>("PUT", path, {}, body, options);
  }

  private networkSecurityGroupPath(
    subscriptionId: string,
    resourceGroupName: string,
    networkSecurityGroupName: string
  ): string {
    return `/subscriptions/${pathParam(subscriptionId, "subscriptionId")}/resourceGroups/${pathParam(resourceGroupName, "resourceGroupName")}/providers/Microsoft.Network/networkSecurityGroups/${pathParam(networkSecurityGroupName, "networkSecurityGroupName")}`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { "api-version": this.apiVersion, ...query });
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of this.headerEntries) {
          headers.set(key, value);
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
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
        const parsed = parseBody(text, response.ok, response.status);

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
