/**
 * Zero-dependency TypeScript SDK for the Azure Relay Resource Provider
 * (`apisguru-apis-azure.com-relay-2017-04-01-swagger`).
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
  { method: "GET", path: "/providers/Microsoft.Relay/operations", operationId: "Operations_List" },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Relay/checkNameAvailability",
    operationId: "Namespaces_CheckNameAvailability",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Relay/namespaces",
    operationId: "Namespaces_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces",
    operationId: "Namespaces_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}",
    operationId: "Namespaces_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}",
    operationId: "Namespaces_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}",
    operationId: "Namespaces_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}",
    operationId: "Namespaces_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/authorizationRules",
    operationId: "Namespaces_ListAuthorizationRules",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/authorizationRules/{authorizationRuleName}",
    operationId: "Namespaces_DeleteAuthorizationRule",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/authorizationRules/{authorizationRuleName}",
    operationId: "Namespaces_GetAuthorizationRule",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/authorizationRules/{authorizationRuleName}",
    operationId: "Namespaces_CreateOrUpdateAuthorizationRule",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/authorizationRules/{authorizationRuleName}/listKeys",
    operationId: "Namespaces_ListKeys",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/authorizationRules/{authorizationRuleName}/regenerateKeys",
    operationId: "Namespaces_RegenerateKeys",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/hybridConnections",
    operationId: "HybridConnections_ListByNamespace",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/hybridConnections/{hybridConnectionName}",
    operationId: "HybridConnections_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/hybridConnections/{hybridConnectionName}",
    operationId: "HybridConnections_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/hybridConnections/{hybridConnectionName}",
    operationId: "HybridConnections_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/hybridConnections/{hybridConnectionName}/authorizationRules",
    operationId: "HybridConnections_ListAuthorizationRules",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/hybridConnections/{hybridConnectionName}/authorizationRules/{authorizationRuleName}",
    operationId: "HybridConnections_DeleteAuthorizationRule",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/hybridConnections/{hybridConnectionName}/authorizationRules/{authorizationRuleName}",
    operationId: "HybridConnections_GetAuthorizationRule",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/hybridConnections/{hybridConnectionName}/authorizationRules/{authorizationRuleName}",
    operationId: "HybridConnections_CreateOrUpdateAuthorizationRule",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/hybridConnections/{hybridConnectionName}/authorizationRules/{authorizationRuleName}/listKeys",
    operationId: "HybridConnections_ListKeys",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/hybridConnections/{hybridConnectionName}/authorizationRules/{authorizationRuleName}/regenerateKeys",
    operationId: "HybridConnections_RegenerateKeys",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/wcfRelays",
    operationId: "WCFRelays_ListByNamespace",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/wcfRelays/{relayName}",
    operationId: "WCFRelays_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/wcfRelays/{relayName}",
    operationId: "WCFRelays_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/wcfRelays/{relayName}",
    operationId: "WCFRelays_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/wcfRelays/{relayName}/authorizationRules",
    operationId: "WCFRelays_ListAuthorizationRules",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/wcfRelays/{relayName}/authorizationRules/{authorizationRuleName}",
    operationId: "WCFRelays_DeleteAuthorizationRule",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/wcfRelays/{relayName}/authorizationRules/{authorizationRuleName}",
    operationId: "WCFRelays_GetAuthorizationRule",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/wcfRelays/{relayName}/authorizationRules/{authorizationRuleName}",
    operationId: "WCFRelays_CreateOrUpdateAuthorizationRule",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/wcfRelays/{relayName}/authorizationRules/{authorizationRuleName}/listKeys",
    operationId: "WCFRelays_ListKeys",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/wcfRelays/{relayName}/authorizationRules/{authorizationRuleName}/regenerateKeys",
    operationId: "WCFRelays_RegenerateKeys",
  },
];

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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-04-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PROVIDER = "/providers/Microsoft.Relay";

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
 * Typed client for the Azure Relay Resource Provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const namespaces = await client.namespacesList({ subscriptionId: "sub" });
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

  // ---------------------------------------------------------------- helpers

  private nsPath(p: NamespaceParams): string {
    return (
      `/subscriptions/${segment(p.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${segment(p.resourceGroupName, "resourceGroupName")}` +
      `${PROVIDER}/namespaces/${segment(p.namespaceName, "namespaceName")}`
    );
  }

  private nsRulePath(p: NamespaceRuleParams): string {
    return `${this.nsPath(p)}/authorizationRules/${segment(p.authorizationRuleName, "authorizationRuleName")}`;
  }

  private hcPath(p: HybridConnectionParams): string {
    return `${this.nsPath(p)}/hybridConnections/${segment(p.hybridConnectionName, "hybridConnectionName")}`;
  }

  private hcRulePath(p: HybridConnectionRuleParams): string {
    return `${this.hcPath(p)}/authorizationRules/${segment(p.authorizationRuleName, "authorizationRuleName")}`;
  }

  private relayPath(p: WcfRelayParams): string {
    return `${this.nsPath(p)}/wcfRelays/${segment(p.relayName, "relayName")}`;
  }

  private relayRulePath(p: WcfRelayRuleParams): string {
    return `${this.relayPath(p)}/authorizationRules/${segment(p.authorizationRuleName, "authorizationRuleName")}`;
  }

  // ------------------------------------------------------------- operations

  /** `GET /providers/Microsoft.Relay/operations` — list available Relay RP operations. */
  async operationsList(params: ApiVersionParam = {}, options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>("GET", `${PROVIDER}/operations`, params.apiVersion, undefined, options);
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Relay/checkNameAvailability`. */
  async namespacesCheckNameAvailability(
    params: SubscriptionParams & ApiVersionParam,
    body: CheckNameAvailability,
    options: RequestOptions = {}
  ): Promise<CheckNameAvailabilityResult> {
    const path = `/subscriptions/${segment(params.subscriptionId, "subscriptionId")}${PROVIDER}/checkNameAvailability`;
    return this.request<CheckNameAvailabilityResult>("POST", path, params.apiVersion, body, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Relay/namespaces`. */
  async namespacesList(
    params: SubscriptionParams & ApiVersionParam,
    options: RequestOptions = {}
  ): Promise<RelayNamespaceListResult> {
    const path = `/subscriptions/${segment(params.subscriptionId, "subscriptionId")}${PROVIDER}/namespaces`;
    return this.request<RelayNamespaceListResult>("GET", path, params.apiVersion, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces`. */
  async namespacesListByResourceGroup(
    params: ResourceGroupParams & ApiVersionParam,
    options: RequestOptions = {}
  ): Promise<RelayNamespaceListResult> {
    const path =
      `/subscriptions/${segment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${segment(params.resourceGroupName, "resourceGroupName")}${PROVIDER}/namespaces`;
    return this.request<RelayNamespaceListResult>("GET", path, params.apiVersion, undefined, options);
  }

  /** `GET .../namespaces/{namespaceName}`. */
  async namespacesGet(
    params: NamespaceParams & ApiVersionParam,
    options: RequestOptions = {}
  ): Promise<RelayNamespace> {
    return this.request<RelayNamespace>("GET", this.nsPath(params), params.apiVersion, undefined, options);
  }

  /** `PUT .../namespaces/{namespaceName}`. */
  async namespacesCreateOrUpdate(
    params: NamespaceParams & ApiVersionParam,
    body: RelayNamespace,
    options: RequestOptions = {}
  ): Promise<RelayNamespace> {
    return this.request<RelayNamespace>("PUT", this.nsPath(params), params.apiVersion, body, options);
  }

  /** `PATCH .../namespaces/{namespaceName}`. */
  async namespacesUpdate(
    params: NamespaceParams & ApiVersionParam,
    body: RelayUpdateParameters,
    options: RequestOptions = {}
  ): Promise<RelayNamespace> {
    return this.request<RelayNamespace>("PATCH", this.nsPath(params), params.apiVersion, body, options);
  }

  /** `DELETE .../namespaces/{namespaceName}`. */
  async namespacesDelete(
    params: NamespaceParams & ApiVersionParam,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>("DELETE", this.nsPath(params), params.apiVersion, undefined, options);
  }

  /** `GET .../namespaces/{namespaceName}/authorizationRules`. */
  async namespacesListAuthorizationRules(
    params: NamespaceParams & ApiVersionParam,
    options: RequestOptions = {}
  ): Promise<AuthorizationRuleListResult> {
    const path = `${this.nsPath(params)}/authorizationRules`;
    return this.request<AuthorizationRuleListResult>("GET", path, params.apiVersion, undefined, options);
  }

  /** `GET .../authorizationRules/{authorizationRuleName}`. */
  async namespacesGetAuthorizationRule(
    params: NamespaceRuleParams & ApiVersionParam,
    options: RequestOptions = {}
  ): Promise<AuthorizationRule> {
    return this.request<AuthorizationRule>("GET", this.nsRulePath(params), params.apiVersion, undefined, options);
  }

  /** `PUT .../authorizationRules/{authorizationRuleName}`. */
  async namespacesCreateOrUpdateAuthorizationRule(
    params: NamespaceRuleParams & ApiVersionParam,
    body: AuthorizationRule,
    options: RequestOptions = {}
  ): Promise<AuthorizationRule> {
    return this.request<AuthorizationRule>("PUT", this.nsRulePath(params), params.apiVersion, body, options);
  }

  /** `DELETE .../authorizationRules/{authorizationRuleName}`. */
  async namespacesDeleteAuthorizationRule(
    params: NamespaceRuleParams & ApiVersionParam,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>("DELETE", this.nsRulePath(params), params.apiVersion, undefined, options);
  }

  /** `POST .../authorizationRules/{authorizationRuleName}/listKeys`. */
  async namespacesListKeys(
    params: NamespaceRuleParams & ApiVersionParam,
    options: RequestOptions = {}
  ): Promise<AccessKeys> {
    const path = `${this.nsRulePath(params)}/listKeys`;
    return this.request<AccessKeys>("POST", path, params.apiVersion, undefined, options);
  }

  /** `POST .../authorizationRules/{authorizationRuleName}/regenerateKeys`. */
  async namespacesRegenerateKeys(
    params: NamespaceRuleParams & ApiVersionParam,
    body: RegenerateAccessKeyParameters,
    options: RequestOptions = {}
  ): Promise<AccessKeys> {
    const path = `${this.nsRulePath(params)}/regenerateKeys`;
    return this.request<AccessKeys>("POST", path, params.apiVersion, body, options);
  }

  /** `GET .../namespaces/{namespaceName}/hybridConnections`. */
  async hybridConnectionsListByNamespace(
    params: NamespaceParams & ApiVersionParam,
    options: RequestOptions = {}
  ): Promise<HybridConnectionListResult> {
    const path = `${this.nsPath(params)}/hybridConnections`;
    return this.request<HybridConnectionListResult>("GET", path, params.apiVersion, undefined, options);
  }

  /** `GET .../hybridConnections/{hybridConnectionName}`. */
  async hybridConnectionsGet(
    params: HybridConnectionParams & ApiVersionParam,
    options: RequestOptions = {}
  ): Promise<HybridConnection> {
    return this.request<HybridConnection>("GET", this.hcPath(params), params.apiVersion, undefined, options);
  }

  /** `PUT .../hybridConnections/{hybridConnectionName}`. */
  async hybridConnectionsCreateOrUpdate(
    params: HybridConnectionParams & ApiVersionParam,
    body: HybridConnectionInput,
    options: RequestOptions = {}
  ): Promise<HybridConnection> {
    return this.request<HybridConnection>("PUT", this.hcPath(params), params.apiVersion, body, options);
  }

  /** `DELETE .../hybridConnections/{hybridConnectionName}`. */
  async hybridConnectionsDelete(
    params: HybridConnectionParams & ApiVersionParam,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>("DELETE", this.hcPath(params), params.apiVersion, undefined, options);
  }

  /** `GET .../hybridConnections/{hybridConnectionName}/authorizationRules`. */
  async hybridConnectionsListAuthorizationRules(
    params: HybridConnectionParams & ApiVersionParam,
    options: RequestOptions = {}
  ): Promise<AuthorizationRuleListResult> {
    const path = `${this.hcPath(params)}/authorizationRules`;
    return this.request<AuthorizationRuleListResult>("GET", path, params.apiVersion, undefined, options);
  }

  /** `GET .../hybridConnections/{name}/authorizationRules/{authorizationRuleName}`. */
  async hybridConnectionsGetAuthorizationRule(
    params: HybridConnectionRuleParams & ApiVersionParam,
    options: RequestOptions = {}
  ): Promise<AuthorizationRule> {
    return this.request<AuthorizationRule>("GET", this.hcRulePath(params), params.apiVersion, undefined, options);
  }

  /** `PUT .../hybridConnections/{name}/authorizationRules/{authorizationRuleName}`. */
  async hybridConnectionsCreateOrUpdateAuthorizationRule(
    params: HybridConnectionRuleParams & ApiVersionParam,
    body: AuthorizationRule,
    options: RequestOptions = {}
  ): Promise<AuthorizationRule> {
    return this.request<AuthorizationRule>("PUT", this.hcRulePath(params), params.apiVersion, body, options);
  }

  /** `DELETE .../hybridConnections/{name}/authorizationRules/{authorizationRuleName}`. */
  async hybridConnectionsDeleteAuthorizationRule(
    params: HybridConnectionRuleParams & ApiVersionParam,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>("DELETE", this.hcRulePath(params), params.apiVersion, undefined, options);
  }

  /** `POST .../hybridConnections/{name}/authorizationRules/{authorizationRuleName}/listKeys`. */
  async hybridConnectionsListKeys(
    params: HybridConnectionRuleParams & ApiVersionParam,
    options: RequestOptions = {}
  ): Promise<AccessKeys> {
    const path = `${this.hcRulePath(params)}/listKeys`;
    return this.request<AccessKeys>("POST", path, params.apiVersion, undefined, options);
  }

  /** `POST .../hybridConnections/{name}/authorizationRules/{authorizationRuleName}/regenerateKeys`. */
  async hybridConnectionsRegenerateKeys(
    params: HybridConnectionRuleParams & ApiVersionParam,
    body: RegenerateAccessKeyParameters,
    options: RequestOptions = {}
  ): Promise<AccessKeys> {
    const path = `${this.hcRulePath(params)}/regenerateKeys`;
    return this.request<AccessKeys>("POST", path, params.apiVersion, body, options);
  }

  /** `GET .../namespaces/{namespaceName}/wcfRelays`. */
  async wcfRelaysListByNamespace(
    params: NamespaceParams & ApiVersionParam,
    options: RequestOptions = {}
  ): Promise<WcfRelaysListResult> {
    const path = `${this.nsPath(params)}/wcfRelays`;
    return this.request<WcfRelaysListResult>("GET", path, params.apiVersion, undefined, options);
  }

  /** `GET .../wcfRelays/{relayName}`. */
  async wcfRelaysGet(
    params: WcfRelayParams & ApiVersionParam,
    options: RequestOptions = {}
  ): Promise<WcfRelay> {
    return this.request<WcfRelay>("GET", this.relayPath(params), params.apiVersion, undefined, options);
  }

  /** `PUT .../wcfRelays/{relayName}`. */
  async wcfRelaysCreateOrUpdate(
    params: WcfRelayParams & ApiVersionParam,
    body: WcfRelayInput,
    options: RequestOptions = {}
  ): Promise<WcfRelay> {
    return this.request<WcfRelay>("PUT", this.relayPath(params), params.apiVersion, body, options);
  }

  /** `DELETE .../wcfRelays/{relayName}`. */
  async wcfRelaysDelete(
    params: WcfRelayParams & ApiVersionParam,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>("DELETE", this.relayPath(params), params.apiVersion, undefined, options);
  }

  /** `GET .../wcfRelays/{relayName}/authorizationRules`. */
  async wcfRelaysListAuthorizationRules(
    params: WcfRelayParams & ApiVersionParam,
    options: RequestOptions = {}
  ): Promise<AuthorizationRuleListResult> {
    const path = `${this.relayPath(params)}/authorizationRules`;
    return this.request<AuthorizationRuleListResult>("GET", path, params.apiVersion, undefined, options);
  }

  /** `GET .../wcfRelays/{relayName}/authorizationRules/{authorizationRuleName}`. */
  async wcfRelaysGetAuthorizationRule(
    params: WcfRelayRuleParams & ApiVersionParam,
    options: RequestOptions = {}
  ): Promise<AuthorizationRule> {
    return this.request<AuthorizationRule>("GET", this.relayRulePath(params), params.apiVersion, undefined, options);
  }

  /** `PUT .../wcfRelays/{relayName}/authorizationRules/{authorizationRuleName}`. */
  async wcfRelaysCreateOrUpdateAuthorizationRule(
    params: WcfRelayRuleParams & ApiVersionParam,
    body: AuthorizationRule,
    options: RequestOptions = {}
  ): Promise<AuthorizationRule> {
    return this.request<AuthorizationRule>("PUT", this.relayRulePath(params), params.apiVersion, body, options);
  }

  /** `DELETE .../wcfRelays/{relayName}/authorizationRules/{authorizationRuleName}`. */
  async wcfRelaysDeleteAuthorizationRule(
    params: WcfRelayRuleParams & ApiVersionParam,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>("DELETE", this.relayRulePath(params), params.apiVersion, undefined, options);
  }

  /** `POST .../wcfRelays/{relayName}/authorizationRules/{authorizationRuleName}/listKeys`. */
  async wcfRelaysListKeys(
    params: WcfRelayRuleParams & ApiVersionParam,
    options: RequestOptions = {}
  ): Promise<AccessKeys> {
    const path = `${this.relayRulePath(params)}/listKeys`;
    return this.request<AccessKeys>("POST", path, params.apiVersion, undefined, options);
  }

  /** `POST .../wcfRelays/{relayName}/authorizationRules/{authorizationRuleName}/regenerateKeys`. */
  async wcfRelaysRegenerateKeys(
    params: WcfRelayRuleParams & ApiVersionParam,
    body: RegenerateAccessKeyParameters,
    options: RequestOptions = {}
  ): Promise<AccessKeys> {
    const path = `${this.relayRulePath(params)}/regenerateKeys`;
    return this.request<AccessKeys>("POST", path, params.apiVersion, body, options);
  }

  // ---------------------------------------------------------------- request

  private async request<T>(
    method: string,
    path: string,
    apiVersion: string | undefined,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { "api-version": apiVersion ?? this.apiVersion });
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
