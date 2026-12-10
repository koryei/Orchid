/**
 * Zero-dependency TypeScript SDK for the Azure Network Management API
 * (`apisguru-apis-azure.com-network-networksecuritygroup-2017-11-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const NSG_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}";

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
  { method: "DELETE", path: NSG_PATH, operationId: "NetworkSecurityGroups_Delete" },
  { method: "GET", path: NSG_PATH, operationId: "NetworkSecurityGroups_Get" },
  { method: "PATCH", path: NSG_PATH, operationId: "NetworkSecurityGroups_UpdateTags" },
  { method: "PUT", path: NSG_PATH, operationId: "NetworkSecurityGroups_CreateOrUpdate" },
  {
    method: "GET",
    path: `${NSG_PATH}/defaultSecurityRules`,
    operationId: "DefaultSecurityRules_List",
  },
  {
    method: "GET",
    path: `${NSG_PATH}/defaultSecurityRules/{defaultSecurityRuleName}`,
    operationId: "DefaultSecurityRules_Get",
  },
  { method: "GET", path: `${NSG_PATH}/securityRules`, operationId: "SecurityRules_List" },
  {
    method: "DELETE",
    path: `${NSG_PATH}/securityRules/{securityRuleName}`,
    operationId: "SecurityRules_Delete",
  },
  {
    method: "GET",
    path: `${NSG_PATH}/securityRules/{securityRuleName}`,
    operationId: "SecurityRules_Get",
  },
  {
    method: "PUT",
    path: `${NSG_PATH}/securityRules/{securityRuleName}`,
    operationId: "SecurityRules_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Properties of a network security rule. */
export interface SecurityRuleProperties {
  access?: string;
  description?: string;
  destinationAddressPrefix?: string;
  destinationAddressPrefixes?: readonly string[];
  destinationPortRange?: string;
  destinationPortRanges?: readonly string[];
  direction?: string;
  priority?: number;
  protocol?: string;
  provisioningState?: string;
  sourceAddressPrefix?: string;
  sourceAddressPrefixes?: readonly string[];
  sourcePortRange?: string;
  sourcePortRanges?: readonly string[];
}

/** A security rule resource. */
export interface SecurityRule {
  id?: string;
  name?: string;
  etag?: string;
  properties?: SecurityRuleProperties;
}

/** Properties of a network security group. */
export interface NetworkSecurityGroupProperties {
  defaultSecurityRules?: readonly SecurityRule[];
  securityRules?: readonly SecurityRule[];
  provisioningState?: string;
  resourceGuid?: string;
}

/** A network security group resource. */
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
  value?: readonly NetworkSecurityGroup[];
  nextLink?: string;
}

/** Paged list of security rules. */
export interface SecurityRuleListResult {
  value?: readonly SecurityRule[];
  nextLink?: string;
}

/** Tags-only payload for PATCH operations. */
export interface TagsObject {
  tags?: Record<string, string>;
}

/** Path parameters shared by every subscription-scoped operation. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Path parameters for resource-group scoped operations. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Path parameters addressing a network security group. */
export interface NsgParams extends ResourceGroupParams {
  networkSecurityGroupName: string;
}

/** Path parameters addressing a security rule. */
export interface NsgRuleParams extends NsgParams {
  securityRuleName: string;
}

