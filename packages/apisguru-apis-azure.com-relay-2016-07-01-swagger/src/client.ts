/**
 * Zero-dependency TypeScript SDK for the Azure Relay Management API
 * (`apisguru-apis-azure.com-relay-2016-07-01-swagger`).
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Relay/CheckNameAvailability",
    operationId: "Namespaces_CheckNameAvailability",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Relay/Namespaces",
    operationId: "Namespaces_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/Namespaces",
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
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/AuthorizationRules",
    operationId: "Namespaces_ListAuthorizationRules",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/AuthorizationRules",
    operationId: "Namespaces_ListPostAuthorizationRules",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}",
    operationId: "Namespaces_DeleteAuthorizationRule",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}",
    operationId: "Namespaces_GetAuthorizationRule",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}",
    operationId: "Namespaces_PostAuthorizationRule",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}",
    operationId: "Namespaces_CreateOrUpdateAuthorizationRule",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}/listKeys",
    operationId: "Namespaces_ListKeys",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}/regenerateKeys",
    operationId: "Namespaces_RegenerateKeys",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/HybridConnections",
    operationId: "HybridConnections_ListByNamespace",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/HybridConnections/{hybridConnectionName}",
    operationId: "HybridConnections_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/HybridConnections/{hybridConnectionName}",
    operationId: "HybridConnections_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/HybridConnections/{hybridConnectionName}",
    operationId: "HybridConnections_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/HybridConnections/{hybridConnectionName}/authorizationRules",
    operationId: "HybridConnections_ListAuthorizationRules",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/HybridConnections/{hybridConnectionName}/authorizationRules",
    operationId: "HybridConnections_ListPostAuthorizationRules",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/HybridConnections/{hybridConnectionName}/authorizationRules/{authorizationRuleName}",
    operationId: "HybridConnections_DeleteAuthorizationRule",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/HybridConnections/{hybridConnectionName}/authorizationRules/{authorizationRuleName}",
    operationId: "HybridConnections_GetAuthorizationRule",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/HybridConnections/{hybridConnectionName}/authorizationRules/{authorizationRuleName}",
    operationId: "HybridConnections_PostAuthorizationRule",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/HybridConnections/{hybridConnectionName}/authorizationRules/{authorizationRuleName}",
    operationId: "HybridConnections_CreateOrUpdateAuthorizationRule",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/HybridConnections/{hybridConnectionName}/authorizationRules/{authorizationRuleName}/ListKeys",
    operationId: "HybridConnections_ListKeys",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/HybridConnections/{hybridConnectionName}/authorizationRules/{authorizationRuleName}/regenerateKeys",
    operationId: "HybridConnections_RegenerateKeys",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/WcfRelays",
    operationId: "WCFRelays_ListByNamespace",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/WcfRelays/{relayName}",
    operationId: "WCFRelays_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/WcfRelays/{relayName}",
    operationId: "WCFRelays_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/WcfRelays/{relayName}",
    operationId: "WCFRelays_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/WcfRelays/{relayName}/authorizationRules",
    operationId: "WCFRelays_ListAuthorizationRules",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/WcfRelays/{relayName}/authorizationRules",
    operationId: "WCFRelays_ListPostAuthorizationRules",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/WcfRelays/{relayName}/authorizationRules/{authorizationRuleName}",
    operationId: "WCFRelays_DeleteAuthorizationRule",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/WcfRelays/{relayName}/authorizationRules/{authorizationRuleName}",
    operationId: "WCFRelays_GetAuthorizationRule",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/WcfRelays/{relayName}/authorizationRules/{authorizationRuleName}",
    operationId: "WCFRelays_PostAuthorizationRule",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/WcfRelays/{relayName}/authorizationRules/{authorizationRuleName}",
    operationId: "WCFRelays_CreateOrUpdateAuthorizationRule",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/WcfRelays/{relayName}/authorizationRules/{authorizationRuleName}/ListKeys",
    operationId: "WCFRelays_ListKeys",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/WcfRelays/{relayName}/authorizationRules/{authorizationRuleName}/regenerateKeys",
    operationId: "WCFRelays_RegenerateKeys",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** An EventHub/Relay REST API operation. */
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
  readonly value?: readonly Operation[];
  readonly nextLink?: string;
}

