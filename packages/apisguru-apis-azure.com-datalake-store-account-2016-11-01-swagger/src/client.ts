/**
 * Zero-dependency TypeScript SDK for the Azure Data Lake Store account
 * management API (`apisguru-apis-azure.com-datalake-store-account-2016-11-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 *
 * Every operation is described once in {@link ROUTES} as a compact
 * `METHOD path Operation_Id [flags]` row. `SDK_ENDPOINTS`, the typed client
 * methods and the request dispatch are all derived from that single table, so
 * each path string is stored exactly once and the bundle stays tiny.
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

/**
 * Typed surface of {@link OrchidClient}.
 *
 * The implementations are installed from the route table in the constructor,
 * one generic dispatcher per row, so the declarations below cost nothing at
 * runtime while callers keep full IntelliSense and strict typing.
 */
export interface OrchidClient {
  operationsList(options?: RequestOptions): Promise<JsonObject>;
  accountsList(params?: SubscriptionScope & ListQuery, options?: RequestOptions): Promise<JsonObject>;
  locationsGetCapability(params: LocationScope, options?: RequestOptions): Promise<JsonObject>;
  accountsCheckNameAvailability(
    params: LocationScope & { body: JsonObject },
    options?: RequestOptions
  ): Promise<JsonObject>;
  locationsGetUsage(params: LocationScope, options?: RequestOptions): Promise<JsonObject>;
  accountsListByResourceGroup(
    params: ResourceGroupScope & ListQuery,
    options?: RequestOptions
  ): Promise<JsonObject>;
  accountsDelete(params: AccountScope, options?: RequestOptions): Promise<void>;
  accountsGet(params: AccountScope, options?: RequestOptions): Promise<JsonObject>;
  accountsUpdate(params: AccountScope & { body: JsonObject }, options?: RequestOptions): Promise<JsonObject>;
  accountsCreate(params: AccountScope & { body: JsonObject }, options?: RequestOptions): Promise<JsonObject>;
  accountsEnableKeyVault(params: AccountScope, options?: RequestOptions): Promise<void>;
  firewallRulesListByAccount(params: AccountScope, options?: RequestOptions): Promise<JsonObject>;
  firewallRulesDelete(params: FirewallRuleScope, options?: RequestOptions): Promise<void>;
  firewallRulesGet(params: FirewallRuleScope, options?: RequestOptions): Promise<JsonObject>;
  firewallRulesUpdate(
    params: FirewallRuleScope & { body: JsonObject },
    options?: RequestOptions
  ): Promise<JsonObject>;
  firewallRulesCreateOrUpdate(
    params: FirewallRuleScope & { body: JsonObject },
    options?: RequestOptions
  ): Promise<JsonObject>;
  trustedIdProvidersListByAccount(params: AccountScope, options?: RequestOptions): Promise<JsonObject>;
  trustedIdProvidersDelete(params: TrustedIdProviderScope, options?: RequestOptions): Promise<void>;
  trustedIdProvidersGet(params: TrustedIdProviderScope, options?: RequestOptions): Promise<JsonObject>;
  trustedIdProvidersUpdate(
    params: TrustedIdProviderScope & { body: JsonObject },
    options?: RequestOptions
  ): Promise<JsonObject>;
  trustedIdProvidersCreateOrUpdate(
    params: TrustedIdProviderScope & { body: JsonObject },
    options?: RequestOptions
  ): Promise<JsonObject>;
  virtualNetworkRulesListByAccount(params: AccountScope, options?: RequestOptions): Promise<JsonObject>;
  virtualNetworkRulesDelete(params: VirtualNetworkRuleScope, options?: RequestOptions): Promise<void>;
  virtualNetworkRulesGet(params: VirtualNetworkRuleScope, options?: RequestOptions): Promise<JsonObject>;
  virtualNetworkRulesUpdate(
    params: VirtualNetworkRuleScope & { body: JsonObject },
    options?: RequestOptions
  ): Promise<JsonObject>;
  virtualNetworkRulesCreateOrUpdate(
    params: VirtualNetworkRuleScope & { body: JsonObject },
    options?: RequestOptions
  ): Promise<JsonObject>;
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

const SUB = "/subscriptions/{subscriptionId}";
const GROUP = `${SUB}/resourceGroups/{resourceGroupName}`;
const ACCOUNT = `${GROUP}/providers/Microsoft.DataLakeStore/accounts/{accountName}`;

/**
 * Route table: `METHOD path Operation_Id [flags]`.
 *
 * `L` adds the OData list query, `B` sends a JSON request body. Operation ids
 * match the OpenAPI document, and the SDK method name is their camelCase form
 * (`FirewallRules_CreateOrUpdate` becomes `firewallRulesCreateOrUpdate`).
 */
const ROUTES = `
GET /providers/Microsoft.DataLakeStore/operations Operations_List
GET ${SUB}/providers/Microsoft.DataLakeStore/accounts Accounts_List L
GET ${SUB}/providers/Microsoft.DataLakeStore/locations/{location}/capability Locations_GetCapability
POST ${SUB}/providers/Microsoft.DataLakeStore/locations/{location}/checkNameAvailability Accounts_CheckNameAvailability B
GET ${SUB}/providers/Microsoft.DataLakeStore/locations/{location}/usages Locations_GetUsage
GET ${GROUP}/providers/Microsoft.DataLakeStore/accounts Accounts_ListByResourceGroup L
DELETE ${ACCOUNT} Accounts_Delete
GET ${ACCOUNT} Accounts_Get
PATCH ${ACCOUNT} Accounts_Update B
PUT ${ACCOUNT} Accounts_Create B
POST ${ACCOUNT}/enableKeyVault Accounts_EnableKeyVault
GET ${ACCOUNT}/firewallRules FirewallRules_ListByAccount
DELETE ${ACCOUNT}/firewallRules/{firewallRuleName} FirewallRules_Delete
GET ${ACCOUNT}/firewallRules/{firewallRuleName} FirewallRules_Get
PATCH ${ACCOUNT}/firewallRules/{firewallRuleName} FirewallRules_Update B
PUT ${ACCOUNT}/firewallRules/{firewallRuleName} FirewallRules_CreateOrUpdate B
GET ${ACCOUNT}/trustedIdProviders TrustedIdProviders_ListByAccount
DELETE ${ACCOUNT}/trustedIdProviders/{trustedIdProviderName} TrustedIdProviders_Delete
GET ${ACCOUNT}/trustedIdProviders/{trustedIdProviderName} TrustedIdProviders_Get
PATCH ${ACCOUNT}/trustedIdProviders/{trustedIdProviderName} TrustedIdProviders_Update B
PUT ${ACCOUNT}/trustedIdProviders/{trustedIdProviderName} TrustedIdProviders_CreateOrUpdate B
GET ${ACCOUNT}/virtualNetworkRules VirtualNetworkRules_ListByAccount
DELETE ${ACCOUNT}/virtualNetworkRules/{virtualNetworkRuleName} VirtualNetworkRules_Delete
GET ${ACCOUNT}/virtualNetworkRules/{virtualNetworkRuleName} VirtualNetworkRules_Get
PATCH ${ACCOUNT}/virtualNetworkRules/{virtualNetworkRuleName} VirtualNetworkRules_Update B
PUT ${ACCOUNT}/virtualNetworkRules/{virtualNetworkRuleName} VirtualNetworkRules_CreateOrUpdate B
`
  .trim()
  .split("\n");

/** One parsed route row plus the flags that drive dispatch. */
interface Route extends EndpointSpec {
  readonly name: string;
  readonly query: boolean;
  readonly body: boolean;
}

const ROUTE_TABLE: readonly Route[] = ROUTES.map((line) => {
  const [method = "", path = "", operationId = "", flags = ""] = line.split(" ");
  const [head = "", ...tail] = operationId.split("_");
  return {
    method,
    path,
    operationId,
    name: head.charAt(0).toLowerCase() + head.slice(1) + tail.join(""),
    query: flags.includes("L"),
    body: flags.includes("B"),
  };
});

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTE_TABLE.map(({ method, path, operationId }) => ({
  method,
  path,
  operationId,
}));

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
    this.baseUrl = parseBaseUrl(options.baseUrl ?? DEFAULT_BASE_URL).origin;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;

