/**
 * Zero-dependency TypeScript SDK for the Azure Network Security Groups API
 * (`apisguru-apis-azure.com-network-networksecuritygroup-2017-10-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const NSG_PATH = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups";
const NSG_ITEM_PATH = `${NSG_PATH}/{networkSecurityGroupName}`;
const SECURITY_RULE_ITEM_PATH = `${NSG_ITEM_PATH}/securityRules/{securityRuleName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkSecurityGroups",
    operationId: "NetworkSecurityGroups_ListAll",
  },
  {
    method: "GET",
    path: NSG_PATH,
    operationId: "NetworkSecurityGroups_List",
  },
  {
    method: "DELETE",
    path: NSG_ITEM_PATH,
    operationId: "NetworkSecurityGroups_Delete",
  },
  {
    method: "GET",
    path: NSG_ITEM_PATH,
    operationId: "NetworkSecurityGroups_Get",
  },
  {
    method: "PATCH",
    path: NSG_ITEM_PATH,
    operationId: "NetworkSecurityGroups_UpdateTags",
  },
  {
    method: "PUT",
    path: NSG_ITEM_PATH,
    operationId: "NetworkSecurityGroups_CreateOrUpdate",
  },
  {
    method: "GET",
    path: `${NSG_ITEM_PATH}/defaultSecurityRules`,
    operationId: "DefaultSecurityRules_List",
  },
  {
    method: "GET",
    path: `${NSG_ITEM_PATH}/defaultSecurityRules/{defaultSecurityRuleName}`,
    operationId: "DefaultSecurityRules_Get",
  },
  {
    method: "GET",
    path: `${NSG_ITEM_PATH}/securityRules`,
    operationId: "SecurityRules_List",
  },
  {
    method: "DELETE",
    path: SECURITY_RULE_ITEM_PATH,
    operationId: "SecurityRules_Delete",
  },
  {
    method: "GET",
    path: SECURITY_RULE_ITEM_PATH,
    operationId: "SecurityRules_Get",
  },
  {
    method: "PUT",
    path: SECURITY_RULE_ITEM_PATH,
    operationId: "SecurityRules_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Tags object accepted by the PATCH operation. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** A security rule access decision. */
export type SecurityRuleAccess = "Allow" | "Deny";

/** Direction in which a security rule is evaluated. */
export type SecurityRuleDirection = "Inbound" | "Outbound";

/** Network protocol a security rule applies to. */
export type SecurityRuleProtocol = "Tcp" | "Udp" | "*";

