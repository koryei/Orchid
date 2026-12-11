/**
 * Zero-dependency TypeScript SDK for the Azure Data Lake Store account
 * management API (`apisguru-apis-azure.com-datalake-store-account-2016-11-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

import {
  assertHeaderName,
  assertHeaderValue,
  assertPathValue,
  assertQueryValue,
  assertSafeJson,
  parseBaseUrl,
  redactSecrets,
} from "./guard";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.DataLakeStore/operations", operationId: "Operations_List" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.DataLakeStore/accounts",
    operationId: "Accounts_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.DataLakeStore/locations/{location}/capability",
    operationId: "Locations_GetCapability",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.DataLakeStore/locations/{location}/checkNameAvailability",
    operationId: "Accounts_CheckNameAvailability",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.DataLakeStore/locations/{location}/usages",
    operationId: "Locations_GetUsage",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts",
    operationId: "Accounts_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}",
    operationId: "Accounts_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}",
    operationId: "Accounts_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}",
    operationId: "Accounts_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}",
    operationId: "Accounts_Create",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}/enableKeyVault",
    operationId: "Accounts_EnableKeyVault",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}/firewallRules",
    operationId: "FirewallRules_ListByAccount",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}/firewallRules/{firewallRuleName}",
    operationId: "FirewallRules_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}/firewallRules/{firewallRuleName}",
    operationId: "FirewallRules_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}/firewallRules/{firewallRuleName}",
    operationId: "FirewallRules_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}/firewallRules/{firewallRuleName}",
    operationId: "FirewallRules_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}/trustedIdProviders",
    operationId: "TrustedIdProviders_ListByAccount",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}/trustedIdProviders/{trustedIdProviderName}",
    operationId: "TrustedIdProviders_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}/trustedIdProviders/{trustedIdProviderName}",
    operationId: "TrustedIdProviders_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}/trustedIdProviders/{trustedIdProviderName}",
    operationId: "TrustedIdProviders_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}/trustedIdProviders/{trustedIdProviderName}",
    operationId: "TrustedIdProviders_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}/virtualNetworkRules",
    operationId: "VirtualNetworkRules_ListByAccount",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}/virtualNetworkRules/{virtualNetworkRuleName}",
    operationId: "VirtualNetworkRules_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}/virtualNetworkRules/{virtualNetworkRuleName}",
    operationId: "VirtualNetworkRules_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}/virtualNetworkRules/{virtualNetworkRuleName}",
    operationId: "VirtualNetworkRules_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}/virtualNetworkRules/{virtualNetworkRuleName}",
    operationId: "VirtualNetworkRules_CreateOrUpdate",
  },
];

/** JSON primitive accepted by request bodies. */
export type JsonPrimitive = string | number | boolean | null;

/** Any JSON value. */
export type JsonValue = JsonPrimitive | JsonValue[] | { [key: string]: JsonValue };

/** JSON object accepted by request bodies and returned by JSON responses. */
export interface JsonObject {
  [key: string]: JsonValue;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** HTTP verb used by the OpenAPI document. */
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default subscription id used when a call does not pass one. */
  subscriptionId?: string;
  /** `api-version` query value, defaults to `2016-11-01`. */
  apiVersion?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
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
  signal?: AbortSignal;
}

/** OData paging query shared by the list operations. */
export interface ListQuery {
  filter?: string;
  top?: number;
  skip?: number;
  select?: string;
  orderby?: string;
  count?: boolean;
}

/** Parameters scoped to a subscription. */
export interface SubscriptionScope {
  subscriptionId?: string;
}

/** Parameters scoped to a resource group. */
export interface ResourceGroupScope extends SubscriptionScope {
  resourceGroupName: string;
}

/** Parameters scoped to a Data Lake Store account. */
export interface AccountScope extends ResourceGroupScope {
  accountName: string;
}

/** Parameters scoped to a subscription location. */
export interface LocationScope extends SubscriptionScope {
  location: string;
}

/** Parameters scoped to a firewall rule. */
export interface FirewallRuleScope extends AccountScope {
  firewallRuleName: string;
}

/** Parameters scoped to a trusted identity provider. */
export interface TrustedIdProviderScope extends AccountScope {
  trustedIdProviderName: string;
}