    const methods = this as unknown as Record<string, unknown>;
    for (const route of ROUTE_TABLE) {
      methods[route.name] = (first?: unknown, second?: RequestOptions): Promise<JsonValue | undefined> =>
        route.path.includes("{")
          ? this.call(route, first as Record<string, unknown>, second)
          : this.call(route, {}, first as RequestOptions);
    }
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
  private subscription(params: Record<string, unknown>): string {
    const value = (params.subscriptionId as string | undefined) ?? this.subscriptionId;
    if (!value) {
      throw new Error("subscriptionId is required (pass it per call or in ClientOptions)");
    }
    return value;
  }

  /** Redact this client's credentials from any message. */
  private redact(message: string): string {
    return redactSecrets(message, [this.token]);
  }

  /** Expand one route row into a request. */
  private call(
    route: Route,
    params: Record<string, unknown> = {},
    options: RequestOptions = {}
  ): Promise<JsonValue | undefined> {
    const pathParams: Record<string, string | undefined> = {};
    for (const segment of route.path.match(/\{[^}]+\}/g) ?? []) {
      const key = segment.slice(1, -1);
      const raw = key === "subscriptionId" ? this.subscription(params) : params[key];
      pathParams[key] = raw === undefined || raw === null ? undefined : String(raw);
    }
    const query: Record<string, QueryValue> = { "api-version": this.apiVersion };
    if (route.query) {
      Object.assign(query, listQuery(params as unknown as ListQuery));
    }
    const body = route.body ? (params.body as JsonValue | undefined) : undefined;
    return this.send(route.method as HttpMethod, route.path, pathParams, query, body, options);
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
