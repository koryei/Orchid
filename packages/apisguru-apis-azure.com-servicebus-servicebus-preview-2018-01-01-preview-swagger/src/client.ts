/**
 * Zero-dependency TypeScript SDK for the Azure Service Bus management API
 * (`ServiceBusManagementClient`, api-version 2018-01-01-preview).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTION_BASE = "/subscriptions/{subscriptionId}";
const NAMESPACE_BASE = `${SUBSCRIPTION_BASE}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces`;
const NAMESPACE_PATH = `${NAMESPACE_BASE}/{namespaceName}`;
const IP_FILTER_PATH = `${NAMESPACE_PATH}/ipfilterrules/{ipFilterRuleName}`;
const NETWORK_RULE_SET_PATH = `${NAMESPACE_PATH}/networkrulesets/default`;
const VIRTUAL_NETWORK_PATH = `${NAMESPACE_PATH}/virtualnetworkrules/{virtualNetworkRuleName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.ServiceBus/operations", operationId: "Operations_List" },
  { method: "GET", path: `${SUBSCRIPTION_BASE}/providers/Microsoft.ServiceBus/namespaces`, operationId: "Namespaces_List" },
  {
    method: "GET",
    path: `${SUBSCRIPTION_BASE}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces`,
    operationId: "Namespaces_ListByResourceGroup",
  },
  { method: "DELETE", path: NAMESPACE_PATH, operationId: "Namespaces_Delete" },
  { method: "GET", path: NAMESPACE_PATH, operationId: "Namespaces_Get" },
  { method: "PATCH", path: NAMESPACE_PATH, operationId: "Namespaces_Update" },
  { method: "PUT", path: NAMESPACE_PATH, operationId: "Namespaces_CreateOrUpdate" },
  { method: "GET", path: `${NAMESPACE_PATH}/ipfilterrules`, operationId: "Namespaces_ListIpFilterRules" },
  { method: "DELETE", path: IP_FILTER_PATH, operationId: "Namespaces_DeleteIpFilterRule" },
  { method: "GET", path: IP_FILTER_PATH, operationId: "Namespaces_GetIpFilterRule" },
  { method: "PUT", path: IP_FILTER_PATH, operationId: "Namespaces_CreateOrUpdateIpFilterRule" },
  { method: "GET", path: NETWORK_RULE_SET_PATH, operationId: "Namespaces_GetNetworkRuleSet" },
  { method: "PUT", path: NETWORK_RULE_SET_PATH, operationId: "Namespaces_CreateOrUpdateNetworkRuleSet" },
  { method: "GET", path: `${NAMESPACE_PATH}/virtualnetworkrules`, operationId: "Namespaces_ListVirtualNetworkRules" },
  { method: "DELETE", path: VIRTUAL_NETWORK_PATH, operationId: "Namespaces_DeleteVirtualNetworkRule" },
  { method: "GET", path: VIRTUAL_NETWORK_PATH, operationId: "Namespaces_GetVirtualNetworkRule" },
  { method: "PUT", path: VIRTUAL_NETWORK_PATH, operationId: "Namespaces_CreateOrUpdateVirtualNetworkRule" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The Resource definition shared by every Service Bus resource. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** SKU of a namespace. */
export interface SBSku {
  readonly name: "Basic" | "Standard" | "Premium";
  readonly tier?: "Basic" | "Standard" | "Premium";
  readonly capacity?: number;
}

/** KeyVault key reference used by namespace encryption. */
export interface KeyVaultProperties {
  readonly keyName?: string;
  readonly keyVaultUri?: string;
}

/** Encryption configuration of a namespace. */
export interface Encryption {
  readonly keySource?: "Microsoft.KeyVault";
  readonly keyVaultProperties?: KeyVaultProperties;
}

/** System-assigned identity of a namespace. */
export interface Identity {
  readonly principalId?: string;
  readonly tenantId?: string;
  readonly type?: "SystemAssigned";
}

/** Properties of a namespace. */
export interface SBNamespaceProperties {
  readonly createdAt?: string;
  readonly updatedAt?: string;
  readonly metricId?: string;
  readonly provisioningState?: string;
  readonly serviceBusEndpoint?: string;
  readonly zoneRedundant?: boolean;
  readonly encryption?: Encryption;
  readonly identity?: Identity;
}

