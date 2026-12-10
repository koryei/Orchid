/**
 * Zero-dependency TypeScript SDK for the Azure Network Security Groups API
 * (`apisguru-apis-azure.com-network-networksecuritygroup-2018-07-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTIONS = "/subscriptions/{subscriptionId}";
const RESOURCE_GROUPS = `${SUBSCRIPTIONS}/resourceGroups/{resourceGroupName}`;
const NETWORK_PROVIDER = `${RESOURCE_GROUPS}/providers/Microsoft.Network`;
const ALL_SECURITY_GROUPS = `${SUBSCRIPTIONS}/providers/Microsoft.Network/networkSecurityGroups`;
const SECURITY_GROUPS = `${NETWORK_PROVIDER}/networkSecurityGroups`;
const SECURITY_GROUP = `${SECURITY_GROUPS}/{networkSecurityGroupName}`;
const DEFAULT_RULES = `${SECURITY_GROUP}/defaultSecurityRules`;
const DEFAULT_RULE = `${DEFAULT_RULES}/{defaultSecurityRuleName}`;
const SECURITY_RULES = `${SECURITY_GROUP}/securityRules`;
const SECURITY_RULE = `${SECURITY_RULES}/{securityRuleName}`;

/** Default Azure Resource Manager API version of the OpenAPI document. */
export const API_VERSION = "2018-07-01";

/** 100% of the operations defined in the OpenAPI document (12 operations). */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: ALL_SECURITY_GROUPS, operationId: "NetworkSecurityGroups_ListAll" },
  { method: "GET", path: SECURITY_GROUPS, operationId: "NetworkSecurityGroups_List" },
  { method: "DELETE", path: SECURITY_GROUP, operationId: "NetworkSecurityGroups_Delete" },
  { method: "GET", path: SECURITY_GROUP, operationId: "NetworkSecurityGroups_Get" },
  { method: "PATCH", path: SECURITY_GROUP, operationId: "NetworkSecurityGroups_UpdateTags" },
  { method: "PUT", path: SECURITY_GROUP, operationId: "NetworkSecurityGroups_CreateOrUpdate" },
  { method: "GET", path: DEFAULT_RULES, operationId: "DefaultSecurityRules_List" },
  { method: "GET", path: DEFAULT_RULE, operationId: "DefaultSecurityRules_Get" },
  { method: "GET", path: SECURITY_RULES, operationId: "SecurityRules_List" },
  { method: "DELETE", path: SECURITY_RULE, operationId: "SecurityRules_Delete" },
  { method: "GET", path: SECURITY_RULE, operationId: "SecurityRules_Get" },
  { method: "PUT", path: SECURITY_RULE, operationId: "SecurityRules_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Azure resource tags. */
export interface ResourceTags {
  readonly [key: string]: string;
}

/** Reference to another sub-resource. */
export interface SubResource {
  readonly id?: string;
}

/** Network security rule resource properties. */
export interface SecurityRuleProperties {
  readonly access?: "Allow" | "Deny";
  readonly description?: string;
  readonly destinationAddressPrefix?: string;
  readonly destinationAddressPrefixes?: readonly string[];
  readonly destinationPortRange?: string;
  readonly destinationPortRanges?: readonly string[];
  readonly direction?: "Inbound" | "Outbound";
  readonly priority?: number;
  readonly protocol?: "Tcp" | "Udp" | "*";
  readonly provisioningState?: string;
  readonly sourceAddressPrefix?: string;
  readonly sourceAddressPrefixes?: readonly string[];
  readonly sourcePortRange?: string;
  readonly sourcePortRanges?: readonly string[];
}

/** Network security rule. */
export interface SecurityRule extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: SecurityRuleProperties;
}

/** Network security group resource properties. */
export interface NetworkSecurityGroupProperties {
  readonly defaultSecurityRules?: readonly SecurityRule[];
  readonly networkInterfaces?: readonly SubResource[];
  readonly provisioningState?: string;
  readonly resourceGuid?: string;
  readonly securityRules?: readonly SecurityRule[];
  readonly subnets?: readonly SubResource[];
}

/** Network security group resource. */
export interface NetworkSecurityGroup extends SubResource {
  readonly etag?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: ResourceTags;
  readonly type?: string;
  readonly properties?: NetworkSecurityGroupProperties;
}

