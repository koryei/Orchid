/**
 * Zero-dependency TypeScript SDK for the Azure Service Bus management API
 * (`apisguru-apis-azure.com-servicebus-2017-04-01-swagger`).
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
  { method: "GET", path: "/providers/Microsoft.ServiceBus/operations", operationId: "Operations_List" },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceBus/CheckNameAvailability",
    operationId: "Namespaces_CheckNameAvailability",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceBus/namespaces",
    operationId: "Namespaces_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceBus/premiumMessagingRegions",
    operationId: "PremiumMessagingRegions_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceBus/sku/{sku}/regions",
    operationId: "Regions_ListBySku",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces",
    operationId: "Namespaces_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}",
    operationId: "Namespaces_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}",
    operationId: "Namespaces_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}",
    operationId: "Namespaces_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}",
    operationId: "Namespaces_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/AuthorizationRules",
    operationId: "Namespaces_ListAuthorizationRules",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}",
    operationId: "Namespaces_DeleteAuthorizationRule",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}",
    operationId: "Namespaces_GetAuthorizationRule",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}",
    operationId: "Namespaces_CreateOrUpdateAuthorizationRule",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}/listKeys",
    operationId: "Namespaces_ListKeys",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}/regenerateKeys",
    operationId: "Namespaces_RegenerateKeys",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/disasterRecoveryConfigs",
    operationId: "DisasterRecoveryConfigs_List",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/disasterRecoveryConfigs/CheckNameAvailability",
    operationId: "DisasterRecoveryConfigs_CheckNameAvailability",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/disasterRecoveryConfigs/{alias}",
    operationId: "DisasterRecoveryConfigs_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/disasterRecoveryConfigs/{alias}",
    operationId: "DisasterRecoveryConfigs_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/disasterRecoveryConfigs/{alias}",
    operationId: "DisasterRecoveryConfigs_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/disasterRecoveryConfigs/{alias}/AuthorizationRules",
    operationId: "DisasterRecoveryConfigs_ListAuthorizationRules",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/disasterRecoveryConfigs/{alias}/AuthorizationRules/{authorizationRuleName}",
    operationId: "DisasterRecoveryConfigs_GetAuthorizationRule",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/disasterRecoveryConfigs/{alias}/AuthorizationRules/{authorizationRuleName}/listKeys",
    operationId: "DisasterRecoveryConfigs_ListKeys",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/disasterRecoveryConfigs/{alias}/breakPairing",
    operationId: "DisasterRecoveryConfigs_BreakPairing",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/disasterRecoveryConfigs/{alias}/failover",
    operationId: "DisasterRecoveryConfigs_FailOver",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/eventhubs",
    operationId: "EventHubs_ListByNamespace",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/migrate",
    operationId: "Namespaces_Migrate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/migrationConfigurations",
    operationId: "MigrationConfigs_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/migrationConfigurations/{configName}",
    operationId: "MigrationConfigs_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/migrationConfigurations/{configName}",
    operationId: "MigrationConfigs_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/migrationConfigurations/{configName}",
    operationId: "MigrationConfigs_CreateAndStartMigration",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/migrationConfigurations/{configName}/revert",
    operationId: "MigrationConfigs_Revert",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/migrationConfigurations/{configName}/upgrade",
    operationId: "MigrationConfigs_CompleteMigration",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/networkRuleSets",
    operationId: "Namespaces_ListNetworkRuleSets",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/networkRuleSets/default",
    operationId: "Namespaces_GetNetworkRuleSet",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/networkRuleSets/default",
    operationId: "Namespaces_CreateOrUpdateNetworkRuleSet",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/queues",
    operationId: "Queues_ListByNamespace",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/queues/{queueName}",
    operationId: "Queues_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/queues/{queueName}",
    operationId: "Queues_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/queues/{queueName}",
    operationId: "Queues_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/queues/{queueName}/authorizationRules",
    operationId: "Queues_ListAuthorizationRules",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/queues/{queueName}/authorizationRules/{authorizationRuleName}",
    operationId: "Queues_DeleteAuthorizationRule",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/queues/{queueName}/authorizationRules/{authorizationRuleName}",
    operationId: "Queues_GetAuthorizationRule",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/queues/{queueName}/authorizationRules/{authorizationRuleName}",
    operationId: "Queues_CreateOrUpdateAuthorizationRule",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/queues/{queueName}/authorizationRules/{authorizationRuleName}/ListKeys",
    operationId: "Queues_ListKeys",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/queues/{queueName}/authorizationRules/{authorizationRuleName}/regenerateKeys",
    operationId: "Queues_RegenerateKeys",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/topics",
    operationId: "Topics_ListByNamespace",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/topics/{topicName}",
    operationId: "Topics_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/topics/{topicName}",
    operationId: "Topics_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/topics/{topicName}",
    operationId: "Topics_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/topics/{topicName}/authorizationRules",
    operationId: "Topics_ListAuthorizationRules",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/topics/{topicName}/authorizationRules/{authorizationRuleName}",
    operationId: "Topics_DeleteAuthorizationRule",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/topics/{topicName}/authorizationRules/{authorizationRuleName}",
    operationId: "Topics_GetAuthorizationRule",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/topics/{topicName}/authorizationRules/{authorizationRuleName}",
    operationId: "Topics_CreateOrUpdateAuthorizationRule",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/topics/{topicName}/authorizationRules/{authorizationRuleName}/ListKeys",
    operationId: "Topics_ListKeys",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/topics/{topicName}/authorizationRules/{authorizationRuleName}/regenerateKeys",
    operationId: "Topics_RegenerateKeys",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/topics/{topicName}/subscriptions",
    operationId: "Subscriptions_ListByTopic",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/topics/{topicName}/subscriptions/{subscriptionName}",
    operationId: "Subscriptions_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/topics/{topicName}/subscriptions/{subscriptionName}",
    operationId: "Subscriptions_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/topics/{topicName}/subscriptions/{subscriptionName}",
    operationId: "Subscriptions_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/topics/{topicName}/subscriptions/{subscriptionName}/rules",
    operationId: "Rules_ListBySubscriptions",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/topics/{topicName}/subscriptions/{subscriptionName}/rules/{ruleName}",
    operationId: "Rules_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/topics/{topicName}/subscriptions/{subscriptionName}/rules/{ruleName}",
    operationId: "Rules_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/topics/{topicName}/subscriptions/{subscriptionName}/rules/{ruleName}",
    operationId: "Rules_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON document returned by the management API. */
