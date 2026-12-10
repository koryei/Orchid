/**
 * Zero-dependency TypeScript SDK for the Azure Network Management API
 * networkSecurityGroup surface (`apisguru-apis-azure.com-network-networksecuritygroup-2018-11-01-swagger`).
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

/** Tags payload accepted by `PATCH` on a network security group. */
export interface TagsObject {
  tags?: Record<string, string>;
}

/** Security rule properties as described by the OpenAPI document. */
export interface SecurityRuleProperties {
  access?: "Allow" | "Deny";
  description?: string;
  destinationAddressPrefix?: string;
  destinationAddressPrefixes?: string[];
  destinationPortRange?: string;
  destinationPortRanges?: string[];
  direction?: "Inbound" | "Outbound";
  priority?: number;
  protocol?: "Tcp" | "Udp" | "*";
  provisioningState?: string;
  sourceAddressPrefix?: string;
  sourceAddressPrefixes?: string[];
  sourcePortRange?: string;
  sourcePortRanges?: string[];
}

/** A network security rule. */
export interface SecurityRule {
  id?: string;
  name?: string;
  etag?: string;
  properties?: SecurityRuleProperties;
}

/** Network security group properties. */
export interface NetworkSecurityGroupProperties {
  defaultSecurityRules?: SecurityRule[];
  provisioningState?: string;
  resourceGuid?: string;
  securityRules?: SecurityRule[];
}

/** Network security group resource. */
export interface NetworkSecurityGroup {
  id?: string;
  location?: string;
  name?: string;
  tags?: Record<string, string>;
  type?: string;
  etag?: string;
  properties?: NetworkSecurityGroupProperties;
}

/** Paged list of network security groups. */
export interface NetworkSecurityGroupListResult {
  value?: NetworkSecurityGroup[];
  nextLink?: string;
}

/** Paged list of security rules. */
export interface SecurityRuleListResult {
  value?: SecurityRule[];
  nextLink?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure AD bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Client API version, defaults to `2018-11-01`. */
  apiVersion?: string;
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

/** Path parameters shared by most operations. */
export interface ScopeParams {
  subscriptionId: string;
  resourceGroupName: string;
}

/** Path parameters addressing one network security group. */
export interface NsgParams extends ScopeParams {
  networkSecurityGroupName: string;
}

/** Path parameters addressing one default security rule. */
export interface DefaultRuleParams extends NsgParams {
  defaultSecurityRuleName: string;
}

/** Path parameters addressing one security rule. */
export interface SecurityRuleParams extends NsgParams {
  securityRuleName: string;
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

function segment(value: string, name: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  return encodeURIComponent(value);
}

/**
 * Typed client for the Azure Network Management networkSecurityGroup API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const groups = await client.networkSecurityGroupsList({ subscriptionId: "sub", resourceGroupName: "rg1" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path, substituting `{param}` segments. */
  buildUrl(path: string, params: Record<string, string> = {}, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, name: string) => segment(params[name] ?? "", name));
    const url = new URL(`${base}${resolved.startsWith("/") ? resolved : `/${resolved}`}`);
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkSecurityGroups` */
  async networkSecurityGroupsListAll(
    params: { subscriptionId: string },
    options: RequestOptions = {}
  ): Promise<NetworkSecurityGroupListResult> {
    return this.request<NetworkSecurityGroupListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkSecurityGroups",
      { subscriptionId: params.subscriptionId },
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups` */
  async networkSecurityGroupsList(
    params: ScopeParams,
    options: RequestOptions = {}
  ): Promise<NetworkSecurityGroupListResult> {
    return this.request<NetworkSecurityGroupListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups",
      { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName },
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}` */
  async networkSecurityGroupsDelete(params: NsgParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}",
      { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName, networkSecurityGroupName: params.networkSecurityGroupName },
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}` */
  async networkSecurityGroupsGet(
    params: NsgParams & { expand?: string },
    options: RequestOptions = {}
  ): Promise<NetworkSecurityGroup> {
    return this.request<NetworkSecurityGroup>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}",
      { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName, networkSecurityGroupName: params.networkSecurityGroupName },
      { "api-version": this.apiVersion, $expand: params.expand },
      undefined,
      options
    );
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}` */
  async networkSecurityGroupsUpdateTags(
    params: NsgParams & { body: TagsObject },
    options: RequestOptions = {}
  ): Promise<NetworkSecurityGroup> {
    return this.request<NetworkSecurityGroup>(
      "PATCH",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}",
      { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName, networkSecurityGroupName: params.networkSecurityGroupName },
      { "api-version": this.apiVersion },
      params.body,
      options
    );
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}` */
  async networkSecurityGroupsCreateOrUpdate(
    params: NsgParams & { body: NetworkSecurityGroup },
    options: RequestOptions = {}
  ): Promise<NetworkSecurityGroup> {
    return this.request<NetworkSecurityGroup>(
      "PUT",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}",
      { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName, networkSecurityGroupName: params.networkSecurityGroupName },
      { "api-version": this.apiVersion },
      params.body,
      options
    );
  }

  /** `GET .../{networkSecurityGroupName}/defaultSecurityRules` */
  async defaultSecurityRulesList(params: NsgParams, options: RequestOptions = {}): Promise<SecurityRuleListResult> {
    return this.request<SecurityRuleListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/defaultSecurityRules",
      { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName, networkSecurityGroupName: params.networkSecurityGroupName },
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../{networkSecurityGroupName}/defaultSecurityRules/{defaultSecurityRuleName}` */
  async defaultSecurityRulesGet(params: DefaultRuleParams, options: RequestOptions = {}): Promise<SecurityRule> {
    return this.request<SecurityRule>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/defaultSecurityRules/{defaultSecurityRuleName}",
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        networkSecurityGroupName: params.networkSecurityGroupName,
        defaultSecurityRuleName: params.defaultSecurityRuleName,
      },
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../{networkSecurityGroupName}/securityRules` */
  async securityRulesList(params: NsgParams, options: RequestOptions = {}): Promise<SecurityRuleListResult> {
    return this.request<SecurityRuleListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules",
      { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName, networkSecurityGroupName: params.networkSecurityGroupName },
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE .../{networkSecurityGroupName}/securityRules/{securityRuleName}` */
  async securityRulesDelete(params: SecurityRuleParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}",
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        networkSecurityGroupName: params.networkSecurityGroupName,
        securityRuleName: params.securityRuleName,
      },
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../{networkSecurityGroupName}/securityRules/{securityRuleName}` */
  async securityRulesGet(params: SecurityRuleParams, options: RequestOptions = {}): Promise<SecurityRule> {
    return this.request<SecurityRule>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}",
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        networkSecurityGroupName: params.networkSecurityGroupName,
        securityRuleName: params.securityRuleName,
      },
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../{networkSecurityGroupName}/securityRules/{securityRuleName}` */
  async securityRulesCreateOrUpdate(
    params: SecurityRuleParams & { body: SecurityRule },
    options: RequestOptions = {}
  ): Promise<SecurityRule> {
    return this.request<SecurityRule>(
      "PUT",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}",
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        networkSecurityGroupName: params.networkSecurityGroupName,
        securityRuleName: params.securityRuleName,
      },
      { "api-version": this.apiVersion },
      params.body,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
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
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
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