/** Application security group reference. */
export interface ApplicationSecurityGroup {
  readonly etag?: string;
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: {
    readonly provisioningState?: string;
    readonly resourceGuid?: string;
  };
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Properties of a network security rule. */
export interface SecurityRulePropertiesFormat {
  readonly access: SecurityRuleAccess;
  readonly description?: string;
  readonly destinationAddressPrefix?: string;
  readonly destinationAddressPrefixes?: readonly string[];
  readonly destinationApplicationSecurityGroups?: readonly ApplicationSecurityGroup[];
  readonly destinationPortRange?: string;
  readonly destinationPortRanges?: readonly string[];
  readonly direction: SecurityRuleDirection;
  readonly priority?: number;
  readonly protocol: SecurityRuleProtocol;
  readonly provisioningState?: string;
  readonly sourceAddressPrefix?: string;
  readonly sourceAddressPrefixes?: readonly string[];
  readonly sourceApplicationSecurityGroups?: readonly ApplicationSecurityGroup[];
  readonly sourcePortRange?: string;
  readonly sourcePortRanges?: readonly string[];
}

/** Network security rule resource. */
export interface SecurityRule {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: SecurityRulePropertiesFormat;
}

/** Response for the security rule list operations. */
export interface SecurityRuleListResult {
  readonly nextLink?: string;
  readonly value?: readonly SecurityRule[];
}

/** Properties of a network security group. */
export interface NetworkSecurityGroupPropertiesFormat {
  readonly defaultSecurityRules?: readonly SecurityRule[];
  readonly networkInterfaces?: readonly {
    readonly id?: string;
    readonly location?: string;
    readonly name?: string;
    readonly tags?: Record<string, string>;
    readonly type?: string;
  }[];
  readonly provisioningState?: string;
  readonly resourceGuid?: string;
  readonly securityRules?: readonly SecurityRule[];
  readonly subnets?: readonly {
    readonly id?: string;
    readonly name?: string;
    readonly properties?: {
      readonly addressPrefix?: string;
      readonly provisioningState?: string;
    };
  }[];
}

/** Network security group resource. */
export interface NetworkSecurityGroup {
  readonly etag?: string;
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: NetworkSecurityGroupPropertiesFormat;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Response for the network security group list operations. */
export interface NetworkSecurityGroupListResult {
  readonly nextLink?: string;
  readonly value?: readonly NetworkSecurityGroup[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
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

/** Options accepted by the subscription-wide list operation. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by the resource-group scoped list operation. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Options accepted by the network security group item operations. */
export interface NetworkSecurityGroupParams extends ResourceGroupParams {
  networkSecurityGroupName: string;
}

/** Options accepted by `NetworkSecurityGroups_Get`. */
export interface NetworkSecurityGroupGetParams extends NetworkSecurityGroupParams {
  expand?: string;
}

/** Options accepted by `NetworkSecurityGroups_UpdateTags`. */
export interface NetworkSecurityGroupsUpdateTagsParams extends NetworkSecurityGroupParams {
  body: TagsObject;
}

/** Options accepted by `NetworkSecurityGroups_CreateOrUpdate`. */
export interface NetworkSecurityGroupsCreateOrUpdateParams extends NetworkSecurityGroupParams {
  body: NetworkSecurityGroup;
}

/** Options accepted by `DefaultSecurityRules_Get`. */
export interface DefaultSecurityRuleParams extends NetworkSecurityGroupParams {
  defaultSecurityRuleName: string;
}

/** Options accepted by the security rule item operations. */
export interface SecurityRuleParams extends NetworkSecurityGroupParams {
  securityRuleName: string;
}

/** Options accepted by `SecurityRules_CreateOrUpdate`. */
export interface SecurityRulesCreateOrUpdateParams extends SecurityRuleParams {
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
const DEFAULT_API_VERSION = "2017-10-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return encodeURIComponent(value);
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
 * Typed client for Azure Network Security Groups.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const groups = await client.networkSecurityGroupsListAll({ subscriptionId: "sub" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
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
  async networkSecurityGroupsListAll(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<NetworkSecurityGroupListResult> {
    const path = `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.Network/networkSecurityGroups`;
    return this.request<NetworkSecurityGroupListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups`. */
  async networkSecurityGroupsList(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<NetworkSecurityGroupListResult> {
    return this.request<NetworkSecurityGroupListResult>(
      "GET",
      this.collectionPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE .../networkSecurityGroups/{networkSecurityGroupName}`. */
  async networkSecurityGroupsDelete(
    params: NetworkSecurityGroupParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      this.itemPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../networkSecurityGroups/{networkSecurityGroupName}`. */
  async networkSecurityGroupsGet(
    params: NetworkSecurityGroupGetParams,
    options: RequestOptions = {}
  ): Promise<NetworkSecurityGroup> {
    return this.request<NetworkSecurityGroup>(
      "GET",
      this.itemPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion, $expand: params.expand },
      undefined,
      options
    );
  }

  /** `PATCH .../networkSecurityGroups/{networkSecurityGroupName}`. */
  async networkSecurityGroupsUpdateTags(
    params: NetworkSecurityGroupsUpdateTagsParams,
    options: RequestOptions = {}
  ): Promise<NetworkSecurityGroup> {
    return this.request<NetworkSecurityGroup>(
      "PATCH",
      this.itemPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `PUT .../networkSecurityGroups/{networkSecurityGroupName}`. */
  async networkSecurityGroupsCreateOrUpdate(
    params: NetworkSecurityGroupsCreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<NetworkSecurityGroup> {
    return this.request<NetworkSecurityGroup>(
      "PUT",
      this.itemPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `GET .../networkSecurityGroups/{networkSecurityGroupName}/defaultSecurityRules`. */
  async defaultSecurityRulesList(
    params: NetworkSecurityGroupParams,
    options: RequestOptions = {}
  ): Promise<SecurityRuleListResult> {
    return this.request<SecurityRuleListResult>(
      "GET",
      `${this.itemPath(params)}/defaultSecurityRules`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../defaultSecurityRules/{defaultSecurityRuleName}`. */
  async defaultSecurityRulesGet(
    params: DefaultSecurityRuleParams,
    options: RequestOptions = {}
  ): Promise<SecurityRule> {
    const path = `${this.itemPath(params)}/defaultSecurityRules/${encodeSegment(
      params.defaultSecurityRuleName,
      "defaultSecurityRuleName"
    )}`;
    return this.request<SecurityRule>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../networkSecurityGroups/{networkSecurityGroupName}/securityRules`. */
  async securityRulesList(
    params: NetworkSecurityGroupParams,
    options: RequestOptions = {}
  ): Promise<SecurityRuleListResult> {
    return this.request<SecurityRuleListResult>(
      "GET",
      `${this.itemPath(params)}/securityRules`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE .../securityRules/{securityRuleName}`. */
  async securityRulesDelete(params: SecurityRuleParams, options: RequestOptions = {}): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      this.rulePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../securityRules/{securityRuleName}`. */
  async securityRulesGet(params: SecurityRuleParams, options: RequestOptions = {}): Promise<SecurityRule> {
    return this.request<SecurityRule>(
      "GET",
      this.rulePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../securityRules/{securityRuleName}`. */
  async securityRulesCreateOrUpdate(
    params: SecurityRulesCreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<SecurityRule> {
    return this.request<SecurityRule>(
      "PUT",
      this.rulePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  private collectionPath(params: ResourceGroupParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Network/networkSecurityGroups"
    );
  }

  private itemPath(params: NetworkSecurityGroupParams): string {
    return `${this.collectionPath(params)}/${encodeSegment(
      params.networkSecurityGroupName,
      "networkSecurityGroupName"
    )}`;
  }

  private rulePath(params: SecurityRuleParams): string {
    return `${this.itemPath(params)}/securityRules/${encodeSegment(params.securityRuleName, "securityRuleName")}`;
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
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