/** Path parameters addressing a default security rule. */
export interface DefaultRuleParams extends NsgParams {
  defaultSecurityRuleName: string;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure API version sent as `api-version` (default `2017-11-01`). */
  apiVersion?: string;
  /** Extra headers merged into every request (for example an Authorization header). */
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
const DEFAULT_API_VERSION = "2017-11-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function segment(value: string | undefined): string {
  if (value === undefined || value.length === 0) {
    throw new Error("Missing required path parameter");
  }
  return encodeURIComponent(value);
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
 * Typed client for the Azure Network Management API.
 *
 * @example
 * const client = new OrchidClient({ headers: { Authorization: "Bearer <token>" } });
 * const groups = await client.networkSecurityGroupsListAll({ subscriptionId: "subid" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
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

  /** `GET` all network security groups in a subscription. */
  async networkSecurityGroupsListAll(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<NetworkSecurityGroupListResult> {
    const path = `/subscriptions/${segment(params.subscriptionId)}/providers/Microsoft.Network/networkSecurityGroups`;
    return this.request<NetworkSecurityGroupListResult>("GET", path, params.apiVersion, undefined, options);
  }

  /** `GET` all network security groups in a resource group. */
  async networkSecurityGroupsList(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<NetworkSecurityGroupListResult> {
    const path = `${this.groupPath(params)}/providers/Microsoft.Network/networkSecurityGroups`;
    return this.request<NetworkSecurityGroupListResult>("GET", path, params.apiVersion, undefined, options);
  }

  /** `DELETE` a network security group. */
  async networkSecurityGroupsDelete(params: NsgParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", this.nsgPath(params), params.apiVersion, undefined, options);
  }

  /** `GET` a single network security group. */
  async networkSecurityGroupsGet(
    params: NsgParams & { expand?: string },
    options: RequestOptions = {}
  ): Promise<NetworkSecurityGroup> {
    return this.request<NetworkSecurityGroup>(
      "GET",
      this.nsgPath(params),
      params.apiVersion,
      undefined,
      options,
      { $expand: params.expand }
    );
  }

  /** `PATCH` the tags of a network security group. */
  async networkSecurityGroupsUpdateTags(
    params: NsgParams & { parameters: TagsObject },
    options: RequestOptions = {}
  ): Promise<NetworkSecurityGroup> {
    return this.request<NetworkSecurityGroup>(
      "PATCH",
      this.nsgPath(params),
      params.apiVersion,
      params.parameters,
      options
    );
  }

  /** `PUT` create or update a network security group. */
  async networkSecurityGroupsCreateOrUpdate(
    params: NsgParams & { parameters: NetworkSecurityGroup },
    options: RequestOptions = {}
  ): Promise<NetworkSecurityGroup> {
    return this.request<NetworkSecurityGroup>(
      "PUT",
      this.nsgPath(params),
      params.apiVersion,
      params.parameters,
      options
    );
  }

  /** `GET` the default security rules of a network security group. */
  async defaultSecurityRulesList(
    params: NsgParams,
    options: RequestOptions = {}
  ): Promise<SecurityRuleListResult> {
    return this.request<SecurityRuleListResult>(
      "GET",
      `${this.nsgPath(params)}/defaultSecurityRules`,
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `GET` one default security rule. */
  async defaultSecurityRulesGet(
    params: DefaultRuleParams,
    options: RequestOptions = {}
  ): Promise<SecurityRule> {
    const path = `${this.nsgPath(params)}/defaultSecurityRules/${segment(params.defaultSecurityRuleName)}`;
    return this.request<SecurityRule>("GET", path, params.apiVersion, undefined, options);
  }

  /** `GET` the security rules of a network security group. */
  async securityRulesList(params: NsgParams, options: RequestOptions = {}): Promise<SecurityRuleListResult> {
    return this.request<SecurityRuleListResult>(
      "GET",
      `${this.nsgPath(params)}/securityRules`,
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `DELETE` a security rule. */
  async securityRulesDelete(params: NsgRuleParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", this.rulePath(params), params.apiVersion, undefined, options);
  }

  /** `GET` a single security rule. */
  async securityRulesGet(params: NsgRuleParams, options: RequestOptions = {}): Promise<SecurityRule> {
    return this.request<SecurityRule>("GET", this.rulePath(params), params.apiVersion, undefined, options);
  }

  /** `PUT` create or update a security rule. */
  async securityRulesCreateOrUpdate(
    params: NsgRuleParams & { parameters: SecurityRule },
    options: RequestOptions = {}
  ): Promise<SecurityRule> {
    return this.request<SecurityRule>(
      "PUT",
      this.rulePath(params),
      params.apiVersion,
      params.parameters,
      options
    );
  }

  private groupPath(params: ResourceGroupParams): string {
    return `/subscriptions/${segment(params.subscriptionId)}/resourceGroups/${segment(params.resourceGroupName)}`;
  }

  private nsgPath(params: NsgParams): string {
    return `${this.groupPath(params)}/providers/Microsoft.Network/networkSecurityGroups/${segment(params.networkSecurityGroupName)}`;
  }

  private rulePath(params: NsgRuleParams): string {
    return `${this.nsgPath(params)}/securityRules/${segment(params.securityRuleName)}`;
  }

  private async request<T>(
    method: string,
    path: string,
    apiVersion: string | undefined,
    body: unknown,
    options: RequestOptions,
    extraQuery: Record<string, QueryValue> = {}
  ): Promise<T> {
    const url = this.buildUrl(path, {
      "api-version": apiVersion ?? this.apiVersion,
      ...extraQuery,
    });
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
