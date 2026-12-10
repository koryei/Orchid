/**
 * Zero-dependency TypeScript SDK for the Azure Network NetworkSecurityGroups
 * management API (`apisguru-apis-azure.com-network-networksecuritygroup-2018-06-01-swagger`).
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

/** The network traffic is allowed or denied. */
export type SecurityRuleAccess = "Allow" | "Deny";

/** Direction the rule is evaluated on. */
export type SecurityRuleDirection = "Inbound" | "Outbound";

/** Network protocol a rule applies to. */
export type SecurityRuleProtocol = "Tcp" | "Udp" | "*";

/** Common Azure resource fields. */
export interface Resource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly type?: string;
  readonly tags?: Record<string, string>;
}

/** Security rule resource properties. */
export interface SecurityRulePropertiesFormat {
  readonly description?: string;
  readonly protocol?: SecurityRuleProtocol;
  readonly sourcePortRange?: string;
  readonly destinationPortRange?: string;
  readonly sourceAddressPrefix?: string;
  readonly destinationAddressPrefix?: string;
  readonly sourcePortRanges?: readonly string[];
  readonly destinationPortRanges?: readonly string[];
  readonly sourceAddressPrefixes?: readonly string[];
  readonly destinationAddressPrefixes?: readonly string[];
  readonly access?: SecurityRuleAccess;
  readonly priority?: number;
  readonly direction?: SecurityRuleDirection;
  readonly provisioningState?: string;
}

/** Network security rule. */
export interface SecurityRule extends Resource {
  readonly etag?: string;
  readonly properties?: SecurityRulePropertiesFormat;
}

/** Network security group resource properties. */
export interface NetworkSecurityGroupPropertiesFormat {
  readonly resourceGuid?: string;
  readonly provisioningState?: string;
  readonly securityRules?: readonly SecurityRule[];
  readonly defaultSecurityRules?: readonly SecurityRule[];
}

/** Network security group resource. */
export interface NetworkSecurityGroup extends Resource {
  readonly etag?: string;
  readonly properties?: NetworkSecurityGroupPropertiesFormat;
}

/** Response for the network security group list operations. */
export interface NetworkSecurityGroupListResult {
  readonly value?: readonly NetworkSecurityGroup[];
  readonly nextLink?: string;
}

/** Response for the security rule list operations. */
export interface SecurityRuleListResult {
  readonly value?: readonly SecurityRule[];
  readonly nextLink?: string;
}

/** Tags object accepted by the PATCH operation. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** Constructor options for {@link NetworkSecurityGroupClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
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

/** Parameters shared by every operation. */
export interface CommonParams {
  /** The subscription credentials which uniquely identify the subscription. */
  subscriptionId: string;
  /** Overrides the client `api-version`. */
  apiVersion?: string;
  /** Aborts the in-flight request. */
  signal?: AbortSignal;
}

/** Parameters of the resource-group scoped operations. */
export interface ResourceGroupParams extends CommonParams {
  /** The name of the resource group. */
  resourceGroupName: string;
}

/** Parameters of the network security group operations. */
export interface NetworkSecurityGroupParams extends ResourceGroupParams {
  /** The name of the network security group. */
  networkSecurityGroupName: string;
  /** Expands referenced resources. */
  expand?: string;
}

/** Parameters of the default security rule operations. */
export interface DefaultSecurityRuleParams extends NetworkSecurityGroupParams {
  /** The name of the default security rule. */
  defaultSecurityRuleName: string;
}

/** Parameters of the security rule operations. */
export interface SecurityRuleParams extends NetworkSecurityGroupParams {
  /** The name of the security rule. */
  securityRuleName: string;
}

/** Parameters carrying a JSON request body. */
export interface CreateOrUpdateNetworkSecurityGroupParams extends NetworkSecurityGroupParams {
  /** Parameters supplied to the create or update operation. */
  body: NetworkSecurityGroup;
}

/** Parameters of the tags update operation. */
export interface UpdateTagsParams extends NetworkSecurityGroupParams {
  /** Parameters supplied to update tags. */
  body: TagsObject;
}