/** Name availability request body. */
export interface CheckNameAvailability {
  readonly name: string;
}

/** Reason a namespace name is unavailable. */
export type UnavailableReason =
  | "None"
  | "InvalidName"
  | "SubscriptionIsDisabled"
  | "NameInUse"
  | "NameInLockdown"
  | "TooManyNamespaceInCurrentSubscription";

/** Name availability response. */
export interface CheckNameAvailabilityResult {
  readonly nameAvailable?: boolean;
  readonly reason?: UnavailableReason;
  readonly message?: string;
}

/** Shared Azure resource envelope. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** A tracked Azure resource. */
export interface TrackedResource extends Resource {
  readonly location: string;
  readonly tags?: Record<string, string>;
}

/** Namespace SKU. */
export interface Sku {
  readonly name: "Standard";
  readonly tier: "Standard";
}

/** Mutable namespace properties. */
export interface RelayNamespaceProperties {
  readonly createdAt?: string;
  readonly updatedAt?: string;
  readonly metricId?: string;
  readonly provisioningState?: string;
  readonly serviceBusEndpoint?: string;
}

/** Description of a Relay namespace. */
export interface RelayNamespace extends TrackedResource {
  readonly sku?: Sku;
  readonly properties?: RelayNamespaceProperties;
}

/** Namespace update payload. */
export interface RelayNamespaceUpdateParameter {
  readonly tags?: Record<string, string>;
  readonly sku?: Sku;
}

/** Paged namespace listing. */
export interface RelayNamespaceListResult {
  readonly value?: readonly RelayNamespace[];
  readonly nextLink?: string;
}

/** Rights granted by an authorization rule. */
export type AccessRights = "Manage" | "Send" | "Listen";

/** Authorization rule properties. */
export interface AuthorizationRuleProperties {
  readonly rights: readonly AccessRights[];
}

/** Description of an authorization rule. */
export interface AuthorizationRule extends Resource {
  readonly properties: AuthorizationRuleProperties;
}

/** Paged authorization rule listing. */
export interface AuthorizationRuleListResult {
  readonly value?: readonly AuthorizationRule[];
  readonly nextLink?: string;
}

/** Namespace/relay connection string bundle. */
export interface AuthorizationRuleKeys {
  readonly keyName?: string;
  readonly primaryKey?: string;
  readonly secondaryKey?: string;
  readonly primaryConnectionString?: string;
  readonly secondaryConnectionString?: string;
}

/** Key regeneration payload. */
export interface RegenerateKeysParameters {
  readonly policyKey?: "PrimaryKey" | "SecondaryKey";
}

/** Mutable hybrid connection properties. */
export interface HybridConnectionProperties {
  readonly createdAt?: string;
  readonly updatedAt?: string;
  readonly listenerCount?: number;
  readonly requiresClientAuthorization?: boolean;
  readonly userMetadata?: string;
}

/** Description of a hybrid connection. */
export interface HybridConnection extends Resource {
  readonly properties?: HybridConnectionProperties;
}

/** Paged hybrid connection listing. */
export interface HybridConnectionListResult {
  readonly value?: readonly HybridConnection[];
  readonly nextLink?: string;
}

/** Relay type of a WCF relay. */
export type Relaytype = "NetTcp" | "Http";

/** Mutable WCF relay properties. */
export interface WcfRelayProperties {
  readonly createdAt?: string;
  readonly updatedAt?: string;
  readonly isDynamic?: boolean;
  readonly listenerCount?: number;
  readonly relayType?: Relaytype;
  readonly requiresClientAuthorization?: boolean;
  readonly requiresTransportSecurity?: boolean;
  readonly userMetadata?: string;
}

/** Description of a WCF relay. */
export interface WcfRelay extends Resource {
  readonly properties?: WcfRelayProperties;
}

/** Paged WCF relay listing. */
export interface WcfRelaysListResult {
  readonly value?: readonly WcfRelay[];
  readonly nextLink?: string;
}

