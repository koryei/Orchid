/**
 * Zero-dependency TypeScript SDK for the Azure Network Security Groups API
 * (`apisguru-apis-azure.com-network-networksecuritygroup-2019-07-01-swagger`).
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

/** Provisioning state reported by the Azure resource manager. */
export type ProvisioningState = "Succeeded" | "Updating" | "Deleting" | "Failed";

/** Whether network traffic is allowed or denied. */
export type SecurityRuleAccess = "Allow" | "Deny";

/** Direction a security rule is evaluated in. */
export type SecurityRuleDirection = "Inbound" | "Outbound";

/** Network protocol a security rule applies to. */
export type SecurityRuleProtocol = "Tcp" | "Udp" | "Icmp" | "Esp" | "*";

/** Common ARM resource envelope fields. */
export interface ResourceIdentity {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Properties of a network security rule. */
export interface SecurityRulePropertiesFormat {
  readonly access: SecurityRuleAccess;
  readonly description?: string;
  readonly destinationAddressPrefix?: string;
  readonly destinationAddressPrefixes?: readonly string[];
  readonly destinationPortRange?: string;
  readonly destinationPortRanges?: readonly string[];
  readonly direction: SecurityRuleDirection;
  readonly priority?: number;
  readonly protocol: SecurityRuleProtocol;
  readonly provisioningState?: ProvisioningState;
  readonly sourceAddressPrefix?: string;
  readonly sourceAddressPrefixes?: readonly string[];
  readonly sourcePortRange?: string;
  readonly sourcePortRanges?: readonly string[];
}

/** Network security rule resource. */
export interface SecurityRule extends ResourceIdentity {
  readonly etag?: string;
  readonly properties?: SecurityRulePropertiesFormat;
}

/** Response for the security rule list API service call. */
export interface SecurityRuleListResult {
  readonly nextLink?: string;
  readonly value?: readonly SecurityRule[];
}

/** Properties of a network security group. */
export interface NetworkSecurityGroupPropertiesFormat {
  readonly defaultSecurityRules?: readonly SecurityRule[];
  readonly provisioningState?: ProvisioningState;
  readonly resourceGuid?: string;
  readonly securityRules?: readonly SecurityRule[];
}

/** Network security group resource. */
export interface NetworkSecurityGroup extends ResourceIdentity {
  readonly etag?: string;
  readonly properties?: NetworkSecurityGroupPropertiesFormat;
}

/** Response for the network security group list API service call. */
export interface NetworkSecurityGroupListResult {
  readonly nextLink?: string;
  readonly value?: readonly NetworkSecurityGroup[];
}

/** Tags object accepted by the PATCH operation. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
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
export interface SubscriptionListParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by operations scoped to a resource group. */
export interface ResourceGroupParams {
  subscriptionId: string;
  resourceGroupName: string;
  apiVersion?: string;
}

/** Options accepted by operations scoped to one network security group. */
export interface NetworkSecurityGroupParams extends ResourceGroupParams {
  networkSecurityGroupName: string;
}

/** Options accepted by `NetworkSecurityGroups_Get` (adds `$expand`). */
export interface NetworkSecurityGroupGetParams extends NetworkSecurityGroupParams {
  expand?: string;
}

/** Options accepted by operations scoped to a default security rule. */
export interface DefaultSecurityRuleParams extends NetworkSecurityGroupParams {
  defaultSecurityRuleName: string;
}

/** Options accepted by operations scoped to a security rule. */
export interface SecurityRuleParams extends NetworkSecurityGroupParams {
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
const DEFAULT_API_VERSION = "2019-07-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const NSG_ROOT = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups";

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

function nsgPath(params: NetworkSecurityGroupParams): string {
  return (
    `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
    `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
    `/providers/Microsoft.Network/networkSecurityGroups/${encodeSegment(
      params.networkSecurityGroupName,
      "networkSecurityGroupName"
    )}`
  );
}

function rulePath(params: SecurityRuleParams): string {
  return `${nsgPath(params)}/securityRules/${encodeSegment(params.securityRuleName, "securityRuleName")}`;
}

/**
 * Typed client for the Azure Network Security Groups API.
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

  /**
   * `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkSecurityGroups`
   * — gets all network security groups in a subscription.
   */
  async networkSecurityGroupsListAll(
    params: SubscriptionListParams,
    options: RequestOptions = {}
  ): Promise<NetworkSecurityGroupListResult> {
    const path =
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      "/providers/Microsoft.Network/networkSecurityGroups";
    return this.request<NetworkSecurityGroupListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups`
   * — gets all network security groups in a resource group.
   */
  async networkSecurityGroupsList(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<NetworkSecurityGroupListResult> {
    const path =
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Network/networkSecurityGroups";
    return this.request<NetworkSecurityGroupListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET .../networkSecurityGroups/{networkSecurityGroupName}` — gets the
   * specified network security group, optionally expanding referenced resources.
   */
  async networkSecurityGroupsGet(
    params: NetworkSecurityGroupGetParams,
    options: RequestOptions = {}
  ): Promise<NetworkSecurityGroup> {
    return this.request<NetworkSecurityGroup>(
      "GET",
      nsgPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion, $expand: params.expand },
      undefined,
      options
    );
  }

