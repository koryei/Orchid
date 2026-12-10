/**
 * Zero-dependency TypeScript SDK for the Azure Relay Resource Provider.
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Route templates and operation ids live in compact shared tables so the
 * gzipped bundle stays well below 5 KB.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const P = "/providers/Microsoft.Relay";
const NS = `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}${P}/namespaces`;
const NI = `${NS}/{namespaceName}`;
const NR = `${NI}/authorizationRules/{authorizationRuleName}`;
const HI = `${NI}/hybridConnections/{hybridConnectionName}`;
const HR = `${HI}/authorizationRules/{authorizationRuleName}`;
const WI = `${NI}/wcfRelays/{relayName}`;
const WR = `${WI}/authorizationRules/{authorizationRuleName}`;

/**
 * Route table. Every template string exists exactly once in the bundle and is
 * referenced by both {@link ROWS} and the typed methods.
 * a operations, b checkNameAvailability, c subscription namespaces,
 * d resource-group namespaces, e namespace, f namespace rules,
 * g namespace rule, h namespace listKeys, i namespace regenerateKeys,
 * j hybrid connections, k hybrid connection, l hybrid connection rules,
 * m hybrid connection rule, n hybrid connection listKeys,
 * o hybrid connection regenerateKeys, p wcf relays, q wcf relay,
 * r wcf relay rules, s wcf relay rule, t wcf relay listKeys,
 * u wcf relay regenerateKeys.
 */
const R = {
  a: `${P}/operations`,
  b: `/subscriptions/{subscriptionId}${P}/checkNameAvailability`,
  c: `/subscriptions/{subscriptionId}${P}/namespaces`,
  d: NS,
  e: NI,
  f: `${NI}/authorizationRules`,
  g: NR,
  h: `${NR}/listKeys`,
  i: `${NR}/regenerateKeys`,
  j: `${NI}/hybridConnections`,
  k: HI,
  l: `${HI}/authorizationRules`,
  m: HR,
  n: `${HR}/listKeys`,
  o: `${HR}/regenerateKeys`,
  p: `${NI}/wcfRelays`,
  q: WI,
  r: `${WI}/authorizationRules`,
  s: WR,
  t: `${WR}/listKeys`,
  u: `${WR}/regenerateKeys`,
} as const;

/** Operation-id resource groups, indexed by the third column of {@link ROWS}. */
const G = ["Operations", "Namespaces", "HybridConnections", "WCFRelays"];

/** Operation-id verbs, indexed by the fourth column of {@link ROWS}. */
const A = [
  "List",
  "CheckNameAvailability",
  "ListByResourceGroup",
  "Delete",
  "Get",
  "Update",
  "CreateOrUpdate",
  "ListAuthorizationRules",
  "DeleteAuthorizationRule",
  "GetAuthorizationRule",
  "CreateOrUpdateAuthorizationRule",
  "ListKeys",
  "RegenerateKeys",
  "ListByNamespace",
];

