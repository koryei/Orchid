/**
 * Zero-dependency TypeScript SDK for the Azure Network Security Group API
 * (`apisguru-apis-azure.com-network-networksecuritygroup-2017-03-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const NSG_SUBSCRIPTION_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkSecurityGroups";
const NSG_RESOURCE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups";
const NSG_PATH = `${NSG_RESOURCE_PATH}/{networkSecurityGroupName}`;
const RULES_PATH = `${NSG_PATH}/securityRules`;
const RULE_PATH = `${RULES_PATH}/{securityRuleName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: NSG_SUBSCRIPTION_PATH,
    operationId: "NetworkSecurityGroups_ListAll",
  },
  {
    method: "GET",
    path: NSG_RESOURCE_PATH,
    operationId: "NetworkSecurityGroups_List",
  },
  {
    method: "DELETE",
    path: NSG_PATH,
    operationId: "NetworkSecurityGroups_Delete",
  },
  {
    method: "GET",
    path: NSG_PATH,
    operationId: "NetworkSecurityGroups_Get",
  },
  {
    method: "PUT",
    path: NSG_PATH,
    operationId: "NetworkSecurityGroups_CreateOrUpdate",
  },
  {
    method: "GET",
    path: RULES_PATH,
    operationId: "SecurityRules_List",
  },
  {
    method: "DELETE",
    path: RULE_PATH,
    operationId: "SecurityRules_Delete",
  },
  {
    method: "GET",
    path: RULE_PATH,
    operationId: "SecurityRules_Get",
  },
  {
    method: "PUT",
    path: RULE_PATH,
    operationId: "SecurityRules_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** The network traffic is allowed or denied. */
export type SecurityRuleAccess = "Allow" | "Deny";

/** Direction the rule is evaluated on. */
export type SecurityRuleDirection = "Inbound" | "Outbound";

/** Network protocol the rule applies to. */
export type SecurityRuleProtocol = "Tcp" | "Udp" | "*";

/** Reference to another Azure resource. */
export interface SubResource {
  readonly id?: string;
}

/** Properties of a security rule. */
export interface SecurityRulePropertiesFormat {
  readonly access: SecurityRuleAccess;
  readonly description?: string;
  readonly destinationAddressPrefix: string;
  readonly destinationPortRange?: string;
  readonly direction: SecurityRuleDirection;
  readonly priority?: number;
  readonly protocol: SecurityRuleProtocol;
  readonly provisioningState?: string;
  readonly sourceAddressPrefix: string;
  readonly sourcePortRange?: string;
}

/** Network security rule. */
export interface SecurityRule {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: SecurityRulePropertiesFormat;
}

/** Properties of a network security group. */
export interface NetworkSecurityGroupPropertiesFormat {
  readonly defaultSecurityRules?: readonly SecurityRule[];
  readonly networkInterfaces?: readonly SubResource[];
  readonly provisioningState?: string;
  readonly resourceGuid?: string;
  readonly securityRules?: readonly SecurityRule[];
  readonly subnets?: readonly SubResource[];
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

/** Response for the network security group list API call. */
export interface NetworkSecurityGroupListResult {
  readonly nextLink?: string;
  readonly value?: readonly NetworkSecurityGroup[];
}

/** Response for the security rule list API call. */
export interface SecurityRuleListResult {
  readonly nextLink?: string;
  readonly value?: readonly SecurityRule[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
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
  readonly apiVersion?: string;
}

/** Options accepted by the single-resource read operation. */
export interface GetOptions extends RequestOptions {
  /** Expands referenced resources. */
  readonly expand?: string;
}

/** Parameters identifying one network security group. */
export interface NetworkSecurityGroupParams {
  readonly resourceGroupName: string;
  readonly networkSecurityGroupName: string;
}

/** Parameters identifying one security rule. */
export interface SecurityRuleParams extends NetworkSecurityGroupParams {
  readonly securityRuleName: string;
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
const DEFAULT_API_VERSION = "2017-03-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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

/**
 * Typed client for the Azure Network Security Group API.
 *
 * @example
 * const client = new OrchidClient({ accessToken, subscriptionId });
 * const groups = await client.listAll();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions & { subscriptionId?: string } = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const fallback = key === "subscriptionId" ? this.subscriptionId : undefined;
      const value = pathParams[key] ?? fallback;
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkSecurityGroups`. */
  async listAll(options: RequestOptions = {}): Promise<NetworkSecurityGroupListResult> {
    return this.request<NetworkSecurityGroupListResult>("GET", NSG_SUBSCRIPTION_PATH, {}, undefined, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../networkSecurityGroups`. */
  async list(
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<NetworkSecurityGroupListResult> {
    return this.request<NetworkSecurityGroupListResult>(
      "GET",
      NSG_RESOURCE_PATH,
      { resourceGroupName },
      undefined,
      options
    );
  }

  /** `GET .../networkSecurityGroups/{networkSecurityGroupName}`. */
  async get(
    params: NetworkSecurityGroupParams,
    options: GetOptions = {}
  ): Promise<NetworkSecurityGroup> {
    return this.request<NetworkSecurityGroup>(
      "GET",
      NSG_PATH,
      { ...params },
      undefined,
      options,
      options.expand === undefined ? {} : { $expand: options.expand }
    );
  }

  /** `PUT .../networkSecurityGroups/{networkSecurityGroupName}` (long running). */
  async createOrUpdate(
    params: NetworkSecurityGroupParams,
    body: NetworkSecurityGroup,
    options: RequestOptions = {}
  ): Promise<NetworkSecurityGroup> {
    return this.request<NetworkSecurityGroup>("PUT", NSG_PATH, { ...params }, body, options);
  }

  /** `DELETE .../networkSecurityGroups/{networkSecurityGroupName}` (long running). */
  async deleteNetworkSecurityGroup(
    params: NetworkSecurityGroupParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>("DELETE", NSG_PATH, { ...params }, undefined, options);
  }

  /** `GET .../networkSecurityGroups/{networkSecurityGroupName}/securityRules`. */
  async listSecurityRules(
    params: NetworkSecurityGroupParams,
    options: RequestOptions = {}
  ): Promise<SecurityRuleListResult> {
    return this.request<SecurityRuleListResult>("GET", RULES_PATH, { ...params }, undefined, options);
  }

  /** `GET .../securityRules/{securityRuleName}`. */
  async getSecurityRule(params: SecurityRuleParams, options: RequestOptions = {}): Promise<SecurityRule> {
    return this.request<SecurityRule>("GET", RULE_PATH, { ...params }, undefined, options);
  }

  /** `PUT .../securityRules/{securityRuleName}` (long running). */
  async createOrUpdateSecurityRule(
    params: SecurityRuleParams,
    body: SecurityRule,
    options: RequestOptions = {}
  ): Promise<SecurityRule> {
    return this.request<SecurityRule>("PUT", RULE_PATH, { ...params }, body, options);
  }

  /** `DELETE .../securityRules/{securityRuleName}` (long running). */
  async deleteSecurityRule(params: SecurityRuleParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", RULE_PATH, { ...params }, undefined, options);
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    body: unknown,
    options: RequestOptions,
    extraQuery: Record<string, QueryValue> = {}
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      "api-version": options.apiVersion ?? this.apiVersion,
      ...extraQuery,
    });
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
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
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
export function createClient(options: ClientOptions & { subscriptionId?: string } = {}): OrchidClient {
  return new OrchidClient(options);
}