/** Parameters of the security rule create or update operation. */
export interface CreateOrUpdateSecurityRuleParams extends SecurityRuleParams {
  /** Parameters supplied to the create or update operation. */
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
const DEFAULT_API_VERSION = "2018-06-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const ON = "/providers/Microsoft.Network/networkSecurityGroups";

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function segment(value: string, label: string): string {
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

/**
 * Typed client for the Azure Network network security groups management API.
 *
 * @example
 * const client = new NetworkSecurityGroupClient({ accessToken: token });
 * const groups = await client.listNetworkSecurityGroups({ subscriptionId, resourceGroupName });
 */
export class NetworkSecurityGroupClient {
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
  async listAllNetworkSecurityGroups(
    params: CommonParams
  ): Promise<NetworkSecurityGroupListResult> {
    return this.json<NetworkSecurityGroupListResult>(
      "GET",
      `/subscriptions/${segment(params.subscriptionId, "subscriptionId")}${ON}`,
      this.query(params),
      params.signal
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups` */
  async listNetworkSecurityGroups(
    params: ResourceGroupParams
  ): Promise<NetworkSecurityGroupListResult> {
    return this.json<NetworkSecurityGroupListResult>(
      "GET",
      this.scope(params),
      this.query(params),
      params.signal
    );
  }

  /** `GET .../networkSecurityGroups/{networkSecurityGroupName}` */
  async getNetworkSecurityGroup(
    params: NetworkSecurityGroupParams
  ): Promise<NetworkSecurityGroup> {
    return this.json<NetworkSecurityGroup>(
      "GET",
      this.groupPath(params),
      this.query(params, { $expand: params.expand }),
      params.signal
    );
  }

  /** `PUT .../networkSecurityGroups/{networkSecurityGroupName}` */
  async createOrUpdateNetworkSecurityGroup(
    params: CreateOrUpdateNetworkSecurityGroupParams
  ): Promise<NetworkSecurityGroup> {
    return this.json<NetworkSecurityGroup>(
      "PUT",
      this.groupPath(params),
      this.query(params),
      params.signal,
      params.body
    );
  }

  /** `PATCH .../networkSecurityGroups/{networkSecurityGroupName}` */
  async updateNetworkSecurityGroupTags(params: UpdateTagsParams): Promise<NetworkSecurityGroup> {
    return this.json<NetworkSecurityGroup>(
      "PATCH",
      this.groupPath(params),
      this.query(params),
      params.signal,
      params.body
    );
  }

  /** `DELETE .../networkSecurityGroups/{networkSecurityGroupName}` */
  async deleteNetworkSecurityGroup(params: NetworkSecurityGroupParams): Promise<void> {
    await this.send("DELETE", this.groupPath(params), this.query(params), params.signal);
  }

  /** `GET .../networkSecurityGroups/{networkSecurityGroupName}/defaultSecurityRules` */
  async listDefaultSecurityRules(
    params: NetworkSecurityGroupParams
  ): Promise<SecurityRuleListResult> {
    return this.json<SecurityRuleListResult>(
      "GET",
      `${this.groupPath(params)}/defaultSecurityRules`,
      this.query(params),
      params.signal
    );
  }

  /** `GET .../defaultSecurityRules/{defaultSecurityRuleName}` */
  async getDefaultSecurityRule(params: DefaultSecurityRuleParams): Promise<SecurityRule> {
    return this.json<SecurityRule>(
      "GET",
      `${this.groupPath(params)}/defaultSecurityRules/${segment(params.defaultSecurityRuleName, "defaultSecurityRuleName")}`,
      this.query(params),
      params.signal
    );
  }

  /** `GET .../networkSecurityGroups/{networkSecurityGroupName}/securityRules` */
  async listSecurityRules(params: NetworkSecurityGroupParams): Promise<SecurityRuleListResult> {
    return this.json<SecurityRuleListResult>(
      "GET",
      `${this.groupPath(params)}/securityRules`,
      this.query(params),
      params.signal
    );
  }

  /** `GET .../securityRules/{securityRuleName}` */
  async getSecurityRule(params: SecurityRuleParams): Promise<SecurityRule> {
    return this.json<SecurityRule>(
      "GET",
      this.rulePath(params),
      this.query(params),
      params.signal
    );
  }

  /** `PUT .../securityRules/{securityRuleName}` */
  async createOrUpdateSecurityRule(
    params: CreateOrUpdateSecurityRuleParams
  ): Promise<SecurityRule> {
    return this.json<SecurityRule>(
      "PUT",
      this.rulePath(params),
      this.query(params),
      params.signal,
      params.body
    );
  }

  /** `DELETE .../securityRules/{securityRuleName}` */
  async deleteSecurityRule(params: SecurityRuleParams): Promise<void> {
    await this.send("DELETE", this.rulePath(params), this.query(params), params.signal);
  }

  private scope(params: ResourceGroupParams): string {
    return `/subscriptions/${segment(params.subscriptionId, "subscriptionId")}/resourceGroups/${segment(params.resourceGroupName, "resourceGroupName")}${ON}`;
  }

  private groupPath(params: NetworkSecurityGroupParams): string {
    return `${this.scope(params)}/${segment(params.networkSecurityGroupName, "networkSecurityGroupName")}`;
  }

  private rulePath(params: SecurityRuleParams): string {
    return `${this.groupPath(params)}/securityRules/${segment(params.securityRuleName, "securityRuleName")}`;
  }

  private query(
    params: CommonParams,
    extra?: Record<string, QueryValue>
  ): Record<string, QueryValue> {
    return { "api-version": params.apiVersion ?? this.apiVersion, ...extra };
  }

  private async json<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    signal: AbortSignal | undefined,
    body?: unknown
  ): Promise<T> {
    const response = await this.send(method, path, query, signal, body);
    const text = await response.text();
    if (text.length === 0) {
      return undefined as T;
    }
    try {
      return JSON.parse(text) as T;
    } catch {
      throw new ApiError("Malformed JSON response", response.status, text);
    }
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    signal: AbortSignal | undefined,
    body?: unknown
  ): Promise<Response> {
    const url = this.buildUrl(path, query);

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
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
        if (response.ok) {
          return response;
        }
        const text = await response.text();
        let parsed: unknown = text;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text) as unknown;
          } catch {
            parsed = text;
          }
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
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }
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