/** `[method, route, group index, action index]` for every OpenAPI operation. */
const ROWS: readonly (readonly [string, string, number, number])[] = [
  ["GET", R.a, 0, 0],
  ["POST", R.b, 1, 1],
  ["GET", R.c, 1, 0],
  ["GET", R.d, 1, 2],
  ["DELETE", R.e, 1, 3],
  ["GET", R.e, 1, 4],
  ["PATCH", R.e, 1, 5],
  ["PUT", R.e, 1, 6],
  ["GET", R.f, 1, 7],
  ["DELETE", R.g, 1, 8],
  ["GET", R.g, 1, 9],
  ["PUT", R.g, 1, 10],
  ["POST", R.h, 1, 11],
  ["POST", R.i, 1, 12],
  ["GET", R.j, 2, 13],
  ["DELETE", R.k, 2, 3],
  ["GET", R.k, 2, 4],
  ["PUT", R.k, 2, 6],
  ["GET", R.l, 2, 7],
  ["DELETE", R.m, 2, 8],
  ["GET", R.m, 2, 9],
  ["PUT", R.m, 2, 10],
  ["POST", R.n, 2, 11],
  ["POST", R.o, 2, 12],
  ["GET", R.p, 3, 13],
  ["DELETE", R.q, 3, 3],
  ["GET", R.q, 3, 4],
  ["PUT", R.q, 3, 6],
  ["GET", R.r, 3, 7],
  ["DELETE", R.s, 3, 8],
  ["GET", R.s, 3, 9],
  ["PUT", R.s, 3, 10],
  ["POST", R.t, 3, 11],
  ["POST", R.u, 3, 12],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(([method, path, g, a]) => ({
  method,
  path,
  operationId: `${G[g]}_${A[a]}`,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Access right granted by an authorization rule. */
export type AccessRights = "Manage" | "Send" | "Listen";

/** Access key being regenerated. */
export type KeyType = "PrimaryKey" | "SecondaryKey";

/** SKU of a namespace. */
export interface Sku {
  name: "Standard";
  tier?: "Standard";
}

/** Base resource shape shared by every ARM resource. */
export interface Resource {
  id?: string;
  name?: string;
  type?: string;
}

/** Resource with location and tags. */
export interface TrackedResource extends Resource {
  location: string;
  tags?: Record<string, string>;
}

/** Read-only namespace properties. */
export interface RelayNamespaceProperties {
  createdAt?: string;
  metricId?: string;
  provisioningState?: "Created" | "Succeeded" | "Deleted" | "Failed" | "Updating" | "Unknown";
  serviceBusEndpoint?: string;
  updatedAt?: string;
}

/** Description of a namespace resource. */
export interface RelayNamespace extends TrackedResource {
  properties?: RelayNamespaceProperties;
  sku?: Sku;
}

/** Namespace patch payload. */
export interface RelayUpdateParameters extends Resource {
  properties?: RelayNamespaceProperties;
  sku?: Sku;
  tags?: Record<string, string>;
}

/** Paged namespace list. */
export interface RelayNamespaceListResult {
  value?: RelayNamespace[];
  nextLink?: string;
}

/** Description of an authorization rule. */
export interface AuthorizationRule extends Resource {
  properties: { rights: AccessRights[] };
}

/** Paged authorization rule list. */
export interface AuthorizationRuleListResult {
  value?: AuthorizationRule[];
  nextLink?: string;
}

/** Namespace/relay connection strings. */
export interface AccessKeys {
  keyName?: string;
  primaryConnectionString?: string;
  primaryKey?: string;
  secondaryConnectionString?: string;
  secondaryKey?: string;
}

/** Parameters supplied to regenerate an authorization rule key. */
export interface RegenerateAccessKeyParameters {
  key?: string;
  keyType: KeyType;
}

/** Writable properties of a hybrid connection. */
export interface HybridConnectionInput {
  requiresClientAuthorization?: boolean;
  userMetadata?: string;
}

/** Description of a hybrid connection resource. */
export interface HybridConnection extends Resource {
  properties?: HybridConnectionInput & {
    createdAt?: string;
    listenerCount?: number;
    updatedAt?: string;
  };
}

/** Paged hybrid connection list. */
export interface HybridConnectionListResult {
  value?: HybridConnection[];
  nextLink?: string;
}

/** Writable properties of a WCF relay. */
export interface WcfRelayInput {
  relayType?: "NetTcp" | "Http";
  requiresClientAuthorization?: boolean;
  requiresTransportSecurity?: boolean;
  userMetadata?: string;
}

/** Description of the WCF relay resource. */
export interface WcfRelay extends Resource {
  properties?: WcfRelayInput & {
    createdAt?: string;
    isDynamic?: boolean;
    listenerCount?: number;
    updatedAt?: string;
  };
}

/** Paged WCF relay list. */
export interface WcfRelaysListResult {
  value?: WcfRelay[];
  nextLink?: string;
}

/** A Relay REST API operation. */
export interface Operation {
  name?: string;
  display?: { operation?: string; provider?: string; resource?: string };
}

/** Result of a request to list Relay operations. */
export interface OperationListResult {
  value?: Operation[];
  nextLink?: string;
}

/** Name availability request payload. */
export interface CheckNameAvailability {
  name: string;
}

/** Reason a namespace name is unavailable. */
export type UnavailableReason =
  | "None"
  | "InvalidName"
  | "SubscriptionIsDisabled"
  | "NameInUse"
  | "NameInLockdown"
  | "TooManyNamespaceInCurrentSubscription";

/** Result of a name availability check. */
export interface CheckNameAvailabilityResult {
  message?: string;
  nameAvailable?: boolean;
  reason?: UnavailableReason;
}

/** Relay error response. */
export interface ErrorResponse {
  code?: string;
  message?: string;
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

/** Path parameters identifying a namespace. */
export interface NamespaceParams {
  subscriptionId: string;
  resourceGroupName: string;
  namespaceName: string;
}

/** Path parameters identifying a namespace authorization rule. */
export interface NamespaceRuleParams extends NamespaceParams {
  authorizationRuleName: string;
}

/** Path parameters identifying a hybrid connection. */
export interface HybridConnectionParams extends NamespaceParams {
  hybridConnectionName: string;
}

/** Path parameters identifying a hybrid connection authorization rule. */
export interface HybridConnectionRuleParams extends HybridConnectionParams {
  authorizationRuleName: string;
}

/** Path parameters identifying a WCF relay. */
export interface WcfRelayParams extends NamespaceParams {
  relayName: string;
}

/** Path parameters identifying a WCF relay authorization rule. */
export interface WcfRelayRuleParams extends WcfRelayParams {
  authorizationRuleName: string;
}

/** Subscription-scoped parameters. */
export interface SubscriptionParams {
  subscriptionId: string;
}

/** Resource-group-scoped parameters. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Optional `api-version` override accepted by every operation. */
export interface ApiVersionParam {
  apiVersion?: string;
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

const HOST = "https://management.azure.com";
const VERSION = "2017-04-01";
const RETRYABLE = new Set([429, 502, 503, 504]);
const SLOT = /\{(\w+)\}/g;

function fill(template: string, params: object): string {
  const values = params as Record<string, unknown>;
  return template.replace(SLOT, (_slot: string, name: string) => {
    const value = values[name];
    if (value === undefined || value === null || value === "") {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
}

function clean(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function decode(text: string, ok: boolean): unknown {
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
 * Typed client for the Azure Relay Resource Provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const namespaces = await client.namespacesList({ subscriptionId: "sub" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly version: string;
  private readonly token: string | undefined;
  private readonly extra: Readonly<Record<string, string>>;
  private readonly timeout: number;
  private readonly retries: number;
  private readonly delay: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? HOST;
    this.version = options.apiVersion ?? VERSION;
    this.token = options.accessToken;
    this.extra = options.headers ?? {};
    this.timeout = options.timeoutMs ?? 15_000;
    this.retries = options.maxRetries ?? 2;
    this.delay = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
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

  // ------------------------------------------------------------- operations

  /** `GET /providers/Microsoft.Relay/operations` — list available Relay RP operations. */
  operationsList(params: ApiVersionParam = {}, options?: RequestOptions): Promise<OperationListResult> {
    return this.req("GET", R.a, params, options);
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Relay/checkNameAvailability`. */
  namespacesCheckNameAvailability(
    params: SubscriptionParams & ApiVersionParam,
    body: CheckNameAvailability,
    options?: RequestOptions
  ): Promise<CheckNameAvailabilityResult> {
    return this.req("POST", R.b, params, options, body);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Relay/namespaces`. */
  namespacesList(
    params: SubscriptionParams & ApiVersionParam,
    options?: RequestOptions
  ): Promise<RelayNamespaceListResult> {
    return this.req("GET", R.c, params, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces`. */
  namespacesListByResourceGroup(
    params: ResourceGroupParams & ApiVersionParam,
    options?: RequestOptions
  ): Promise<RelayNamespaceListResult> {
    return this.req("GET", R.d, params, options);
  }

  /** `GET .../namespaces/{namespaceName}`. */
  namespacesGet(params: NamespaceParams & ApiVersionParam, options?: RequestOptions): Promise<RelayNamespace> {
    return this.req("GET", R.e, params, options);
  }

  /** `PUT .../namespaces/{namespaceName}`. */
  namespacesCreateOrUpdate(
    params: NamespaceParams & ApiVersionParam,
    body: RelayNamespace,
    options?: RequestOptions
  ): Promise<RelayNamespace> {
    return this.req("PUT", R.e, params, options, body);
  }

  /** `PATCH .../namespaces/{namespaceName}`. */
  namespacesUpdate(
    params: NamespaceParams & ApiVersionParam,
    body: RelayUpdateParameters,
    options?: RequestOptions
  ): Promise<RelayNamespace> {
    return this.req("PATCH", R.e, params, options, body);
  }

  /** `DELETE .../namespaces/{namespaceName}`. */
  namespacesDelete(params: NamespaceParams & ApiVersionParam, options?: RequestOptions): Promise<undefined> {
    return this.req("DELETE", R.e, params, options);
  }

  /** `GET .../namespaces/{namespaceName}/authorizationRules`. */
  namespacesListAuthorizationRules(
    params: NamespaceParams & ApiVersionParam,
    options?: RequestOptions
  ): Promise<AuthorizationRuleListResult> {
    return this.req("GET", R.f, params, options);
  }

  /** `GET .../authorizationRules/{authorizationRuleName}`. */
  namespacesGetAuthorizationRule(
    params: NamespaceRuleParams & ApiVersionParam,
    options?: RequestOptions
  ): Promise<AuthorizationRule> {
    return this.req("GET", R.g, params, options);
  }

  /** `PUT .../authorizationRules/{authorizationRuleName}`. */
  namespacesCreateOrUpdateAuthorizationRule(
    params: NamespaceRuleParams & ApiVersionParam,
    body: AuthorizationRule,
    options?: RequestOptions
  ): Promise<AuthorizationRule> {
    return this.req("PUT", R.g, params, options, body);
  }

  /** `DELETE .../authorizationRules/{authorizationRuleName}`. */
  namespacesDeleteAuthorizationRule(
    params: NamespaceRuleParams & ApiVersionParam,
    options?: RequestOptions
  ): Promise<undefined> {
    return this.req("DELETE", R.g, params, options);
  }

  /** `POST .../authorizationRules/{authorizationRuleName}/listKeys`. */
  namespacesListKeys(params: NamespaceRuleParams & ApiVersionParam, options?: RequestOptions): Promise<AccessKeys> {
    return this.req("POST", R.h, params, options);
  }

  /** `POST .../authorizationRules/{authorizationRuleName}/regenerateKeys`. */
  namespacesRegenerateKeys(
    params: NamespaceRuleParams & ApiVersionParam,
    body: RegenerateAccessKeyParameters,
    options?: RequestOptions
  ): Promise<AccessKeys> {
    return this.req("POST", R.i, params, options, body);
  }

  /** `GET .../namespaces/{namespaceName}/hybridConnections`. */
  hybridConnectionsListByNamespace(
    params: NamespaceParams & ApiVersionParam,
    options?: RequestOptions
  ): Promise<HybridConnectionListResult> {
    return this.req("GET", R.j, params, options);
  }

  /** `GET .../hybridConnections/{hybridConnectionName}`. */
  hybridConnectionsGet(
    params: HybridConnectionParams & ApiVersionParam,
    options?: RequestOptions
  ): Promise<HybridConnection> {
    return this.req("GET", R.k, params, options);
  }

  /** `PUT .../hybridConnections/{hybridConnectionName}`. */
  hybridConnectionsCreateOrUpdate(
    params: HybridConnectionParams & ApiVersionParam,
    body: HybridConnectionInput,
    options?: RequestOptions
  ): Promise<HybridConnection> {
    return this.req("PUT", R.k, params, options, body);
  }

  /** `DELETE .../hybridConnections/{hybridConnectionName}`. */
  hybridConnectionsDelete(
    params: HybridConnectionParams & ApiVersionParam,
    options?: RequestOptions
  ): Promise<undefined> {
    return this.req("DELETE", R.k, params, options);
  }

  /** `GET .../hybridConnections/{hybridConnectionName}/authorizationRules`. */
  hybridConnectionsListAuthorizationRules(
    params: HybridConnectionParams & ApiVersionParam,
    options?: RequestOptions
  ): Promise<AuthorizationRuleListResult> {
    return this.req("GET", R.l, params, options);
  }

  /** `GET .../hybridConnections/{name}/authorizationRules/{authorizationRuleName}`. */
  hybridConnectionsGetAuthorizationRule(
    params: HybridConnectionRuleParams & ApiVersionParam,
    options?: RequestOptions
  ): Promise<AuthorizationRule> {
    return this.req("GET", R.m, params, options);
  }

  /** `PUT .../hybridConnections/{name}/authorizationRules/{authorizationRuleName}`. */
  hybridConnectionsCreateOrUpdateAuthorizationRule(
    params: HybridConnectionRuleParams & ApiVersionParam,
    body: AuthorizationRule,
    options?: RequestOptions
  ): Promise<AuthorizationRule> {
    return this.req("PUT", R.m, params, options, body);
  }

  /** `DELETE .../hybridConnections/{name}/authorizationRules/{authorizationRuleName}`. */
  hybridConnectionsDeleteAuthorizationRule(
    params: HybridConnectionRuleParams & ApiVersionParam,
    options?: RequestOptions
  ): Promise<undefined> {
    return this.req("DELETE", R.m, params, options);
  }

  /** `POST .../hybridConnections/{name}/authorizationRules/{authorizationRuleName}/listKeys`. */
  hybridConnectionsListKeys(
    params: HybridConnectionRuleParams & ApiVersionParam,
    options?: RequestOptions
  ): Promise<AccessKeys> {
    return this.req("POST", R.n, params, options);
  }

  /** `POST .../hybridConnections/{name}/authorizationRules/{authorizationRuleName}/regenerateKeys`. */
  hybridConnectionsRegenerateKeys(
    params: HybridConnectionRuleParams & ApiVersionParam,
    body: RegenerateAccessKeyParameters,
    options?: RequestOptions
  ): Promise<AccessKeys> {
    return this.req("POST", R.o, params, options, body);
  }

  /** `GET .../namespaces/{namespaceName}/wcfRelays`. */
  wcfRelaysListByNamespace(
    params: NamespaceParams & ApiVersionParam,
    options?: RequestOptions
  ): Promise<WcfRelaysListResult> {
    return this.req("GET", R.p, params, options);
  }

  /** `GET .../wcfRelays/{relayName}`. */
  wcfRelaysGet(params: WcfRelayParams & ApiVersionParam, options?: RequestOptions): Promise<WcfRelay> {
    return this.req("GET", R.q, params, options);
  }

  /** `PUT .../wcfRelays/{relayName}`. */
  wcfRelaysCreateOrUpdate(
    params: WcfRelayParams & ApiVersionParam,
    body: WcfRelayInput,
    options?: RequestOptions
  ): Promise<WcfRelay> {
    return this.req("PUT", R.q, params, options, body);
  }

  /** `DELETE .../wcfRelays/{relayName}`. */
  wcfRelaysDelete(params: WcfRelayParams & ApiVersionParam, options?: RequestOptions): Promise<undefined> {
    return this.req("DELETE", R.q, params, options);
  }

  /** `GET .../wcfRelays/{relayName}/authorizationRules`. */
  wcfRelaysListAuthorizationRules(
    params: WcfRelayParams & ApiVersionParam,
    options?: RequestOptions
  ): Promise<AuthorizationRuleListResult> {
    return this.req("GET", R.r, params, options);
  }

  /** `GET .../wcfRelays/{relayName}/authorizationRules/{authorizationRuleName}`. */
  wcfRelaysGetAuthorizationRule(
    params: WcfRelayRuleParams & ApiVersionParam,
    options?: RequestOptions
  ): Promise<AuthorizationRule> {
    return this.req("GET", R.s, params, options);
  }

  /** `PUT .../wcfRelays/{relayName}/authorizationRules/{authorizationRuleName}`. */
  wcfRelaysCreateOrUpdateAuthorizationRule(
    params: WcfRelayRuleParams & ApiVersionParam,
    body: AuthorizationRule,
    options?: RequestOptions
  ): Promise<AuthorizationRule> {
    return this.req("PUT", R.s, params, options, body);
  }

  /** `DELETE .../wcfRelays/{relayName}/authorizationRules/{authorizationRuleName}`. */
  wcfRelaysDeleteAuthorizationRule(
    params: WcfRelayRuleParams & ApiVersionParam,
    options?: RequestOptions
  ): Promise<undefined> {
    return this.req("DELETE", R.s, params, options);
  }

  /** `POST .../wcfRelays/{relayName}/authorizationRules/{authorizationRuleName}/listKeys`. */
  wcfRelaysListKeys(params: WcfRelayRuleParams & ApiVersionParam, options?: RequestOptions): Promise<AccessKeys> {
    return this.req("POST", R.t, params, options);
  }

  /** `POST .../wcfRelays/{relayName}/authorizationRules/{authorizationRuleName}/regenerateKeys`. */
  wcfRelaysRegenerateKeys(
    params: WcfRelayRuleParams & ApiVersionParam,
    body: RegenerateAccessKeyParameters,
    options?: RequestOptions
  ): Promise<AccessKeys> {
    return this.req("POST", R.u, params, options, body);
  }

  // ---------------------------------------------------------------- request

  private async req<Out>(
    method: string,
    template: string,
    params: ApiVersionParam,
    options?: RequestOptions,
    body?: object
  ): Promise<Out> {
    const path = fill(template, params);
    const url = this.buildUrl(path, { "api-version": params.apiVersion ?? this.version });

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeout);
      const forward = (): void => controller.abort();
      options?.signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.extra)) {
          headers.set(key, clean(value));
        }
        headers.set("Accept", "application/json");
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${clean(this.token)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const parsed = decode(await response.text(), response.ok);
        if (response.ok) {
          return parsed as Out;
        }
        if (RETRYABLE.has(response.status) && attempt < this.retries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          await wait(retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.delay * (attempt + 1));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || attempt >= this.retries) {
          throw error;
        }
        await wait(this.delay * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options?.signal?.removeEventListener("abort", forward);
      }
    }
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
