/**
 * Zero-dependency TypeScript SDK for the Azure Network Security Groups API
 * (`apisguru-apis-azure.com-network-networksecuritygroup-2018-10-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const NSG_PATH = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}";
const RULE_PATH = `${NSG_PATH}/securityRules/{securityRuleName}`;
const DEFAULT_RULE_PATH = `${NSG_PATH}/defaultSecurityRules/{defaultSecurityRuleName}`;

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
  { method: "GET", path: DEFAULT_RULE_PATH, operationId: "DefaultSecurityRules_Get" },
  { method: "GET", path: `${NSG_PATH}/securityRules`, operationId: "SecurityRules_List" },
  { method: "DELETE", path: RULE_PATH, operationId: "SecurityRules_Delete" },
  { method: "GET", path: RULE_PATH, operationId: "SecurityRules_Get" },
  { method: "PUT", path: RULE_PATH, operationId: "SecurityRules_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Free-form Azure resource tags. */
export interface ResourceTags {
  readonly [key: string]: string;
}

/** Properties shared by every Azure resource envelope returned by the API. */
export interface AzureResource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly type?: string;
  readonly tags?: ResourceTags;
  readonly etag?: string;
}

/** Security rule evaluation direction. */
export type SecurityRuleDirection = "Inbound" | "Outbound";

/** Verdict applied by a security rule. */
export type SecurityRuleAccess = "Allow" | "Deny";

/** Transport protocol a security rule applies to. */
export type SecurityRuleProtocol = "Tcp" | "Udp" | "*";

/** Body of a network security rule. */
export interface SecurityRuleProperties {
  readonly access?: SecurityRuleAccess;
  readonly description?: string;
  readonly destinationAddressPrefix?: string;
  readonly destinationAddressPrefixes?: readonly string[];
  readonly destinationPortRange?: string;
  readonly destinationPortRanges?: readonly string[];
  readonly direction?: SecurityRuleDirection;
  readonly priority?: number;
  readonly protocol?: SecurityRuleProtocol;
  readonly provisioningState?: string;
  readonly sourceAddressPrefix?: string;
  readonly sourceAddressPrefixes?: readonly string[];
  readonly sourcePortRange?: string;
  readonly sourcePortRanges?: readonly string[];
}

/** A network security rule resource. */
export interface SecurityRule extends AzureResource {
  readonly properties?: SecurityRuleProperties;
}

/** Paged result of security rules. */
export interface SecurityRuleListResult {
  readonly value?: readonly SecurityRule[];
  readonly nextLink?: string;
}

/** Properties of a network security group resource. */
export interface NetworkSecurityGroupProperties {
  readonly defaultSecurityRules?: readonly SecurityRule[];
  readonly securityRules?: readonly SecurityRule[];
  readonly provisioningState?: string;
  readonly resourceGuid?: string;
  readonly subnets?: readonly AzureResource[];
  readonly networkInterfaces?: readonly AzureResource[];
}

/** A network security group resource. */
export interface NetworkSecurityGroup extends AzureResource {
  readonly properties?: NetworkSecurityGroupProperties;
}

/** Paged result of network security groups. */
export interface NetworkSecurityGroupListResult {
  readonly value?: readonly NetworkSecurityGroup[];
  readonly nextLink?: string;
}