export type JsonObject = Record<string, unknown>;

/** A paged list payload: `{ value: [...], nextLink?: string }`. */
export interface ListResult<T> {
  readonly value?: readonly T[];
  readonly nextLink?: string;
}

/** Name availability verdict returned by the check-name endpoints. */
export interface NameAvailabilityResult {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: string;
}

/** Keys of a shared access authorization rule. */
export interface AccessKeys {
  readonly aliasPrimaryConnectionString?: string;
  readonly aliasSecondaryConnectionString?: string;
  readonly keyName?: string;
  readonly primaryConnectionString?: string;
  readonly primaryKey?: string;
  readonly secondaryConnectionString?: string;
  readonly secondaryKey?: string;
}

/** Base shape shared by every ARM resource. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Service Bus namespace description. */
export interface SBNamespace extends Resource {
  readonly location?: string;
  readonly tags?: Record<string, string>;
  readonly sku?: JsonObject;
  readonly properties?: JsonObject;
}

/** Migration configuration properties. */
export interface MigrationConfigProperties extends Resource {
  readonly properties?: JsonObject;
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

/** Options shared by the list operations supporting `$skip` and `$top`. */
export interface PagingParams {
  skip?: number;
  top?: number;
  apiVersion?: string;
}

/** Options accepted by `Operations_List`. */
export interface ApiVersionParams {
  apiVersion?: string;
}

/** Options accepted by `Namespaces_CheckNameAvailability`. */
export interface CheckNameAvailabilityParams extends ApiVersionParams {
  subscriptionId: string;
  name: string;
}

/** Options accepted by subscription-scoped list operations. */
export interface SubscriptionParams extends ApiVersionParams {
  subscriptionId: string;
}

/** Options accepted by `Regions_ListBySku`. */
export interface RegionsListBySkuParams extends SubscriptionParams {
  sku: string;
}

/** Options accepted by resource-group-scoped list operations. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Options accepted by namespace-scoped operations. */
export interface NamespaceParams extends ResourceGroupParams {
  namespaceName: string;
}

/** Options accepted by namespace list operations with paging. */
export interface NamespaceListParams extends NamespaceParams, PagingParams {}

/** Options accepted by authorization-rule-scoped namespace operations. */
export interface NamespaceAuthorizationRuleParams extends NamespaceParams {
  authorizationRuleName: string;
}

/** Options accepted by alias (disaster recovery) scoped operations. */
export interface AliasParams extends NamespaceParams {
  alias: string;
}

/** Options accepted by alias authorization rule operations. */
export interface AliasAuthorizationRuleParams extends AliasParams {
  authorizationRuleName: string;
}

/** Options accepted by migration-configuration operations. */
export interface MigrationConfigParams extends NamespaceParams {
  configName: string;
}

/** Options accepted by queue operations. */
export interface QueueParams extends NamespaceParams {
  queueName: string;
}

/** Options accepted by queue list operations with paging. */
export interface QueueListParams extends QueueParams, PagingParams {}

/** Options accepted by queue authorization rule operations. */
export interface QueueAuthorizationRuleParams extends QueueParams {
  authorizationRuleName: string;
}

/** Options accepted by topic operations. */
export interface TopicParams extends NamespaceParams {
  topicName: string;
}

/** Options accepted by topic list operations with paging. */
export interface TopicListParams extends TopicParams, PagingParams {}

/** Options accepted by topic authorization rule operations. */
export interface TopicAuthorizationRuleParams extends TopicParams {
  authorizationRuleName: string;
}

/** Options accepted by subscription (entity) operations. */
export interface EntitySubscriptionParams extends TopicParams {
  subscriptionName: string;
}

/** Options accepted by entity subscription list operations with paging. */
export interface EntitySubscriptionListParams extends EntitySubscriptionParams, PagingParams {}

/** Options accepted by rule operations. */
export interface RuleParams extends EntitySubscriptionParams {
  ruleName: string;
}

/** Options accepted by rule list operations with paging. */
export interface RuleListParams extends EntitySubscriptionParams, PagingParams {}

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

/**
 * Typed client for the Azure Service Bus management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const operations = await client.operationsList();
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

  private static rg(params: ResourceGroupParams): string {
    return `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.ServiceBus/namespaces";
  }

  private static ns(params: NamespaceParams): string {
    return `${OrchidClient.rg(params)}/${encodeSegment(params.namespaceName, "namespaceName")}`;
  }

  private static paging(params: PagingParams): Record<string, QueryValue> {
    return { "$skip": params.skip, "$top": params.top, "api-version": params.apiVersion ?? undefined };
  }

  private version(apiVersion?: string): Record<string, QueryValue> {
    return { "api-version": apiVersion ?? this.apiVersion };
  }

  /** `GET /providers/Microsoft.ServiceBus/operations` — list available ServiceBus RP operations. */
  async operationsList(
    params: ApiVersionParams = {},
    options: RequestOptions = {}
  ): Promise<ListResult<JsonObject>> {
    return this.request("GET", "/providers/Microsoft.ServiceBus/operations", this.version(params.apiVersion), undefined, options);
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.ServiceBus/CheckNameAvailability` */
  async namespacesCheckNameAvailability(
    params: CheckNameAvailabilityParams,
    options: RequestOptions = {}
  ): Promise<NameAvailabilityResult> {
    return this.request(
      "POST",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
        "/providers/Microsoft.ServiceBus/CheckNameAvailability",
      this.version(params.apiVersion),
      { name: params.name },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceBus/namespaces` */
  async namespacesList(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ListResult<SBNamespace>> {
    return this.request(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
        "/providers/Microsoft.ServiceBus/namespaces",
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceBus/premiumMessagingRegions` */
  async premiumMessagingRegionsList(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ListResult<JsonObject>> {
    return this.request(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
        "/providers/Microsoft.ServiceBus/premiumMessagingRegions",
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceBus/sku/{sku}/regions` */
  async regionsListBySku(
    params: RegionsListBySkuParams,
    options: RequestOptions = {}
  ): Promise<ListResult<JsonObject>> {
    return this.request(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
        `/providers/Microsoft.ServiceBus/sku/${encodeSegment(params.sku, "sku")}/regions`,
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces` */
  async namespacesListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ListResult<SBNamespace>> {
    return this.request("GET", OrchidClient.rg(params), this.version(params.apiVersion), undefined, options);
  }

  /** `DELETE .../namespaces/{namespaceName}` */
  async namespacesDelete(
    params: NamespaceParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request("DELETE", OrchidClient.ns(params), this.version(params.apiVersion), undefined, options);
  }

  /** `GET .../namespaces/{namespaceName}` */
  async namespacesGet(
    params: NamespaceParams,
    options: RequestOptions = {}
  ): Promise<SBNamespace> {
    return this.request("GET", OrchidClient.ns(params), this.version(params.apiVersion), undefined, options);
  }

  /** `PATCH .../namespaces/{namespaceName}` */
  async namespacesUpdate(
    params: NamespaceParams,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<SBNamespace> {
    return this.request("PATCH", OrchidClient.ns(params), this.version(params.apiVersion), body, options);
  }

  /** `PUT .../namespaces/{namespaceName}` */
  async namespacesCreateOrUpdate(
    params: NamespaceParams,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<SBNamespace> {
    return this.request("PUT", OrchidClient.ns(params), this.version(params.apiVersion), body, options);
  }

  /** `GET .../namespaces/{namespaceName}/AuthorizationRules` */
  async namespacesListAuthorizationRules(
    params: NamespaceParams,
    options: RequestOptions = {}
  ): Promise<ListResult<JsonObject>> {
    return this.request(
      "GET",
      `${OrchidClient.ns(params)}/AuthorizationRules`,
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `DELETE .../namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}` */
  async namespacesDeleteAuthorizationRule(
    params: NamespaceAuthorizationRuleParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request(
      "DELETE",
      `${OrchidClient.ns(params)}/AuthorizationRules/${encodeSegment(params.authorizationRuleName, "authorizationRuleName")}`,
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}` */
  async namespacesGetAuthorizationRule(
    params: NamespaceAuthorizationRuleParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "GET",
      `${OrchidClient.ns(params)}/AuthorizationRules/${encodeSegment(params.authorizationRuleName, "authorizationRuleName")}`,
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `PUT .../namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}` */
  async namespacesCreateOrUpdateAuthorizationRule(
    params: NamespaceAuthorizationRuleParams,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "PUT",
      `${OrchidClient.ns(params)}/AuthorizationRules/${encodeSegment(params.authorizationRuleName, "authorizationRuleName")}`,
      this.version(params.apiVersion),
      body,
      options
    );
  }

  /** `POST .../namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}/listKeys` */
  async namespacesListKeys(
    params: NamespaceAuthorizationRuleParams,
    options: RequestOptions = {}
  ): Promise<AccessKeys> {
    return this.request(
      "POST",
      `${OrchidClient.ns(params)}/AuthorizationRules/${encodeSegment(params.authorizationRuleName, "authorizationRuleName")}/listKeys`,
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `POST .../namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}/regenerateKeys` */
  async namespacesRegenerateKeys(
    params: NamespaceAuthorizationRuleParams,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<AccessKeys> {
    return this.request(
      "POST",
      `${OrchidClient.ns(params)}/AuthorizationRules/${encodeSegment(params.authorizationRuleName, "authorizationRuleName")}/regenerateKeys`,
      this.version(params.apiVersion),
      body,
      options
    );
  }

  /** `GET .../namespaces/{namespaceName}/disasterRecoveryConfigs` */
  async disasterRecoveryConfigsList(
    params: NamespaceParams,
    options: RequestOptions = {}
  ): Promise<ListResult<JsonObject>> {
    return this.request(
      "GET",
      `${OrchidClient.ns(params)}/disasterRecoveryConfigs`,
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `POST .../namespaces/{namespaceName}/disasterRecoveryConfigs/CheckNameAvailability` */
  async disasterRecoveryConfigsCheckNameAvailability(
    params: NamespaceParams & { name: string },
    options: RequestOptions = {}
  ): Promise<NameAvailabilityResult> {
    return this.request(
      "POST",
      `${OrchidClient.ns(params)}/disasterRecoveryConfigs/CheckNameAvailability`,
      this.version(params.apiVersion),
      { name: params.name },
      options
    );
  }

  /** `DELETE .../namespaces/{namespaceName}/disasterRecoveryConfigs/{alias}` */
  async disasterRecoveryConfigsDelete(
    params: AliasParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request(
      "DELETE",
      `${OrchidClient.ns(params)}/disasterRecoveryConfigs/${encodeSegment(params.alias, "alias")}`,
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../namespaces/{namespaceName}/disasterRecoveryConfigs/{alias}` */
  async disasterRecoveryConfigsGet(
    params: AliasParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "GET",
      `${OrchidClient.ns(params)}/disasterRecoveryConfigs/${encodeSegment(params.alias, "alias")}`,
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `PUT .../namespaces/{namespaceName}/disasterRecoveryConfigs/{alias}` */
  async disasterRecoveryConfigsCreateOrUpdate(
    params: AliasParams,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "PUT",
      `${OrchidClient.ns(params)}/disasterRecoveryConfigs/${encodeSegment(params.alias, "alias")}`,
      this.version(params.apiVersion),
      body,
      options
    );
  }

  /** `GET .../disasterRecoveryConfigs/{alias}/AuthorizationRules` */
  async disasterRecoveryConfigsListAuthorizationRules(
    params: AliasParams,
    options: RequestOptions = {}
  ): Promise<ListResult<JsonObject>> {
    return this.request(
      "GET",
      `${OrchidClient.ns(params)}/disasterRecoveryConfigs/${encodeSegment(params.alias, "alias")}/AuthorizationRules`,
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../disasterRecoveryConfigs/{alias}/AuthorizationRules/{authorizationRuleName}` */
  async disasterRecoveryConfigsGetAuthorizationRule(
    params: AliasAuthorizationRuleParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "GET",
      `${OrchidClient.ns(params)}/disasterRecoveryConfigs/${encodeSegment(params.alias, "alias")}` +
        `/AuthorizationRules/${encodeSegment(params.authorizationRuleName, "authorizationRuleName")}`,
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `POST .../disasterRecoveryConfigs/{alias}/AuthorizationRules/{authorizationRuleName}/listKeys` */
  async disasterRecoveryConfigsListKeys(
    params: AliasAuthorizationRuleParams,
    options: RequestOptions = {}
  ): Promise<AccessKeys> {
    return this.request(
      "POST",
      `${OrchidClient.ns(params)}/disasterRecoveryConfigs/${encodeSegment(params.alias, "alias")}` +
        `/AuthorizationRules/${encodeSegment(params.authorizationRuleName, "authorizationRuleName")}/listKeys`,
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `POST .../disasterRecoveryConfigs/{alias}/breakPairing` */
  async disasterRecoveryConfigsBreakPairing(
    params: AliasParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request(
      "POST",
      `${OrchidClient.ns(params)}/disasterRecoveryConfigs/${encodeSegment(params.alias, "alias")}/breakPairing`,
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `POST .../disasterRecoveryConfigs/{alias}/failover` */
  async disasterRecoveryConfigsFailOver(
    params: AliasParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request(
      "POST",
      `${OrchidClient.ns(params)}/disasterRecoveryConfigs/${encodeSegment(params.alias, "alias")}/failover`,
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../namespaces/{namespaceName}/eventhubs` */
  async eventHubsListByNamespace(
    params: NamespaceParams,
    options: RequestOptions = {}
  ): Promise<ListResult<JsonObject>> {
    return this.request(
      "GET",
      `${OrchidClient.ns(params)}/eventhubs`,
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `POST .../namespaces/{namespaceName}/migrate` */
  async namespacesMigrate(
    params: NamespaceParams,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request(
      "POST",
      `${OrchidClient.ns(params)}/migrate`,
      this.version(params.apiVersion),
      body,
      options
    );
  }

  /** `GET .../namespaces/{namespaceName}/migrationConfigurations` */
  async migrationConfigsList(
    params: NamespaceParams,
    options: RequestOptions = {}
  ): Promise<ListResult<MigrationConfigProperties>> {
    return this.request(
      "GET",
      `${OrchidClient.ns(params)}/migrationConfigurations`,
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `DELETE .../migrationConfigurations/{configName}` */
  async migrationConfigsDelete(
    params: MigrationConfigParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request(
      "DELETE",
      `${OrchidClient.ns(params)}/migrationConfigurations/${encodeSegment(params.configName, "configName")}`,
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../migrationConfigurations/{configName}` */
  async migrationConfigsGet(
    params: MigrationConfigParams,
    options: RequestOptions = {}
  ): Promise<MigrationConfigProperties> {
    return this.request(
      "GET",
      `${OrchidClient.ns(params)}/migrationConfigurations/${encodeSegment(params.configName, "configName")}`,
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `PUT .../migrationConfigurations/{configName}` */
  async migrationConfigsCreateAndStartMigration(
    params: MigrationConfigParams,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<MigrationConfigProperties> {
    return this.request(
      "PUT",
      `${OrchidClient.ns(params)}/migrationConfigurations/${encodeSegment(params.configName, "configName")}`,
      this.version(params.apiVersion),
      body,
      options
    );
  }

  /** `POST .../migrationConfigurations/{configName}/revert` */
  async migrationConfigsRevert(
    params: MigrationConfigParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request(
      "POST",
      `${OrchidClient.ns(params)}/migrationConfigurations/${encodeSegment(params.configName, "configName")}/revert`,
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `POST .../migrationConfigurations/{configName}/upgrade` */
  async migrationConfigsCompleteMigration(
    params: MigrationConfigParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request(
      "POST",
      `${OrchidClient.ns(params)}/migrationConfigurations/${encodeSegment(params.configName, "configName")}/upgrade`,
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../namespaces/{namespaceName}/networkRuleSets` */
  async namespacesListNetworkRuleSets(
    params: NamespaceParams,
    options: RequestOptions = {}
  ): Promise<ListResult<JsonObject>> {
    return this.request(
      "GET",
      `${OrchidClient.ns(params)}/networkRuleSets`,
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../namespaces/{namespaceName}/networkRuleSets/default` */
  async namespacesGetNetworkRuleSet(
    params: NamespaceParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "GET",
      `${OrchidClient.ns(params)}/networkRuleSets/default`,
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `PUT .../namespaces/{namespaceName}/networkRuleSets/default` */
  async namespacesCreateOrUpdateNetworkRuleSet(
    params: NamespaceParams,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "PUT",
      `${OrchidClient.ns(params)}/networkRuleSets/default`,
      this.version(params.apiVersion),
      body,
      options
    );
  }

  /** `GET .../namespaces/{namespaceName}/queues` */
  async queuesListByNamespace(
    params: NamespaceListParams,
    options: RequestOptions = {}
  ): Promise<ListResult<JsonObject>> {
    return this.request(
      "GET",
      `${OrchidClient.ns(params)}/queues`,
      { ...this.version(params.apiVersion), ...OrchidClient.paging(params) },
      undefined,
      options
    );
  }

  /** `DELETE .../namespaces/{namespaceName}/queues/{queueName}` */
  async queuesDelete(params: QueueParams, options: RequestOptions = {}): Promise<undefined> {
    return this.request(
      "DELETE",
      `${OrchidClient.ns(params)}/queues/${encodeSegment(params.queueName, "queueName")}`,
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../namespaces/{namespaceName}/queues/{queueName}` */
  async queuesGet(params: QueueParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request(
      "GET",
      `${OrchidClient.ns(params)}/queues/${encodeSegment(params.queueName, "queueName")}`,
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `PUT .../namespaces/{namespaceName}/queues/{queueName}` */
  async queuesCreateOrUpdate(
    params: QueueParams,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "PUT",
      `${OrchidClient.ns(params)}/queues/${encodeSegment(params.queueName, "queueName")}`,
      this.version(params.apiVersion),
      body,
      options
    );
  }

  /** `GET .../queues/{queueName}/authorizationRules` */
  async queuesListAuthorizationRules(
    params: QueueParams,
    options: RequestOptions = {}
  ): Promise<ListResult<JsonObject>> {
    return this.request(
      "GET",
      `${OrchidClient.ns(params)}/queues/${encodeSegment(params.queueName, "queueName")}/authorizationRules`,
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `DELETE .../queues/{queueName}/authorizationRules/{authorizationRuleName}` */
  async queuesDeleteAuthorizationRule(
    params: QueueAuthorizationRuleParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request(
      "DELETE",
      `${OrchidClient.ns(params)}/queues/${encodeSegment(params.queueName, "queueName")}` +
        `/authorizationRules/${encodeSegment(params.authorizationRuleName, "authorizationRuleName")}`,
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../queues/{queueName}/authorizationRules/{authorizationRuleName}` */
  async queuesGetAuthorizationRule(
    params: QueueAuthorizationRuleParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "GET",
      `${OrchidClient.ns(params)}/queues/${encodeSegment(params.queueName, "queueName")}` +
        `/authorizationRules/${encodeSegment(params.authorizationRuleName, "authorizationRuleName")}`,
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `PUT .../queues/{queueName}/authorizationRules/{authorizationRuleName}` */
  async queuesCreateOrUpdateAuthorizationRule(
    params: QueueAuthorizationRuleParams,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "PUT",
      `${OrchidClient.ns(params)}/queues/${encodeSegment(params.queueName, "queueName")}` +
        `/authorizationRules/${encodeSegment(params.authorizationRuleName, "authorizationRuleName")}`,
      this.version(params.apiVersion),
      body,
      options
    );
  }

  /** `POST .../queues/{queueName}/authorizationRules/{authorizationRuleName}/ListKeys` */
  async queuesListKeys(
    params: QueueAuthorizationRuleParams,
    options: RequestOptions = {}
  ): Promise<AccessKeys> {
    return this.request(
      "POST",
      `${OrchidClient.ns(params)}/queues/${encodeSegment(params.queueName, "queueName")}` +
        `/authorizationRules/${encodeSegment(params.authorizationRuleName, "authorizationRuleName")}/ListKeys`,
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `POST .../queues/{queueName}/authorizationRules/{authorizationRuleName}/regenerateKeys` */
  async queuesRegenerateKeys(
    params: QueueAuthorizationRuleParams,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<AccessKeys> {
    return this.request(
      "POST",
      `${OrchidClient.ns(params)}/queues/${encodeSegment(params.queueName, "queueName")}` +
        `/authorizationRules/${encodeSegment(params.authorizationRuleName, "authorizationRuleName")}/regenerateKeys`,
      this.version(params.apiVersion),
      body,
      options
    );
  }

  /** `GET .../namespaces/{namespaceName}/topics` */
  async topicsListByNamespace(
    params: NamespaceListParams,
    options: RequestOptions = {}
  ): Promise<ListResult<JsonObject>> {
    return this.request(
      "GET",
      `${OrchidClient.ns(params)}/topics`,
      { ...this.version(params.apiVersion), ...OrchidClient.paging(params) },
      undefined,
      options
    );
  }

  /** `DELETE .../namespaces/{namespaceName}/topics/{topicName}` */
  async topicsDelete(params: TopicParams, options: RequestOptions = {}): Promise<undefined> {
    return this.request(
      "DELETE",
      `${OrchidClient.ns(params)}/topics/${encodeSegment(params.topicName, "topicName")}`,
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../namespaces/{namespaceName}/topics/{topicName}` */
  async topicsGet(params: TopicParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request(
      "GET",
      `${OrchidClient.ns(params)}/topics/${encodeSegment(params.topicName, "topicName")}`,
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `PUT .../namespaces/{namespaceName}/topics/{topicName}` */
  async topicsCreateOrUpdate(
    params: TopicParams,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "PUT",
      `${OrchidClient.ns(params)}/topics/${encodeSegment(params.topicName, "topicName")}`,
      this.version(params.apiVersion),
      body,
      options
    );
  }

  /** `GET .../topics/{topicName}/authorizationRules` */
  async topicsListAuthorizationRules(
    params: TopicParams,
    options: RequestOptions = {}
  ): Promise<ListResult<JsonObject>> {
    return this.request(
      "GET",
      `${OrchidClient.ns(params)}/topics/${encodeSegment(params.topicName, "topicName")}/authorizationRules`,
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `DELETE .../topics/{topicName}/authorizationRules/{authorizationRuleName}` */
  async topicsDeleteAuthorizationRule(
    params: TopicAuthorizationRuleParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request(
      "DELETE",
      `${OrchidClient.ns(params)}/topics/${encodeSegment(params.topicName, "topicName")}` +
        `/authorizationRules/${encodeSegment(params.authorizationRuleName, "authorizationRuleName")}`,
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../topics/{topicName}/authorizationRules/{authorizationRuleName}` */
  async topicsGetAuthorizationRule(
    params: TopicAuthorizationRuleParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "GET",
      `${OrchidClient.ns(params)}/topics/${encodeSegment(params.topicName, "topicName")}` +
        `/authorizationRules/${encodeSegment(params.authorizationRuleName, "authorizationRuleName")}`,
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `PUT .../topics/{topicName}/authorizationRules/{authorizationRuleName}` */
  async topicsCreateOrUpdateAuthorizationRule(
    params: TopicAuthorizationRuleParams,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "PUT",
      `${OrchidClient.ns(params)}/topics/${encodeSegment(params.topicName, "topicName")}` +
        `/authorizationRules/${encodeSegment(params.authorizationRuleName, "authorizationRuleName")}`,
      this.version(params.apiVersion),
      body,
      options
    );
  }

  /** `POST .../topics/{topicName}/authorizationRules/{authorizationRuleName}/ListKeys` */
  async topicsListKeys(
    params: TopicAuthorizationRuleParams,
    options: RequestOptions = {}
  ): Promise<AccessKeys> {
    return this.request(
      "POST",
      `${OrchidClient.ns(params)}/topics/${encodeSegment(params.topicName, "topicName")}` +
        `/authorizationRules/${encodeSegment(params.authorizationRuleName, "authorizationRuleName")}/ListKeys`,
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `POST .../topics/{topicName}/authorizationRules/{authorizationRuleName}/regenerateKeys` */
  async topicsRegenerateKeys(
    params: TopicAuthorizationRuleParams,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<AccessKeys> {
    return this.request(
      "POST",
      `${OrchidClient.ns(params)}/topics/${encodeSegment(params.topicName, "topicName")}` +
        `/authorizationRules/${encodeSegment(params.authorizationRuleName, "authorizationRuleName")}/regenerateKeys`,
      this.version(params.apiVersion),
      body,
      options
    );
  }

  /** `GET .../topics/{topicName}/subscriptions` */
  async subscriptionsListByTopic(
    params: TopicListParams,
    options: RequestOptions = {}
  ): Promise<ListResult<JsonObject>> {
    return this.request(
      "GET",
      `${OrchidClient.ns(params)}/topics/${encodeSegment(params.topicName, "topicName")}/subscriptions`,
      { ...this.version(params.apiVersion), ...OrchidClient.paging(params) },
      undefined,
      options
    );
  }

  /** `DELETE .../topics/{topicName}/subscriptions/{subscriptionName}` */
  async subscriptionsDelete(
    params: EntitySubscriptionParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request(
      "DELETE",
      `${OrchidClient.ns(params)}/topics/${encodeSegment(params.topicName, "topicName")}` +
        `/subscriptions/${encodeSegment(params.subscriptionName, "subscriptionName")}`,
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../topics/{topicName}/subscriptions/{subscriptionName}` */
  async subscriptionsGet(
    params: EntitySubscriptionParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "GET",
      `${OrchidClient.ns(params)}/topics/${encodeSegment(params.topicName, "topicName")}` +
        `/subscriptions/${encodeSegment(params.subscriptionName, "subscriptionName")}`,
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `PUT .../topics/{topicName}/subscriptions/{subscriptionName}` */
  async subscriptionsCreateOrUpdate(
    params: EntitySubscriptionParams,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "PUT",
      `${OrchidClient.ns(params)}/topics/${encodeSegment(params.topicName, "topicName")}` +
        `/subscriptions/${encodeSegment(params.subscriptionName, "subscriptionName")}`,
      this.version(params.apiVersion),
      body,
      options
    );
  }

  /** `GET .../subscriptions/{subscriptionName}/rules` */
  async rulesListBySubscriptions(
    params: EntitySubscriptionListParams,
    options: RequestOptions = {}
  ): Promise<ListResult<JsonObject>> {
    return this.request(
      "GET",
      `${OrchidClient.ns(params)}/topics/${encodeSegment(params.topicName, "topicName")}` +
        `/subscriptions/${encodeSegment(params.subscriptionName, "subscriptionName")}/rules`,
      { ...this.version(params.apiVersion), ...OrchidClient.paging(params) },
      undefined,
      options
    );
  }

  /** `DELETE .../subscriptions/{subscriptionName}/rules/{ruleName}` */
  async rulesDelete(params: RuleParams, options: RequestOptions = {}): Promise<undefined> {
    return this.request(
      "DELETE",
      `${OrchidClient.ns(params)}/topics/${encodeSegment(params.topicName, "topicName")}` +
        `/subscriptions/${encodeSegment(params.subscriptionName, "subscriptionName")}` +
        `/rules/${encodeSegment(params.ruleName, "ruleName")}`,
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../subscriptions/{subscriptionName}/rules/{ruleName}` */
  async rulesGet(params: RuleParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request(
      "GET",
      `${OrchidClient.ns(params)}/topics/${encodeSegment(params.topicName, "topicName")}` +
        `/subscriptions/${encodeSegment(params.subscriptionName, "subscriptionName")}` +
        `/rules/${encodeSegment(params.ruleName, "ruleName")}`,
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `PUT .../subscriptions/{subscriptionName}/rules/{ruleName}` */
  async rulesCreateOrUpdate(
    params: RuleParams,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "PUT",
      `${OrchidClient.ns(params)}/topics/${encodeSegment(params.topicName, "topicName")}` +
        `/subscriptions/${encodeSegment(params.subscriptionName, "subscriptionName")}` +
        `/rules/${encodeSegment(params.ruleName, "ruleName")}`,
      this.version(params.apiVersion),
      body,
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