/** Relay service error response. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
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

/** Parameters identifying a namespace. */
export interface NamespaceParams {
  readonly resourceGroupName: string;
  readonly namespaceName: string;
}

/** Parameters identifying an authorization rule. */
export interface AuthorizationRuleParams extends NamespaceParams {
  readonly authorizationRuleName: string;
}

/** Parameters identifying a hybrid connection. */
export interface HybridConnectionParams extends NamespaceParams {
  readonly hybridConnectionName: string;
}

/** Parameters identifying a hybrid connection authorization rule. */
export interface HybridConnectionRuleParams extends HybridConnectionParams {
  readonly authorizationRuleName: string;
}

/** Parameters identifying a WCF relay. */
export interface WcfRelayParams extends NamespaceParams {
  readonly relayName: string;
}

/** Parameters identifying a WCF relay authorization rule. */
export interface WcfRelayRuleParams extends WcfRelayParams {
  readonly authorizationRuleName: string;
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
const DEFAULT_API_VERSION = "2016-07-01";
const SUB = "/subscriptions/{subscriptionId}";
const NS = `${SUB}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}`;
const HC = `${NS}/HybridConnections/{hybridConnectionName}`;
const WR = `${NS}/WcfRelays/{relayName}`;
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
 * Typed client for the Azure Relay Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN, subscriptionId });
 * const namespaces = await client.listNamespaces();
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
      const value =
        key === "subscriptionId" && pathParams[key] === undefined ? this.subscriptionId : pathParams[key];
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

  // ---------------------------------------------------------------- operations

  /** `GET /providers/Microsoft.Relay/operations` */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>("GET", "/providers/Microsoft.Relay/operations", {}, undefined, options);
  }

  // ---------------------------------------------------------------- namespaces

  /** `POST .../CheckNameAvailability` */
  async checkNameAvailability(
    body: CheckNameAvailability,
    options: RequestOptions = {}
  ): Promise<CheckNameAvailabilityResult> {
    return this.request<CheckNameAvailabilityResult>(
      "POST",
      `${SUB}/providers/Microsoft.Relay/CheckNameAvailability`,
      {},
      body,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Relay/Namespaces` */
  async listNamespaces(options: RequestOptions = {}): Promise<RelayNamespaceListResult> {
    return this.request<RelayNamespaceListResult>(
      "GET",
      `${SUB}/providers/Microsoft.Relay/Namespaces`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../Namespaces` */
  async listNamespacesByResourceGroup(
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<RelayNamespaceListResult> {
    return this.request<RelayNamespaceListResult>(
      "GET",
      `${SUB}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/Namespaces`,
      { resourceGroupName },
      undefined,
      options
    );
  }

  /** `GET .../namespaces/{namespaceName}` */
  async getNamespace(params: NamespaceParams, options: RequestOptions = {}): Promise<RelayNamespace> {
    return this.request<RelayNamespace>("GET", NS, { ...params }, undefined, options);
  }

  /** `PUT .../namespaces/{namespaceName}` */
  async createOrUpdateNamespace(
    params: NamespaceParams,
    body: RelayNamespace,
    options: RequestOptions = {}
  ): Promise<RelayNamespace> {
    return this.request<RelayNamespace>("PUT", NS, { ...params }, body, options);
  }

  /** `PATCH .../namespaces/{namespaceName}` */
  async updateNamespace(
    params: NamespaceParams,
    body: RelayNamespaceUpdateParameter,
    options: RequestOptions = {}
  ): Promise<RelayNamespace> {
    return this.request<RelayNamespace>("PATCH", NS, { ...params }, body, options);
  }

  /** `DELETE .../namespaces/{namespaceName}` */
  async deleteNamespace(params: NamespaceParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", NS, { ...params }, undefined, options);
  }

  // ------------------------------------------------- namespace authorization

  /** `GET .../namespaces/{namespaceName}/AuthorizationRules` */
  async listNamespaceAuthorizationRules(
    params: NamespaceParams,
    options: RequestOptions = {}
  ): Promise<AuthorizationRuleListResult> {
    return this.request<AuthorizationRuleListResult>(
      "GET",
      `${NS}/AuthorizationRules`,
      { ...params },
      undefined,
      options
    );
  }

  /** `POST .../namespaces/{namespaceName}/AuthorizationRules` */
  async postNamespaceAuthorizationRules(
    params: NamespaceParams,
    options: RequestOptions = {}
  ): Promise<AuthorizationRuleListResult> {
    return this.request<AuthorizationRuleListResult>(
      "POST",
      `${NS}/AuthorizationRules`,
      { ...params },
      undefined,
      options
    );
  }

  /** `GET .../AuthorizationRules/{authorizationRuleName}` */
  async getNamespaceAuthorizationRule(
    params: AuthorizationRuleParams,
    options: RequestOptions = {}
  ): Promise<AuthorizationRule> {
    return this.request<AuthorizationRule>(
      "GET",
      `${NS}/AuthorizationRules/{authorizationRuleName}`,
      { ...params },
      undefined,
      options
    );
  }

  /** `POST .../AuthorizationRules/{authorizationRuleName}` */
  async postNamespaceAuthorizationRule(
    params: AuthorizationRuleParams,
    options: RequestOptions = {}
  ): Promise<AuthorizationRule> {
    return this.request<AuthorizationRule>(
      "POST",
      `${NS}/AuthorizationRules/{authorizationRuleName}`,
      { ...params },
      undefined,
      options
    );
  }

  /** `PUT .../AuthorizationRules/{authorizationRuleName}` */
  async createOrUpdateNamespaceAuthorizationRule(
    params: AuthorizationRuleParams,
    body: AuthorizationRule,
    options: RequestOptions = {}
  ): Promise<AuthorizationRule> {
    return this.request<AuthorizationRule>(
      "PUT",
      `${NS}/AuthorizationRules/{authorizationRuleName}`,
      { ...params },
      body,
      options
    );
  }

  /** `DELETE .../AuthorizationRules/{authorizationRuleName}` */
  async deleteNamespaceAuthorizationRule(
    params: AuthorizationRuleParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      `${NS}/AuthorizationRules/{authorizationRuleName}`,
      { ...params },
      undefined,
      options
    );
  }

  /** `POST .../AuthorizationRules/{authorizationRuleName}/listKeys` */
  async listNamespaceKeys(
    params: AuthorizationRuleParams,
    options: RequestOptions = {}
  ): Promise<AuthorizationRuleKeys> {
    return this.request<AuthorizationRuleKeys>(
      "POST",
      `${NS}/AuthorizationRules/{authorizationRuleName}/listKeys`,
      { ...params },
      undefined,
      options
    );
  }

  /** `POST .../AuthorizationRules/{authorizationRuleName}/regenerateKeys` */
  async regenerateNamespaceKeys(
    params: AuthorizationRuleParams,
    body: RegenerateKeysParameters,
    options: RequestOptions = {}
  ): Promise<AuthorizationRuleKeys> {
    return this.request<AuthorizationRuleKeys>(
      "POST",
      `${NS}/AuthorizationRules/{authorizationRuleName}/regenerateKeys`,
      { ...params },
      body,
      options
    );
  }

  // ------------------------------------------------------- hybrid connections

  /** `GET .../HybridConnections` */
  async listHybridConnections(
    params: NamespaceParams,
    options: RequestOptions = {}
  ): Promise<HybridConnectionListResult> {
    return this.request<HybridConnectionListResult>(
      "GET",
      `${NS}/HybridConnections`,
      { ...params },
      undefined,
      options
    );
  }

  /** `GET .../HybridConnections/{hybridConnectionName}` */
  async getHybridConnection(
    params: HybridConnectionParams,
    options: RequestOptions = {}
  ): Promise<HybridConnection> {
    return this.request<HybridConnection>("GET", HC, { ...params }, undefined, options);
  }

  /** `PUT .../HybridConnections/{hybridConnectionName}` */
  async createOrUpdateHybridConnection(
    params: HybridConnectionParams,
    body: HybridConnection,
    options: RequestOptions = {}
  ): Promise<HybridConnection> {
    return this.request<HybridConnection>("PUT", HC, { ...params }, body, options);
  }

  /** `DELETE .../HybridConnections/{hybridConnectionName}` */
  async deleteHybridConnection(params: HybridConnectionParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", HC, { ...params }, undefined, options);
  }

  /** `GET .../HybridConnections/{hybridConnectionName}/authorizationRules` */
  async listHybridConnectionAuthorizationRules(
    params: HybridConnectionParams,
    options: RequestOptions = {}
  ): Promise<AuthorizationRuleListResult> {
    return this.request<AuthorizationRuleListResult>(
      "GET",
      `${HC}/authorizationRules`,
      { ...params },
      undefined,
      options
    );
  }

  /** `POST .../HybridConnections/{hybridConnectionName}/authorizationRules` */
  async postHybridConnectionAuthorizationRules(
    params: HybridConnectionParams,
    options: RequestOptions = {}
  ): Promise<AuthorizationRuleListResult> {
    return this.request<AuthorizationRuleListResult>(
      "POST",
      `${HC}/authorizationRules`,
      { ...params },
      undefined,
      options
    );
  }

  /** `GET .../authorizationRules/{authorizationRuleName}` */
  async getHybridConnectionAuthorizationRule(
    params: HybridConnectionRuleParams,
    options: RequestOptions = {}
  ): Promise<AuthorizationRule> {
    return this.request<AuthorizationRule>(
      "GET",
      `${HC}/authorizationRules/{authorizationRuleName}`,
      { ...params },
      undefined,
      options
    );
  }

  /** `POST .../authorizationRules/{authorizationRuleName}` */
  async postHybridConnectionAuthorizationRule(
    params: HybridConnectionRuleParams,
    options: RequestOptions = {}
  ): Promise<AuthorizationRule> {
    return this.request<AuthorizationRule>(
      "POST",
      `${HC}/authorizationRules/{authorizationRuleName}`,
      { ...params },
      undefined,
      options
    );
  }

  /** `PUT .../authorizationRules/{authorizationRuleName}` */
  async createOrUpdateHybridConnectionAuthorizationRule(
    params: HybridConnectionRuleParams,
    body: AuthorizationRule,
    options: RequestOptions = {}
  ): Promise<AuthorizationRule> {
    return this.request<AuthorizationRule>(
      "PUT",
      `${HC}/authorizationRules/{authorizationRuleName}`,
      { ...params },
      body,
      options
    );
  }

  /** `DELETE .../authorizationRules/{authorizationRuleName}` */
  async deleteHybridConnectionAuthorizationRule(
    params: HybridConnectionRuleParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      `${HC}/authorizationRules/{authorizationRuleName}`,
      { ...params },
      undefined,
      options
    );
  }

  /** `POST .../authorizationRules/{authorizationRuleName}/ListKeys` */
  async listHybridConnectionKeys(
    params: HybridConnectionRuleParams,
    options: RequestOptions = {}
  ): Promise<AuthorizationRuleKeys> {
    return this.request<AuthorizationRuleKeys>(
      "POST",
      `${HC}/authorizationRules/{authorizationRuleName}/ListKeys`,
      { ...params },
      undefined,
      options
    );
  }

  /** `POST .../authorizationRules/{authorizationRuleName}/regenerateKeys` */
  async regenerateHybridConnectionKeys(
    params: HybridConnectionRuleParams,
    body: RegenerateKeysParameters,
    options: RequestOptions = {}
  ): Promise<AuthorizationRuleKeys> {
    return this.request<AuthorizationRuleKeys>(
      "POST",
      `${HC}/authorizationRules/{authorizationRuleName}/regenerateKeys`,
      { ...params },
      body,
      options
    );
  }

  // ------------------------------------------------------------- WCF relays

  /** `GET .../WcfRelays` */
  async listWcfRelays(params: NamespaceParams, options: RequestOptions = {}): Promise<WcfRelaysListResult> {
    return this.request<WcfRelaysListResult>("GET", `${NS}/WcfRelays`, { ...params }, undefined, options);
  }

  /** `GET .../WcfRelays/{relayName}` */
  async getWcfRelay(params: WcfRelayParams, options: RequestOptions = {}): Promise<WcfRelay> {
    return this.request<WcfRelay>("GET", WR, { ...params }, undefined, options);
  }

  /** `PUT .../WcfRelays/{relayName}` */
  async createOrUpdateWcfRelay(
    params: WcfRelayParams,
    body: WcfRelay,
    options: RequestOptions = {}
  ): Promise<WcfRelay> {
    return this.request<WcfRelay>("PUT", WR, { ...params }, body, options);
  }

  /** `DELETE .../WcfRelays/{relayName}` */
  async deleteWcfRelay(params: WcfRelayParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", WR, { ...params }, undefined, options);
  }

  /** `GET .../WcfRelays/{relayName}/authorizationRules` */
  async listWcfRelayAuthorizationRules(
    params: WcfRelayParams,
    options: RequestOptions = {}
  ): Promise<AuthorizationRuleListResult> {
    return this.request<AuthorizationRuleListResult>(
      "GET",
      `${WR}/authorizationRules`,
      { ...params },
      undefined,
      options
    );
  }

  /** `POST .../WcfRelays/{relayName}/authorizationRules` */
  async postWcfRelayAuthorizationRules(
    params: WcfRelayParams,
    options: RequestOptions = {}
  ): Promise<AuthorizationRuleListResult> {
    return this.request<AuthorizationRuleListResult>(
      "POST",
      `${WR}/authorizationRules`,
      { ...params },
      undefined,
      options
    );
  }

  /** `GET .../authorizationRules/{authorizationRuleName}` */
  async getWcfRelayAuthorizationRule(
    params: WcfRelayRuleParams,
    options: RequestOptions = {}
  ): Promise<AuthorizationRule> {
    return this.request<AuthorizationRule>(
      "GET",
      `${WR}/authorizationRules/{authorizationRuleName}`,
      { ...params },
      undefined,
      options
    );
  }

  /** `POST .../authorizationRules/{authorizationRuleName}` */
  async postWcfRelayAuthorizationRule(
    params: WcfRelayRuleParams,
    options: RequestOptions = {}
  ): Promise<AuthorizationRule> {
    return this.request<AuthorizationRule>(
      "POST",
      `${WR}/authorizationRules/{authorizationRuleName}`,
      { ...params },
      undefined,
      options
    );
  }

  /** `PUT .../authorizationRules/{authorizationRuleName}` */
  async createOrUpdateWcfRelayAuthorizationRule(
    params: WcfRelayRuleParams,
    body: AuthorizationRule,
    options: RequestOptions = {}
  ): Promise<AuthorizationRule> {
    return this.request<AuthorizationRule>(
      "PUT",
      `${WR}/authorizationRules/{authorizationRuleName}`,
      { ...params },
      body,
      options
    );
  }

  /** `DELETE .../authorizationRules/{authorizationRuleName}` */
  async deleteWcfRelayAuthorizationRule(params: WcfRelayRuleParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      `${WR}/authorizationRules/{authorizationRuleName}`,
      { ...params },
      undefined,
      options
    );
  }

  /** `POST .../authorizationRules/{authorizationRuleName}/ListKeys` */
  async listWcfRelayKeys(params: WcfRelayRuleParams, options: RequestOptions = {}): Promise<AuthorizationRuleKeys> {
    return this.request<AuthorizationRuleKeys>(
      "POST",
      `${WR}/authorizationRules/{authorizationRuleName}/ListKeys`,
      { ...params },
      undefined,
      options
    );
  }

  /** `POST .../authorizationRules/{authorizationRuleName}/regenerateKeys` */
  async regenerateWcfRelayKeys(
    params: WcfRelayRuleParams,
    body: RegenerateKeysParameters,
    options: RequestOptions = {}
  ): Promise<AuthorizationRuleKeys> {
    return this.request<AuthorizationRuleKeys>(
      "POST",
      `${WR}/authorizationRules/{authorizationRuleName}/regenerateKeys`,
      { ...params },
      body,
      options
    );
  }

  // ---------------------------------------------------------------- transport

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
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      "api-version": options.apiVersion ?? this.apiVersion,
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