/** Response of the network security group list operations. */
export interface NetworkSecurityGroupListResult {
  readonly nextLink?: string;
  readonly value?: readonly NetworkSecurityGroup[];
}

/** Response of the security rule list operations. */
export interface SecurityRuleListResult {
  readonly nextLink?: string;
  readonly value?: readonly SecurityRule[];
}

/** Tags-only payload used by the PATCH operations. */
export interface TagsObject {
  readonly tags?: ResourceTags;
}

/** Per-call options. */
export interface CallOptions {
  readonly apiVersion?: string;
  readonly signal?: AbortSignal;
}

/** Per-call options of the GET-by-name operation. */
export interface GetOptions extends CallOptions {
  readonly expand?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  readonly baseUrl?: string;
  /** Default `api-version` query parameter (default `2018-07-01`). */
  readonly apiVersion?: string;
  /** Extra headers merged into every request. */
  readonly headers?: Readonly<Record<string, string>>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  readonly timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  readonly baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: FetchLike;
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
const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathSegment(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (trimmed === "." || trimmed === ".." || trimmed.includes("/") || trimmed.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  return encodeURIComponent(trimmed);
}

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodePathSegment(value);
  });
}

function parseErrorBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Typed client for the Azure Network Security Groups API.
 *
 * @example
 * const client = new OrchidClient();
 * const groups = await client.listAllNetworkSecurityGroups("subid");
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
    this.apiVersion = options.apiVersion ?? API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): URL {
    const rawBase = this.baseUrl.trim();
    const base = rawBase.endsWith("/") ? rawBase.slice(0, -1) : rawBase;
    if (path.startsWith("//") || /^[a-z][a-z0-9+.-]*:/i.test(path)) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const relative = path.startsWith("/") ? path : `/${path}`;
    const origin = new URL(base).origin;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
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

  /** `GET` network security groups of a subscription. */
  async listAllNetworkSecurityGroups(
    subscriptionId: string,
    options: CallOptions = {}
  ): Promise<NetworkSecurityGroupListResult> {
    return this.request<NetworkSecurityGroupListResult>(
      "GET",
      ALL_SECURITY_GROUPS,
      { subscriptionId },
      {},
      undefined,
      options
    );
  }

  /** `GET` network security groups of a resource group. */
  async listNetworkSecurityGroups(
    subscriptionId: string,
    resourceGroupName: string,
    options: CallOptions = {}
  ): Promise<NetworkSecurityGroupListResult> {
    return this.request<NetworkSecurityGroupListResult>(
      "GET",
      SECURITY_GROUPS,
      { subscriptionId, resourceGroupName },
      {},
      undefined,
      options
    );
  }

  /** `DELETE` a network security group. */
  async deleteNetworkSecurityGroup(
    subscriptionId: string,
    resourceGroupName: string,
    networkSecurityGroupName: string,
    options: CallOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      SECURITY_GROUP,
      { subscriptionId, resourceGroupName, networkSecurityGroupName },
      {},
      undefined,
      options
    );
  }

  /** `GET` one network security group. */
  async getNetworkSecurityGroup(
    subscriptionId: string,
    resourceGroupName: string,
    networkSecurityGroupName: string,
    options: GetOptions = {}
  ): Promise<NetworkSecurityGroup> {
    return this.request<NetworkSecurityGroup>(
      "GET",
      SECURITY_GROUP,
      { subscriptionId, resourceGroupName, networkSecurityGroupName },
      { $expand: options.expand },
      undefined,
      options
    );
  }

  /** `PATCH` the tags of a network security group. */
  async updateNetworkSecurityGroupTags(
    subscriptionId: string,
    resourceGroupName: string,
    networkSecurityGroupName: string,
    body: TagsObject,
    options: CallOptions = {}
  ): Promise<NetworkSecurityGroup> {
    return this.request<NetworkSecurityGroup>(
      "PATCH",
      SECURITY_GROUP,
      { subscriptionId, resourceGroupName, networkSecurityGroupName },
      {},
      body,
      options
    );
  }

  /** `PUT` (create or replace) a network security group. */
  async createOrUpdateNetworkSecurityGroup(
    subscriptionId: string,
    resourceGroupName: string,
    networkSecurityGroupName: string,
    body: NetworkSecurityGroup,
    options: CallOptions = {}
  ): Promise<NetworkSecurityGroup> {
    return this.request<NetworkSecurityGroup>(
      "PUT",
      SECURITY_GROUP,
      { subscriptionId, resourceGroupName, networkSecurityGroupName },
      {},
      body,
      options
    );
  }

  /** `GET` the default security rules of a network security group. */
  async listDefaultSecurityRules(
    subscriptionId: string,
    resourceGroupName: string,
    networkSecurityGroupName: string,
    options: CallOptions = {}
  ): Promise<SecurityRuleListResult> {
    return this.request<SecurityRuleListResult>(
      "GET",
      DEFAULT_RULES,
      { subscriptionId, resourceGroupName, networkSecurityGroupName },
      {},
      undefined,
      options
    );
  }

  /** `GET` one default security rule. */
  async getDefaultSecurityRule(
    subscriptionId: string,
    resourceGroupName: string,
    networkSecurityGroupName: string,
    defaultSecurityRuleName: string,
    options: CallOptions = {}
  ): Promise<SecurityRule> {
    return this.request<SecurityRule>(
      "GET",
      DEFAULT_RULE,
      { subscriptionId, resourceGroupName, networkSecurityGroupName, defaultSecurityRuleName },
      {},
      undefined,
      options
    );
  }

  /** `GET` the custom security rules of a network security group. */
  async listSecurityRules(
    subscriptionId: string,
    resourceGroupName: string,
    networkSecurityGroupName: string,
    options: CallOptions = {}
  ): Promise<SecurityRuleListResult> {
    return this.request<SecurityRuleListResult>(
      "GET",
      SECURITY_RULES,
      { subscriptionId, resourceGroupName, networkSecurityGroupName },
      {},
      undefined,
      options
    );
  }

  /** `DELETE` a security rule. */
  async deleteSecurityRule(
    subscriptionId: string,
    resourceGroupName: string,
    networkSecurityGroupName: string,
    securityRuleName: string,
    options: CallOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      SECURITY_RULE,
      { subscriptionId, resourceGroupName, networkSecurityGroupName, securityRuleName },
      {},
      undefined,
      options
    );
  }

  /** `GET` one security rule. */
  async getSecurityRule(
    subscriptionId: string,
    resourceGroupName: string,
    networkSecurityGroupName: string,
    securityRuleName: string,
    options: CallOptions = {}
  ): Promise<SecurityRule> {
    return this.request<SecurityRule>(
      "GET",
      SECURITY_RULE,
      { subscriptionId, resourceGroupName, networkSecurityGroupName, securityRuleName },
      {},
      undefined,
      options
    );
  }

  /** `PUT` (create or replace) a security rule. */
  async createOrUpdateSecurityRule(
    subscriptionId: string,
    resourceGroupName: string,
    networkSecurityGroupName: string,
    securityRuleName: string,
    body: SecurityRule,
    options: CallOptions = {}
  ): Promise<SecurityRule> {
    return this.request<SecurityRule>(
      "PUT",
      SECURITY_RULE,
      { subscriptionId, resourceGroupName, networkSecurityGroupName, securityRuleName },
      {},
      body,
      options
    );
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Readonly<Record<string, string>>,
    query: Readonly<Record<string, QueryValue>>,
    body: unknown,
    options: CallOptions
  ): Promise<T> {
    const path = fillPath(pathTemplate, pathParams);
    const url = this.buildUrl(path, {
      "api-version": options.apiVersion ?? this.apiVersion,
      ...query,
    });
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      if (options.signal?.aborted) {
        controller.abort();
      }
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

        const response = await this.fetchFn(url, {
          method,
          headers,
          ...(payload === undefined ? {} : { body: payload }),
          signal: controller.signal,
        });
        const text = await response.text();

        if (response.ok) {
          if (response.status === 204 || text.length === 0) {
            return undefined as unknown as T;
          }
          try {
            return JSON.parse(text) as T;
          } catch {
            throw new ApiError("Malformed JSON response", response.status, text);
          }
        }

        const errorBody = parseErrorBody(text);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, errorBody);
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
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