/** Tags-only payload accepted by the PATCH operations. */
export interface TagsObject {
  readonly tags?: ResourceTags;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure `api-version`, defaults to `2018-10-01`. */
  apiVersion?: string;
  /** Bearer token, or a function resolving one (e.g. from a token cache). */
  accessToken?: string | (() => string | Promise<string>);
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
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

/** Path/query identifiers shared by the network security group operations. */
export interface SubscriptionScope {
  subscriptionId: string;
}

/** Scope identifying a resource group. */
export interface ResourceGroupScope extends SubscriptionScope {
  resourceGroupName: string;
}

/** Scope identifying a single network security group. */
export interface NetworkSecurityGroupScope extends ResourceGroupScope {
  networkSecurityGroupName: string;
}

/** Scope identifying a single security rule. */
export interface SecurityRuleScope extends NetworkSecurityGroupScope {
  securityRuleName: string;
}

/** Scope identifying a single default security rule. */
export interface DefaultSecurityRuleScope extends NetworkSecurityGroupScope {
  defaultSecurityRuleName: string;
}

/** Parameters of `NetworkSecurityGroups_Get`. */
export interface GetNetworkSecurityGroupParams extends NetworkSecurityGroupScope {
  /** Expands referenced resources. */
  expand?: string;
}

/** Parameters of `NetworkSecurityGroups_CreateOrUpdate`. */
export interface CreateOrUpdateNetworkSecurityGroupParams extends NetworkSecurityGroupScope {
  body: NetworkSecurityGroup;
}

/** Parameters of `NetworkSecurityGroups_UpdateTags`. */
export interface UpdateNetworkSecurityGroupTagsParams extends NetworkSecurityGroupScope {
  tags: ResourceTags;
}

/** Parameters of `SecurityRules_CreateOrUpdate`. */
export interface CreateOrUpdateSecurityRuleParams extends SecurityRuleScope {
  body: SecurityRule;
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

function fillPath(template: string, params: Record<string, string | undefined>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
    const value = params[name];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure Network Security Groups API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const groups = await client.listAllNetworkSecurityGroups({ subscriptionId: "subid" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkSecurityGroups`. */
  async listAllNetworkSecurityGroups(
    params: SubscriptionScope,
    options: RequestOptions = {}
  ): Promise<NetworkSecurityGroupListResult> {
    return this.request<NetworkSecurityGroupListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkSecurityGroups",
      { subscriptionId: params.subscriptionId },
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups`. */
  async listNetworkSecurityGroups(
    params: ResourceGroupScope,
    options: RequestOptions = {}
  ): Promise<NetworkSecurityGroupListResult> {
    return this.request<NetworkSecurityGroupListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups",
      { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName },
      {},
      undefined,
      options
    );
  }

  /** `GET .../networkSecurityGroups/{networkSecurityGroupName}`. */
  async getNetworkSecurityGroup(
    params: GetNetworkSecurityGroupParams,
    options: RequestOptions = {}
  ): Promise<NetworkSecurityGroup> {
    return this.request<NetworkSecurityGroup>(
      "GET",
      NSG_PATH,
      this.nsgPath(params),
      { "$expand": params.expand },
      undefined,
      options
    );
  }

  /** `PUT .../networkSecurityGroups/{networkSecurityGroupName}`. */
  async createOrUpdateNetworkSecurityGroup(
    params: CreateOrUpdateNetworkSecurityGroupParams,
    options: RequestOptions = {}
  ): Promise<NetworkSecurityGroup> {
    return this.request<NetworkSecurityGroup>(
      "PUT",
      NSG_PATH,
      this.nsgPath(params),
      {},
      params.body,
      options
    );
  }

  /** `PATCH .../networkSecurityGroups/{networkSecurityGroupName}`. */
  async updateNetworkSecurityGroupTags(
    params: UpdateNetworkSecurityGroupTagsParams,
    options: RequestOptions = {}
  ): Promise<NetworkSecurityGroup> {
    const body: TagsObject = { tags: params.tags };
    return this.request<NetworkSecurityGroup>("PATCH", NSG_PATH, this.nsgPath(params), {}, body, options);
  }

  /** `DELETE .../networkSecurityGroups/{networkSecurityGroupName}`. */
  async deleteNetworkSecurityGroup(
    params: NetworkSecurityGroupScope,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>("DELETE", NSG_PATH, this.nsgPath(params), {}, undefined, options);
  }

  /** `GET .../networkSecurityGroups/{networkSecurityGroupName}/defaultSecurityRules`. */
  async listDefaultSecurityRules(
    params: NetworkSecurityGroupScope,
    options: RequestOptions = {}
  ): Promise<SecurityRuleListResult> {
    return this.request<SecurityRuleListResult>(
      "GET",
      `${NSG_PATH}/defaultSecurityRules`,
      this.nsgPath(params),
      {},
      undefined,
      options
    );
  }

  /** `GET .../defaultSecurityRules/{defaultSecurityRuleName}`. */
  async getDefaultSecurityRule(
    params: DefaultSecurityRuleScope,
    options: RequestOptions = {}
  ): Promise<SecurityRule> {
    return this.request<SecurityRule>(
      "GET",
      DEFAULT_RULE_PATH,
      { ...this.nsgPath(params), defaultSecurityRuleName: params.defaultSecurityRuleName },
      {},
      undefined,
      options
    );
  }

  /** `GET .../networkSecurityGroups/{networkSecurityGroupName}/securityRules`. */
  async listSecurityRules(
    params: NetworkSecurityGroupScope,
    options: RequestOptions = {}
  ): Promise<SecurityRuleListResult> {
    return this.request<SecurityRuleListResult>(
      "GET",
      `${NSG_PATH}/securityRules`,
      this.nsgPath(params),
      {},
      undefined,
      options
    );
  }

  /** `GET .../securityRules/{securityRuleName}`. */
  async getSecurityRule(params: SecurityRuleScope, options: RequestOptions = {}): Promise<SecurityRule> {
    return this.request<SecurityRule>(
      "GET",
      RULE_PATH,
      this.rulePath(params),
      {},
      undefined,
      options
    );
  }

  /** `PUT .../securityRules/{securityRuleName}`. */
  async createOrUpdateSecurityRule(
    params: CreateOrUpdateSecurityRuleParams,
    options: RequestOptions = {}
  ): Promise<SecurityRule> {
    return this.request<SecurityRule>(
      "PUT",
      RULE_PATH,
      this.rulePath(params),
      {},
      params.body,
      options
    );
  }

  /** `DELETE .../securityRules/{securityRuleName}`. */
  async deleteSecurityRule(params: SecurityRuleScope, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", RULE_PATH, this.rulePath(params), {}, undefined, options);
  }

  private nsgPath(scope: NetworkSecurityGroupScope): Record<string, string> {
    return {
      subscriptionId: scope.subscriptionId,
      resourceGroupName: scope.resourceGroupName,
      networkSecurityGroupName: scope.networkSecurityGroupName,
    };
  }

  private rulePath(scope: SecurityRuleScope): Record<string, string> {
    return { ...this.nsgPath(scope), securityRuleName: scope.securityRuleName };
  }

  private async resolveToken(): Promise<string | undefined> {
    const source = this.accessToken;
    if (source === undefined) {
      return undefined;
    }
    return typeof source === "function" ? await source() : source;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string | undefined>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const path = fillPath(pathTemplate, pathParams);
    const url = this.buildUrl(path, { "api-version": this.apiVersion, ...query });
    const token = await this.resolveToken();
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
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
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