/** Parameters scoped to a virtual network rule. */
export interface VirtualNetworkRuleScope extends AccountScope {
  virtualNetworkRuleName: string;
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
const DEFAULT_API_VERSION = "2016-11-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function fillPath(template: string, params: Record<string, string | undefined>): string {
  return template.replace(/\{([^}]+)\}/g, (_segment: string, key: string) => {
    const value = params[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter "${key}" for ${template}`);
    }
    return encodeURIComponent(assertPathValue(key, value));
  });
}

function parseBody(text: string, ok: boolean): JsonValue | undefined {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as JsonValue;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function listQuery(query: ListQuery): Record<string, QueryValue> {
  return {
    $filter: query.filter,
    $top: query.top,
    $skip: query.skip,
    $select: query.select,
    $orderby: query.orderby,
    $count: query.count,
  };
}

/**
 * Typed client for the Azure Data Lake Store account management API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, token });
 * const account = await client.accountsGet({ resourceGroupName: "rg", accountName: "acct" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId: string | undefined;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    const base = parseBaseUrl(options.baseUrl ?? DEFAULT_BASE_URL);
    this.baseUrl = base.origin;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Hide the bearer token when the client is serialised. */
  toJSON(): Record<string, unknown> {
    return {
      baseUrl: this.baseUrl,
      apiVersion: this.apiVersion,
      subscriptionId: this.subscriptionId,
      token: this.token ? "[REDACTED]" : undefined,
    };
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = new URL(this.baseUrl);
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${this.baseUrl}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.host !== base.host || url.protocol !== base.protocol) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, assertQueryValue(key, String(value)));
      }
    }
    return url;
  }

  /** Resolve a subscription id from the call scope or the client default. */
  private subscription(scope: SubscriptionScope): string {
    const value = scope.subscriptionId ?? this.subscriptionId;
    if (!value) {
      throw new Error("subscriptionId is required (pass it per call or in ClientOptions)");
    }
    return value;
  }

  /** Redact this client's credentials from any message. */
  private redact(message: string): string {
    return redactSecrets(message, [this.token]);
  }

  /** `GET /providers/Microsoft.DataLakeStore/operations` */
  async operationsList(options: RequestOptions = {}): Promise<JsonObject> {
    return this.send<JsonObject>(
      "GET",
      "/providers/Microsoft.DataLakeStore/operations",
      {},
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.DataLakeStore/accounts` */
  async accountsList(params: SubscriptionScope & ListQuery = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.send<JsonObject>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.DataLakeStore/accounts",
      { subscriptionId: this.subscription(params) },
      { ...listQuery(params), "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.DataLakeStore/locations/{location}/capability` */
  async locationsGetCapability(params: LocationScope, options: RequestOptions = {}): Promise<JsonObject> {
    return this.send<JsonObject>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.DataLakeStore/locations/{location}/capability",
      { subscriptionId: this.subscription(params), location: params.location },
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.DataLakeStore/locations/{location}/checkNameAvailability` */
  async accountsCheckNameAvailability(
    params: LocationScope & { body: JsonObject },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.send<JsonObject>(
      "POST",
      "/subscriptions/{subscriptionId}/providers/Microsoft.DataLakeStore/locations/{location}/checkNameAvailability",
      { subscriptionId: this.subscription(params), location: params.location },
      { "api-version": this.apiVersion },
      params.body,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.DataLakeStore/locations/{location}/usages` */
  async locationsGetUsage(params: LocationScope, options: RequestOptions = {}): Promise<JsonObject> {
    return this.send<JsonObject>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.DataLakeStore/locations/{location}/usages",
      { subscriptionId: this.subscription(params), location: params.location },
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts` */
  async accountsListByResourceGroup(
    params: ResourceGroupScope & ListQuery,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.send<JsonObject>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts",
      { subscriptionId: this.subscription(params), resourceGroupName: params.resourceGroupName },
      { ...listQuery(params), "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE .../accounts/{accountName}` */
  async accountsDelete(params: AccountScope, options: RequestOptions = {}): Promise<void> {
    await this.send<undefined>(
      "DELETE",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}",
      this.accountPath(params),
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../accounts/{accountName}` */
  async accountsGet(params: AccountScope, options: RequestOptions = {}): Promise<JsonObject> {
    return this.send<JsonObject>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}",
      this.accountPath(params),
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `PATCH .../accounts/{accountName}` */
  async accountsUpdate(params: AccountScope & { body: JsonObject }, options: RequestOptions = {}): Promise<JsonObject> {
    return this.send<JsonObject>(
      "PATCH",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}",
      this.accountPath(params),
      { "api-version": this.apiVersion },
      params.body,
      options
    );
  }

  /** `PUT .../accounts/{accountName}` */
  async accountsCreate(params: AccountScope & { body: JsonObject }, options: RequestOptions = {}): Promise<JsonObject> {
    return this.send<JsonObject>(
      "PUT",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}",
      this.accountPath(params),
      { "api-version": this.apiVersion },
      params.body,
      options
    );
  }

  /** `POST .../accounts/{accountName}/enableKeyVault` */
  async accountsEnableKeyVault(params: AccountScope, options: RequestOptions = {}): Promise<void> {
    await this.send<undefined>(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}/enableKeyVault",
      this.accountPath(params),
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../accounts/{accountName}/firewallRules` */
  async firewallRulesListByAccount(params: AccountScope, options: RequestOptions = {}): Promise<JsonObject> {
    return this.send<JsonObject>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}/firewallRules",
      this.accountPath(params),
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE .../accounts/{accountName}/firewallRules/{firewallRuleName}` */
  async firewallRulesDelete(params: FirewallRuleScope, options: RequestOptions = {}): Promise<void> {
    await this.send<undefined>(
      "DELETE",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}/firewallRules/{firewallRuleName}",
      this.rulePath(params),
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../accounts/{accountName}/firewallRules/{firewallRuleName}` */
  async firewallRulesGet(params: FirewallRuleScope, options: RequestOptions = {}): Promise<JsonObject> {
    return this.send<JsonObject>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}/firewallRules/{firewallRuleName}",
      this.rulePath(params),
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `PATCH .../accounts/{accountName}/firewallRules/{firewallRuleName}` */
  async firewallRulesUpdate(
    params: FirewallRuleScope & { body: JsonObject },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.send<JsonObject>(
      "PATCH",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}/firewallRules/{firewallRuleName}",
      this.rulePath(params),
      { "api-version": this.apiVersion },
      params.body,
      options
    );
  }

  /** `PUT .../accounts/{accountName}/firewallRules/{firewallRuleName}` */
  async firewallRulesCreateOrUpdate(
    params: FirewallRuleScope & { body: JsonObject },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.send<JsonObject>(
      "PUT",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}/firewallRules/{firewallRuleName}",
      this.rulePath(params),
      { "api-version": this.apiVersion },
      params.body,
      options
    );
  }

  /** `GET .../accounts/{accountName}/trustedIdProviders` */
  async trustedIdProvidersListByAccount(params: AccountScope, options: RequestOptions = {}): Promise<JsonObject> {
    return this.send<JsonObject>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}/trustedIdProviders",
      this.accountPath(params),
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE .../accounts/{accountName}/trustedIdProviders/{trustedIdProviderName}` */
  async trustedIdProvidersDelete(params: TrustedIdProviderScope, options: RequestOptions = {}): Promise<void> {
    await this.send<undefined>(
      "DELETE",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}/trustedIdProviders/{trustedIdProviderName}",
      this.providerPath(params),
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../accounts/{accountName}/trustedIdProviders/{trustedIdProviderName}` */
  async trustedIdProvidersGet(params: TrustedIdProviderScope, options: RequestOptions = {}): Promise<JsonObject> {
    return this.send<JsonObject>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}/trustedIdProviders/{trustedIdProviderName}",
      this.providerPath(params),
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `PATCH .../accounts/{accountName}/trustedIdProviders/{trustedIdProviderName}` */
  async trustedIdProvidersUpdate(
    params: TrustedIdProviderScope & { body: JsonObject },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.send<JsonObject>(
      "PATCH",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}/trustedIdProviders/{trustedIdProviderName}",
      this.providerPath(params),
      { "api-version": this.apiVersion },
      params.body,
      options
    );
  }

  /** `PUT .../accounts/{accountName}/trustedIdProviders/{trustedIdProviderName}` */
  async trustedIdProvidersCreateOrUpdate(
    params: TrustedIdProviderScope & { body: JsonObject },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.send<JsonObject>(
      "PUT",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}/trustedIdProviders/{trustedIdProviderName}",
      this.providerPath(params),
      { "api-version": this.apiVersion },
      params.body,
      options
    );
  }

  /** `GET .../accounts/{accountName}/virtualNetworkRules` */
  async virtualNetworkRulesListByAccount(params: AccountScope, options: RequestOptions = {}): Promise<JsonObject> {
    return this.send<JsonObject>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}/virtualNetworkRules",
      this.accountPath(params),
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE .../accounts/{accountName}/virtualNetworkRules/{virtualNetworkRuleName}` */
  async virtualNetworkRulesDelete(params: VirtualNetworkRuleScope, options: RequestOptions = {}): Promise<void> {
    await this.send<undefined>(
      "DELETE",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}/virtualNetworkRules/{virtualNetworkRuleName}",
      this.networkPath(params),
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../accounts/{accountName}/virtualNetworkRules/{virtualNetworkRuleName}` */
  async virtualNetworkRulesGet(params: VirtualNetworkRuleScope, options: RequestOptions = {}): Promise<JsonObject> {
    return this.send<JsonObject>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}/virtualNetworkRules/{virtualNetworkRuleName}",
      this.networkPath(params),
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `PATCH .../accounts/{accountName}/virtualNetworkRules/{virtualNetworkRuleName}` */
  async virtualNetworkRulesUpdate(
    params: VirtualNetworkRuleScope & { body: JsonObject },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.send<JsonObject>(
      "PATCH",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}/virtualNetworkRules/{virtualNetworkRuleName}",
      this.networkPath(params),
      { "api-version": this.apiVersion },
      params.body,
      options
    );
  }

  /** `PUT .../accounts/{accountName}/virtualNetworkRules/{virtualNetworkRuleName}` */
  async virtualNetworkRulesCreateOrUpdate(
    params: VirtualNetworkRuleScope & { body: JsonObject },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.send<JsonObject>(
      "PUT",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}/virtualNetworkRules/{virtualNetworkRuleName}",
      this.networkPath(params),
      { "api-version": this.apiVersion },
      params.body,
      options
    );
  }

  private accountPath(params: AccountScope): Record<string, string | undefined> {
    return {
      subscriptionId: this.subscription(params),
      resourceGroupName: params.resourceGroupName,
      accountName: params.accountName,
    };
  }

  private rulePath(params: FirewallRuleScope): Record<string, string | undefined> {
    return { ...this.accountPath(params), firewallRuleName: params.firewallRuleName };
  }

  private providerPath(params: TrustedIdProviderScope): Record<string, string | undefined> {
    return { ...this.accountPath(params), trustedIdProviderName: params.trustedIdProviderName };
  }

  private networkPath(params: VirtualNetworkRuleScope): Record<string, string | undefined> {
    return { ...this.accountPath(params), virtualNetworkRuleName: params.virtualNetworkRuleName };
  }

  private async send<T extends JsonValue | undefined>(
    method: HttpMethod,
    pathTemplate: string,
    pathParams: Record<string, string | undefined>,
    query: Record<string, QueryValue>,
    body: JsonValue | undefined,
    options: RequestOptions
  ): Promise<T> {
    const path = fillPath(pathTemplate, pathParams);
    const url = this.buildUrl(path, query);
    let payload: string | undefined;
    if (body !== undefined) {
      assertSafeJson(body, "Request body");
      payload = JSON.stringify(body);
    }
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(assertHeaderName(key), assertHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token) {
          headers.set("Authorization", `Bearer ${assertHeaderValue(this.token)}`);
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
        throw new ApiError(this.redact(`HTTP ${response.status} for ${method} ${path}`), response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        const message = error instanceof Error ? error.message : "Request failed";
        throw new Error(this.redact(`${message} (${method} ${path})`));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw new Error(this.redact(lastError.message));
    }
    throw new Error(this.redact(`Request failed: ${method} ${path}`));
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