/** Description of a namespace resource. */
export interface SBNamespace extends Resource {
  readonly location?: string;
  readonly tags?: Record<string, string>;
  readonly sku?: SBSku;
  readonly properties?: SBNamespaceProperties;
}

/** Payload accepted by `PATCH` on a namespace. */
export interface SBNamespaceUpdateParameters extends Resource {
  readonly location?: string;
  readonly tags?: Record<string, string>;
  readonly sku?: SBSku;
  readonly properties?: SBNamespaceProperties;
}

/** Response of the List Namespace operation. */
export interface SBNamespaceListResult {
  readonly value?: SBNamespace[];
  readonly nextLink?: string;
}

/** A Service Bus REST API operation. */
export interface Operation {
  readonly name?: string;
  readonly display?: {
    readonly provider?: string;
    readonly resource?: string;
    readonly operation?: string;
  };
}

/** Result of the operations listing. */
export interface OperationListResult {
  readonly value?: Operation[];
  readonly nextLink?: string;
}

/** Properties of an IP filter rule. */
export interface IpFilterRuleProperties {
  readonly action?: "Accept" | "Reject";
  readonly filterName?: string;
  readonly ipMask?: string;
}

/** Single item in a List or Get IpFilterRules operation. */
export interface IpFilterRule extends Resource {
  readonly properties?: IpFilterRuleProperties;
}

/** Response of the List IP filter rules operation. */
export interface IpFilterRuleListResult {
  readonly value?: IpFilterRule[];
  readonly nextLink?: string;
}

/** Subnet reference of a virtual network rule. */
export interface Subnet {
  readonly id?: string;
}

/** One IP rule of a network rule set. */
export interface NWRuleSetIpRules {
  readonly action?: "Allow";
  readonly ipMask?: string;
}

/** One virtual network rule of a network rule set. */
export interface NWRuleSetVirtualNetworkRules {
  readonly ignoreMissingVnetServiceEndpoint?: boolean;
  readonly subnet?: Subnet;
}

/** Properties of a network rule set. */
export interface NetworkRuleSetProperties {
  readonly defaultAction?: "Allow" | "Deny";
  readonly ipRules?: NWRuleSetIpRules[];
  readonly virtualNetworkRules?: NWRuleSetVirtualNetworkRules[];
}

/** Network rule set of a namespace. */
export interface NetworkRuleSet extends Resource {
  readonly properties?: NetworkRuleSetProperties;
}

/** Properties of a virtual network rule. */
export interface VirtualNetworkRuleProperties {
  readonly virtualNetworkSubnetId?: string;
}

/** Single item in a List or Get VirtualNetworkRules operation. */
export interface VirtualNetworkRule extends Resource {
  readonly properties?: VirtualNetworkRuleProperties;
}

/** Response of the List virtual network rules operation. */
export interface VirtualNetworkRuleListResult {
  readonly value?: VirtualNetworkRule[];
  readonly nextLink?: string;
}

/** Error response returned by the Service Bus service. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** Management endpoint, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Azure subscription id used for every `{subscriptionId}` path parameter. */
  subscriptionId?: string;
  /** API version query parameter (default `2018-01-01-preview`). */
  apiVersion?: string;
  /** Azure AD bearer token sent as the `Authorization` header. */
  token?: string;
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
}

/** Path parameters identifying a subscription. */
export interface SubscriptionParams {
  readonly subscriptionId?: string;
  readonly apiVersion?: string;
}

/** Path parameters identifying a resource group inside a subscription. */
export interface ResourceGroupParams extends SubscriptionParams {
  readonly resourceGroupName: string;
}

/** Path parameters identifying a namespace. */
export interface NamespaceParams extends ResourceGroupParams {
  readonly namespaceName: string;
}

/** Path parameters identifying an IP filter rule. */
export interface IpFilterRuleParams extends NamespaceParams {
  readonly ipFilterRuleName: string;
}