  /**
   * `PUT .../networkSecurityGroups/{networkSecurityGroupName}` — creates or
   * updates a network security group in the specified resource group.
   */
  async networkSecurityGroupsCreateOrUpdate(
    params: NetworkSecurityGroupParams,
    body: NetworkSecurityGroup,
    options: RequestOptions = {}
  ): Promise<NetworkSecurityGroup> {
    return this.request<NetworkSecurityGroup>(
      "PUT",
      nsgPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /**
   * `PATCH .../networkSecurityGroups/{networkSecurityGroupName}` — updates a
   * network security group tags.
   */
  async networkSecurityGroupsUpdateTags(
    params: NetworkSecurityGroupParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<NetworkSecurityGroup> {
    return this.request<NetworkSecurityGroup>(
      "PATCH",
      nsgPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /**
   * `DELETE .../networkSecurityGroups/{networkSecurityGroupName}` — deletes the
   * specified network security group.
   */
  async networkSecurityGroupsDelete(
    params: NetworkSecurityGroupParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      nsgPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET .../networkSecurityGroups/{networkSecurityGroupName}/defaultSecurityRules`
   * — gets all default security rules in a network security group.
   */
  async defaultSecurityRulesList(
    params: NetworkSecurityGroupParams,
    options: RequestOptions = {}
  ): Promise<SecurityRuleListResult> {
    return this.request<SecurityRuleListResult>(
      "GET",
      `${nsgPath(params)}/defaultSecurityRules`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET .../defaultSecurityRules/{defaultSecurityRuleName}` — gets the specified
   * default network security rule.
   */
  async defaultSecurityRulesGet(
    params: DefaultSecurityRuleParams,
    options: RequestOptions = {}
  ): Promise<SecurityRule> {
    const path = `${nsgPath(params)}/defaultSecurityRules/${encodeSegment(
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

  /**
   * `GET .../networkSecurityGroups/{networkSecurityGroupName}/securityRules`
   * — gets all security rules in a network security group.
   */
  async securityRulesList(
    params: NetworkSecurityGroupParams,
    options: RequestOptions = {}
  ): Promise<SecurityRuleListResult> {
    return this.request<SecurityRuleListResult>(
      "GET",
      `${nsgPath(params)}/securityRules`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET .../securityRules/{securityRuleName}` — gets the specified network
   * security rule.
   */
  async securityRulesGet(params: SecurityRuleParams, options: RequestOptions = {}): Promise<SecurityRule> {
    return this.request<SecurityRule>(
      "GET",
      rulePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `PUT .../securityRules/{securityRuleName}` — creates or updates a security
   * rule in the specified network security group.
   */
  async securityRulesCreateOrUpdate(
    params: SecurityRuleParams,
    body: SecurityRule,
    options: RequestOptions = {}
  ): Promise<SecurityRule> {
    return this.request<SecurityRule>(
      "PUT",
      rulePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /**
   * `DELETE .../securityRules/{securityRuleName}` — deletes the specified
   * network security rule.
   */
  async securityRulesDelete(params: SecurityRuleParams, options: RequestOptions = {}): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      rulePath(params),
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

/** The OpenAPI paths served by this SDK, keyed by template path. */
export const SDK_PATHS: readonly string[] = [
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkSecurityGroups",
  NSG_ROOT,
  `${NSG_ROOT}/{networkSecurityGroupName}/defaultSecurityRules`,
  `${NSG_ROOT}/{networkSecurityGroupName}/defaultSecurityRules/{defaultSecurityRuleName}`,
  `${NSG_ROOT}/{networkSecurityGroupName}/securityRules`,
  `${NSG_ROOT}/{networkSecurityGroupName}/securityRules/{securityRuleName}`,
];