/** Path parameters identifying a virtual network rule. */
export interface VirtualNetworkRuleParams extends NamespaceParams {
  readonly virtualNetworkRuleName: string;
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
const DEFAULT_API_VERSION = "2018-01-01-preview";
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

/**
 * Typed client for the Azure Service Bus management API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, token });
 * const namespaces = await client.namespacesListByResourceGroup({ resourceGroupName: "rg" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Fill `{placeholders}` of an endpoint path template with encoded values. */
  buildPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
    return template.replace(/\{(\w+)\}/g, (_match, key: string) => {
      const value = params[key];
      if (value === undefined || value.length === 0) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodeURIComponent(value);
    });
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

  /** `GET /providers/Microsoft.ServiceBus/operations` — available REST operations. */
  async operationsList(params: SubscriptionParams = {}, options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>("GET", "/providers/Microsoft.ServiceBus/operations", {}, params, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceBus/namespaces` */
  async namespacesList(params: SubscriptionParams = {}, options: RequestOptions = {}): Promise<SBNamespaceListResult> {
    return this.request<SBNamespaceListResult>(
      "GET",
      `${SUBSCRIPTION_BASE}/providers/Microsoft.ServiceBus/namespaces`,
      { subscriptionId: params.subscriptionId ?? this.subscriptionId },
      params,
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces` */
  async namespacesListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<SBNamespaceListResult> {
    return this.request<SBNamespaceListResult>(
      "GET",
      `${SUBSCRIPTION_BASE}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces`,
      { subscriptionId: params.subscriptionId ?? this.subscriptionId, resourceGroupName: params.resourceGroupName },
      params,
      undefined,
      options
    );
  }

  /** `DELETE .../namespaces/{namespaceName}` */
  async namespacesDelete(params: NamespaceParams, options: RequestOptions = {}): Promise<void> {
    await this.request<void>("DELETE", NAMESPACE_PATH, this.namespacePathParams(params), params, undefined, options);
  }

  /** `GET .../namespaces/{namespaceName}` */
  async namespacesGet(params: NamespaceParams, options: RequestOptions = {}): Promise<SBNamespace> {
    return this.request<SBNamespace>("GET", NAMESPACE_PATH, this.namespacePathParams(params), params, undefined, options);
  }

  /** `PATCH .../namespaces/{namespaceName}` */
  async namespacesUpdate(
    params: NamespaceParams,
    body: SBNamespaceUpdateParameters,
    options: RequestOptions = {}
  ): Promise<SBNamespace> {
    return this.request<SBNamespace>("PATCH", NAMESPACE_PATH, this.namespacePathParams(params), params, body, options);
  }

  /** `PUT .../namespaces/{namespaceName}` */
  async namespacesCreateOrUpdate(
    params: NamespaceParams,
    body: SBNamespace,
    options: RequestOptions = {}
  ): Promise<SBNamespace> {
    return this.request<SBNamespace>("PUT", NAMESPACE_PATH, this.namespacePathParams(params), params, body, options);
  }

  /** `GET .../namespaces/{namespaceName}/ipfilterrules` */
  async namespacesListIpFilterRules(
    params: NamespaceParams,
    options: RequestOptions = {}
  ): Promise<IpFilterRuleListResult> {
    return this.request<IpFilterRuleListResult>(
      "GET",
      `${NAMESPACE_PATH}/ipfilterrules`,
      this.namespacePathParams(params),
      params,
      undefined,
      options
    );
  }

  /** `DELETE .../ipfilterrules/{ipFilterRuleName}` */
  async namespacesDeleteIpFilterRule(params: IpFilterRuleParams, options: RequestOptions = {}): Promise<void> {
    await this.request<void>("DELETE", IP_FILTER_PATH, this.ipFilterPathParams(params), params, undefined, options);
  }

  /** `GET .../ipfilterrules/{ipFilterRuleName}` */
  async namespacesGetIpFilterRule(params: IpFilterRuleParams, options: RequestOptions = {}): Promise<IpFilterRule> {
    return this.request<IpFilterRule>("GET", IP_FILTER_PATH, this.ipFilterPathParams(params), params, undefined, options);
  }

  /** `PUT .../ipfilterrules/{ipFilterRuleName}` */
  async namespacesCreateOrUpdateIpFilterRule(
    params: IpFilterRuleParams,
    body: IpFilterRule,
    options: RequestOptions = {}
  ): Promise<IpFilterRule> {
    return this.request<IpFilterRule>("PUT", IP_FILTER_PATH, this.ipFilterPathParams(params), params, body, options);
  }

  /** `GET .../namespaces/{namespaceName}/networkrulesets/default` */
  async namespacesGetNetworkRuleSet(params: NamespaceParams, options: RequestOptions = {}): Promise<NetworkRuleSet> {
    return this.request<NetworkRuleSet>(
      "GET",
      NETWORK_RULE_SET_PATH,
      this.namespacePathParams(params),
      params,
      undefined,
      options
    );
  }

  /** `PUT .../namespaces/{namespaceName}/networkrulesets/default` */
  async namespacesCreateOrUpdateNetworkRuleSet(
    params: NamespaceParams,
    body: NetworkRuleSet,
    options: RequestOptions = {}
  ): Promise<NetworkRuleSet> {
    return this.request<NetworkRuleSet>(
      "PUT",
      NETWORK_RULE_SET_PATH,
      this.namespacePathParams(params),
      params,
      body,
      options
    );
  }

  /** `GET .../namespaces/{namespaceName}/virtualnetworkrules` */
  async namespacesListVirtualNetworkRules(
    params: NamespaceParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkRuleListResult> {
    return this.request<VirtualNetworkRuleListResult>(
      "GET",
      `${NAMESPACE_PATH}/virtualnetworkrules`,
      this.namespacePathParams(params),
      params,
      undefined,
      options
    );
  }

  /** `DELETE .../virtualnetworkrules/{virtualNetworkRuleName}` */
  async namespacesDeleteVirtualNetworkRule(
    params: VirtualNetworkRuleParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<void>(
      "DELETE",
      VIRTUAL_NETWORK_PATH,
      this.virtualNetworkPathParams(params),
      params,
      undefined,
      options
    );
  }

  /** `GET .../virtualnetworkrules/{virtualNetworkRuleName}` */
  async namespacesGetVirtualNetworkRule(
    params: VirtualNetworkRuleParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkRule> {
    return this.request<VirtualNetworkRule>(
      "GET",
      VIRTUAL_NETWORK_PATH,
      this.virtualNetworkPathParams(params),
      params,
      undefined,
      options
    );
  }

  /** `PUT .../virtualnetworkrules/{virtualNetworkRuleName}` */
  async namespacesCreateOrUpdateVirtualNetworkRule(
    params: VirtualNetworkRuleParams,
    body: VirtualNetworkRule,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkRule> {
    return this.request<VirtualNetworkRule>(
      "PUT",
      VIRTUAL_NETWORK_PATH,
      this.virtualNetworkPathParams(params),
      params,
      body,
      options
    );
  }

  private namespacePathParams(params: NamespaceParams): Record<string, string | undefined> {
    return {
      subscriptionId: params.subscriptionId ?? this.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      namespaceName: params.namespaceName,
    };
  }

  private ipFilterPathParams(params: IpFilterRuleParams): Record<string, string | undefined> {
    return { ...this.namespacePathParams(params), ipFilterRuleName: params.ipFilterRuleName };
  }

  private virtualNetworkPathParams(params: VirtualNetworkRuleParams): Record<string, string | undefined> {
    return { ...this.namespacePathParams(params), virtualNetworkRuleName: params.virtualNetworkRuleName };
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Readonly<Record<string, string | undefined>>,
    queryParams: SubscriptionParams,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const path = this.buildPath(pathTemplate, pathParams);
    const url = this.buildUrl(path, { "api-version": queryParams.apiVersion ?? this.apiVersion });
    const attempts = this.maxRetries + 1;
    let lastError: unknown = null;

    for (let attempt = 0; attempt < attempts; attempt += 1) {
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
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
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
        const response = await this.fetchFn(url.toString(), init);
        const text = await response.text();

        if (response.ok) {
          return parseBody(text, true) as T;
        }
        const parsed = parseBody(text, false);
        if (RETRYABLE_STATUS.has(response.status) && attempt + 1 < attempts) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (options.signal?.aborted) {
          throw error;
        }
        lastError = error;
        if (attempt + 1 < attempts) {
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
